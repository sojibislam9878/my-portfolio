"use client"

import { useEffect, useMemo, useRef, type RefObject } from "react"
import { useFrame, useLoader, type ThreeEvent } from "@react-three/fiber"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"

import {
  BENCH,
  SPOTS,
  angleDelta,
  CALLOUT_ANCHORS,
  ISLAND_RADIUS,
  setSceneHover,
  type SceneEnv,
  type SpotName,
} from "./layout"
import {
  AVATAR_HEAD_CENTER,
  AVATAR_HEAD_TOP,
  AVATAR_HIP_HEIGHT,
  AVATAR_URL,
  buildAvatar,
} from "./avatar"
import type { Speech } from "./speech-bubble"

/* -------------------------------------------------------------------------- */
/*                                   Tuning                                   */
/* -------------------------------------------------------------------------- */

const HIP_HEIGHT = AVATAR_HIP_HEIGHT
/** How far the hips drop to sit on the bench. */
const SEAT_DROP = BENCH.seatTop + 0.07 - HIP_HEIGHT
const WALK_SPEED = 0.85
/** Metres covered per full walk cycle (two steps). */
const STRIDE = 0.75

/** Head centre above the head joint (for looking at the cursor). */
const HEAD_CENTER = AVATAR_HEAD_CENTER

const LINES = [
  "Hey there! 👋",
  "Thanks for stopping by!",
  "Got a project in mind? Let's talk.",
  "Scroll down, I built some cool stuff ↓",
  "Hehe, that tickles 😄",
  "Okay okay, I see you 👀",
]

/* -------------------------------------------------------------------------- */
/*                                 Pose model                                 */
/* -------------------------------------------------------------------------- */

const JOINTS = [
  "hips",
  "spine",
  "neck",
  "head",
  "shoulderL",
  "elbowL",
  "shoulderR",
  "elbowR",
  "thighL",
  "kneeL",
  "footL",
  "thighR",
  "kneeR",
  "footR",
  "eyes",
] as const
type Joint = (typeof JOINTS)[number]
type Vec3 = [number, number, number]

type Pose = { rot: Record<Joint, Vec3>; hipsY: number; smile: number; brow: number }

function createPose(): Pose {
  const rot = {} as Record<Joint, Vec3>
  for (const joint of JOINTS) rot[joint] = [0, 0, 0]
  return { rot, hipsY: 0, smile: 0, brow: 0 }
}

/* -------------------------------------------------------------------------- */
/*                                  Routine                                   */
/* -------------------------------------------------------------------------- */

type Step =
  | { kind: "walk"; to: SpotName }
  | { kind: "sit" | "stand" | "idle" | "look"; min: number; max: number }

const ROUTINE: Step[] = [
  { kind: "sit", min: 9, max: 14 },
  { kind: "stand", min: 0.9, max: 0.9 },
  { kind: "walk", to: "front" },
  { kind: "idle", min: 4, max: 6 },
  { kind: "walk", to: "lamp" },
  { kind: "look", min: 3.5, max: 4.5 },
  { kind: "walk", to: "tree" },
  { kind: "idle", min: 2.5, max: 3.5 },
  { kind: "look", min: 3, max: 4 },
  { kind: "walk", to: "benchFront" },
]

type Brain = {
  step: number
  stepTime: number
  timeLeft: number
  posture: "stand" | "sit"
  walking: boolean
  arriveFace: number
  pos: THREE.Vector3
  rootTarget: THREE.Vector3
  walkTarget: THREE.Vector3
  yaw: number
  yawTarget: number
  walkPhase: number
  walkSpeed: number
  walkBlend: number
  waveLeft: number
  blinkIn: number
  blinkLeft: number
  glanceIn: number
  glanceLeft: number
  glanceYaw: number
  glancePitch: number
}

