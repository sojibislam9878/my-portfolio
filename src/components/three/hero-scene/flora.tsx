"use client"

import { useEffect, useMemo, useRef, type RefObject } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import type { SceneEnv } from "./layout"

/** Neon palette: [daytime pastel, night glow]. */
const NEON = {
  cyan: ["#9fe8f0", "#22f0ff"],
  magenta: ["#f6a6d8", "#ff2fd0"],
  lime: ["#c8ef9a", "#8dff3a"],
  purple: ["#c9b4f5", "#a35bff"],
} as const
type Neon = keyof typeof NEON

/** A small cluster on the right, beside the tree (clear of the walking routes). */
const FLOWERS: { pos: [number, number]; color: Neon; size: number }[] = [
  { pos: [1.78, -0.58], color: "magenta", size: 1 },
  { pos: [1.62, -0.3], color: "cyan", size: 0.9 },
]

const MUSHROOMS: { pos: [number, number]; color: Neon; size: number }[] = [
  { pos: [1.27, -0.68], color: "purple", size: 1 },
]

type Glowing = {
  material: THREE.MeshStandardMaterial
  day: THREE.Color
  neon: THREE.Color
}

export function Flora({
  envRef,
  glow,
}: {
  envRef: RefObject<SceneEnv>
  glow: THREE.Texture
}) {
  const halos = useRef<(THREE.SpriteMaterial | null)[]>([])

  const assets = useMemo(() => {
    const glowing: Record<Neon, Glowing> = {} as Record<Neon, Glowing>
    for (const key of Object.keys(NEON) as Neon[]) {
      const day = new THREE.Color(NEON[key][0])
      const neon = new THREE.Color(NEON[key][1])
      glowing[key] = {
        day,
        neon,
        material: new THREE.MeshStandardMaterial({
          color: day,
          emissive: neon,
          emissiveIntensity: 0,
          roughness: 0.55,
        }),
      }
    }
    return {
      glowing,
      stem: new THREE.MeshStandardMaterial({ color: "#5fa65a", roughness: 0.8 }),
      mushroomStem: new THREE.MeshStandardMaterial({ color: "#f3ead8", roughness: 0.7 }),
      dot: new THREE.MeshStandardMaterial({
        color: "#ffffff",
        emissive: "#ffffff",
        emissiveIntensity: 0,
        roughness: 0.5,
      }),
      geo: {
        stem: new THREE.CylinderGeometry(0.008, 0.01, 0.2, 6),
        petal: new THREE.SphereGeometry(0.028, 12, 8),
        center: new THREE.SphereGeometry(0.022, 12, 8),
        leaf: new THREE.SphereGeometry(0.03, 8, 6),
        mStem: new THREE.CylinderGeometry(0.03, 0.04, 0.12, 12),
        cap: new THREE.SphereGeometry(0.085, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        dot: new THREE.SphereGeometry(0.011, 8, 6),
      },
    }
  }, [])

  useEffect(
    () => () => {
      Object.values(assets.glowing).forEach((g) => g.material.dispose())
      assets.stem.dispose()
      assets.mushroomStem.dispose()
      assets.dot.dispose()
      Object.values(assets.geo).forEach((g) => g.dispose())
    },
    [assets]
  )

  // Mutable handle for the frame loop (materials are animated every frame).
  const live = useRef(assets)
  useEffect(() => {
    live.current = assets
  }, [assets])

  useFrame((state) => {
    const a = live.current
    const env = envRef.current
    const n = env.night
    const t = env.reducedMotion ? 0 : state.clock.elapsedTime
    const pulse = 0.85 + 0.15 * Math.sin(t * 1.8)
    for (const g of Object.values(a.glowing)) {
      g.material.color.lerpColors(g.day, g.neon, n)
      g.material.emissiveIntensity = n * 0.75 * pulse
    }
    a.dot.emissiveIntensity = n * 0.35
    halos.current.forEach((h, i) => {
      if (h) h.opacity = n * (0.75 + 0.2 * Math.sin(t * 1.8 + i))
    })
  })

  const { glowing, geo } = assets
  let haloIndex = 0
  const halo = (color: Neon, y: number, size: number) => {
    const i = haloIndex++
    return (
      <sprite position={[0, y, 0]} scale={[size, size, 1]} renderOrder={2}>
        <spriteMaterial
          ref={(m) => {
            halos.current[i] = m
          }}
          map={glow}
          color={NEON[color][1]}
          transparent
          opacity={0}
          depthWrite={false}
          depthTest={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
    )
  }

  return (
    <group>
      {FLOWERS.map(({ pos, color, size }, i) => (
        <group
          key={`f${i}`}
          position={[pos[0], 0, pos[1]]}
          scale={size}
          rotation={[0, i * 1.3, 0]}
        >
          <mesh geometry={geo.stem} material={assets.stem} position={[0, 0.1, 0]} />
          <mesh
            geometry={geo.leaf}
            material={assets.stem}
            position={[0.03, 0.06, 0]}
            scale={[1.4, 0.4, 0.7]}
            rotation={[0, 0, 0.5]}
          />
          <group position={[0, 0.21, 0]} rotation={[0.35, 0, 0]}>
            {[0, 1, 2, 3, 4].map((p) => {
              const a = (p / 5) * Math.PI * 2
              return (
                <mesh
                  key={p}
                  geometry={geo.petal}
                  material={glowing[color].material}
                  position={[Math.cos(a) * 0.032, 0, Math.sin(a) * 0.032]}
                  scale={[1, 0.45, 1]}
                />
              )
            })}
            <mesh
              geometry={geo.center}
              material={assets.dot}
              position={[0, 0.008, 0]}
              scale={[1, 0.6, 1]}
            />
          </group>
          {halo(color, 0.21, 0.6)}
        </group>
      ))}

      {MUSHROOMS.map(({ pos, color, size }, i) => (
        <group
          key={`m${i}`}
          position={[pos[0], 0, pos[1]]}
          scale={size}
          rotation={[0, i * 0.9, 0.06 * (i % 2 ? 1 : -1)]}
        >
          <mesh
            geometry={geo.mStem}
            material={assets.mushroomStem}
            position={[0, 0.06, 0]}
          />
          <mesh
            geometry={geo.cap}
            material={glowing[color].material}
            position={[0, 0.11, 0]}
            scale={[1, 0.8, 1]}
          />
          {[
            [0.035, 0.165, 0.03],
            [-0.04, 0.16, 0.025],
            [0.0, 0.18, -0.035],
            [0.05, 0.145, -0.04],
          ].map((p, d) => (
            <mesh
              key={d}
              geometry={geo.dot}
              material={assets.dot}
              position={p as [number, number, number]}
            />
          ))}
          {halo(color, 0.14, 0.8)}
        </group>
      ))}
    </group>
  )
}
