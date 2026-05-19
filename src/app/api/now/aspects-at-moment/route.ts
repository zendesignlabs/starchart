import { auth } from '@/lib/auth/server'
import { NextRequest, NextResponse } from 'next/server'

/**
 * Phase 9 — API-02 + API-06.
 * Proxies Phase 11 ActiveAspectsCard's GET ?cursor=&orb=&minors= to
 * upstream POST /aspects-at-moment. Forwards request.signal so client-disconnect
 * aborts propagate upstream.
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

  // Optional query params — undefined when absent so upstream applies its own defaults.
  const orbStr = request.nextUrl.searchParams.get('orb')
  const minorsStr = request.nextUrl.searchParams.get('minors')
  const orb = orbStr !== null ? Number(orbStr) : undefined
  const includeMinors = minorsStr !== null ? minorsStr === 'true' : undefined

  const serviceUrl = process.env.EPHEMERIS_SERVICE_URL
  const apiKey = process.env.EPHEMERIS_API_KEY
  if (!serviceUrl) {
    return NextResponse.json({ error: 'Ephemeris service not configured' }, { status: 500 })
  }

  try {
    const upstream = await fetch(`${serviceUrl}/aspects-at-moment`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey ?? '',
      },
      body: JSON.stringify({ momentUTC: cursor, orb, includeMinors }),
      signal: request.signal,    // API-06
    })

    if (!upstream.ok) {
      const detail = await upstream.json().catch(() => ({ error: `status ${upstream.status}` }))
      return NextResponse.json(detail, { status: upstream.status })
    }

    const eph = (await upstream.json()) as {
      aspects: { planet1: string; planet2: string; type: string; orb: number; direction: 'applying' | 'separating' }[]
    }
    // Adapter: ephemeris {planet1, planet2, type, orb, direction} → card
    // {planetA, planetB, aspect, orb, direction}. NOTE: the macro view
    // (AspectsBlockView) reads {type, applying} — the macro insert path
    // in Editor.tsx remaps these fields before storing, so the on-disk
    // node attrs use the view's shape, not this proxy's shape.
    const aspects = eph.aspects.map((a) => ({
      planetA: a.planet1,
      planetB: a.planet2,
      aspect: a.type,
      orb: a.orb,
      direction: a.direction,
    }))
    return NextResponse.json({ aspects })
  } catch (e) {
    if ((e as { name?: string }).name === 'AbortError') {
      return new NextResponse(null, { status: 499 })
    }
    console.error('[api/now/aspects-at-moment] upstream fetch failed:', e)
    return NextResponse.json({ error: 'ephemeris service unavailable' }, { status: 502 })
  }
}
