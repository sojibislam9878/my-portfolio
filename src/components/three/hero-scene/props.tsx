"use client"

import { useLayoutEffect, useMemo, useRef, type RefObject } from "react"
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
  const light = useRef<THREE.PointLight>(null)
  const glass = useRef<THREE.MeshStandardMaterial>(null)
  const halo = useRef<THREE.SpriteMaterial>(null)
  const pool = useRef<THREE.MeshBasicMaterial>(null)

  useFrame(() => {
    const l = envRef.current.lamp
    if (light.current) {
      light.current.intensity = l * 9
      light.current.visible = l > 0.01
    }
    if (glass.current) glass.current.emissiveIntensity = 0.15 + l * 2.6
    if (halo.current) halo.current.opacity = l * (0.55 + envRef.current.night * 0.35)
    if (pool.current) pool.current.opacity = l * (0.18 + envRef.current.night * 0.32)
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
        <cylinderGeometry args={[0.11, 0.15, 0.14, 8]} />
        <meshStandardMaterial color={iron} roughness={0.5} metalness={0.6} />
      </mesh>
      <mesh castShadow position={[0, 1.1, 0]}>
        <cylinderGeometry args={[0.035, 0.05, 2.0, 10]} />
        <meshStandardMaterial color={iron} roughness={0.5} metalness={0.6} />
      </mesh>
      {[0.35, 2.06].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <torusGeometry args={[0.055, 0.018, 6, 14]} />
          <meshStandardMaterial color={iron} roughness={0.5} metalness={0.6} />
        </mesh>
      ))}
      {/* lantern */}
      <mesh position={[0, 2.12, 0]}>
        <cylinderGeometry args={[0.09, 0.07, 0.05, 6]} />
        <meshStandardMaterial color={iron} roughness={0.5} metalness={0.6} />
      </mesh>
      <mesh position={[0, 2.27, 0]}>
        <cylinderGeometry args={[0.13, 0.09, 0.25, 6]} />
        <meshStandardMaterial
          ref={glass}
          color="#fff1d0"
          emissive="#ffb54d"
          emissiveIntensity={0.15}
          roughness={0.2}
          transparent
          opacity={0.92}
        />
      </mesh>
      <mesh castShadow position={[0, 2.47, 0]}>
        <coneGeometry args={[0.2, 0.16, 6]} />
        <meshStandardMaterial color={iron} roughness={0.5} metalness={0.6} />
      </mesh>
      <mesh position={[0, 2.58, 0]}>
        <sphereGeometry args={[0.03, 8, 6]} />
        <meshStandardMaterial color={iron} roughness={0.5} metalness={0.6} />
      </mesh>

      <pointLight
        ref={light}
        position={[0, 2.2, 0.05]}
        color="#ffbe6b"
        distance={6}
        decay={1.6}
        intensity={0}
      />
      <sprite position={[0, 2.27, 0]} scale={[1.3, 1.3, 1]}>
        <spriteMaterial
          ref={halo}
          map={glow}
          color="#ffc778"
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <mesh position={[0.25, 0.015, 0.25]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.6, 2.6]} />
        <meshBasicMaterial
          ref={pool}
          map={glow}
          color="#ffb85c"
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  )
}

/* -------------------------------------------------------------------------- */
/*                                    Tree                                    */
/* -------------------------------------------------------------------------- */

const FOLIAGE: { pos: [number, number, number]; r: number; color: string }[] = [
  { pos: [0, 0.35, 0], r: 0.58, color: "#5aa857" },
  { pos: [0.38, 0.08, 0.12], r: 0.45, color: "#4e9a4d" },
  { pos: [-0.36, 0.12, -0.05], r: 0.44, color: "#63b35d" },
  { pos: [0.05, 0.75, -0.02], r: 0.4, color: "#6cbd63" },
  { pos: [-0.05, 0.05, 0.35], r: 0.36, color: "#57a454" },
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
        <cylinderGeometry args={[0.08, 0.14, 1.1, 7]} />
        <meshStandardMaterial color="#7a5236" roughness={1} flatShading />
      </mesh>
      <mesh castShadow position={[0.15, 0.85, 0]} rotation={[0, 0, -0.7]}>
        <cylinderGeometry args={[0.03, 0.05, 0.45, 6]} />
        <meshStandardMaterial color="#7a5236" roughness={1} flatShading />
      </mesh>
      <group ref={crown} position={[0, 1.2, 0]}>
        {FOLIAGE.map(({ pos, r, color }, i) => (
          <mesh key={i} castShadow receiveShadow position={pos}>
            <icosahedronGeometry args={[r, 0]} />
            <meshStandardMaterial color={color} roughness={0.9} flatShading />
          </mesh>
        ))}
      </group>
      <instancedMesh
        ref={leaves}
        args={[undefined, undefined, LEAF_COUNT]}
        frustumCulled={false}
      >
        <planeGeometry args={[0.07, 0.05]} />
        <meshStandardMaterial color="#6cbd63" side={THREE.DoubleSide} roughness={0.9} />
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
