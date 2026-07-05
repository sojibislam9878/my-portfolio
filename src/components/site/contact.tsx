import { Mail, MapPin, Phone } from "lucide-react"

import { Container } from "@/components/shared/container"
import { AnimatedSection } from "@/components/shared/animated-section"
import { SpotlightCard } from "@/components/shared/spotlight-card"
import { ContactForm } from "@/components/site/contact-form"
import type { Profile } from "@/generated/prisma/client"

export function Contact({ profile }: { profile: Profile }) {
  const contactMethods = [
    { icon: Mail, label: profile.email, href: `mailto:${profile.email}` },
    profile.phone && {
      icon: Phone,
      label: profile.phone,
      href: `tel:${profile.phone.replace(/\s+/g, "")}`,
    },
    profile.location && { icon: MapPin, label: profile.location, href: null },
  ].filter(Boolean) as { icon: typeof Mail; label: string; href: string | null }[]

  return (
    <section id="contact" className="py-28">
      <Container className="grid items-stretch gap-12 lg:grid-cols-5">
        <AnimatedSection className="flex flex-col lg:col-span-2">
          <span className="glass text-primary inline-flex items-center gap-2 rounded-full px-4 py-1 text-xs font-semibold tracking-widest uppercase">
            <span className="bg-primary size-1.5 rounded-full" />
            Contact
          </span>
          <h2 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">
            Let&apos;s build something <span className="text-gradient-brand">together</span>
          </h2>
          <p className="text-muted-foreground mt-4 leading-relaxed">
            Have a project in mind or just want to say hello? Send me a message and
            I&apos;ll reply as soon as I can.
          </p>

          <div className="mt-auto space-y-3 pt-8">
            {contactMethods.map((method) => {
              const content = (
                <>
                  <span className="bg-accent text-primary flex size-10 shrink-0 items-center justify-center rounded-xl">
                    <method.icon className="size-4" />
                  </span>
                  <span className="truncate text-sm">{method.label}</span>
                </>
              )
              return method.href ? (
                <a
                  key={method.label}
                  href={method.href}
                  className="glass hover:border-primary/40 flex items-center gap-3 rounded-xl p-2.5 transition-colors"
                >
                  {content}
                </a>
              ) : (
                <div
                  key={method.label}
                  className="glass flex items-center gap-3 rounded-xl p-2.5"
                >
                  {content}
                </div>
              )
            })}
          </div>
        </AnimatedSection>

        <AnimatedSection delay={0.1} className="flex lg:col-span-3">
          <SpotlightCard className="h-full w-full">
            <div className="flex h-full flex-col p-8">
              <ContactForm />
            </div>
          </SpotlightCard>
        </AnimatedSection>
      </Container>
    </section>
  )
}
