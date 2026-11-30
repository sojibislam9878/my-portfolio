import { cn } from "@/lib/utils"

export type ChamberFact = {
  /** Body part the leader line starts from (matches the 3D scene anchors). */
  anchor: "head" | "chest" | "handLeft" | "handRight" | "feet"
  label: string
  value: string
}

/**
 * Stage for the "embryo chamber": an empty box in the middle that the 3D
 * layer fills with the chamber + floating avatar, and callout labels on both
 * sides that light up once he has arrived (the scene sets `data-arrived`).
 * The same three-column layout is used at every width; the chamber and the
 * labels just get more compact on smaller screens so the leader lines stay
 * short.
 *
 * Labels are plain text, so they stay readable for screen readers and
 * search engines (and visible when WebGL is unavailable).
 */
export function AboutChamber({ facts }: { facts: ChamberFact[] }) {
  // The avatar faces the visitor: his right hand is on screen-left.
  const left = facts.filter((f) => ["head", "handRight", "feet"].includes(f.anchor))
  const right = facts.filter((f) => ["chest", "handLeft"].includes(f.anchor))

  return (
    <div
      data-avatar-stage=""
      data-arrived="false"
      className="group mt-10 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 sm:mt-14 sm:gap-6 lg:grid-cols-[1fr_minmax(15rem,20rem)_1fr]"
    >
      <Column facts={left} side="left" />
      <div
        data-avatar-pod=""
        aria-hidden
        className="mx-auto h-[18rem] w-[7.5rem] min-[400px]:w-[8.5rem] sm:h-[26rem] sm:w-[14rem] lg:h-[30rem] lg:w-full lg:max-w-[20rem]"
      />
      <Column facts={right} side="right" />
    </div>
  )
}

function Column({ facts, side }: { facts: ChamberFact[]; side: "left" | "right" }) {
  return (
    <ul
      className={cn(
        "grid min-w-0 grid-cols-1 gap-4 sm:gap-10 lg:gap-16",
        side === "left" ? "justify-items-end" : "justify-items-start"
      )}
    >
      {facts.map((fact, index) => (
        <li
          key={fact.anchor}
          data-callout={fact.anchor}
          style={{ transitionDelay: `${150 + index * 180}ms` }}
          className={cn(
            "glass w-full max-w-[16rem] min-w-0 translate-y-3 rounded-xl px-2 py-1.5 break-words hyphens-auto opacity-0 transition-all duration-700 min-[400px]:px-2.5 min-[400px]:py-2 sm:rounded-2xl sm:px-4 sm:py-3 lg:px-5 lg:py-4",
            "group-data-[arrived=true]:translate-y-0 group-data-[arrived=true]:opacity-100",
            side === "left" ? "text-right" : "text-left"
          )}
        >
          <span className="text-primary block text-[8px] font-semibold tracking-wide uppercase min-[400px]:text-[9px] min-[400px]:tracking-wider sm:text-xs sm:tracking-widest">
            {fact.label}
          </span>
          <span className="text-foreground mt-0.5 block text-[11px] leading-snug font-bold min-[400px]:text-xs sm:mt-1 sm:text-base lg:text-lg">
            {fact.value}
          </span>
        </li>
      ))}
    </ul>
  )
}
