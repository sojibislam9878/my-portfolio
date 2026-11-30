"use client"

import { useEffect, useMemo, useRef, type RefObject } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import type { SceneEnv } from "./layout"

/** Where the skill clouds float: all up in the sky around the island. */
const SPOTS: [number, number, number][] = [
  [-0.95, 3.15, -0.5],
  [1.2, 2.9, -0.7],
  [0.25, 3.7, -1.4],
]

type Puff = [number, number, number, number] // x, y, z, radius

/** Each cloud has its own silhouette, size and tilt so none look alike. */
const SHAPES: {
  puffs: Puff[]
  scale: number
  tilt: number
  spin: number
  label: [number, number]
}[] = [
  {
    // long, low and flat
    scale: 1,
    tilt: 0.04,
    spin: 0.15,
    label: [0, -0.01],
    puffs: [
      [0, 0.02, 0, 0.3],
      [-0.33, -0.04, 0.02, 0.25],
      [0.34, -0.02, 0, 0.27],
      [-0.62, -0.1, 0, 0.18],
      [0.64, -0.09, 0, 0.19],
      [-0.14, 0.17, -0.04, 0.22],
      [0.2, 0.15, -0.02, 0.2],
      [0, -0.12, 0.08, 0.22],
    ],
  },
  {
    // shorter and puffier, one big bump on the left
    scale: 0.95,
    tilt: -0.03,
    spin: -0.2,
    label: [0.02, 0],
    puffs: [
      [0.06, 0, 0, 0.29],
      [-0.26, 0.08, -0.02, 0.27],
      [0.36, -0.04, 0.01, 0.24],
      [-0.52, -0.08, 0.01, 0.19],
      [0.58, -0.1, 0, 0.16],
      [0.18, 0.15, -0.04, 0.2],
      [-0.06, -0.12, 0.08, 0.22],
    ],
  },
  {
    // long and stretched, two humps on top
    scale: 1.02,
    tilt: 0.02,
    spin: 0.3,
    label: [0, -0.02],
    puffs: [
      [0, -0.02, 0, 0.27],
      [-0.3, 0.02, 0.01, 0.26],
      [0.32, 0.01, 0, 0.26],
      [-0.6, -0.08, 0, 0.19],
      [0.62, -0.08, 0, 0.19],
      [-0.2, 0.18, -0.04, 0.2],
      [0.24, 0.17, -0.04, 0.2],
      [0, -0.12, 0.07, 0.2],
    ],
  },
]

const DAY = new THREE.Color("#ffffff")
const NIGHT = new THREE.Color("#8d9ab8")

/** Skill name rendered to a texture, shown on a camera-facing sprite. */
function createLabel(text: string) {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.font = "700 64px Geist, system-ui, sans-serif"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = "#334155"
    ctx.fillText(text, 256, 68, 480)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function SkillCloud({
  skill,
  position,
  index,
  envRef,
}: {
  skill: string
  position: [number, number, number]
  index: number
  envRef: RefObject<SceneEnv>
}) {
  const group = useRef<THREE.Group>(null)
  const shape = SHAPES[index % SHAPES.length]
  const material = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: DAY,
        roughness: 0.9,
        sheen: 1,
        sheenColor: new THREE.Color("#ffffff"),
        sheenRoughness: 0.5,
      }),
    []
  )
  const label = useMemo(() => createLabel(skill), [skill])
  const geometry = useMemo(() => new THREE.SphereGeometry(1, 32, 20), [])
  useEffect(
    () => () => {
      material.dispose()
      label.dispose()
      geometry.dispose()
    },
    [material, label, geometry]
  )

  useFrame((state) => {
    const env = envRef.current
    material.color.lerpColors(DAY, NIGHT, env.night)
    material.emissive.copy(material.color).multiplyScalar(0.12 + env.night * 0.15)
    if (!group.current) return
    const t = env.reducedMotion ? 0 : state.clock.elapsedTime
    group.current.position.set(
      position[0] + Math.sin(t * 0.25 + index * 2) * 0.12,
      position[1] + Math.sin(t * 0.6 + index) * 0.06,
      position[2]
    )
  })

  return (
    <group ref={group} position={position} scale={shape.scale}>
      <group rotation={[0, shape.spin, shape.tilt]}>
        {shape.puffs.map(([x, y, z, r], i) => (
          <mesh
            key={i}
            geometry={geometry}
            material={material}
            position={[x, y, z]}
            scale={r}
          />
        ))}
      </group>
      <sprite
        position={[shape.label[0], shape.label[1], 0.45]}
        scale={[1.25, 0.31, 1]}
        renderOrder={5}
      >
        <spriteMaterial map={label} transparent depthWrite={false} />
      </sprite>
    </group>
  )
}

/** Skills drifting above the island as soft 3D clouds. */
export function SkillClouds({
  skills,
  envRef,
}: {
  skills: string[]
  envRef: RefObject<SceneEnv>
}) {
  return (
    <>
      {skills.slice(0, SPOTS.length).map((skill, i) => (
        <SkillCloud
          key={skill}
          skill={skill}
          position={SPOTS[i]}
          index={i}
          envRef={envRef}
        />
      ))}
    </>
  )
}
