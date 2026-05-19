/**
 * Ensures PostGIS geometry columns exist on tables that need them.
 *
 * Prisma doesn't support PostGIS geometry types, so `prisma db push` or
 * migrations will drop the `geom` column. Run this script after any
 * schema push to rebuild it.
 *
 * Usage: npx tsx scripts/ensure-postgis-columns.ts
 */

import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL || process.env.DIRECT_URL;
if (!connectionString) {
  console.error("DATABASE_URL or DIRECT_URL must be set");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function ensureGeomColumn() {
  console.log("Checking PostGIS extension...");
  await prisma.$executeRawUnsafe(`CREATE EXTENSION IF NOT EXISTS postgis`);

  // Check if geom column exists
  const columns: { column_name: string }[] = await prisma.$queryRawUnsafe(`
    SELECT column_name FROM information_schema.columns
    WHERE table_name = 'City' AND column_name = 'geom'
  `);

  if (columns.length > 0) {
    console.log("✓ City.geom column already exists");
  } else {
    console.log("Adding City.geom column...");
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "City" ADD COLUMN geom geometry(Point, 4326)`
    );
    console.log("✓ Column added");
  }

  // Populate any rows missing geom
  const result = await prisma.$executeRawUnsafe(`
    UPDATE "City"
    SET geom = ST_SetSRID(ST_MakePoint(lng, lat), 4326)
    WHERE geom IS NULL AND lat IS NOT NULL AND lng IS NOT NULL
  `);
  console.log(`✓ Populated geom for ${result} rows`);

  // Ensure spatial index
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS "City_geom_idx" ON "City" USING GIST (geom)`
  );
  console.log("✓ Spatial index ensured");
}

ensureGeomColumn()
  .then(() => {
    console.log("Done.");
    process.exit(0);
  })
  .catch((err) => {
    console.error("Failed:", err);
    process.exit(1);
  });
