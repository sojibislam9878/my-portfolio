import * as THREE from "three"

/**
 * World layout for the hero diorama. Units are metres; the character faces +z
 * (towards the camera) when yaw is 0.
 */
export const ISLAND_RADIUS = 2.1

export const BENCH = { x: 0.25, z: -0.6, seatTop: 0.45 }
export const LAMP = { x: -1.4, z: -0.75 }
export const TREE = { x: 1.5, z: -1.05 }

export type SpotName = "seat" | "benchFront" | "front" | "lamp" | "tree"

/** Places the character stands (or sits) and which way it faces there. */
export const SPOTS: Record<SpotName, { pos: THREE.Vector3; face: number }> = {
  seat: { pos: new THREE.Vector3(BENCH.x + 0.05, 0, -0.66), face: 0 },
  benchFront: { pos: new THREE.Vector3(BENCH.x + 0.05, 0, -0.12), face: 0 },
  front: { pos: new THREE.Vector3(-0.05, 0, 0.9), face: 0.15 },
  lamp: { pos: new THREE.Vector3(-0.85, 0, -0.1), face: -1.1 },
  tree: { pos: new THREE.Vector3(1.15, 0, -0.15), face: 0.9 },
}

/** Shared mutable scene state, read inside useFrame (never triggers renders). */
export type SceneEnv = {
  /** 0 = day, 1 = night (damped). */
  night: number
  /** 0 = lamp off, 1 = lamp on (damped, with flicker). */
  lamp: number
  /** Pointer in canvas NDC (can exceed ±1 when outside the canvas). */
  pointer: { x: number; y: number; lastMove: number }
  reducedMotion: boolean
  /** Page elements the 3D layer follows (hero box, About stage + chamber box). */
  dom: { hero: HTMLElement | null; stage: HTMLElement | null; pod: HTMLElement | null }
  /** World transform of the island (follows the hero box on screen). */
  islandMatrix: THREE.Matrix4
  islandScale: number
  /** Chamber centre (world) and size, following the About chamber box. */
  pod: { center: THREE.Vector3; scale: number }
  /** 0 = on the island, 1 = floating in the chamber (scroll driven). */
  fall: number
  /** True once the avatar has settled in the chamber (callouts show). */
  arrived: boolean
  /** Screen positions (px) of body parts the About callouts point at. */
  anchors: Record<CalloutAnchor, { x: number; y: number }>
}

export const CALLOUT_ANCHORS = ["head", "chest", "handLeft", "handRight", "feet"] as const
export type CalloutAnchor = (typeof CALLOUT_ANCHORS)[number]

/** How the island was framed by the original hero camera. */
export const ISLAND_VIEW = {
  lookAt: new THREE.Vector3(0, 1.55, -0.2),
  /** World width / height that must fit the hero box. */
  fitWidth: ISLAND_RADIUS * 2 + 0.2,
  fitHeight: 4.9,
  /** Camera looked down at the island by this much (radians). */
  pitch: 0.29,
}

export function createEnv(): SceneEnv {
  const anchors = {} as SceneEnv["anchors"]
  for (const a of CALLOUT_ANCHORS) anchors[a] = { x: -9999, y: -9999 }
  return {
    night: 0,
    lamp: 0,
    pointer: { x: 0, y: 0, lastMove: -Infinity },
    reducedMotion: false,
    dom: { hero: null, stage: null, pod: null },
    islandMatrix: new THREE.Matrix4(),
    islandScale: 1,
    pod: { center: new THREE.Vector3(0, -50, 0), scale: 1 },
    fall: 0,
    arrived: false,
    anchors,
  }
}

/** Tell the custom cursor (and the browser) that something 3D is hoverable. */
export function setSceneHover(on: boolean) {
  document.body.style.cursor = on ? "pointer" : ""
  window.dispatchEvent(new CustomEvent("scene:hover", { detail: on }))
}

/** Deterministic PRNG so scattered decoration is identical on every load. */
export function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

/** Shortest signed difference between two angles. */
export function angleDelta(from: number, to: number) {
  let d = (to - from) % (Math.PI * 2)
  if (d > Math.PI) d -= Math.PI * 2
  if (d < -Math.PI) d += Math.PI * 2
  return d
}
