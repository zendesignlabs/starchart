import { auth } from '@/lib/auth/server'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'

/**
 * Proxies the /now dashboard's TransitChartCard `?cursor=<UTC>` to upstream
 * POST /svg. Reads practitioner's defaultTransitLat/Lng for the chart's
 * angles + house cusps; falls back to 0,0 (chart still renders, axes will
 * just be at the equator).
 *
 * Forwards request.signal so cursor-scrub aborts propagate upstream — same
 * pattern as the other /api/now/* proxies.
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
    console.warn('[api/now/chart-svg] practitionerProfile lookup failed; using 0,0 fallback:', err)
  }

  try {
    const upstream = await fetch(`${serviceUrl}/svg`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey ?? '',
      },
      body: JSON.stringify({ birthUTC: cursor, lat, lng }),
      signal: request.signal,
    })

    if (!upstream.ok) {
      const detail = await upstream.json().catch(() => ({ error: `status ${upstream.status}` }))
      return NextResponse.json(detail, { status: upstream.status })
    }

    let svg = await upstream.text()
    if (!svg.includes('xmlns="http://www.w3.org/2000/svg"')) {
      svg = svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
    }
    return new Response(svg, {
      headers: {
        'Content-Type': 'image/svg+xml',
        'Cache-Control': 'private, max-age=60',
      },
    })
  } catch (e) {
    if ((e as { name?: string }).name === 'AbortError') {
      return new NextResponse(null, { status: 499 })
    }
    console.error('[api/now/chart-svg] upstream fetch failed:', e)
    return NextResponse.json({ error: 'ephemeris service unavailable' }, { status: 502 })
  }
}
