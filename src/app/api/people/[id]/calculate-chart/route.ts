import { prisma } from '@/lib/prisma'
import { auth } from '@/lib/auth/server'
import { NextResponse } from 'next/server'

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { data: session } = await auth.getSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const userId = session.user.id

  const { id } = await params

  const serviceUrl = process.env.EPHEMERIS_SERVICE_URL
  const apiKey = process.env.EPHEMERIS_API_KEY
  if (!serviceUrl) {
    return NextResponse.json({ error: 'Ephemeris service not configured' }, { status: 500 })
  }

  const person = await prisma.person.findUnique({ where: { id, userId } })
  if (!person) {
    return NextResponse.json({ error: 'Person not found' }, { status: 404 })
  }

  const ephRes = await fetch(`${serviceUrl}/chart`, {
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

  if (!ephRes.ok) {
    const ephError = await ephRes.json().catch(() => null)
    const detail = ephError?.error ?? `status ${ephRes.status}`
    console.error('[calculate-chart] ephemeris error:', detail)
    return NextResponse.json({ error: `Ephemeris service error: ${detail}` }, { status: 502 })
  }

  const chartData = await ephRes.json()
  const updated = await prisma.person.update({ where: { id, userId }, data: { chartData } })
  return NextResponse.json({ ok: true, updatedAt: updated.updatedAt.toISOString() })
}
