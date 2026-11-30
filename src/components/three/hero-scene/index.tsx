"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import dynamic from "next/dynamic"
import { useTheme } from "next-themes"
import { useReducedMotion } from "framer-motion"

import { cn } from "@/lib/utils"
import { CalloutLines } from "./callout-lines"
import { createEnv, type SceneEnv } from "./layout"
import { SpeechBubble, type Speech } from "./speech-bubble"

const Scene = dynamic(() => import("./scene"), { ssr: false })

function supportsWebGL() {
  try {
    const canvas = document.createElement("canvas")
    return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"))
  } catch {
    return false
  }
}

/** Marks a page element the 3D layer should follow. */
export const AVATAR_STAGE_ATTR = "data-avatar-stage"
export const AVATAR_POD_ATTR = "data-avatar-pod"

/**
 * Interactive 3D hero: a cartoon version of the owner hanging around a tiny
 * park. When the visitor scrolls, he falls into the "embryo chamber" in the
 * About section. Renders on one full-page layer; this component's box marks
 * where the island sits. Renders `fallback` when WebGL is unavailable.
 */
export function HeroScene({
  name,
  skills = [],
  fallback,
  className,
}: {
  name: string
  skills?: string[]
  fallback: ReactNode
  className?: string
}) {
  const container = useRef<HTMLDivElement>(null)
  const envRef = useRef<SceneEnv>(createEnv())
  const bubbleRef = useRef<HTMLDivElement>(null)
  const speechRef = useRef<Speech>(null)

  const { resolvedTheme } = useTheme()
  const reducedMotion = useReducedMotion() ?? false
  const [webgl, setWebgl] = useState<boolean | null>(null)
  const [heroVisible, setHeroVisible] = useState(true)
  const [stageVisible, setStageVisible] = useState(false)

  useEffect(() => {
    // Feature detection has to run in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWebgl(supportsWebGL())
  }, [])

  useEffect(() => {
    envRef.current.reducedMotion = reducedMotion
  }, [reducedMotion])

  // Find the About stage + chamber box the avatar falls into.
  useEffect(() => {
    const env = envRef.current
    env.dom.hero = container.current
    env.dom.stage = document.querySelector<HTMLElement>(`[${AVATAR_STAGE_ATTR}]`)
    env.dom.pod = document.querySelector<HTMLElement>(`[${AVATAR_POD_ATTR}]`)
    // Without WebGL the callout labels simply show.
    if (webgl === false && env.dom.stage) env.dom.stage.dataset.arrived = "true"
  }, [webgl])

  // Pointer in viewport NDC (the canvas covers the viewport).
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return
      const state = envRef.current
      state.pointer.x = (event.clientX / window.innerWidth) * 2 - 1
      state.pointer.y = -((event.clientY / window.innerHeight) * 2 - 1)
      state.pointer.lastMove = performance.now() / 1000
    }
    window.addEventListener("pointermove", onMove, { passive: true })
    return () => window.removeEventListener("pointermove", onMove)
  }, [])

  // Only render while the hero or the About stage is near the viewport.
  useEffect(() => {
    const hero = container.current
    const stage = document.querySelector<HTMLElement>(`[${AVATAR_STAGE_ATTR}]`)
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === hero) setHeroVisible(entry.isIntersecting)
          else setStageVisible(entry.isIntersecting)
        }
      },
      { rootMargin: "50% 0px" }
    )
    if (hero) observer.observe(hero)
    if (stage) observer.observe(stage)
    return () => observer.disconnect()
  }, [])

  if (webgl === false) return <>{fallback}</>

  return (
    <div
      ref={container}
      role="img"
      aria-label={`Interactive 3D cartoon of ${name} hanging out in a tiny park with a bench, a lamppost and a tree. Scroll down and he falls into the About section.`}
      className={cn("relative h-full w-full", className)}
    >
      {webgl &&
        createPortal(
          <div className="pointer-events-none fixed inset-0 z-30">
            <Scene
              envRef={envRef}
              bubbleRef={bubbleRef}
              speechRef={speechRef}
              night={resolvedTheme === "dark"}
              active={heroVisible || stageVisible}
              name={name}
              skills={skills}
            />
            <CalloutLines envRef={envRef} />
            <SpeechBubble anchorRef={bubbleRef} speechRef={speechRef} />
          </div>,
          document.body
        )}
    </div>
  )
}