function createBrain(): Brain {
  return {
    step: 0,
    stepTime: 0,
    timeLeft: 0,
    posture: "sit",
    walking: false,
    arriveFace: 0,
    pos: SPOTS.seat.pos.clone(),
    rootTarget: SPOTS.seat.pos.clone(),
    walkTarget: new THREE.Vector3(),
    yaw: 0,
    yawTarget: 0,
    walkPhase: 0,
    walkSpeed: 0,
    walkBlend: 0,
    waveLeft: 0,
    blinkIn: 2,
    blinkLeft: 0,
    glanceIn: 3,
    glanceLeft: 0,
    glanceYaw: 0,
    glancePitch: 0,
  }
}

function startStep(b: Brain, index: number) {
  b.step = index % ROUTINE.length
  b.stepTime = 0
  const step = ROUTINE[b.step]

  if (step.kind === "walk") {
    b.walking = true
    b.posture = "stand"
    b.walkTarget.copy(SPOTS[step.to].pos)
    b.arriveFace = SPOTS[step.to].face
    b.timeLeft = Infinity
    return
  }

  b.walking = false
  b.timeLeft = step.min + Math.random() * (step.max - step.min)
  if (step.kind === "sit") {
    b.posture = "sit"
    b.rootTarget.copy(SPOTS.seat.pos)
    b.yawTarget = 0
  } else if (step.kind === "stand") {
    b.posture = "stand"
    b.rootTarget.copy(SPOTS.benchFront.pos)
    b.yawTarget = 0
  } else {
    b.rootTarget.copy(b.pos)
  }
}

/* -------------------------------------------------------------------------- */
/*                                 Component                                  */
/* -------------------------------------------------------------------------- */

/** Brain with the routine already started (created lazily, outside render). */
function bootBrain() {
  const brain = createBrain()
  startStep(brain, 0)
  return brain
}

/** Joint groups are found by name once the model has mounted. */
function collectJoints(root: THREE.Object3D) {
  const map = {} as Record<Joint, THREE.Object3D | undefined>
  for (const joint of JOINTS) map[joint] = root.getObjectByName(joint)
  return map
}

// Scratch objects reused every frame (there is only one character).
const scratch = {
  raycaster: new THREE.Raycaster(),
  ndc: new THREE.Vector2(),
  plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), -2.2),
  hit: new THREE.Vector3(),
  head: new THREE.Vector3(),
  bubble: new THREE.Vector3(),
  look: { yaw: 0, pitch: 0 },
  // world placement
  pos: new THREE.Vector3(),
  quat: new THREE.Quaternion(),
  scale: new THREE.Vector3(),
  islandPos: new THREE.Vector3(),
  islandQuat: new THREE.Quaternion(),
  islandScale: new THREE.Vector3(),
  yawQuat: new THREE.Quaternion(),
  tumble: new THREE.Quaternion(),
  euler: new THREE.Euler(),
  up: new THREE.Vector3(0, 1, 0),
  a: new THREE.Vector3(),
  c1: new THREE.Vector3(),
  c2: new THREE.Vector3(),
  b: new THREE.Vector3(),
  p: new THREE.Vector3(),
  q: new THREE.Vector3(),
}

const smooth = (x: number, a: number, b: number) => THREE.MathUtils.smoothstep(x, a, b)

/** Cubic Bézier point. */
function bezier(
  out: THREE.Vector3,
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
  d: THREE.Vector3,
  t: number
) {
  const u = 1 - t
  return out
    .copy(a)
    .multiplyScalar(u * u * u)
    .addScaledVector(b, 3 * u * u * t)
    .addScaledVector(c, 3 * u * t * t)
    .addScaledVector(d, t * t * t)
}

