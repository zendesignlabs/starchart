import { prisma } from '@/lib/prisma'
import { auth } from '@/lib/auth/server'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ personId: string }> }
) {
  const { data: session } = await auth.getSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const userId = session.user.id

  const { personId } = await params
  const serviceUrl = process.env.EPHEMERIS_SERVICE_URL
  const apiKey = process.env.EPHEMERIS_API_KEY
  if (!serviceUrl) {
    return NextResponse.json({ error: 'Ephemeris service not configured' }, { status: 500 })
  }

  // Verify person ownership before triggering calculation
  const person = await prisma.person.findUnique({ where: { id: personId, userId } })
  if (!person) {
    return NextResponse.json({ error: 'Person not found' }, { status: 404 })
  }

  // Parse optional query params for orb and lat limit
  const url = new URL(request.url)
  const orbDeg = parseFloat(url.searchParams.get('orbDeg') ?? '1.0')
  const latLimit = parseFloat(url.searchParams.get('latLimit') ?? '66.5')

  const ephRes = await fetch(`${serviceUrl}/parans`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey ?? '',
    },
    body: JSON.stringify({
      birthUTC: person.birthDatetime.toISOString(),
      lat: person.birthLat,
      lng: person.birthLng,
      orbDeg: Math.max(0.1, Math.min(2.0, orbDeg)),
      latLimit: Math.max(0, Math.min(89, latLimit)),
    }),
  })

  if (!ephRes.ok) {
    const ephError = await ephRes.json().catch(() => null)
    const detail = ephError?.error ?? `status ${ephRes.status}`
    console.error('[parans/calculate] ephemeris error:', detail)
    return NextResponse.json({ error: `Ephemeris service error: ${detail}` }, { status: 502 })
  }

  const paranData = await ephRes.json()
  await prisma.person.update({
    where: { id: personId, userId },
    data: { paranData },
  })

  return NextResponse.json({ ok: true, count: Array.isArray(paranData) ? paranData.length : 0 })
}
