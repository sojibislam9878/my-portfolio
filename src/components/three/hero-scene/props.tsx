"use client"

import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react"
import { useFrame, type ThreeEvent } from "@react-three/fiber"
import * as THREE from "three"

import {
  BENCH,
  ISLAND_RADIUS,
  LAMP,
  TREE,
  seeded,
  setSceneHover,
  type SceneEnv,
} from "./layout"

const hoverHandlers = {
  onPointerOver: (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    setSceneHover(true)
  },
  onPointerOut: () => setSceneHover(false),
}

/* -------------------------------------------------------------------------- */
/*                                   Island                                   */
/* -------------------------------------------------------------------------- */

const STONES: [number, number, number][] = [
  [0.02, 1.62, 0.17],
  [0.12, 1.22, 0.19],
  [0.24, 0.83, 0.17],
  [0.36, 0.45, 0.19],
  [0.47, 0.1, 0.17],
]

export function Island() {
  const tufts = useRef<THREE.InstancedMesh>(null)
  const flowers = useRef<THREE.InstancedMesh>(null)

  useLayoutEffect(() => {
    const rand = seeded(7)
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    const s = new THREE.Vector3()
    const p = new THREE.Vector3()

    const place = (
      mesh: THREE.InstancedMesh | null,
      count: number,
      avoidPath: boolean
    ) => {
      if (!mesh) return
      let i = 0
      let guard = 0
      while (i < count && guard++ < 2000) {
        const angle = rand() * Math.PI * 2
        const radius = Math.sqrt(rand()) * (ISLAND_RADIUS - 0.15)
        const x = Math.cos(angle) * radius
        const z = Math.sin(angle) * radius
        // keep the walkway and bench area clear
        if (avoidPath && Math.abs(x - 0.25) < 0.55 && z > -0.9 && z < 1.8) continue
        if (Math.abs(x - BENCH.x) < 0.85 && Math.abs(z - BENCH.z) < 0.35) continue
        const size = 0.6 + rand() * 0.7
        p.set(x, 0, z)
        e.set((rand() - 0.5) * 0.4, rand() * Math.PI, (rand() - 0.5) * 0.4)
        q.setFromEuler(e)
        s.set(size, size, size)
        m.compose(p, q, s)
        mesh.setMatrixAt(i++, m)
      }
      mesh.count = i
      mesh.instanceMatrix.needsUpdate = true
    }
    place(tufts.current, 46, true)
    place(flowers.current, 14, true)

    if (flowers.current) {
      const palette = ["#ff8fb1", "#ffd166", "#ffffff", "#c3a6ff"].map(
        (c) => new THREE.Color(c)
      )
      for (let i = 0; i < flowers.current.count; i++) {
        flowers.current.setColorAt(i, palette[i % palette.length])
      }
      if (flowers.current.instanceColor) flowers.current.instanceColor.needsUpdate = true
    }
  }, [])

  return (
    <group>
      {/* the floating island */}
      <mesh receiveShadow position={[0, -0.2, 0]}>
        <cylinderGeometry args={[ISLAND_RADIUS, ISLAND_RADIUS - 0.3, 0.4, 56]} />
        <meshStandardMaterial attach="material-0" color="#8a6142" roughness={1} />
        <meshStandardMaterial attach="material-1" color="#86c06c" roughness={0.95} />
        <meshStandardMaterial attach="material-2" color="#6b4a33" roughness={1} />
      </mesh>
      <mesh position={[0, -0.52, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[ISLAND_RADIUS - 0.3, 0.6, 9]} />
        <meshStandardMaterial color="#7a553b" roughness={1} flatShading />
      </mesh>

      {/* stepping-stone path to the bench */}
      {STONES.map(([x, z, r], i) => (
        <mesh key={i} receiveShadow position={[x, 0.012, z]} rotation={[0, i * 0.7, 0]}>
          <cylinderGeometry args={[r, r * 1.05, 0.03, 7]} />
          <meshStandardMaterial color="#cfc9bf" roughness={0.9} flatShading />
        </mesh>
      ))}

      {/* rock */}
      <mesh castShadow receiveShadow position={[-1.85, 0.08, 0.1]} scale={[1.2, 0.8, 1]}>
        <dodecahedronGeometry args={[0.14, 0]} />
        <meshStandardMaterial color="#9a958c" roughness={0.9} flatShading />
      </mesh>

      <instancedMesh ref={tufts} args={[undefined, undefined, 46]} castShadow>
        <coneGeometry args={[0.035, 0.16, 4]} />
        <meshStandardMaterial color="#5ea552" roughness={1} flatShading />
      </instancedMesh>
      <instancedMesh ref={flowers} args={[undefined, undefined, 14]}>
        <icosahedronGeometry args={[0.035, 0]} />
        <meshStandardMaterial roughness={0.8} flatShading />
      </instancedMesh>
    </group>
  )
}

/* -------------------------------------------------------------------------- */
/*                                    Bench                                   */
/* -------------------------------------------------------------------------- */

export function Bench() {
  const wood = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#b47c4b", roughness: 0.8 }),
    []
  )
  const iron = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#2e3238",
        roughness: 0.5,
        metalness: 0.6,
      }),
    []
  )
  const slatY = BENCH.seatTop - 0.02

  return (
    <group position={[BENCH.x, 0, BENCH.z]}>
      {[-0.14, 0, 0.14].map((z) => (
        <mesh key={z} castShadow receiveShadow material={wood} position={[0, slatY, z]}>
          <boxGeometry args={[1.35, 0.04, 0.12]} />
        </mesh>
      ))}
      {[0.62, 0.78].map((y) => (
        <mesh
          key={y}
          castShadow
          receiveShadow
          material={wood}
          position={[0, y, -0.215 - (y - 0.6) * 0.15]}
          rotation={[-0.15, 0, 0]}
        >
          <boxGeometry args={[1.35, 0.1, 0.03]} />
        </mesh>
      ))}
      {[-0.58, 0.58].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh castShadow material={iron} position={[0, slatY / 2, 0.17]}>
            <boxGeometry args={[0.045, slatY, 0.045]} />
          </mesh>
          <mesh
            castShadow
            material={iron}
            position={[0, 0.43, -0.22]}
            rotation={[-0.12, 0, 0]}
          >
            <boxGeometry args={[0.045, 0.88, 0.045]} />
          </mesh>
          <mesh castShadow material={iron} position={[0, 0.62, -0.01]}>
            <boxGeometry args={[0.05, 0.035, 0.42]} />
          </mesh>
          <mesh material={iron} position={[0, slatY - 0.04, -0.02]}>
            <boxGeometry args={[0.04, 0.035, 0.42]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/* -------------------------------------------------------------------------- */
/*                                  Lamppost                                  */
/* -------------------------------------------------------------------------- */

export function Lamppost({
  envRef,
  glow,
  onToggle,
}: {
  envRef: RefObject<SceneEnv>
  glow: THREE.Texture
  onToggle: () => void
}) {
  const spot = useRef<THREE.SpotLight>(null)
  const fill = useRef<THREE.PointLight>(null)
  const glass = useRef<THREE.MeshStandardMaterial>(null)
  const bulb = useRef<THREE.MeshBasicMaterial>(null)
  const halo = useRef<THREE.SpriteMaterial>(null)
  const beam = useRef<THREE.MeshBasicMaterial>(null)
  const target = useMemo(() => new THREE.Object3D(), [])
  const beamFade = useMemo(() => createBeamTexture(), [])
  useEffect(() => () => beamFade.dispose(), [beamFade])

  useFrame(() => {
    const l = envRef.current.lamp
    const night = envRef.current.night
    if (spot.current) {
      spot.current.intensity = l * (5 + night * 13)
      spot.current.visible = l > 0.01
    }
    if (fill.current) {
      fill.current.intensity = l * (0.8 + night * 1.6)
      fill.current.visible = l > 0.01
    }
    if (glass.current) {
      // when lit, the warm glow should dominate over the (cool) scene lighting
      glass.current.emissiveIntensity = 0.05 + l * (0.9 + night * 0.6)
      glass.current.color.lerpColors(GLASS_OFF, GLASS_LIT, l * (0.4 + night * 0.6))
    }
    if (bulb.current) bulb.current.opacity = l
    if (halo.current) halo.current.opacity = l * (0.6 + night * 0.3)
    if (beam.current) beam.current.opacity = l * (0.03 + night * 0.12)
  })

  const iron = "#2a2e35"

  return (
    <group
      position={[LAMP.x, 0, LAMP.z]}
      onClick={(event) => {
        event.stopPropagation()
        onToggle()
      }}
      {...hoverHandlers}
    >
      <mesh castShadow position={[0, 0.07, 0]}>
        <cylinderGeometry args={[0.11, 0.15, 0.14, 16]} />
        <meshStandardMaterial color={iron} roughness={0.5} metalness={0.6} />
      </mesh>
      <mesh castShadow position={[0, 1.1, 0]}>
        <cylinderGeometry args={[0.035, 0.05, 2.0, 16]} />
        <meshStandardMaterial color={iron} roughness={0.5} metalness={0.6} />
      </mesh>
      {[0.35, 2.06].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <torusGeometry args={[0.055, 0.018, 8, 20]} />
          <meshStandardMaterial color={iron} roughness={0.5} metalness={0.6} />
        </mesh>
      ))}
      {/* lantern: frame, glowing glass, bulb, cap */}
      <mesh position={[0, 2.12, 0]}>
        <cylinderGeometry args={[0.09, 0.07, 0.05, 6]} />
        <meshStandardMaterial color={iron} roughness={0.5} metalness={0.6} />
      </mesh>
      <mesh position={[0, 2.27, 0]}>
        <cylinderGeometry args={[0.13, 0.09, 0.25, 6]} />
        <meshStandardMaterial
          ref={glass}
          color="#ffe2a8"
          emissive="#ffae3d"
          emissiveIntensity={0.05}
          roughness={0.7}
          envMapIntensity={0.2}
          transparent
          opacity={0.85}
        />
      </mesh>
      <mesh position={[0, 2.27, 0]}>
        <sphereGeometry args={[0.05, 16, 12]} />
        <meshBasicMaterial
          ref={bulb}
          color="#ffe9b0"
          transparent
          opacity={0}
          toneMapped={false}
        />
      </mesh>
      <mesh castShadow position={[0, 2.47, 0]}>
        <coneGeometry args={[0.2, 0.16, 6]} />
        <meshStandardMaterial color={iron} roughness={0.5} metalness={0.6} />
      </mesh>
      <mesh position={[0, 2.58, 0]}>
        <sphereGeometry args={[0.03, 12, 8]} />
        <meshStandardMaterial color={iron} roughness={0.5} metalness={0.6} />
      </mesh>

      {/* light: a soft downward spot makes the pool on the ground and lights the scene */}
      <primitive object={target} position={[0.35, 0, 0.35]} />
      <spotLight
        ref={spot}
        target={target}
        position={[0, 2.18, 0]}
        color="#ffc47a"
        angle={0.62}
        penumbra={1}
        distance={7}
        decay={1.4}
        intensity={0}
        castShadow
        shadow-mapSize={[512, 512]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.02}
      />
      <pointLight
        ref={fill}
        position={[0, 2.27, 0.15]}
        color="#ffcf8a"
        distance={1.8}
        decay={2}
        intensity={0}
      />

      {/* halo around the lantern + a faint light cone (mostly visible at night) */}
      <sprite position={[0, 2.27, 0]} scale={[1.7, 1.7, 1]}>
        <spriteMaterial
          ref={halo}
          map={glow}
          color="#ffcb80"
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <mesh position={[0, 1.15, 0]}>
        <coneGeometry args={[0.62, 2.1, 40, 1, true]} />
        <meshBasicMaterial
          ref={beam}
          color="#ffd08a"
          alphaMap={beamFade}
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  )
}

const GLASS_OFF = new THREE.Color("#ffe2a8")
const GLASS_LIT = new THREE.Color("#4a2c0c")

/** Vertical fade for the light cone: bright at the lantern, gone at the ground. */
function createBeamTexture() {
  const canvas = document.createElement("canvas")
  canvas.width = 4
  canvas.height = 128
  const ctx = canvas.getContext("2d")
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 128)
    g.addColorStop(0, "#ffffff")
    g.addColorStop(0.5, "#5a5a5a")
    g.addColorStop(1, "#000000")
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 4, 128)
  }
  return new THREE.CanvasTexture(canvas)
}

