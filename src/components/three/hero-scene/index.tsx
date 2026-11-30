"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import dynamic from "next/dynamic"
import { useTheme } from "next-themes"
import { useReducedMotion } from "framer-motion"

import { cn } from "@/lib/utils"
import { createEnv, type SceneEnv } from "./layout"
import { SpeechBubble, type Speech } from "./speech-bubble"

const Scene = dynamic(() => import("./scene"), {
  ssr: false,
  loading: () => <SceneLoading />,
})

function SceneLoading() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="bg-gradient-brand size-40 animate-pulse rounded-full opacity-30 blur-2xl" />
    </div>
  )
}

function supportsWebGL() {
  try {
    const canvas = document.createElement("canvas")
    return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"))
  } catch {
    return false
  }
}

/**
 * Interactive 3D hero: a cartoon version of the owner hanging around a tiny
 * park. Loads client-side only; renders `fallback` when WebGL is unavailable.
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
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    // Feature detection has to run in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWebgl(supportsWebGL())
  }, [])

  useEffect(() => {
    envRef.current.reducedMotion = reducedMotion
  }, [reducedMotion])

  // Pointer position relative to the canvas, tracked across the whole window so
  // the character can look at the cursor even over the hero text.
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const el = container.current
      const state = envRef.current
      if (!el || event.pointerType === "touch") return
      const rect = el.getBoundingClientRect()
      state.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      state.pointer.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1)
      state.pointer.lastMove = performance.now() / 1000
    }
    window.addEventListener("pointermove", onMove, { passive: true })
    return () => window.removeEventListener("pointermove", onMove)
  }, [])

  // Stop rendering while the hero is scrolled out of view.
  useEffect(() => {
    const el = container.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      {
        rootMargin: "100px",
      }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  if (webgl === false) return <>{fallback}</>

  return (
    <div
      ref={container}
      role="img"
      aria-label={`Interactive 3D cartoon of ${name} hanging out in a tiny park with a bench, a lamppost and a tree. Click the character, the lamp or the tree.`}
      className={cn("relative h-full w-full", className)}
    >
      {webgl && (
        <Scene
          envRef={envRef}
          bubbleRef={bubbleRef}
          speechRef={speechRef}
          night={resolvedTheme === "dark"}
          active={visible}
          name={name}
          skills={skills}
        />
      )}
      {webgl && <SpeechBubble anchorRef={bubbleRef} speechRef={speechRef} />}
    </div>
  )
}
