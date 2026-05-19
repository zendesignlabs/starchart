import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock auth before importing the route to avoid loading Neon Auth/next headers in Vitest.
vi.mock('@/lib/auth/server', () => ({
  auth: {
    getSession: vi.fn(),
  },
}))

// Mock prisma
vi.mock('@/lib/prisma', () => ({
  prisma: {
    person: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}))

import { POST } from '@/app/api/people/[id]/calculate-chart/route'
import { prisma } from '@/lib/prisma'
import { auth } from '@/lib/auth/server'

// Mock global fetch
vi.stubGlobal('fetch', vi.fn())

// Helper to build a Request + params like Next.js provides
function makeRequest(id: string) {
  return {
    req: new Request('http://localhost/api/people/' + id + '/calculate-chart', { method: 'POST' }),
    params: Promise.resolve({ id }),
  }
}

describe('POST /api/people/[id]/calculate-chart', () => {
  const mockFindUnique = prisma.person.findUnique as ReturnType<typeof vi.fn>
  const mockUpdate = prisma.person.update as ReturnType<typeof vi.fn>
  const mockFetch = fetch as ReturnType<typeof vi.fn>

  const mockPerson = {
    id: 'person-123',
    userId: 'user-1',
    name: 'Test Person',
    birthDatetime: new Date('1990-06-15T12:00:00Z'),
    birthLat: 40.7128,
    birthLng: -74.006,
    birthPlace: 'New York, USA',
    chartData: null,
  }

  const mockChartData = {
    positions: { sun: { longitude: 84.5 } },
    houses: [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330],
    aspects: [],
    acgLines: [],
    calculatedAt: '2026-03-16T00:00:00Z',
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(auth.getSession).mockResolvedValue({ data: { user: { id: 'user-1' } } } as any)
    process.env.EPHEMERIS_SERVICE_URL = 'http://localhost:3001'
    process.env.EPHEMERIS_API_KEY = 'test-key'
  })

  it('happy path: calls ephemeris service and stores chartData, returns cache-busting updatedAt', async () => {
    const updatedAt = new Date('2026-05-15T20:00:00.000Z')
    mockFindUnique.mockResolvedValue(mockPerson)
    mockUpdate.mockResolvedValue({ ...mockPerson, chartData: mockChartData, updatedAt })
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => mockChartData,
    })

    const { req, params } = makeRequest('person-123')
    const response = await POST(req, { params })
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body).toEqual({ ok: true, updatedAt: updatedAt.toISOString() })
    expect(mockFindUnique).toHaveBeenCalledWith({ where: { id: 'person-123', userId: 'user-1' } })
    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: 'person-123', userId: 'user-1' },
      data: { chartData: mockChartData },
    })
  })

  it('returns 404 when person is not found (prisma returns null)', async () => {
    mockFindUnique.mockResolvedValue(null)
    mockFetch.mockResolvedValue({ ok: true, json: async () => mockChartData })

    const { req, params } = makeRequest('unknown-id')
    const response = await POST(req, { params })
    const body = await response.json()

    expect(response.status).toBe(404)
    expect(body).toEqual({ error: 'Person not found' })
    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it('returns 502 when ephemeris service returns non-200', async () => {
    mockFindUnique.mockResolvedValue(mockPerson)
    mockFetch.mockResolvedValue({ ok: false, status: 503, json: async () => ({ error: 'unavailable' }) })

    const { req, params } = makeRequest('person-123')
    const response = await POST(req, { params })
    const body = await response.json()

    expect(response.status).toBe(502)
    expect(body).toEqual({ error: 'Ephemeris service error: unavailable' })
    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it('returns 500 when EPHEMERIS_SERVICE_URL env var is missing', async () => {
    delete process.env.EPHEMERIS_SERVICE_URL

    const { req, params } = makeRequest('person-123')
    const response = await POST(req, { params })
    const body = await response.json()

    expect(response.status).toBe(500)
    expect(body.error).toBeTruthy()
    expect(mockFindUnique).not.toHaveBeenCalled()
  })
})
