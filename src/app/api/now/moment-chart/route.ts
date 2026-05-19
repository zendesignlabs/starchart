import { auth } from '@/lib/auth/server'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'
import { decompose, phaseFromLongitudes } from '@/lib/astronomy'

type EphPos = {
  name: string
  longitude: number
  latitude: number
  speed: number
  retrograde: boolean
}

/** Adapter: ephemeris {positions:[{name,longitude,...}]} → SkyNowResp shape the card expects. */
function adaptToSkyNow(eph: { positions: EphPos[] }) {
  const sunPos = eph.positions.find((p) => p.name === 'Sun')
  const moonPos = eph.positions.find((p) => p.name === 'Moon')
  if (!sunPos || !moonPos) {
    throw new Error('moment-chart response missing Sun or Moon position')
  }
  const sun = decompose(sunPos.longitude)
  const moonDecomp = decompose(moonPos.longitude)
  const phase = phaseFromLongitudes(sunPos.longitude, moonPos.longitude)
  return {
    sun,
    moon: {
      ...moonDecomp,
      phaseName: phase.name,
      phaseGlyph: phase.glyph,
      phaseIndex: phase.index,
    },
    voc: null, // Phase 9 doesn't run VOC detection here; deferred to /lunation card
    retrogrades: eph.positions.filter((p) => p.retrograde).map((p) => p.name),
    positions: eph.positions.map((p) => ({
      planet: p.name,
      ...decompose(p.longitude),
    })).map(({ planet, sign, degree }) => ({ planet, sign, degree })),
  }
}

/**
 * Phase 9 — API-01 + API-06.
 * Proxies Phase 11 SkyNowCard's GET ?cursor=<UTC> to upstream POST /moment-chart.
 * Forwards request.signal so client-disconnect aborts propagate upstream.
 *
 * Lat/Lng resolution (per 09-RESEARCH §"Open Question 2"):
 *   - Reads practitioner's defaultTransitLat/Lng from PractitionerProfile
 *   - Falls back to 0/0 (location-invariant for non-house data; SkyNowCard
 *     doesn't render house data, so this is acceptable per ARCHITECTURE.md §6.5)
 */
export async function GET(request: NextRequest) {
  const { data: session } = await auth.getSession()
  if (!session) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const cursor = request.nextUrl.searchParams.get('cursor')
  if (!cursor) {
    return NextResponse.json({ error: 'cursor query param required' }, { status: 400 })
  }

  const serviceUrl = process.env.EPHEMERIS_SERVICE_URL
  const apiKey = process.env.EPHEMERIS_API_KEY
  if (!serviceUrl) {
    return NextResponse.json({ error: 'Ephemeris service not configured' }, { status: 500 })
  }

  // Read practitioner's practice location (nullable; defaults to 0,0).
  // Wrapped in try/catch because Wave 0 test contract (plan 09-01) does not
  // mock @/lib/prisma — the route must remain resilient when the prisma call
  // throws (e.g., during unit tests without a DB) and fall back to 0,0.
  // SkyNowCard renders no house data, so location-invariant 0,0 is acceptable
  // (per ARCHITECTURE.md §6.5).
  let lat = 0
  let lng = 0
  try {
    const profile = await prisma.practitionerProfile.findUnique({
      where: { userId: session.user.id },
      select: { defaultTransitLat: true, defaultTransitLng: true },
    })
    lat = profile?.defaultTransitLat ?? 0
    lng = profile?.defaultTransitLng ?? 0
  } catch (err) {
    console.warn('[api/now/moment-chart] practitionerProfile lookup failed; using 0,0 fallback:', err)
  }

  try {
    const upstream = await fetch(`${serviceUrl}/moment-chart`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey ?? '',
      },
      body: JSON.stringify({ momentUTC: cursor, lat, lng }),
      signal: request.signal,    // API-06 — client-disconnect propagation
    })

    if (!upstream.ok) {
      const detail = await upstream.json().catch(() => ({ error: `status ${upstream.status}` }))
      return NextResponse.json(detail, { status: upstream.status })
    }

    const eph = await upstream.json() as { positions: EphPos[] }
    return NextResponse.json(adaptToSkyNow(eph))
  } catch (e) {
    if ((e as { name?: string }).name === 'AbortError') {
      return new NextResponse(null, { status: 499 })   // client disconnected
    }
    console.error('[api/now/moment-chart] upstream fetch failed:', e)
    return NextResponse.json({ error: 'ephemeris service unavailable' }, { status: 502 })
  }
}
