import "dotenv/config"
import { defineConfig } from "prisma/config"

// Use plain process.env (not Prisma's env() helper) so `prisma generate` — which
// doesn't touch the database — never fails at build time when DIRECT_URL is not
// set (e.g. on Vercel). Migrations still use the unpooled DIRECT_URL when present,
// falling back to DATABASE_URL otherwise.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
})
