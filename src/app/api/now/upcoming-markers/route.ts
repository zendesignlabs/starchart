import { auth } from '@/lib/auth/server'
import { NextRequest, NextResponse } from 'next/server'

/**
 * Phase 9 — API-05 + API-06.
 * Proxies Phase 11 UpcomingMarkersCard's GET ?cursor=&horizonDays=&types= to
 * upstream POST /upcoming-markers. Translation:
 *   ?cursor      → fromUTC
 *   ?horizonDays → windowDays (default 30 when absent)
 *   ?types       → IGNORED (client-side filter per RESEARCH §"Open Question 5";
 *                  ENG-06 returns all marker types and the card filters by
 *                  prefs.cardConfigs["upcoming-markers"].markerTypes)
 *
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

  // Default windowDays to 30 when ?horizonDays= absent. Defensive parse:
  // Number("") returns 0 (which would be a valid-but-useless 0-day window),
  // so explicitly check for null first.
  const horizonStr = request.nextUrl.searchParams.get('horizonDays')
  const windowDays = horizonStr !== null ? Number(horizonStr) : 30

  const serviceUrl = process.env.EPHEMERIS_SERVICE_URL
  const apiKey = process.env.EPHEMERIS_API_KEY
  if (!serviceUrl) {
    return NextResponse.json({ error: 'Ephemeris service not configured' }, { status: 500 })
  }

  try {
    const upstream = await fetch(`${serviceUrl}/upcoming-markers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey ?? '',
      },
      body: JSON.stringify({ fromUTC: cursor, windowDays }),
      signal: request.signal,    // API-06
    })

    if (!upstream.ok) {
      const detail = await upstream.json().catch(() => ({ error: `status ${upstream.status}` }))
      return NextResponse.json(detail, { status: upstream.status })
    }

    const eph = (await upstream.json()) as {
      markers: { type: string; momentUTC: string; body: string; detail: string }[]
    }
    // Adapter: ephemeris {type, momentUTC, body, detail} → card {type, utc, label}
    const markers = eph.markers.map((m) => ({
      type: m.type,
      utc: m.momentUTC,
      label: `${m.body} ${m.detail}`.trim(),
    }))
    return NextResponse.json({ markers })
  } catch (e) {
    if ((e as { name?: string }).name === 'AbortError') {
      return new NextResponse(null, { status: 499 })
    }
    console.error('[api/now/upcoming-markers] upstream fetch failed:', e)
    return NextResponse.json({ error: 'ephemeris service unavailable' }, { status: 502 })
  }
}
