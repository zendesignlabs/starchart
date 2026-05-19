import { auth } from '@/lib/auth/server'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

/**
 * Phase 9 — API-03 + API-06.
 * The only Phase 9 proxy that touches per-tenant data. Reads personId from
 * request body, verifies tenant ownership, unpacks chartData.positions,
 * forwards to upstream POST /transits-to-natal with natalPositions array.
 *
 * Tenant guard pattern mirrors src/app/api/people/[id]/route.ts: fetch first,
 * THEN compare userId. 403 (not 404) on mismatch — distinguishes "exists but
 * not yours" from "doesn't exist at all" per CONTEXT lock.
 */
const TransitsRequest = z.object({
  personId: z.string().min(1),
  momentUTC: z.string().min(1),
  orb: z.number().optional(),
  includeMinors: z.boolean().optional(),
})

export async function POST(request: NextRequest) {
  const { data: session } = await auth.getSession()
  if (!session) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const body = await request.json()
  const parsed = TransitsRequest.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'invalid body', issues: parsed.error.issues },
      { status: 400 }
    )
  }

  // Tenant guard: fetch by id, then compare userId. 403 on mismatch.
  const person = await prisma.person.findUnique({ where: { id: parsed.data.personId } })
  if (!person) {
    return NextResponse.json({ error: 'person not found' }, { status: 404 })
  }
  if (person.userId !== session.user.id) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }

  // Unpack natal positions from chartData JSON. Per RESEARCH §"Pitfall 5":
  // chartData.positions is the array of { name, longitude, ... } objects;
  // upstream expects natalPositions: [{ name, longitude }] only.
  const chartData = person.chartData as
    | { positions?: { name: string; longitude: number }[] }
    | null
  if (!chartData?.positions || !Array.isArray(chartData.positions)) {
    return NextResponse.json(
      { error: 'natal chart data not available' },
      { status: 400 }
    )
  }

  const serviceUrl = process.env.EPHEMERIS_SERVICE_URL
  const apiKey = process.env.EPHEMERIS_API_KEY
  if (!serviceUrl) {
    return NextResponse.json({ error: 'Ephemeris service not configured' }, { status: 500 })
  }

  try {
    const upstream = await fetch(`${serviceUrl}/transits-to-natal`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey ?? '',
      },
      body: JSON.stringify({
        momentUTC: parsed.data.momentUTC,
        natalPositions: chartData.positions.map((p) => ({
          name: p.name,
          longitude: p.longitude,
        })),
        orb: parsed.data.orb,
        includeMinors: parsed.data.includeMinors,
      }),
      signal: request.signal, // API-06
    })

    if (!upstream.ok) {
      const detail = await upstream.json().catch(() => ({ error: `status ${upstream.status}` }))
      return NextResponse.json(detail, { status: upstream.status })
    }

    // Adapter: ephemeris service returns {transitingPlanet, natalPlanet,
    // direction, natalHouse: null|number}, but TransitsToBlockView expects
    // {transiting, natal, applying: boolean, natalHouse?: number}. Translate
    // here so the view stays simple and the upstream contract stays canonical.
    type UpstreamAspect = {
      transitingPlanet: string
      natalPlanet: string
      type: string
      orb: number
      direction: 'applying' | 'separating' | null
      natalHouse: number | null
    }
    const data = (await upstream.json()) as {
      aspects?: UpstreamAspect[]
      [k: string]: unknown
    }
    const adapted = {
      ...data,
      aspects: (data.aspects ?? []).map((a) => ({
        transiting: a.transitingPlanet,
        natal: a.natalPlanet,
        type: a.type,
        orb: a.orb,
        applying: a.direction === 'applying',
        ...(a.natalHouse != null ? { natalHouse: a.natalHouse } : {}),
      })),
    }
    return NextResponse.json(adapted)
  } catch (e) {
    if ((e as { name?: string }).name === 'AbortError') {
      return new NextResponse(null, { status: 499 })
    }
    console.error('[api/now/transits-to-natal] upstream fetch failed:', e)
    return NextResponse.json({ error: 'ephemeris service unavailable' }, { status: 502 })
  }
}
