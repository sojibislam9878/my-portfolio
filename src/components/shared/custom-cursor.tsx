"use client"

import { useEffect, useState } from "react"
import { motion, useMotionValue, useSpring } from "framer-motion"

export function CustomCursor() {
  const x = useMotionValue(-100)
  const y = useMotionValue(-100)
  const ringX = useSpring(x, { stiffness: 250, damping: 28, mass: 0.4 })
  const ringY = useSpring(y, { stiffness: 250, damping: 28, mass: 0.4 })
  const [domHover, setDomHover] = useState(false)
  // Hoverable objects inside the 3D hero scene announce themselves via an event.
  const [sceneHover, setSceneHover] = useState(false)
  const hovering = domHover || sceneHover

  useEffect(() => {
    const move = (event: MouseEvent) => {
      x.set(event.clientX)
      y.set(event.clientY)
    }
    const over = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      setDomHover(
        !!target?.closest?.("a, button, [role='button'], input, textarea, select, label")
      )
    }
    const scene = (event: Event) => setSceneHover((event as CustomEvent<boolean>).detail)
    window.addEventListener("mousemove", move, { passive: true })
    window.addEventListener("mouseover", over, { passive: true })
    window.addEventListener("scene:hover", scene)
    return () => {
      window.removeEventListener("mousemove", move)
      window.removeEventListener("mouseover", over)
      window.removeEventListener("scene:hover", scene)
    }
  }, [x, y])

  return (
    <div className="pointer-events-none fixed inset-0 z-[70] hidden [@media(pointer:fine)]:block">
      <motion.div
        style={{ x, y }}
        className="bg-primary absolute -mt-[3px] -ml-[3px] size-1.5 rounded-full"
      />
      <motion.div
        style={{ x: ringX, y: ringY }}
        animate={{ scale: hovering ? 1.8 : 1, opacity: hovering ? 0.9 : 0.5 }}
        transition={{ type: "spring", stiffness: 300, damping: 25 }}
        className="border-primary absolute -mt-4 -ml-4 size-8 rounded-full border"
      />
    </div>
  )
}