/* -------------------------------------------------------------------------- */
/*                                    Tree                                    */
/* -------------------------------------------------------------------------- */

/** Soft, puffy canopy: overlapping smooth blobs in gentle greens. */
const FOLIAGE: { pos: [number, number, number]; r: number; color: string }[] = [
  { pos: [0, 0.42, 0], r: 0.5, color: "#7cc47a" },
  { pos: [0.36, 0.22, 0.08], r: 0.4, color: "#6fbb6f" },
  { pos: [-0.36, 0.24, -0.02], r: 0.4, color: "#83cb80" },
  { pos: [0.1, 0.2, 0.36], r: 0.36, color: "#78c276" },
  { pos: [-0.12, 0.22, -0.34], r: 0.36, color: "#6db56c" },
  { pos: [0.2, 0.72, 0.05], r: 0.33, color: "#8ed38a" },
  { pos: [-0.2, 0.7, 0.02], r: 0.32, color: "#86ce83" },
  { pos: [0.02, 0.92, -0.04], r: 0.26, color: "#97d993" },
  { pos: [0.26, 0.05, -0.22], r: 0.28, color: "#66ad66" },
  { pos: [-0.28, 0.02, 0.2], r: 0.27, color: "#6fb56e" },
]

const LEAF_COUNT = 10
const leafDummy = new THREE.Object3D()

