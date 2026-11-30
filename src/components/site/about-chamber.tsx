import { cn } from "@/lib/utils"

export type ChamberFact = {
  /** Body part the leader line starts from (matches the 3D scene anchors). */
  anchor: "head" | "chest" | "handLeft" | "handRight" | "feet"
  label: string
  value: string
}

/**
 * Stage for the "embryo chamber": an empty box in the middle that the 3D
 * layer fills with the chamber + floating avatar, and callout labels around
 * it that light up once he has arrived (the scene sets `data-arrived`).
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
      className="group mt-14 grid items-center gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-[1fr_minmax(15rem,20rem)_1fr] lg:gap-6"
    >
      <Column facts={left} side="left" className="lg:order-1" />
      <div
        data-avatar-pod=""
        aria-hidden
        className="order-1 mx-auto h-[21rem] w-full max-w-[16rem] sm:col-span-2 sm:h-[26rem] sm:max-w-[20rem] lg:order-2 lg:col-span-1 lg:h-[30rem]"
      />
      <Column facts={right} side="right" className="lg:order-3" />
    </div>
  )
}

function Column({
  facts,
  side,
  className,
}: {
  facts: ChamberFact[]
  side: "left" | "right"
  className?: string
}) {
  return (
    <ul
      className={cn(
        // below lg the two lists dissolve so all labels share one even grid
        "contents lg:grid lg:grid-cols-1 lg:gap-16",
        side === "left" ? "lg:justify-items-end" : "lg:justify-items-start",
        className
      )}
    >
      {facts.map((fact, index) => (
        <li
          key={fact.anchor}
          data-callout={fact.anchor}
          style={{ transitionDelay: `${150 + index * 180}ms` }}
          className={cn(
            "glass order-2 w-full translate-y-3 rounded-2xl px-5 py-4 opacity-0 transition-all duration-700 lg:order-none lg:max-w-[16rem]",
            "group-data-[arrived=true]:translate-y-0 group-data-[arrived=true]:opacity-100",
            side === "left" ? "lg:text-right" : "lg:text-left"
          )}
        >
          <span className="text-primary text-xs font-semibold tracking-widest uppercase">
            {fact.label}
          </span>
          <span className="text-foreground mt-1 block text-lg font-bold">
            {fact.value}
          </span>
        </li>
      ))}
    </ul>
  )
}
