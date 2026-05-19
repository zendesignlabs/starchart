import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Load .env.local first (Next.js convention), then fall back to .env
// — Prisma CLI doesn't share Next's env loader, so we replicate the precedence.
config({ path: ".env.local" });
config({ path: ".env" });

// prisma.config.ts controls the connection used for Prisma CLI commands
// (prisma db push, prisma migrate, prisma generate, etc.)
// For Neon: use DIRECT_URL (non-pooled) for schema operations.
// The runtime connection uses @prisma/adapter-pg in src/lib/prisma.ts.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["DIRECT_URL"] ?? process.env["DATABASE_URL"] ?? "",
  },
});