type Leaf = { pos: THREE.Vector3; vel: THREE.Vector3; spin: number; life: number }

function createLeaves(): Leaf[] {
  return Array.from({ length: LEAF_COUNT }, () => ({
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    spin: 0,
    life: 0,
  }))
}

export function Tree({ envRef }: { envRef: RefObject<SceneEnv> }) {
  const crown = useRef<THREE.Group>(null)
  const leaves = useRef<THREE.InstancedMesh>(null)
  const shake = useRef(0)
  const leafRef = useRef<Leaf[] | null>(null)

  const drop = () => {
    shake.current = 1
    for (const leaf of (leafRef.current ??= createLeaves())) {
      leaf.pos.set(
        (Math.random() - 0.5) * 1.1,
        1.0 + Math.random() * 0.6,
        (Math.random() - 0.5) * 0.9
      )
      leaf.vel.set(
        (Math.random() - 0.5) * 0.3,
        -0.25 - Math.random() * 0.2,
        (Math.random() - 0.2) * 0.3
      )
      leaf.spin = Math.random() * Math.PI
      leaf.life = 2.4 + Math.random()
    }
  }

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 1 / 20)
    const t = state.clock.elapsedTime
    shake.current = Math.max(0, shake.current - dt * 1.4)
    if (crown.current) {
      const breeze = envRef.current.reducedMotion ? 0 : Math.sin(t * 0.8) * 0.02
      crown.current.rotation.z = breeze + Math.sin(t * 28) * 0.06 * shake.current
      crown.current.rotation.x = Math.cos(t * 23) * 0.04 * shake.current
    }
    const mesh = leaves.current
    const leafState = leafRef.current
    if (!mesh || !leafState) return
    for (let i = 0; i < LEAF_COUNT; i++) {
      const leaf = leafState[i]
      if (leaf.life > 0) {
        leaf.life -= dt
        leaf.pos.addScaledVector(leaf.vel, dt)
        leaf.pos.x += Math.sin(t * 3 + i) * 0.004
        if (leaf.pos.y < 0.02) {
          leaf.pos.y = 0.02
          leaf.vel.set(0, 0, 0)
        }
        leaf.spin += dt * 3
      }
      const size = leaf.life > 0 ? Math.min(1, leaf.life) : 0
      leafDummy.position.copy(leaf.pos)
      leafDummy.rotation.set(leaf.spin, leaf.spin * 0.7, 0)
      leafDummy.scale.setScalar(size)
      leafDummy.updateMatrix()
      mesh.setMatrixAt(i, leafDummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <group
      position={[TREE.x, 0, TREE.z]}
      onClick={(event) => {
        event.stopPropagation()
        drop()
      }}
      {...hoverHandlers}
    >
      <mesh castShadow position={[0, 0.55, 0]}>
        <cylinderGeometry args={[0.075, 0.13, 1.1, 20]} />
        <meshStandardMaterial color="#8a5c3e" roughness={0.9} />
      </mesh>
      <mesh castShadow position={[0, 0.03, 0]} scale={[1, 0.35, 1]}>
        <sphereGeometry args={[0.16, 20, 12]} />
        <meshStandardMaterial color="#8a5c3e" roughness={0.9} />
      </mesh>
      <mesh castShadow position={[0.14, 0.86, 0]} rotation={[0, 0, -0.7]}>
        <capsuleGeometry args={[0.035, 0.36, 6, 12]} />
        <meshStandardMaterial color="#8a5c3e" roughness={0.9} />
      </mesh>
      <group ref={crown} position={[0, 1.2, 0]}>
        {FOLIAGE.map(({ pos, r, color }, i) => (
          <mesh key={i} castShadow receiveShadow position={pos}>
            <sphereGeometry args={[r, 32, 24]} />
            <meshPhysicalMaterial
              color={color}
              roughness={0.85}
              sheen={0.8}
              sheenColor="#d8ffcf"
              sheenRoughness={0.6}
            />
          </mesh>
        ))}
      </group>
      <instancedMesh
        ref={leaves}
        args={[undefined, undefined, LEAF_COUNT]}
        frustumCulled={false}
      >
        <circleGeometry args={[0.035, 12]} />
        <meshStandardMaterial color="#7cc47a" side={THREE.DoubleSide} roughness={0.9} />
      </instancedMesh>
    </group>
  )
}