export function Character({
  envRef,
  bubbleRef,
  speechRef,
  name,
}: {
  envRef: RefObject<SceneEnv>
  bubbleRef: RefObject<HTMLDivElement | null>
  speechRef: RefObject<Speech | null>
  name: string
}) {
  const root = useRef<THREE.Group>(null)
  const joints = useRef<Record<Joint, THREE.Object3D | undefined> | null>(null)
  const gltf = useLoader(GLTFLoader, AVATAR_URL)

  const brainRef = useRef<Brain | null>(null)
  const getBrain = () => (brainRef.current ??= bootBrain())
  const current = useRef<Pose>(createPose())
  const target = useRef<Pose>(createPose())
  const firstFrame = useRef(true)
  const hovered = useRef(false)

  // Rig the static model once it has loaded.
  const avatar = useMemo(() => buildAvatar(gltf.scene), [gltf])
  useEffect(() => () => avatar.dispose(), [avatar])

  /* ------------------------------ Speech bubble ----------------------------- */

  const clicks = useRef(0)
  const wasArrived = useRef(false)
  const lastArrivalLine = useRef(-Infinity)

  useEffect(() => {
    const greet = setTimeout(() => {
      getBrain().waveLeft = 2
      speechRef.current?.say(`Hi, I'm ${name} 👋`, 3400)
    }, 1100)
    const hint = setTimeout(() => {
      if (clicks.current === 0) speechRef.current?.say("psst… click me 😄", 3000)
    }, 9500)
    return () => {
      clearTimeout(greet)
      clearTimeout(hint)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- greet once on mount
  }, [])

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    getBrain().waveLeft = 2.2
    speechRef.current?.say(LINES[clicks.current % LINES.length])
    clicks.current += 1
  }

  /* ------------------------------- Animation -------------------------------- */

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 1 / 20)
    const t = state.clock.elapsedTime
    const b = getBrain()
    if (!root.current) return
    const J = (joints.current ??= collectJoints(root.current))
    const T = target.current
    const env = envRef.current
    const reduced = env.reducedMotion
    const away = env.fall > 0.001

    /* ---------- Behaviour ---------- */
    const waving = b.waveLeft > 0
    if (waving) b.waveLeft -= dt
    b.stepTime += dt

    let moving = false
    if (away) {
      // Off the island: the routine pauses where it was.
    } else if (b.walking) {
      if (!waving) {
        const dx = b.walkTarget.x - b.pos.x
        const dz = b.walkTarget.z - b.pos.z
        const dist = Math.hypot(dx, dz)
        if (dist < 0.02) {
          b.yawTarget = b.arriveFace
          startStep(b, b.step + 1)
        } else {
          b.yawTarget = Math.atan2(dx, dz)
          // Turn on the spot first if the target is behind us.
          const misaligned = Math.abs(angleDelta(b.yaw, b.yawTarget)) > 1.1
          const speed =
            WALK_SPEED * Math.min(1, dist / 0.3 + 0.3) * (misaligned ? 0.1 : 1)
          const stepLength = Math.min(dist, speed * dt)
          b.pos.x += (dx / dist) * stepLength
          b.pos.z += (dz / dist) * stepLength
          b.walkSpeed = speed
          moving = true
        }
      }
      b.rootTarget.copy(b.pos)
    } else {
      if (!waving && !reduced) {
        b.timeLeft -= dt
        if (b.timeLeft <= 0) startStep(b, b.step + 1)
      }
      b.pos.x = THREE.MathUtils.damp(b.pos.x, b.rootTarget.x, 5, dt)
      b.pos.z = THREE.MathUtils.damp(b.pos.z, b.rootTarget.z, 5, dt)
    }

    // Face the visitor while waving (only when standing).
    let yawGoal = b.yawTarget
    if (waving && b.posture === "stand") {
      yawGoal = 0
    }
    b.yaw += angleDelta(b.yaw, yawGoal) * (1 - Math.exp(-6 * dt))

    b.walkBlend = THREE.MathUtils.damp(b.walkBlend, moving ? 1 : 0, 7, dt)
    if (moving) b.walkPhase += ((Math.PI * 2 * b.walkSpeed) / STRIDE) * dt

    // Blinking.
    b.blinkIn -= dt
    if (b.blinkIn <= 0) {
      b.blinkLeft = 0.16
      b.blinkIn = 2.4 + Math.random() * 3.5
    }
    b.blinkLeft -= dt

    /* ---------- Where to look ---------- */
    const now = performance.now() / 1000
    const pointerFresh = !reduced && now - envRef.current.pointer.lastMove < 3.5
    const step = ROUTINE[b.step]
    let lookYaw = 0
    let lookPitch = 0
    let lookWeight = 1

    const head = J.head
    if ((pointerFresh || hovered.current) && head) {
      scratch.ndc.set(envRef.current.pointer.x, envRef.current.pointer.y)
      scratch.raycaster.setFromCamera(scratch.ndc, state.camera)
      head.getWorldPosition(scratch.head)
      const worldScale = root.current.scale.x
      scratch.head.y += HEAD_CENTER * worldScale
      scratch.plane.constant = -(scratch.head.z + 1.4 * worldScale)
      if (scratch.raycaster.ray.intersectPlane(scratch.plane, scratch.hit)) {
        const dx = scratch.hit.x - scratch.head.x
        const dy = scratch.hit.y - scratch.head.y
        const dz = scratch.hit.z - scratch.head.z
        scratch.look.yaw = angleDelta(b.yaw, Math.atan2(dx, dz))
        scratch.look.pitch = -Math.atan2(dy, Math.hypot(dx, dz))
      }
      lookYaw = THREE.MathUtils.clamp(scratch.look.yaw, -1.15, 1.15)
      lookPitch = THREE.MathUtils.clamp(scratch.look.pitch, -0.45, 0.5)
      if (b.walking && !waving) lookWeight = 0.45
    } else if (step.kind === "look" && !waving) {
      lookYaw = 0.85 * Math.sin(b.stepTime * 1.25)
      lookPitch = -0.15 + 0.08 * Math.sin(b.stepTime * 0.7)
    } else if (!b.walking && !reduced) {
      // Idle glances around when nobody is moving the mouse.
      b.glanceIn -= dt
      if (b.glanceIn <= 0) {
        b.glanceLeft = 1.4 + Math.random()
        b.glanceIn = 3 + Math.random() * 4
        b.glanceYaw = (Math.random() * 2 - 1) * 0.8
        b.glancePitch = (Math.random() - 0.6) * 0.3
      }
      if (b.glanceLeft > 0) {
        b.glanceLeft -= dt
        lookYaw = b.glanceYaw
        lookPitch = b.glancePitch
      }
    }
    lookYaw *= lookWeight
    lookPitch *= lookWeight

    /* ---------- Target pose ---------- */
    for (const joint of JOINTS) {
      const r = T.rot[joint]
      r[0] = r[1] = r[2] = 0
    }
    T.smile = 0
    T.brow = 0
    const breathe = reduced ? 0 : Math.sin(t * 1.7)

    if (b.posture === "sit") {
      const swing = reduced ? 0 : Math.sin(t * 1.4)
      T.hipsY = SEAT_DROP
      T.rot.spine = [-0.07 + breathe * 0.012, 0, 0]
      // Knees apart, feet a little forward so the bend reads from the front.
      T.rot.thighL = [-1.38, 0, 0.16]
      T.rot.thighR = [-1.38, 0, -0.16]
      T.rot.kneeL = [1.25 + 0.14 * Math.max(0, swing), 0, 0]
      T.rot.kneeR = [1.25 + 0.14 * Math.max(0, -swing), 0, 0]
      T.rot.footL = [0.13, 0, 0]
      T.rot.footR = [0.13, 0, 0]
      // hands resting on the bench beside him, arms relaxed
      T.rot.shoulderL = [0.12, 0, 0.04]
      T.rot.shoulderR = [0.12, 0, -0.04]
      T.rot.elbowL = [-0.12, 0, 0]
      T.rot.elbowR = [-0.12, 0, 0]
    } else {
      const shift = reduced ? 0 : Math.sin(t * 0.45)
      T.hipsY = 0
      T.rot.hips = [0, 0, shift * 0.025]
      T.rot.spine = [0.03 + breathe * 0.012, 0, -shift * 0.02]
      T.rot.shoulderL = [0.04, 0, -0.03 + breathe * 0.012]
      T.rot.shoulderR = [0.04, 0, 0.03 - breathe * 0.012]
      T.rot.elbowL = [-0.18, 0, 0]
      T.rot.elbowR = [-0.18, 0, 0]
      T.rot.kneeL = [0.04, 0, 0]
      T.rot.kneeR = [0.04, 0, 0]

      const w = b.walkBlend
      if (w > 0.001) {
        const s = Math.sin(b.walkPhase)
        const c = Math.cos(b.walkPhase)
        // Bouncy cartoon stride. The swinging leg lifts its knee forward
        // (high-knee) so the bend reads even when walking toward the camera;
        // the knee stays bent until the foot reaches forward, and the planted
        // leg keeps a soft bend.
        const liftL = Math.max(0, c)
        const liftR = Math.max(0, -c)
        const bendL = Math.max(0, Math.cos(b.walkPhase - 0.5))
        const bendR = Math.max(0, -Math.cos(b.walkPhase - 0.5))
        T.rot.thighL[0] += (-0.55 * s - 0.45 * liftL - 0.08) * w
        T.rot.thighR[0] += (0.55 * s - 0.45 * liftR - 0.08) * w
        T.rot.kneeL[0] += (0.2 + 1.35 * bendL) * w
        T.rot.kneeR[0] += (0.2 + 1.35 * bendR) * w
        T.rot.footL[0] += (-0.1 - 0.3 * liftL) * w
        T.rot.footR[0] += (-0.1 - 0.3 * liftR) * w
        T.rot.shoulderL[0] += 0.42 * s * w
        T.rot.shoulderR[0] += -0.42 * s * w
        T.rot.elbowL[0] += -0.25 * w
        T.rot.elbowR[0] += -0.25 * w
        T.rot.spine[0] += 0.06 * w
        T.rot.spine[1] += 0.09 * s * w
        T.rot.hips[1] += -0.07 * s * w
        // bent knees lower the hips; bob up as the legs pass each other
        T.hipsY += (-0.025 + 0.035 * (Math.abs(c) - 1)) * w
      }
    }

    // Falling (arms up, legs kicking) then floating curled up in the chamber.
    // Scrolled while sitting: first rise and slide forward off the seat.
    const leaveSeat = b.posture === "sit" ? smooth(env.fall, 0, 0.1) : 1
    if (env.fall > 0.001 && leaveSeat < 1) T.hipsY = SEAT_DROP * (1 - leaveSeat)
    if (env.fall > 0.02 && leaveSeat >= 1) {
      for (const joint of JOINTS) {
        const r = T.rot[joint]
        r[0] = r[1] = r[2] = 0
      }
      T.hipsY = 0
      if (env.fall < 0.86) {
        const k = reduced ? 0 : Math.sin(t * 9)
        T.rot.spine = [-0.12, 0, 0]
        T.rot.shoulderL = [-0.2, 0, 2.0 + 0.25 * k]
        T.rot.shoulderR = [-0.2, 0, -2.0 + 0.25 * k]
        T.rot.elbowL = [-0.5, 0, 0]
        T.rot.elbowR = [-0.5, 0, 0]
        T.rot.thighL = [-0.55 + 0.45 * k, 0, 0.12]
        T.rot.thighR = [-0.55 - 0.45 * k, 0, -0.12]
        T.rot.kneeL = [0.9, 0, 0]
        T.rot.kneeR = [0.9, 0, 0]
        T.smile = 1
        T.brow = 1
      } else {
        // embryo-like float: gently curled, breathing, arms drifting
        const drift = reduced ? 0 : Math.sin(t * 0.9)
        T.rot.spine = [0.22 + breathe * 0.03, 0, 0]
        T.rot.thighL = [-0.95 + drift * 0.08, 0, 0.12]
        T.rot.thighR = [-0.95 - drift * 0.08, 0, -0.12]
        T.rot.kneeL = [1.35, 0, 0]
        T.rot.kneeR = [1.35, 0, 0]
        T.rot.footL = [0.25, 0, 0]
        T.rot.footR = [0.25, 0, 0]
        T.rot.shoulderL = [-0.45 + drift * 0.1, 0, 0.3]
        T.rot.shoulderR = [-0.45 - drift * 0.1, 0, -0.3]
        T.rot.elbowL = [-0.8, 0, 0]
        T.rot.elbowR = [-0.8, 0, 0]
        lookPitch = lookPitch * 0.5 + 0.12
      }
    }

    // Head, neck and eyes share the look direction.
    T.rot.neck = [lookPitch * 0.35, lookYaw * 0.35, 0]
    T.rot.head = [lookPitch * 0.65, lookYaw * 0.55, -lookYaw * 0.06]
    T.rot.spine[1] += lookYaw * 0.12
    T.rot.eyes = [lookPitch * 0.35, THREE.MathUtils.clamp(lookYaw * 0.5, -0.35, 0.35), 0]

    if (waving) {
      const k = Math.sin(t * 10)
      T.rot.shoulderR = [-0.15, 0, -2.25]
      T.rot.elbowR = [-0.25, 0, -0.35 + 0.5 * k]
      T.smile = 1
      T.brow = 1
    }

    /* ---------- Blend & apply ---------- */
    const C = current.current
    const lambda = b.walkBlend > 0.05 ? 16 : 7
    if (firstFrame.current) {
      firstFrame.current = false
      for (const joint of JOINTS) C.rot[joint] = [...T.rot[joint]]
      C.hipsY = T.hipsY
    }
    for (const joint of JOINTS) {
      const c = C.rot[joint]
      const g = T.rot[joint]
      c[0] = THREE.MathUtils.damp(c[0], g[0], lambda, dt)
      c[1] = THREE.MathUtils.damp(c[1], g[1], lambda, dt)
      c[2] = THREE.MathUtils.damp(c[2], g[2], lambda, dt)
      const node = J[joint]
      if (node) node.rotation.set(c[0], c[1], c[2])
    }
    C.hipsY = THREE.MathUtils.damp(C.hipsY, T.hipsY, b.walkBlend > 0.05 ? 16 : 7, dt)

    // Sitting down / standing up: move between the stand spot and the seat in
    // step with the hips, so straight legs never pass through the bench.
    if (
      !away &&
      !b.walking &&
      (b.posture === "sit" || ROUTINE[b.step].kind === "stand")
    ) {
      const seated = smooth(C.hipsY / SEAT_DROP, 0.05, 0.95)
      b.pos.lerpVectors(SPOTS.benchFront.pos, SPOTS.seat.pos, seated)
      b.rootTarget.copy(b.pos)
    }
    C.smile = THREE.MathUtils.damp(C.smile, T.smile, 8, dt)
    C.brow = THREE.MathUtils.damp(C.brow, T.brow, 8, dt)

    J.hips?.position.setY(HIP_HEIGHT + C.hipsY)

    // On the island: island transform x local (pos, yaw).
    env.islandMatrix.decompose(scratch.islandPos, scratch.islandQuat, scratch.islandScale)
    const si = scratch.islandScale.x
    scratch.yawQuat.setFromAxisAngle(scratch.up, b.yaw)
    const jumpFrom =
      away && b.posture === "sit"
        ? scratch.q.lerpVectors(
            SPOTS.seat.pos,
            SPOTS.benchFront.pos,
            1 - smooth(C.hipsY / SEAT_DROP, 0.05, 0.95)
          )
        : b.pos
    scratch.a
      .copy(jumpFrom)
      .multiplyScalar(si)
      .applyQuaternion(scratch.islandQuat)
      .add(scratch.islandPos)
    const node = root.current
    if (env.fall <= 0.001) {
      node.position.copy(scratch.a)
      node.quaternion.copy(scratch.islandQuat).multiply(scratch.yawQuat)
      node.scale.setScalar(si)
    } else {
      // Fall: hop off the island, tumble down, settle into the chamber.
      const sp = env.pod.scale
      const tt = smooth(env.fall, 0.02, 0.9)
      scratch.b.copy(env.pod.center)
      scratch.b.y -= HIP_HEIGHT * sp
      // Jump up and sideways past the island's rim (island space), toward the
      // chamber, so he drops beside the island instead of through it.
      const side = Math.sign(scratch.b.x - scratch.a.x) || -1
      scratch.c1
        .set(side * (ISLAND_RADIUS + 1.8), 2.3, 0.9)
        .applyMatrix4(env.islandMatrix)
      scratch.c2.set(scratch.b.x, scratch.b.y + 2.4 * sp, scratch.b.z + 0.6 * si)
      bezier(scratch.pos, scratch.a, scratch.c1, scratch.c2, scratch.b, tt)

      // bob and sway once floating
      const floatK = smooth(env.fall, 0.86, 1)
      const bob = reduced ? 0 : Math.sin(t * 1.2)
      scratch.pos.y += bob * 0.07 * sp * floatK

      const settle = smooth(tt, 0, 0.35)
      scratch.quat.copy(scratch.islandQuat).multiply(scratch.yawQuat)
      scratch.quat.slerp(scratch.tumble.identity(), settle)
      scratch.euler.set(
        Math.sin(Math.PI * tt) * 0.5,
        tt * Math.PI * 2 + (reduced ? 0 : Math.sin(t * 0.5) * 0.3 * floatK),
        Math.sin(Math.PI * 2 * tt) * 0.25 + bob * 0.04 * floatK
      )
      scratch.tumble.setFromEuler(scratch.euler)
      scratch.quat.multiply(scratch.tumble)

      node.position.copy(scratch.pos)
      node.quaternion.copy(scratch.quat)
      node.scale.setScalar(THREE.MathUtils.lerp(si, sp, tt))
    }
    node.updateMatrixWorld(true)

    // Screen points for the About callouts.
    const ws = node.scale.x
    const project = (v: THREE.Vector3, out: { x: number; y: number }) => {
      v.project(state.camera)
      out.x = (v.x * 0.5 + 0.5) * state.size.width
      out.y = (-v.y * 0.5 + 0.5) * state.size.height
    }
    if (env.fall > 0.9) {
      for (const anchor of CALLOUT_ANCHORS) {
        const p = scratch.p
        if (anchor === "head" && J.head) {
          J.head.getWorldPosition(p)
          p.y += HEAD_CENTER * ws
        } else if (anchor === "chest" && J.spine) {
          J.spine.getWorldPosition(p)
          p.y += 0.32 * ws
        } else if (
          (anchor === "handLeft" || anchor === "handRight") &&
          J.elbowL &&
          J.elbowR
        ) {
          // screen left is the avatar's right hand
          const elbow = anchor === "handLeft" ? J.elbowL : J.elbowR
          const shoulder = anchor === "handLeft" ? J.shoulderL : J.shoulderR
          elbow.getWorldPosition(p)
          shoulder?.getWorldPosition(scratch.q)
          p.addScaledVector(scratch.q.subVectors(p, scratch.q).normalize(), 0.42 * ws)
        } else if (anchor === "feet" && J.footL && J.footR) {
          J.footL.getWorldPosition(p)
          J.footR.getWorldPosition(scratch.q)
          p.add(scratch.q).multiplyScalar(0.5)
        } else continue
        project(p, env.anchors[anchor])
      }
    }

    // A little line when he settles into the chamber.
    if (env.arrived && !wasArrived.current && now - lastArrivalLine.current > 12) {
      lastArrivalLine.current = now
      speechRef.current?.say("Welcome to my thinking chamber 🧠", 3200)
    }
    wasArrived.current = env.arrived
    // Pin the DOM speech bubble just above the head.
    const bubble = bubbleRef.current
    if (bubble && head) {
      head.getWorldPosition(scratch.bubble)
      scratch.bubble.y += (AVATAR_HEAD_TOP + 0.1) * root.current.scale.x
      scratch.bubble.project(state.camera)
      const x = (scratch.bubble.x * 0.5 + 0.5) * state.size.width
      const y = (-scratch.bubble.y * 0.5 + 0.5) * state.size.height
      bubble.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
    }
  })

  /* --------------------------------- Model ---------------------------------- */

  return (
    <>
      <group
        ref={root}
        onClick={handleClick}
        onPointerOver={(event) => {
          event.stopPropagation()
          hovered.current = true
          setSceneHover(true)
        }}
        onPointerOut={() => {
          hovered.current = false
          setSceneHover(false)
        }}
      >
        <primitive object={avatar.root} />
      </group>
    </>
  )
}

useLoader.preload(GLTFLoader, AVATAR_URL)
