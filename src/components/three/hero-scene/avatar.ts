import * as THREE from "three"

/**
 * Rigs the static TRELLIS character (public/models/avatar.glb) at load time.
 *
 * The model is a single T-posed mesh without bones. We build a skeleton whose
 * joints sit on landmarks measured from the mesh, give every vertex skin
 * weights from its distance to the bones, and re-pose the arms from the
 * T-pose into a relaxed A-pose. Bones use the same names and axes (x right,
 * y up, z forward, identity rest rotation) as the rest of the hero scene, so
 * the existing procedural animation drives them directly.
 */

export const AVATAR_URL = "/models/avatar.glb"

/** Metres per model unit (the model is 1 unit tall). */
const SCALE = 1.9
/** Lowest point of the model (soles), in model units. */
const FLOOR = -0.499

type V = [number, number, number]

/** Landmarks measured on the mesh, in model units (left side = +x). */
const LANDMARKS = {
  hips: [0, -0.15, 0] as V,
  spine: [0, -0.09, 0] as V,
  neck: [0, 0.17, -0.005] as V,
  head: [0, 0.215, 0.005] as V,
  headTop: [0, 0.5, 0] as V,
  shoulder: [0.115, 0.1, -0.015] as V,
  elbow: [0.21, 0.08, -0.015] as V,
  wrist: [0.295, 0.065, 0.005] as V,
  handEnd: [0.41, 0.06, 0.02] as V,
  thigh: [0.06, -0.17, 0.005] as V,
  knee: [0.072, -0.31, 0.01] as V,
  ankle: [0.088, -0.435, 0.005] as V,
  toe: [0.1, -0.485, 0.12] as V,
}

/** Model units -> scene metres (soles on y = 0). Right side mirrors x. */
function world(p: V, side: 1 | -1 = 1) {
  return new THREE.Vector3(p[0] * side * SCALE, (p[1] - FLOOR) * SCALE, p[2] * SCALE)
}

/** Rest height of the hip joint (bone "hips"), in metres. */
export const AVATAR_HIP_HEIGHT = world(LANDMARKS.hips).y
/** Head centre above the "head" joint, and the top of the hair, in metres. */
export const AVATAR_HEAD_CENTER = (0.36 - LANDMARKS.head[1]) * SCALE
export const AVATAR_HEAD_TOP = (LANDMARKS.headTop[1] - LANDMARKS.head[1]) * SCALE

/** T-pose -> A-pose: how far each arm is lowered (radians). */
const ARM_DROP = 1.05
/** Turns the palms from facing forward (T-pose) to facing the thighs. */
const SHOULDER_TWIST = 0.35
const FOREARM_TWIST = 1.2

type BoneName =
  | "hips"
  | "spine"
  | "neck"
  | "head"
  | "shoulderL"
  | "elbowL"
  | "shoulderR"
  | "elbowR"
  | "thighL"
  | "kneeL"
  | "footL"
  | "thighR"
  | "kneeR"
  | "footR"

type Segment = { a: THREE.Vector3; b: THREE.Vector3 }

function segmentDistance(p: THREE.Vector3, s: Segment) {
  const ab = _ab.subVectors(s.b, s.a)
  const t = THREE.MathUtils.clamp(_ap.subVectors(p, s.a).dot(ab) / ab.lengthSq(), 0, 1)
  return _closest.copy(s.a).addScaledVector(ab, t).distanceTo(p)
}
const _ab = new THREE.Vector3()
const _ap = new THREE.Vector3()
const _closest = new THREE.Vector3()

/**
 * The T-posed model has its fingers spread wide. Reshape both hands into a
 * relaxed, loosely closed pose: draw the fingers together and curl them
 * toward the palm (which faces forward, +z, in the T-pose).
 */
function relaxHands(geometry: THREE.BufferGeometry) {
  const pos = geometry.getAttribute("position") as THREE.BufferAttribute
  const normal = geometry.getAttribute("normal") as THREE.BufferAttribute | undefined
  const knuckle = HAND.knuckleX * SCALE
  const yc = (HAND.centerY - FLOOR) * SCALE
  const zc = HAND.centerZ * SCALE
  const k = HAND.curl / (HAND.fingerLength * SCALE) // bend per metre past the knuckles
  const radius = 1 / k
  const v = new THREE.Vector3()
  const n = new THREE.Vector3()

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const side = Math.sign(v.x) || 1
    const d = Math.abs(v.x) - knuckle
    if (d <= 0 || Math.abs(v.y - yc) > 0.16 || Math.abs(v.z - zc) > 0.16) continue

    // Draw the spread fingers together.
    const squeeze = 1 - HAND.squeeze * THREE.MathUtils.smoothstep(d, 0, 0.06 * SCALE)
    const y = yc + (v.y - yc) * squeeze

    // Curl around a line through the knuckles, toward the palm.
    const theta = Math.min(d * k, HAND.curl)
    const rest = Math.max(0, d - HAND.curl / k)
    const h = v.z - zc
    const along = knuckle + Math.sin(theta) * (radius - h) + Math.cos(theta) * rest
    const z = zc + radius - Math.cos(theta) * (radius - h) + Math.sin(theta) * rest
    pos.setXYZ(i, side * along, y, z)

    if (normal) {
      // Rotate the normal by the same curl angle (about the vertical axis).
      n.fromBufferAttribute(normal, i)
      const c = Math.cos(theta)
      const s = Math.sin(theta)
      const nx = n.x * side
      normal.setXYZ(i, side * (nx * c - n.z * s), n.y, nx * s + n.z * c)
    }
  }
  pos.needsUpdate = true
  if (normal) normal.needsUpdate = true
}

