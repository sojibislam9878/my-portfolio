"use client"

import { useEffect, useRef, type RefObject } from "react"

import { CALLOUT_ANCHORS, type CalloutAnchor, type SceneEnv } from "./layout"

/**
 * Draws glowing leader lines from the avatar's body parts (projected by the
 * 3D scene) to the About callout labels, and tells the About stage when the
 * avatar has arrived (labels fade in via `data-arrived`).
 */
export function CalloutLines({ envRef }: { envRef: RefObject<SceneEnv> }) {
  const svg = useRef<SVGSVGElement>(null)
  const paths = useRef<Partial<Record<CalloutAnchor, SVGPathElement | null>>>({})
  const dots = useRef<Partial<Record<CalloutAnchor, SVGCircleElement | null>>>({})

  useEffect(() => {
    let frame = 0
    let arrived: boolean | null = null

    const tick = () => {
      frame = requestAnimationFrame(tick)
      const env = envRef.current
      const stage = env.dom.stage
      if (!stage || !svg.current) return

      // Labels fade in whenever he has arrived; the lines only make sense when
      // the labels sit beside the chamber (lg+). Below that they stack under it.
      const flag = String(env.arrived)
      if (stage.dataset.arrived !== flag) stage.dataset.arrived = flag
      const show = env.arrived && window.innerWidth >= 1024
      if (show !== arrived) {
        arrived = show
        svg.current.style.opacity = arrived ? "1" : "0"
      }
      if (!arrived) return

      for (const anchor of CALLOUT_ANCHORS) {
        const path = paths.current[anchor]
        const dot = dots.current[anchor]
        const label = stage.querySelector<HTMLElement>(`[data-callout="${anchor}"]`)
        if (!path || !dot) continue
        const visible = !!label && label.offsetParent !== null
        path.style.display = visible ? "" : "none"
        dot.style.display = visible ? "" : "none"
        if (!label || !visible) continue

        const p = env.anchors[anchor]
        const r = label.getBoundingClientRect()
        const labelCenter = r.left + r.width / 2
        // end on the label edge facing the avatar
        const ex = labelCenter < p.x ? r.right + 6 : r.left - 6
        const ey = r.top + r.height / 2
        const mx = p.x + (ex - p.x) * 0.55
        path.setAttribute("d", `M ${p.x} ${p.y} C ${mx} ${p.y}, ${mx} ${ey}, ${ex} ${ey}`)
        dot.setAttribute("cx", String(p.x))
        dot.setAttribute("cy", String(p.y))
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [envRef])

  return (
    <svg
      ref={svg}
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-700"
      style={{ opacity: 0 }}
    >
      <defs>
        <filter id="callout-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {CALLOUT_ANCHORS.map((anchor) => (
        <g key={anchor} filter="url(#callout-glow)">
          <path
            ref={(el) => {
              paths.current[anchor] = el
            }}
            fill="none"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            className="stroke-primary"
          />
          <circle
            ref={(el) => {
              dots.current[anchor] = el
            }}
            r={4}
            className="fill-primary"
          />
        </g>
      ))}
    </svg>
  )
}
