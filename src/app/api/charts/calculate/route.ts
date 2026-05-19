import { auth } from '@/lib/auth/server'
import { NextRequest, NextResponse } from 'next/server'

/**
 * Standalone chart calculation — computes ephemeris data without creating a Person record.
 * Used for current transits and other non-person chart contexts.
 */
export async function POST(request: NextRequest) {
  const { data: session } = await auth.getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const { birthUTC, lat, lng } = body

  if (!birthUTC || lat === undefined || lng === undefined) {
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

  const ephRes = await fetch(`${serviceUrl}/chart`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey ?? '',
    },
    body: JSON.stringify({ birthUTC, lat, lng }),
  })

  if (!ephRes.ok) {
    const ephError = await ephRes.json().catch(() => null)
    const detail = ephError?.error ?? `status ${ephRes.status}`
    console.error('[charts/calculate] ephemeris error:', detail)
    return NextResponse.json({ error: `Ephemeris service error: ${detail}` }, { status: 502 })
  }

  const chartData = await ephRes.json()
  return NextResponse.json({ chartData })
}
