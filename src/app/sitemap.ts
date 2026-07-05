import type { MetadataRoute } from "next"

import { getProjects } from "@/features/projects/queries"
import { siteConfig } from "@/constants/site"

export const dynamic = "force-dynamic"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base: MetadataRoute.Sitemap = [
    {
      url: siteConfig.url,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 1,
    },
  ]

  try {
    const projects = await getProjects()
    return [
      ...base,
      ...projects.map((project) => ({
        url: `${siteConfig.url}/projects/${project.slug}`,
        lastModified: project.updatedAt,
        changeFrequency: "monthly" as const,
        priority: 0.7,
      })),
    ]
  } catch {
    return base
  }
}
