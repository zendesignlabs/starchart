import { prisma } from '@/lib/prisma'
import { auth } from '@/lib/auth/server'
import { NextResponse } from 'next/server'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { data: session } = await auth.getSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const userId = session.user.id

  const { id } = await params

  const person = await prisma.person.findUnique({ where: { id, userId } })
  if (!person) {
    return NextResponse.json({ error: 'Person not found' }, { status: 404 })
  }
  if (!person.chartData) {
    return NextResponse.json({ error: 'Chart not calculated yet' }, { status: 404 })
  }

  const serviceUrl = process.env.EPHEMERIS_SERVICE_URL
  const apiKey = process.env.EPHEMERIS_API_KEY
  if (!serviceUrl) {
    return NextResponse.json({ error: 'Ephemeris service not configured' }, { status: 500 })
  }

  // Re-generate SVG from stored birth data (DO not store SVG in Postgres — too large)
  // chartData presence is checked above to confirm chart has been calculated
  const svgRes = await fetch(`${serviceUrl}/svg`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey ?? '',
    },
    body: JSON.stringify({
      birthUTC: person.birthDatetime.toISOString(),
      lat: person.birthLat,
      lng: person.birthLng,
    }),
  })

  if (!svgRes.ok) {
    return NextResponse.json({ error: 'SVG generation failed' }, { status: 502 })
  }

  let svg = await svgRes.text()
  // Browsers require xmlns="http://www.w3.org/2000/svg" to render SVG via <img> src
  if (!svg.includes('xmlns="http://www.w3.org/2000/svg"')) {
    svg = svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
  }
  return new Response(svg, {
    headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'private, max-age=3600' },
  })
}
