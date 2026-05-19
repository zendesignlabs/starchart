import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/server'
import { prisma } from '@/lib/prisma'
import { Prisma } from '@/generated/prisma/client'
import { deduplicateCities, clusterCities } from '@/lib/city-clustering'
import type { CityResult } from '@/lib/city-clustering'

async function rebuildGeomColumn(): Promise<boolean> {
  try {
    await prisma.$executeRawUnsafe(`CREATE EXTENSION IF NOT EXISTS postgis`)
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "City" ADD COLUMN IF NOT EXISTS geom geometry(Point, 4326)`
    )
    await prisma.$executeRawUnsafe(`
      UPDATE "City" SET geom = ST_SetSRID(ST_MakePoint(lng, lat), 4326)
      WHERE geom IS NULL AND lat IS NOT NULL AND lng IS NOT NULL
    `)
    await prisma.$executeRawUnsafe(
      `CREATE INDEX IF NOT EXISTS "City_geom_idx" ON "City" USING GIST (geom)`
    )
    console.log('[cities/near-line] geom column rebuilt successfully')
    return true
  } catch (rebuildErr) {
    console.error('[cities/near-line] geom rebuild failed:', rebuildErr)
    return false
  }
}

function isGeomMissingError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err)
  return msg.includes('column "geom" does not exist') || msg.includes('column geom does not exist')
}

async function runQuery(body: { queryType: string; coordinates?: [number, number][]; latitude?: number; orb?: number }): Promise<CityResult[]> {
  const { queryType, coordinates, latitude, orb } = body

  if (queryType === 'acg-line') {
    if (!coordinates || coordinates.length < 2) {
      throw new Error('coordinates required for acg-line query')
    }
    const orbKm = orb ?? 220
    const lineWKT = `LINESTRING(${coordinates.map((c: [number, number]) => `${c[0]} ${c[1]}`).join(',')})`

    return await prisma.$queryRaw(
      Prisma.sql`
        SELECT id, name, country, "countryCode", "adminRegion", lat, lng,
               population, "scaleRank", "isCapital", "isSpiritualSite",
               "spiritualTier", "spiritualNotes",
               ST_Distance(geom::geography,
                 ST_GeomFromText(${lineWKT}, 4326)::geography) as "distanceMeters"
        FROM "City"
        WHERE ST_DWithin(
          geom::geography,
          ST_GeomFromText(${lineWKT}, 4326)::geography,
          ${orbKm * 1000}
        )
        ORDER BY "isSpiritualSite" DESC, population DESC
        LIMIT 50
      `
    ) as CityResult[]
  } else {
    if (latitude === undefined || latitude === null) {
      throw new Error('latitude required for paran query')
    }
    const orbDeg = orb ?? 1.5

    return await prisma.$queryRaw(
      Prisma.sql`
        SELECT id, name, country, "countryCode", "adminRegion", lat, lng,
               population, "scaleRank", "isCapital", "isSpiritualSite",
               "spiritualTier", "spiritualNotes",
               ABS(lat - ${latitude}) * 111000 as "distanceMeters"
        FROM "City"
        WHERE lat BETWEEN ${latitude - orbDeg} AND ${latitude + orbDeg}
        ORDER BY "isSpiritualSite" DESC, population DESC
        LIMIT 50
      `
    ) as CityResult[]
  }
}

export async function POST(request: NextRequest) {
  const { data: session } = await auth.getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const { queryType, coordinates, latitude, orb } = body

  if (!queryType || !['acg-line', 'paran'].includes(queryType)) {
    return NextResponse.json({ error: 'queryType must be acg-line or paran' }, { status: 400 })
  }

  try {
    let rawCities: CityResult[]

    try {
      rawCities = await runQuery({ queryType, coordinates, latitude, orb })
    } catch (err) {
      if (!isGeomMissingError(err)) throw err

      // Self-heal: rebuild geom column and retry once
      console.warn('[cities/near-line] geom column missing — rebuilding...')
      const rebuilt = await rebuildGeomColumn()
      if (!rebuilt) throw err

      rawCities = await runQuery({ queryType, coordinates, latitude, orb })
    }

    const deduplicated = deduplicateCities(rawCities)
    const clusters = clusterCities(deduplicated)

    return NextResponse.json({ clusters })
  } catch (err: unknown) {
    if (err instanceof Error && (err.message === 'coordinates required for acg-line query' || err.message === 'latitude required for paran query')) {
      return NextResponse.json({ error: err.message }, { status: 400 })
    }
    console.error('[cities/near-line] error:', err)
    return NextResponse.json({ error: 'Query failed' }, { status: 500 })
  }
}
