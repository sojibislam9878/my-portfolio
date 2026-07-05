"use client"

import { useEffect, useState } from "react"
import { motion, useMotionValue, useSpring } from "framer-motion"

export function CustomCursor() {
  const x = useMotionValue(-100)
  const y = useMotionValue(-100)
  const ringX = useSpring(x, { stiffness: 250, damping: 28, mass: 0.4 })
  const ringY = useSpring(y, { stiffness: 250, damping: 28, mass: 0.4 })
  const [hovering, setHovering] = useState(false)

  useEffect(() => {
    const move = (event: MouseEvent) => {
      x.set(event.clientX)
      y.set(event.clientY)
    }
    const over = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      setHovering(
        !!target?.closest?.("a, button, [role='button'], input, textarea, select, label")
      )
    }
    window.addEventListener("mousemove", move, { passive: true })
    window.addEventListener("mouseover", over, { passive: true })
    return () => {
      window.removeEventListener("mousemove", move)
      window.removeEventListener("mouseover", over)
    }
  }, [x, y])

  return (
    <div className="pointer-events-none fixed inset-0 z-[70] hidden [@media(pointer:fine)]:block">
      <motion.div
        style={{ x, y }}
        className="bg-primary absolute -ml-[3px] -mt-[3px] size-1.5 rounded-full"
      />
      <motion.div
        style={{ x: ringX, y: ringY }}
        animate={{ scale: hovering ? 1.8 : 1, opacity: hovering ? 0.9 : 0.5 }}
        transition={{ type: "spring", stiffness: 300, damping: 25 }}
        className="border-primary absolute -ml-4 -mt-4 size-8 rounded-full border"
      />
    </div>
  )
}
