"use client"

import { useEffect, useRef, useState, type RefObject } from "react"

import { cn } from "@/lib/utils"

export type Speech = { say: (text: string, ms?: number) => void }

/**
 * Plain-DOM speech bubble layered over the canvas. The character positions
 * `anchorRef` every frame (above its head) and talks through `speechRef`.
 */
export function SpeechBubble({
  anchorRef,
  speechRef,
}: {
  anchorRef: RefObject<HTMLDivElement | null>
  speechRef: RefObject<Speech | null>
}) {
  const [bubble, setBubble] = useState({ text: "", visible: false })
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    speechRef.current = {
      say(text, ms = 2800) {
        setBubble({ text, visible: true })
        clearTimeout(timer.current)
        timer.current = setTimeout(
          () => setBubble((prev) => ({ ...prev, visible: false })),
          ms
        )
      },
    }
    return () => {
      speechRef.current = null
      clearTimeout(timer.current)
    }
  }, [speechRef])

  return (
    <div
      ref={anchorRef}
      aria-live="polite"
      className="pointer-events-none absolute top-0 left-0 z-10"
      style={{ transform: "translate3d(-9999px, 0, 0)" }}
    >
      <div
        className={cn(
          "glass -translate-x-1/2 -translate-y-full rounded-2xl px-3.5 py-1.5 text-sm font-medium whitespace-nowrap shadow-lg transition-opacity duration-300",
          bubble.visible ? "opacity-100" : "opacity-0"
        )}
      >
        {bubble.text}
      </div>
    </div>
  )
}
