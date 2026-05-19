import { auth } from '@/lib/auth/server'
import { NextRequest, NextResponse } from 'next/server'
import { phaseFromLongitudes } from '@/lib/astronomy'

type EphLunation = {
  previousNewMoon?: { utc: string; sign: string; degree: number }
  nextFullMoon?: { utc: string; sign: string; degree: number }
  nextNewMoon?: { utc: string; sign: string; degree: number }
}

type EphPositions = {
  positions: { name: string; longitude: number }[]
}

function normalizeEvent(e: { utc: string; sign: string; degree: number } | undefined) {
  if (!e) return { utc: '', sign: '', degree: 0 }
  return { utc: e.utc, sign: e.sign, degree: Math.floor(e.degree) }
}

/** Adapter: combines /lunation (lastNew/nextFull/nextNew) + /moment-chart positions → LunationData. */
function adaptToLunationData(eph: EphLunation, mc: EphPositions, cursorISO: string) {
  const lastNew = normalizeEvent(eph.previousNewMoon)
  const nextFull = normalizeEvent(eph.nextFullMoon)
  const nextNew = normalizeEvent(eph.nextNewMoon)

  // Cycle percent: where cursor sits between lastNew (0%) and nextNew (100%).
  // Note: this is a TIME-BASED progress indicator only — it does NOT determine
  // the current phase classification (which uses sun-moon longitude diff via
  // src/lib/astronomy.ts so SkyNow and LunationCycle agree).
  let cyclePercent = 0
  if (lastNew.utc && nextNew.utc) {
    const start = Date.parse(lastNew.utc)
    const end = Date.parse(nextNew.utc)
    const cursor = Date.parse(cursorISO)
    if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
      cyclePercent = ((cursor - start) / (end - start)) * 100
    }
  }

  // Authoritative phase from sun-moon longitude diff. Single source of truth
  // for both Sky Now (moon.phaseIndex) and Lunation Cycle (currentPhase.index).
  const sun = mc.positions.find((p) => p.name === 'Sun')
  const moon = mc.positions.find((p) => p.name === 'Moon')
  const currentPhase =
    sun && moon
      ? phaseFromLongitudes(sun.longitude, moon.longitude)
      : { index: 0, name: 'New Moon', glyph: '🌑' }

  return { lastNew, nextFull, nextNew, cyclePercent, currentPhase }
}

/**
 * Phase 9 — API-04 + API-06.
 * Proxies Phase 11 LunationCycleCard's GET ?cursor= to upstream POST /lunation.
 * Simplest of the 5 proxies — only `cursor` query param required.
 * Forwards request.signal so client-disconnect aborts propagate upstream.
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

  try {
    // Fetch lunation + moment-chart in parallel — phase classification is
    // derived from sun-moon longitude diff (canonical), not from cyclePercent.
    const headers = {
      'Content-Type': 'application/json',
      'x-api-key': apiKey ?? '',
    }
    const [lunationRes, momentRes] = await Promise.all([
      fetch(`${serviceUrl}/lunation`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ momentUTC: cursor }),
        signal: request.signal,
      }),
      fetch(`${serviceUrl}/moment-chart`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ momentUTC: cursor, lat: 0, lng: 0 }),
        signal: request.signal,
      }),
    ])

    if (!lunationRes.ok) {
      const detail = await lunationRes.json().catch(() => ({ error: `status ${lunationRes.status}` }))
      return NextResponse.json(detail, { status: lunationRes.status })
    }
    if (!momentRes.ok) {
      const detail = await momentRes.json().catch(() => ({ error: `status ${momentRes.status}` }))
      return NextResponse.json(detail, { status: momentRes.status })
    }

    const [eph, mc] = await Promise.all([
      lunationRes.json() as Promise<EphLunation>,
      momentRes.json() as Promise<EphPositions>,
    ])
    return NextResponse.json(adaptToLunationData(eph, mc, cursor))
  } catch (e) {
    if ((e as { name?: string }).name === 'AbortError') {
      return new NextResponse(null, { status: 499 })
    }
    console.error('[api/now/lunation] upstream fetch failed:', e)
    return NextResponse.json({ error: 'ephemeris service unavailable' }, { status: 502 })
  }
}
