import { auth } from '@/lib/auth/server'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'

/**
 * Biwheel SVG: natal radix as the inner frame (natal angles drawn), transit
 * planets in the outer ring. Resolves natal chart params from a Person record
 * (Person-only, per /biwheel-transit macro contract).
 */
export async function POST(request: NextRequest) {
  const { data: session } = await auth.getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const { personId, transit } = body as {
    personId?: string
    transit?: { momentUTC: string; lat: number; lng: number }
  }

  if (!personId || !transit?.momentUTC || transit.lat === undefined || transit.lng === undefined) {
    return NextResponse.json(
      { error: 'personId and transit { momentUTC, lat, lng } are required' },
      { status: 400 }
    )
  }

  const person = await prisma.person.findUnique({
    where: { id: personId, userId: session.user.id },
    select: { birthDatetime: true, birthLat: true, birthLng: true },
  })
  if (!person || !person.birthDatetime || person.birthLat === null || person.birthLng === null) {
    return NextResponse.json({ error: 'Person not found or missing birth data' }, { status: 404 })
  }

  const serviceUrl = process.env.EPHEMERIS_SERVICE_URL
  const apiKey = process.env.EPHEMERIS_API_KEY
  if (!serviceUrl) {
    return NextResponse.json({ error: 'Ephemeris service not configured' }, { status: 500 })
  }

  const upstream = await fetch(`${serviceUrl}/svg/biwheel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey ?? '' },
    body: JSON.stringify({
      natal: {
        birthUTC: person.birthDatetime.toISOString(),
        lat: Number(person.birthLat),
        lng: Number(person.birthLng),
      },
      transit,
    }),
  })

  if (!upstream.ok) {
    return NextResponse.json({ error: 'Biwheel SVG generation failed' }, { status: 502 })
  }

  let svg = await upstream.text()
  if (!svg.includes('xmlns="http://www.w3.org/2000/svg"')) {
    svg = svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
  }
  return new Response(svg, {
    headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'private, max-age=3600' },
  })
}
