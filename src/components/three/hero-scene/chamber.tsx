"use client"

import { useEffect, useMemo, useRef, type RefObject } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import type { SceneEnv } from "./layout"

/**
 * The "embryo chamber" in the About section: a glass capsule of glowing
 * liquid with neon rings, rising bubbles and umbilical cables. It assembles
 * itself as the avatar falls in (driven by env.fall).
 *
 * Local units match the avatar (metres); the avatar's hips sit at y = 0.
 */
export const CHAMBER_HEIGHT = 3.3

const R = 0.82 // glass radius
const BOTTOM = -1.3
const TOP = 1.4
const GLASS_H = TOP - BOTTOM
const BUBBLES = 36

const smooth = (x: number, a: number, b: number) => THREE.MathUtils.smoothstep(x, a, b)

export function Chamber({ envRef }: { envRef: RefObject<SceneEnv> }) {
  const root = useRef<THREE.Group>(null)
  const base = useRef<THREE.Group>(null)
  const glass = useRef<THREE.Group>(null)
  const liquid = useRef<THREE.Group>(null)
  const cap = useRef<THREE.Group>(null)
  const cables = useRef<THREE.Group>(null)
  const bubbles = useRef<THREE.InstancedMesh>(null)
  const light = useRef<THREE.PointLight>(null)

  const assets = useMemo(() => {
    const cableCurves = [
      [
        new THREE.Vector3(-0.22, TOP, -0.12),
        new THREE.Vector3(-0.32, 0.95, -0.35),
        new THREE.Vector3(-0.05, 0.42, -0.22),
      ],
      [
        new THREE.Vector3(0.24, TOP, -0.1),
        new THREE.Vector3(0.36, 0.85, -0.34),
        new THREE.Vector3(0.06, 0.3, -0.2),
      ],
      [
        new THREE.Vector3(0, TOP, -0.3),
        new THREE.Vector3(0.02, 1.1, -0.45),
        new THREE.Vector3(0, 0.6, -0.16),
      ],
    ].map(
      (pts) =>
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.022, 10, false)
    )

    const bubbleSeeds = Array.from({ length: BUBBLES }, (_, i) => ({
      a: (i * 2.399) % (Math.PI * 2),
      r: 0.15 + ((i * 0.37) % 1) * 0.55,
      speed: 0.25 + ((i * 0.61) % 1) * 0.45,
      offset: (i * 0.173) % 1,
      size: 0.012 + ((i * 0.29) % 1) * 0.03,
    }))

    return {
      cableCurves,
      bubbleSeeds,
      metal: new THREE.MeshStandardMaterial({
        color: "#8a93a6",
        metalness: 0.9,
        roughness: 0.28,
      }),
      neon: new THREE.MeshStandardMaterial({
        color: "#1ff3ff",
        emissive: "#1ff3ff",
        emissiveIntensity: 2.2,
        toneMapped: false,
      }),
      neonPink: new THREE.MeshStandardMaterial({
        color: "#ff36d6",
        emissive: "#ff36d6",
        emissiveIntensity: 1.6,
        toneMapped: false,
      }),
      glass: new THREE.MeshPhysicalMaterial({
        color: "#d7f7ff",
        transparent: true,
        opacity: 0.16,
        roughness: 0.04,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      liquid: new THREE.MeshStandardMaterial({
        color: "#29dcff",
        emissive: "#0aa8d6",
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      surface: new THREE.MeshBasicMaterial({
        color: "#9ff6ff",
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      }),
      cable: new THREE.MeshStandardMaterial({
        color: "#5b2a7a",
        emissive: "#d63cff",
        emissiveIntensity: 0.6,
        roughness: 0.4,
      }),
      bubble: new THREE.MeshBasicMaterial({
        color: "#d8fbff",
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      }),
    }
  }, [])

  const live = useRef(assets)
  useEffect(() => {
    live.current = assets
  }, [assets])
  useEffect(
    () => () => {
      assets.cableCurves.forEach((g) => g.dispose())
      ;[
        assets.metal,
        assets.neon,
        assets.neonPink,
        assets.glass,
        assets.liquid,
        assets.surface,
        assets.cable,
        assets.bubble,
      ].forEach((m) => m.dispose())
    },
    [assets]
  )

  const dummy = useMemo(() => new THREE.Object3D(), [])

  useFrame((state) => {
    const env = envRef.current
    const a = live.current
    const g = root.current
    if (!g) return
    const f = env.fall
    const t = env.reducedMotion ? 0 : state.clock.elapsedTime

    g.visible = f > 0.3
    if (!g.visible) return
    g.position.copy(env.pod.center)
    g.scale.setScalar(env.pod.scale)

    // Assembly: base rises -> glass grows -> he drops in -> cap closes -> liquid fills -> cables.
    const baseK = smooth(f, 0.3, 0.55)
    const glassK = smooth(f, 0.45, 0.75)
    // The cap closes as soon as his head is below the rim (he settles at ~0.9).
    const capK = smooth(f, 0.8, 0.9)
    const fillK = smooth(f, 0.84, 0.98)
    const cableK = smooth(f, 0.88, 1)

    if (base.current) {
      base.current.scale.set(baseK, Math.max(0.001, baseK), baseK)
      base.current.position.y = BOTTOM - (1 - baseK) * 0.6
    }
    if (glass.current) glass.current.scale.set(1, Math.max(0.001, glassK), 1)
    if (cap.current) {
      cap.current.position.y = TOP + (1 - capK) * 0.7
      cap.current.visible = capK > 0.001
    }
    if (liquid.current) liquid.current.scale.set(1, Math.max(0.001, fillK), 1)
    if (cables.current) {
      cables.current.visible = cableK > 0.01
      cables.current.scale.setScalar(Math.max(0.001, cableK))
      cables.current.position.y = TOP * (1 - cableK)
    }

    const pulse = 0.75 + 0.25 * Math.sin(t * 2.2)
    a.neon.emissiveIntensity = 1.6 + pulse
    a.cable.emissiveIntensity = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 3))
    a.liquid.opacity = 0.2 * fillK
    if (light.current) {
      light.current.intensity = 6 * fillK * pulse
      light.current.distance = 4 * env.pod.scale
    }

    // Bubbles rise through the filled liquid.
    const mesh = bubbles.current
    if (mesh) {
      const top = BOTTOM + 0.05 + (GLASS_H - 0.15) * fillK
      a.bubbleSeeds.forEach((s, i) => {
        const p = (s.offset + t * s.speed * 0.25) % 1
        const y = BOTTOM + 0.05 + p * (GLASS_H - 0.15)
        const visible = fillK > 0.05 && y < top
        dummy.position.set(
          Math.cos(s.a + t * 0.3) * s.r + Math.sin(t * 2 + i) * 0.02,
          y,
          Math.sin(s.a + t * 0.3) * s.r
        )
        dummy.scale.setScalar(visible ? s.size * (0.6 + p * 0.6) : 0)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
    }
  })

  const a = assets
  return (
    <group ref={root} visible={false}>
      {/* base platform with neon ring */}
      <group ref={base}>
        <mesh material={a.metal} position={[0, -0.14, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[R + 0.22, R + 0.32, 0.28, 48]} />
        </mesh>
        <mesh material={a.neon} position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[R + 0.08, 0.025, 12, 64]} />
        </mesh>
        <mesh material={a.metal} position={[0, -0.32, 0]}>
          <cylinderGeometry args={[R + 0.36, R + 0.4, 0.1, 48]} />
        </mesh>
      </group>

      {/* glass tube grows up from the base */}
      <group ref={glass} position={[0, BOTTOM, 0]}>
        <mesh material={a.glass} position={[0, GLASS_H / 2, 0]}>
          <cylinderGeometry args={[R, R, GLASS_H, 64, 1, true]} />
        </mesh>
        {[0.08, 0.93].map((k) => (
          <mesh
            key={k}
            material={a.metal}
            position={[0, GLASS_H * k, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <torusGeometry args={[R + 0.01, 0.018, 8, 64]} />
          </mesh>
        ))}
      </group>

      {/* glowing liquid fills from the bottom */}
      <group ref={liquid} position={[0, BOTTOM, 0]}>
        <mesh material={a.liquid} position={[0, (GLASS_H - 0.08) / 2, 0]}>
          <cylinderGeometry args={[R - 0.03, R - 0.03, GLASS_H - 0.08, 48, 1, false]} />
        </mesh>
      </group>

      {/* top cap drops into place */}
      <group ref={cap}>
        <mesh material={a.metal} position={[0, 0.12, 0]} castShadow>
          <cylinderGeometry args={[R + 0.18, R + 0.12, 0.24, 48]} />
        </mesh>
        <mesh material={a.neonPink} position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[R + 0.06, 0.022, 12, 64]} />
        </mesh>
        <mesh material={a.metal} position={[0, 0.3, 0]}>
          <sphereGeometry args={[R * 0.42, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        <mesh material={a.neon} position={[0, 0.3 + R * 0.42, 0]}>
          <sphereGeometry args={[0.05, 16, 12]} />
        </mesh>
      </group>

      {/* umbilical cables from the cap to the avatar */}
      <group ref={cables}>
        {a.cableCurves.map((geometry, i) => (
          <mesh key={i} geometry={geometry} material={a.cable} />
        ))}
      </group>

      <instancedMesh
        ref={bubbles}
        args={[undefined, undefined, BUBBLES]}
        material={a.bubble}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 10, 8]} />
      </instancedMesh>

      <pointLight
        ref={light}
        position={[0, 0.2, 0.6]}
        color="#5ff0ff"
        intensity={0}
        decay={2}
      />
    </group>
  )
}
