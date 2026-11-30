"use client"

import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"

import { Character } from "./character"
import { SkillClouds } from "./clouds"
import { Flora } from "./flora"
import { ISLAND_RADIUS, type SceneEnv } from "./layout"
import { Bench, Fireflies, Island, Lamppost, Tree } from "./props"
import type { Speech } from "./speech-bubble"
import { createGlowTexture } from "./textures"

export type HeroSceneProps = {
  skills: string[]
  envRef: RefObject<SceneEnv>
  bubbleRef: RefObject<HTMLDivElement | null>
  speechRef: RefObject<Speech | null>
  night: boolean
  active: boolean
  name: string
}

export default function HeroScene({ night, active, ...world }: HeroSceneProps) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 1.75]}
      frameloop={active ? "always" : "never"}
      camera={{ fov: 30, near: 0.1, far: 60, position: [0, 3, 10] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      className="!touch-pan-y"
    >
      <World {...world} night={night} />
    </Canvas>
  )
}

function World({
  envRef,
  bubbleRef,
  speechRef,
  night,
  name,
  skills,
}: Omit<HeroSceneProps, "active">) {
  // The lamp follows the theme unless the visitor clicked it; an override only
  // applies to the theme it was made in, so switching themes resets it.
  const [lampOverride, setLampOverride] = useState<{
    night: boolean
    on: boolean
  } | null>(null)
  const lampOn = lampOverride?.night === night ? lampOverride.on : night
  const glow = useMemo(() => createGlowTexture(), [])
  useEffect(() => () => glow.dispose(), [glow])

  return (
    <>
      <Atmosphere envRef={envRef} night={night} lampOn={lampOn} />
      <CameraRig envRef={envRef} />
      <Island />
      <Bench />
      <Lamppost
        envRef={envRef}
        glow={glow}
        onToggle={() => setLampOverride({ night, on: !lampOn })}
      />
      <Tree envRef={envRef} />
      <Fireflies envRef={envRef} glow={glow} />
      <Flora envRef={envRef} glow={glow} />
      <SkillClouds skills={skills} envRef={envRef} />
      <Suspense fallback={null}>
        <Character
          envRef={envRef}
          bubbleRef={bubbleRef}
          speechRef={speechRef}
          name={name}
        />
      </Suspense>
    </>
  )
}

/* -------------------------------------------------------------------------- */
/*                             Lighting / day-night                           */
/* -------------------------------------------------------------------------- */

const DAY = {
  sky: new THREE.Color("#dff1ff"),
  ground: new THREE.Color("#7d9a62"),
  sun: new THREE.Color("#fff0d6"),
  sunPos: new THREE.Vector3(3.5, 6, 3),
}
const NIGHT = {
  sky: new THREE.Color("#3b4f86"),
  ground: new THREE.Color("#141c1e"),
  sun: new THREE.Color("#a9bdff"),
  sunPos: new THREE.Vector3(-3, 5.5, 2.5),
}

function Atmosphere({
  envRef,
  night,
  lampOn,
}: {
  envRef: RefObject<SceneEnv>
  night: boolean
  lampOn: boolean
}) {
  const hemi = useRef<THREE.HemisphereLight>(null)
  const sun = useRef<THREE.DirectionalLight>(null)
  const flicker = useRef(0)
  const wasOn = useRef(lampOn)
  const studio = useRef<THREE.Texture | null>(null)

  useEffect(() => () => studio.current?.dispose(), [])

  useEffect(() => {
    if (lampOn && !wasOn.current) flicker.current = 0.6
    wasOn.current = lampOn
  }, [lampOn])

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 1 / 20)

    // Soft studio reflections (the smooth "3D render" look), built once.
    if (!studio.current) {
      const pmrem = new THREE.PMREMGenerator(state.gl)
      const room = new RoomEnvironment()
      studio.current = pmrem.fromScene(room, 0.04).texture
      room.dispose()
      pmrem.dispose()
      state.scene.environment = studio.current
    }

    envRef.current.night = THREE.MathUtils.damp(
      envRef.current.night,
      night ? 1 : 0,
      2.2,
      dt
    )

    let lampTarget = lampOn ? 1 : 0
    if (flicker.current > 0) {
      flicker.current -= dt
      lampTarget = Math.random() > 0.45 ? 1 : 0.15
      envRef.current.lamp = lampTarget
    } else {
      envRef.current.lamp = THREE.MathUtils.damp(envRef.current.lamp, lampTarget, 6, dt)
    }

    const n = envRef.current.night
    state.scene.environmentIntensity = THREE.MathUtils.lerp(0.35, 0.08, n)
    if (hemi.current) {
      hemi.current.intensity = THREE.MathUtils.lerp(0.75, 0.18, n)
      hemi.current.color.lerpColors(DAY.sky, NIGHT.sky, n)
      hemi.current.groundColor.lerpColors(DAY.ground, NIGHT.ground, n)
    }
    if (sun.current) {
      sun.current.intensity = THREE.MathUtils.lerp(2.1, 0.4, n)
      sun.current.color.lerpColors(DAY.sun, NIGHT.sun, n)
      sun.current.position.lerpVectors(DAY.sunPos, NIGHT.sunPos, n)
    }
  })

  const r = ISLAND_RADIUS + 0.5
  return (
    <>
      <hemisphereLight ref={hemi} intensity={1.6} />
      <directionalLight
        ref={sun}
        castShadow
        intensity={2.6}
        position={DAY.sunPos.toArray()}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={4}
        shadow-camera-left={-r}
        shadow-camera-right={r}
        shadow-camera-top={r}
        shadow-camera-bottom={-r}
        shadow-camera-near={0.5}
        shadow-camera-far={20}
      />
    </>
  )
}

/* -------------------------------------------------------------------------- */
/*                                   Camera                                   */
/* -------------------------------------------------------------------------- */

const LOOK_AT = new THREE.Vector3(0, 1.55, -0.2)
const VIEW_DIR = new THREE.Vector3(0, 0.3, 1).normalize()
/** Width (metres) that must stay in frame: the island plus a little air. */
const FIT_WIDTH = ISLAND_RADIUS * 2 + 0.2

const cameraGoal = new THREE.Vector3()

function CameraRig({ envRef }: { envRef: RefObject<SceneEnv> }) {
  const placed = useRef(false)

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 1 / 20)
    const env = envRef.current
    const camera = state.camera as THREE.PerspectiveCamera
    const aspect = state.size.width / Math.max(state.size.height, 1)
    const halfFov = THREE.MathUtils.degToRad(camera.fov / 2)
    const distance = THREE.MathUtils.clamp(
      FIT_WIDTH / (2 * Math.tan(halfFov) * aspect),
      7.5,
      16
    )

    const px = env.reducedMotion ? 0 : THREE.MathUtils.clamp(env.pointer.x, -1.5, 1.5)
    const py = env.reducedMotion ? 0 : THREE.MathUtils.clamp(env.pointer.y, -1.5, 1.5)
    const goal = cameraGoal.copy(LOOK_AT).addScaledVector(VIEW_DIR, distance)
    goal.x += px * 0.35
    goal.y += py * 0.2

    if (!placed.current) {
      placed.current = true
      camera.position.copy(goal)
    }
    camera.position.x = THREE.MathUtils.damp(camera.position.x, goal.x, 3, dt)
    camera.position.y = THREE.MathUtils.damp(camera.position.y, goal.y, 3, dt)
    camera.position.z = THREE.MathUtils.damp(camera.position.z, goal.z, 3, dt)
    camera.lookAt(LOOK_AT)
  })

  return null
}
