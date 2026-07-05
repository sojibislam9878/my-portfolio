import { prisma } from "@/lib/prisma"

/**
 * Optional homepage sections that should be hidden from the nav when they have
 * no content yet (they appear automatically once entries are added in admin).
 */
export async function getHiddenSections() {
  const [experiences, educations, certificates] = await Promise.all([
    prisma.experience.count(),
    prisma.education.count(),
    prisma.certificate.count(),
  ])

  const hidden: string[] = []
  if (experiences === 0) hidden.push("experience")
  if (educations === 0) hidden.push("education")
  if (certificates === 0) hidden.push("certificates")
  return hidden
}
