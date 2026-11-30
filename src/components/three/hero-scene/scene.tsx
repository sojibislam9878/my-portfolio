"use client"

import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"

import { Chamber, CHAMBER_HEIGHT } from "./chamber"
import { Character } from "./character"
import { SkillClouds } from "./clouds"
import { Flora } from "./flora"
import { ISLAND_RADIUS, ISLAND_VIEW, type SceneEnv } from "./layout"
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

/** How far into the hero (fraction of its height) the visitor scrolls before he jumps. */
const FALL_START = 0.12

/** Fixed camera for the full-page 3D layer. */
const CAMERA_Z = 12
const FOV = 30

/**
 * One canvas fixed over the whole viewport. The island follows the hero box
 * and the chamber follows the About box, so the avatar can travel between
 * them as the page scrolls. Pointer events come from the page body, so the
 * layer itself never blocks clicks on the page.
 */
export default function HeroScene({ night, active, ...world }: HeroSceneProps) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 1.5]}
      frameloop={active ? "always" : "never"}
      camera={{ fov: FOV, near: 0.1, far: 80, position: [0, 0, CAMERA_Z] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      eventSource={typeof document !== "undefined" ? document.body : undefined}
      eventPrefix="client"
      style={{ pointerEvents: "none" }}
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
  const island = useRef<THREE.Group>(null)

  return (
    <>
      <StageRig envRef={envRef} island={island} />
      <group ref={island}>
        <Atmosphere envRef={envRef} night={night} lampOn={lampOn} />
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
      </group>
      <Chamber envRef={envRef} />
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
/*                Stage rig: page boxes -> world, scroll -> fall              */
/* -------------------------------------------------------------------------- */

const _center = new THREE.Vector3()
const _offset = new THREE.Vector3()
const _euler = new THREE.Euler()

function StageRig({
  envRef,
  island,
}: {
  envRef: RefObject<SceneEnv>
  island: RefObject<THREE.Group | null>
}) {
  const drift = useRef({ x: 0, y: 0 })

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 1 / 20)
    const env = envRef.current
    const { width: vw, height: vh } = state.size
    // World units per CSS pixel on the z = 0 plane.
    const k =
      (2 * CAMERA_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2))) / Math.max(vh, 1)
    const toWorld = (px: number, py: number) =>
      _center.set((px - vw / 2) * k, -(py - vh / 2) * k, 0)

    // Island: framed inside the hero box like the old hero camera did.
    const group = island.current
    const hero = env.dom.hero?.getBoundingClientRect()
    if (group && hero) {
      const s = Math.min(
        (hero.width * k) / ISLAND_VIEW.fitWidth,
        (hero.height * k) / ISLAND_VIEW.fitHeight
      )
      const px = env.reducedMotion ? 0 : THREE.MathUtils.clamp(env.pointer.x, -1.5, 1.5)
      const py = env.reducedMotion ? 0 : THREE.MathUtils.clamp(env.pointer.y, -1.5, 1.5)
      drift.current.x = THREE.MathUtils.damp(drift.current.x, px, 3, dt)
      drift.current.y = THREE.MathUtils.damp(drift.current.y, py, 3, dt)
      _euler.set(ISLAND_VIEW.pitch - drift.current.y * 0.03, drift.current.x * 0.05, 0)
      group.quaternion.setFromEuler(_euler)
      group.scale.setScalar(s)
      toWorld(hero.left + hero.width / 2, hero.top + hero.height / 2)
      _offset.copy(ISLAND_VIEW.lookAt).multiplyScalar(s).applyQuaternion(group.quaternion)
      group.position.copy(_center).sub(_offset)
      group.updateMatrixWorld(true)
      env.islandMatrix.copy(group.matrixWorld)
      env.islandScale = s
    }

    // Chamber: centred in the About chamber box.
    const pod = env.dom.pod?.getBoundingClientRect()
    if (pod) {
      env.pod.center.copy(toWorld(pod.left + pod.width / 2, pod.top + pod.height / 2))
      env.pod.scale = (Math.min(pod.height, pod.width * 1.6) * k) / CHAMBER_HEIGHT
      // Fall progress: he jumps once the visitor has scrolled a little into the
      // hero, and lands when the chamber box sits comfortably on screen.
      // Both are "pixels of scrolling left" until that point (0 = reached).
      const startScroll = hero ? hero.top + FALL_START * hero.height : 0
      const endScroll = pod.top - vh * 0.3
      const span = endScroll - startScroll
      const target = span > 1 ? THREE.MathUtils.clamp(-startScroll / span, 0, 1) : 1
      env.fall =
        Math.abs(target - env.fall) < 0.002
          ? target
          : THREE.MathUtils.damp(env.fall, target, 8, dt)
    } else {
      env.fall = 0
    }
    env.arrived = env.fall > 0.97
  }, -1)

  return null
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
  const sunTarget = useMemo(() => new THREE.Object3D(), [])
  const flicker = useRef(0)
  const wasOn = useRef(lampOn)
  const studio = useRef<THREE.Texture | null>(null)
  const shadowScale = useRef(0)

  useEffect(() => () => studio.current?.dispose(), [])

  useEffect(() => {
    if (lampOn && !wasOn.current) flicker.current = 0.6
    wasOn.current = lampOn
  }, [lampOn])

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 1 / 20)
    const env = envRef.current

    // Soft studio reflections (the smooth "3D render" look), built once.
    if (!studio.current) {
      const pmrem = new THREE.PMREMGenerator(state.gl)
      const room = new RoomEnvironment()
      studio.current = pmrem.fromScene(room, 0.04).texture
      room.dispose()
      pmrem.dispose()
      state.scene.environment = studio.current
    }

    env.night = THREE.MathUtils.damp(env.night, night ? 1 : 0, 2.2, dt)

    let lampTarget = lampOn ? 1 : 0
    if (flicker.current > 0) {
      flicker.current -= dt
      lampTarget = Math.random() > 0.45 ? 1 : 0.15
      env.lamp = lampTarget
    } else {
      env.lamp = THREE.MathUtils.damp(env.lamp, lampTarget, 6, dt)
    }

    const n = env.night
    state.scene.environmentIntensity = THREE.MathUtils.lerp(0.35, 0.08, n)
    if (hemi.current) {
      hemi.current.intensity = THREE.MathUtils.lerp(0.75, 0.18, n)
      hemi.current.color.lerpColors(DAY.sky, NIGHT.sky, n)
      hemi.current.groundColor.lerpColors(DAY.ground, NIGHT.ground, n)
    }
    const light = sun.current
    if (light) {
      light.intensity = THREE.MathUtils.lerp(2.1, 0.4, n)
      light.color.lerpColors(DAY.sun, NIGHT.sun, n)
      light.position.lerpVectors(DAY.sunPos, NIGHT.sunPos, n)
      // The island is scaled to its hero box; keep the shadow frustum matched.
      const s = env.islandScale
      if (Math.abs(s - shadowScale.current) > 0.001) {
        shadowScale.current = s
        const r = (ISLAND_RADIUS + 0.5) * s
        const cam = light.shadow.camera
        cam.left = -r
        cam.right = r
        cam.top = r
        cam.bottom = -r
        cam.near = 0.5 * s
        cam.far = 20 * s
        cam.updateProjectionMatrix()
      }
    }
  })

  return (
    <>
      <hemisphereLight ref={hemi} intensity={1.6} />
      <primitive object={sunTarget} />
      <directionalLight
        ref={sun}
        target={sunTarget}
        castShadow
        intensity={2.6}
        position={DAY.sunPos.toArray()}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={4}
      />
    </>
  )
}
