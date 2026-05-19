import { auth } from '@/lib/auth/server'
import { NextRequest, NextResponse } from 'next/server'

/**
 * Standalone chart SVG generation — renders a chart wheel without needing a Person record.
 * Used for current transits and other non-person chart contexts in Writings.
 */
async function generateSvg(birthUTC: string, lat: number, lng: number) {
  if (!birthUTC || Number.isNaN(lat) || Number.isNaN(lng)) {
    return NextResponse.json(
      { error: 'birthUTC, lat, and lng are required' },
      { status: 400 }
    )
  }

  const serviceUrl = process.env.EPHEMERIS_SERVICE_URL
  const apiKey = process.env.EPHEMERIS_API_KEY
  if (!serviceUrl) {
    return NextResponse.json({ error: 'Ephemeris service not configured' }, { status: 500 })
  }

  const svgRes = await fetch(`${serviceUrl}/svg`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey ?? '',
    },
    body: JSON.stringify({ birthUTC, lat, lng }),
  })

  if (!svgRes.ok) {
    return NextResponse.json({ error: 'SVG generation failed' }, { status: 502 })
  }

  let svg = await svgRes.text()
  if (!svg.includes('xmlns="http://www.w3.org/2000/svg"')) {
    svg = svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
  }
  return new Response(svg, {
    headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'private, max-age=3600' },
  })
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const birthUTC = searchParams.get('birthUTC') ?? ''
  const lat = Number(searchParams.get('lat'))
  const lng = Number(searchParams.get('lng'))

  return generateSvg(birthUTC, lat, lng)
}

export async function POST(request: NextRequest) {
  const { data: session } = await auth.getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const birthUTC = body.birthUTC
  const lat = Number(body.lat)
  const lng = Number(body.lng)

  return generateSvg(birthUTC, lat, lng)
}
