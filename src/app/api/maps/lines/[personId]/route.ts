import { prisma } from '@/lib/prisma'
import { auth } from '@/lib/auth/server'
import { NextRequest, NextResponse } from 'next/server'
import type { AcgLine } from '@/types/map'

const PLANET_COLORS: Record<string, string> = {
  sun:     '#FFD700',
  moon:    '#C0C0C0',
  mercury: '#90EE90',
  venus:   '#FFB6C1',
  mars:    '#FF6347',
  jupiter: '#DEB887',
  saturn:  '#D2B48C',
  uranus:  '#40E0D0',
  neptune: '#9370DB',
  pluto:   '#8B4513',
}

// AC: solid weight 2, DC: dashed weight 1.5, MC: solid weight 2, IC: dashed weight 1.5
const LINE_TYPE_STYLES: Record<string, { weight: number; dashed: boolean }> = {
  AC: { weight: 2,   dashed: false },
  DC: { weight: 1.5, dashed: true  },
  MC: { weight: 2,   dashed: false },
  IC: { weight: 1.5, dashed: true  },
}

interface RawAcgLine {
  planet: string
  lineType: string
  coordinates: [number, number][]
}

// Ephemeris service stores acgLines as a flat dict: { "Sun_MC": [[lng,lat],...] }
// Transform to array format expected by this route.
function normalizeAcgLines(raw: unknown): RawAcgLine[] {
  if (!raw) return []
  if (Array.isArray(raw)) return raw as RawAcgLine[]
  if (typeof raw === 'object') {
    return Object.entries(raw as Record<string, [number, number][]>).map(([key, coordinates]) => {
      const underscoreIdx = key.lastIndexOf('_')
      const planet = key.slice(0, underscoreIdx).toLowerCase()
      const lineType = key.slice(underscoreIdx + 1)
      return { planet, lineType, coordinates }
    })
  }
  return []
}

interface ChartDataWithAcg {
  acgLines?: unknown
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ personId: string }> }
) {
  const { data: session } = await auth.getSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const userId = session.user.id

  const { personId } = await params

  // Verify person ownership before returning map lines
  const person = await prisma.person.findUnique({ where: { id: personId, userId } })

  if (!person) {
    return NextResponse.json({ error: 'Person not found' }, { status: 404 })
  }

  if (!person.chartData) {
    return NextResponse.json({ error: 'Chart not calculated yet' }, { status: 404 })
  }

  const chartData = person.chartData as ChartDataWithAcg
  const rawLines: RawAcgLine[] = normalizeAcgLines(chartData.acgLines)

  const lines: AcgLine[] = rawLines.map(raw => {
    const style = LINE_TYPE_STYLES[raw.lineType] ?? { weight: 1.5, dashed: false }
    return {
      planet:      raw.planet,
      lineType:    raw.lineType,
      coordinates: raw.coordinates,
      color:       PLANET_COLORS[raw.planet.toLowerCase()] ?? '#FFFFFF',
      weight:      style.weight,
      dashed:      style.dashed,
      visible:     true,
    }
  })

  return NextResponse.json({ lines })
}