/* -------------------------------------------------------------------------- */
/*                                  Fireflies                                 */
/* -------------------------------------------------------------------------- */

const FIREFLY_COUNT = 22

export function Fireflies({
  envRef,
  glow,
}: {
  envRef: RefObject<SceneEnv>
  glow: THREE.Texture
}) {
  const points = useRef<THREE.Points>(null)
  const material = useRef<THREE.PointsMaterial>(null)

  const { geometry, seeds } = useMemo(() => {
    const rand = seeded(42)
    const positions = new Float32Array(FIREFLY_COUNT * 3)
    const seedList = Array.from({ length: FIREFLY_COUNT }, () => {
      const angle = rand() * Math.PI * 2
      const radius = 0.4 + rand() * (ISLAND_RADIUS - 0.5)
      return {
        x: Math.cos(angle) * radius,
        y: 0.25 + rand() * 1.6,
        z: Math.sin(angle) * radius,
        phase: rand() * Math.PI * 2,
        speed: 0.4 + rand() * 0.6,
      }
    })
    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3))
    return { geometry: geo, seeds: seedList }
  }, [])

  useFrame((state) => {
    const n = envRef.current.night
    if (points.current) points.current.visible = n > 0.02
    if (material.current) material.current.opacity = n * 0.9
    if (n <= 0.02) return
    const t = envRef.current.reducedMotion ? 0 : state.clock.elapsedTime
    const attr = geometry.getAttribute("position") as THREE.BufferAttribute
    seeds.forEach((s, i) => {
      attr.setXYZ(
        i,
        s.x + Math.sin(t * s.speed + s.phase) * 0.25,
        s.y + Math.sin(t * s.speed * 1.7 + s.phase) * 0.15,
        s.z + Math.cos(t * s.speed * 0.8 + s.phase) * 0.25
      )
    })
    attr.needsUpdate = true
  })

  return (
    <points ref={points} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        ref={material}
        map={glow}
        color="#ffe48a"
        size={0.09}
        sizeAttenuation
        transparent
        opacity={0}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}
