import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { auth } from '@/lib/auth/server'

const SRCreateSchema = z.object({
  personId: z.string().min(1),
  returnMode: z.enum(['next', 'nearest', 'specific_year']),
  targetYear: z.number().int().min(1900).max(2200).optional(),
  locationMode: z.enum(['birthplace', 'custom']),
  locationLat: z.number().optional(),
  locationLng: z.number().optional(),
  locationName: z.string().optional(),
})

interface PlanetPosition {
  name: string
  longitude: number
  [key: string]: unknown
}

interface SolarReturnResponse {
  returnUTC: string
  nextReturnUTC: string
  positions: PlanetPosition[]
  houses: unknown
  aspects: unknown[]
  calculatedAt: string
}

interface ChartData {
  positions?: PlanetPosition[]
  [key: string]: unknown
}

export async function POST(request: NextRequest) {
  // Step 1: Auth check
  const { data: session } = await auth.getSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const userId = session.user.id

  // Step 2: Validate body
  const body = await request.json()
  const parsed = SRCreateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request body', issues: parsed.error.issues },
      { status: 400 }
    )
  }

  const { personId, returnMode, targetYear, locationMode, locationLat, locationLng, locationName } =
    parsed.data

  if (returnMode === 'specific_year' && targetYear === undefined) {
    return NextResponse.json({ error: 'targetYear is required for specific_year mode' }, { status: 400 })
  }
  if (locationMode === 'custom' && (locationLat === undefined || locationLng === undefined)) {
    return NextResponse.json({ error: 'locationLat and locationLng are required for custom location' }, { status: 400 })
  }

  // Step 3: Read Person (tenant-scoped)
  const person = await prisma.person.findFirst({ where: { id: personId, userId } })
  if (!person) {
    return NextResponse.json({ error: 'Person not found' }, { status: 404 })
  }

  // Step 4: Extract natal Sun longitude from stored chartData
  const chartData = person.chartData as ChartData | null
  const sunPos = chartData?.positions?.find((p) => p.name === 'Sun')
  if (!sunPos || sunPos.longitude === undefined) {
    return NextResponse.json(
      { error: 'Natal chart data not available — recalculate natal chart first' },
      { status: 400 }
    )
  }

  // Step 5: Resolve location
  let lat: number
  let lng: number
  let label: string

  if (locationMode === 'birthplace') {
    lat = person.birthLat
    lng = person.birthLng
    label = person.birthPlace
  } else {
    // custom mode
    lat = locationLat!
    lng = locationLng!
    label = locationName!
  }

  // Step 6: Derive ephemeris params and call service
  const resolvedTargetYear =
    returnMode === 'specific_year' ? targetYear! : new Date().getUTCFullYear()

  const searchFromUTC =
    returnMode === 'specific_year'
      ? `${resolvedTargetYear}-01-01T00:00:00.000Z`
      : new Date().toISOString()

  const serviceUrl = process.env.EPHEMERIS_SERVICE_URL
  const apiKey = process.env.EPHEMERIS_API_KEY

  if (!serviceUrl) {
    return NextResponse.json({ error: 'Ephemeris service not configured' }, { status: 500 })
  }

  let sr: SolarReturnResponse
  try {
    const ephRes = await fetch(`${serviceUrl}/solar-return`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey ?? '',
      },
      body: JSON.stringify({
        natalSunLongitude: sunPos.longitude,
        targetYear: resolvedTargetYear,
        mode: returnMode,
        lat,
        lng,
        searchFromUTC,
      }),
    })

    if (!ephRes.ok) {
      const ephError = await ephRes.json().catch(() => null)
      const detail = ephError?.error ?? `status ${ephRes.status}`
      console.error('[solar-returns/calculate] ephemeris error:', detail)
      return NextResponse.json(
        { error: `Ephemeris service error: ${detail}` },
        { status: 502 }
      )
    }

    sr = (await ephRes.json()) as SolarReturnResponse
  } catch (fetchErr) {
    console.error('[solar-returns/calculate] ephemeris fetch failed:', fetchErr)
    return NextResponse.json(
      { error: 'Ephemeris service unreachable' },
      { status: 502 }
    )
  }

  // Step 7: Upsert SolarReturnChart + Create Report
  // For specific_year mode, always use targetYear (not the UTC year of the return moment)
  // — handles January birthdays whose SR falls in the prior calendar year UTC
  const returnYear =
    returnMode === 'specific_year' ? targetYear! : new Date(sr.returnUTC).getUTCFullYear()

  const srcRecord = await prisma.solarReturnChart.upsert({
    where: { personId_returnYear: { personId, returnYear } },
    create: {
      userId,
      personId,
      returnYear,
      returnDatetime: new Date(sr.returnUTC),
      locationLabel: label,
      locationLat: lat,
      locationLng: lng,
      locationMode,
      chartData: sr as unknown as Prisma.InputJsonValue,
      coverageWindowEnd: new Date(sr.nextReturnUTC),
      generatorVersion: 'v1',
    },
    update: {
      returnDatetime: new Date(sr.returnUTC),
      locationLabel: label,
      locationLat: lat,
      locationLng: lng,
      locationMode,
      chartData: sr as unknown as Prisma.InputJsonValue,
      coverageWindowEnd: new Date(sr.nextReturnUTC),
    },
  })

  const report = await prisma.report.create({
    data: {
      personId,
      userId,
      title: `${person.name} Solar Return ${returnYear}`,
      reportType: 'SOLAR_RETURN',
      contentJson: { type: 'doc', content: [] },
      locationName: label,
      locationLat: lat,
      locationLng: lng,
      solarReturnChartId: srcRecord.id,
    },
    include: {
      person: { select: { id: true, name: true } },
    },
  })

  return NextResponse.json(report, { status: 201 })
}