/** Hand landmarks (model units) and how much to close the hands. */
const HAND = {
  knuckleX: 0.355,
  centerY: 0.064,
  centerZ: 0.015,
  fingerLength: 0.08,
  /** Total finger curl in radians (≈ 35°): relaxed, not a fist. */
  curl: 0.85,
  /** How much the spread fingers are drawn together (0–1). */
  squeeze: 0.32,
}

export type Avatar = { root: THREE.Group; dispose: () => void }

export function buildAvatar(source: THREE.Object3D): Avatar {
  let sourceMesh: THREE.Mesh | undefined
  source.traverse((o) => {
    if (!sourceMesh && (o as THREE.Mesh).isMesh) sourceMesh = o as THREE.Mesh
  })
  if (!sourceMesh) throw new Error("avatar.glb contains no mesh")

  // Geometry in scene metres, soles on the ground.
  const geometry = (sourceMesh.geometry as THREE.BufferGeometry).clone()
  geometry.translate(0, -FLOOR, 0)
  geometry.scale(SCALE, SCALE, SCALE)
  relaxHands(geometry)

  /* ------------------------------- Skeleton ------------------------------- */
  const L = LANDMARKS
  const joints: Record<BoneName, THREE.Vector3> = {
    hips: world(L.hips),
    spine: world(L.spine),
    neck: world(L.neck),
    head: world(L.head),
    shoulderL: world(L.shoulder, 1),
    elbowL: world(L.elbow, 1),
    shoulderR: world(L.shoulder, -1),
    elbowR: world(L.elbow, -1),
    thighL: world(L.thigh, 1),
    kneeL: world(L.knee, 1),
    footL: world(L.ankle, 1),
    thighR: world(L.thigh, -1),
    kneeR: world(L.knee, -1),
    footR: world(L.ankle, -1),
  }
  const parents: Record<BoneName, BoneName | null> = {
    hips: null,
    spine: "hips",
    neck: "spine",
    head: "neck",
    shoulderL: "spine",
    elbowL: "shoulderL",
    shoulderR: "spine",
    elbowR: "shoulderR",
    thighL: "hips",
    kneeL: "thighL",
    footL: "kneeL",
    thighR: "hips",
    kneeR: "thighR",
    footR: "kneeR",
  }
  const names = Object.keys(joints) as BoneName[]
  const bones = {} as Record<BoneName, THREE.Bone>
  for (const name of names) {
    bones[name] = new THREE.Bone()
    bones[name].name = name
  }
  for (const name of names) {
    const parent = parents[name]
    const pos = joints[name].clone()
    if (parent) {
      pos.sub(joints[parent])
      bones[parent].add(bones[name])
    }
    bones[name].position.copy(pos)
  }

  // Bone segments used for skin weights (joint -> next joint / end point).
  const seg = (a: THREE.Vector3, b: THREE.Vector3): Segment => ({ a, b })
  const segments: Record<BoneName, Segment> = {
    hips: seg(joints.hips, joints.spine),
    spine: seg(joints.spine, joints.neck),
    neck: seg(joints.neck, joints.head),
    head: seg(joints.head, world(L.headTop)),
    shoulderL: seg(joints.shoulderL, joints.elbowL),
    elbowL: seg(joints.elbowL, world(L.handEnd, 1)),
    shoulderR: seg(joints.shoulderR, joints.elbowR),
    elbowR: seg(joints.elbowR, world(L.handEnd, -1)),
    thighL: seg(joints.thighL, joints.kneeL),
    kneeL: seg(joints.kneeL, joints.footL),
    footL: seg(joints.footL, world(L.toe, 1)),
    thighR: seg(joints.thighR, joints.kneeR),
    kneeR: seg(joints.kneeR, joints.footR),
    footR: seg(joints.footR, world(L.toe, -1)),
  }
  const index = Object.fromEntries(names.map((n, i) => [n, i])) as Record<
    BoneName,
    number
  >

  /* ----------------------------- Skin weights ----------------------------- */
  const m = (v: number) => v * SCALE
  const neckY = joints.neck.y
  const crotchY = world([0, -0.2, 0]).y
  const shoulderX = joints.shoulderL.x

  const candidates = (p: THREE.Vector3): BoneName[] => {
    const side = p.x >= 0 ? "L" : "R"
    if (p.y > neckY + m(0.03) && Math.abs(p.x) < m(0.17)) return ["head"]
    if (p.y > neckY - m(0.01) && Math.abs(p.x) < m(0.1)) return ["neck", "head", "spine"]
    if (Math.abs(p.x) > shoulderX + m(0.005) && p.y > crotchY + m(0.12)) {
      return ["spine", `shoulder${side}`, `elbow${side}`] as BoneName[]
    }
    if (p.y < crotchY) {
      const leg = [`thigh${side}`, `knee${side}`, `foot${side}`] as BoneName[]
      return p.y > crotchY - m(0.05) ? (["hips", ...leg] as BoneName[]) : leg
    }
    return Math.abs(p.x) > shoulderX - m(0.02) && p.y > neckY - m(0.1)
      ? (["hips", "spine", `shoulder${side}`] as BoneName[])
      : ["hips", "spine"]
  }

  const pos = geometry.getAttribute("position") as THREE.BufferAttribute
  const skinIndex = new Uint16Array(pos.count * 4)
  const skinWeight = new Float32Array(pos.count * 4)
  const p = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i)
    const scored = candidates(p)
      .map((name) => ({ name, d: Math.max(segmentDistance(p, segments[name]), 1e-4) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 2)
    const w = scored.map((s) => 1 / s.d ** 4)
    const total = w.reduce((a, b) => a + b, 0)
    scored.forEach((s, k) => {
      skinIndex[i * 4 + k] = index[s.name]
      skinWeight[i * 4 + k] = w[k] / total
    })
  }
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(skinIndex, 4))
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(skinWeight, 4))

  /* ---------------- Bind, then bake the arms into an A-pose --------------- */
  const material = sourceMesh.material
  const mesh = new THREE.SkinnedMesh(geometry, material)
  mesh.add(bones.hips)
  mesh.updateMatrixWorld(true)
  const boneList = names.map((n) => bones[n])
  mesh.bind(new THREE.Skeleton(boneList))

  // Lower the arms, and turn the palms (forward in the T-pose) to face the
  // body. Most of the twist happens in the forearm, a little at the shoulder.
  for (const [side, sign] of [
    ["L", -1],
    ["R", 1],
  ] as const) {
    const shoulder = bones[`shoulder${side}`]
    shoulder.rotation.order = "ZYX" // twist about the arm first, then lower it
    shoulder.rotation.set(SHOULDER_TWIST, 0, sign * ARM_DROP)
    bones[`elbow${side}`].rotation.x = FOREARM_TWIST
  }
  mesh.updateMatrixWorld(true)
  mesh.skeleton.update()

  const normal = geometry.getAttribute("normal") as THREE.BufferAttribute | undefined
  const blended = new THREE.Matrix4()
  const boneMatrix = new THREE.Matrix4()
  const normalMatrix = new THREE.Matrix3()
  const n = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i)
    mesh.applyBoneTransform(i, p)
    pos.setXYZ(i, p.x, p.y, p.z)
    if (normal) {
      blended.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)
      for (let k = 0; k < 4; k++) {
        const weight = skinWeight[i * 4 + k]
        if (!weight) continue
        const b = skinIndex[i * 4 + k]
        boneMatrix.multiplyMatrices(
          boneList[b].matrixWorld,
          mesh.skeleton.boneInverses[b]
        )
        for (let e = 0; e < 16; e++)
          blended.elements[e] += boneMatrix.elements[e] * weight
      }
      normalMatrix.setFromMatrix4(blended)
      n.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize()
      normal.setXYZ(i, n.x, n.y, n.z)
    }
  }
  pos.needsUpdate = true
  if (normal) normal.needsUpdate = true
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()

  // New rest pose: arms down, every bone with identity rotation.
  for (const side of ["L", "R"] as const) {
    const shoulder = bones[`shoulder${side}`]
    const elbow = bones[`elbow${side}`]
    elbow.position.applyQuaternion(shoulder.quaternion)
    shoulder.rotation.set(0, 0, 0)
    shoulder.rotation.order = "XYZ"
    elbow.rotation.set(0, 0, 0)
  }
  mesh.updateMatrixWorld(true)
  mesh.bind(new THREE.Skeleton(boneList))

  mesh.castShadow = true
  mesh.frustumCulled = false

  const root = new THREE.Group()
  root.name = "avatar"
  root.add(mesh)

  return {
    root,
    dispose: () => {
      geometry.dispose()
      mesh.skeleton.dispose()
    },
  }
}
