import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../../server.js';
import { calculateNatalChart } from '../../lib/ephemeris.js';

describe('POST /solar-return', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  let lennonSunLon: number;

  beforeAll(async () => {
    process.env.EPHEMERIS_API_KEY = 'test-key';
    app = await buildApp();
    await app.ready();
    // Get exact Lennon natal Sun longitude from the ephemeris
    const chart = calculateNatalChart({ birthUTC: '1940-10-09T18:30:00.000Z', lat: 53.4, lng: -3.0 });
    lennonSunLon = chart.positions.find(p => p.name === 'Sun')!.longitude;
  });

  afterAll(async () => {
    await app.close();
  });

  // EPHEM-02: Response shape — positions length 12, houses.asc 0-360, aspects non-empty
  it('next mode returns response with 12 positions, valid houses, and non-empty aspects', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/solar-return',
      headers: { 'x-api-key': 'test-key' },
      payload: {
        natalSunLongitude: lennonSunLon,
        targetYear: 2026,
        mode: 'next',
        lat: 53.4,
        lng: -3.0,
        searchFromUTC: '2026-03-01T00:00:00.000Z',
      },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();

    // positions: exactly 12 planets (Sun through Pluto + Node + Chiron + Lilith)
    expect(body.positions).toBeInstanceOf(Array);
    expect(body.positions.length).toBe(12);
    // Each position has required fields
    expect(body.positions[0]).toHaveProperty('name');
    expect(body.positions[0]).toHaveProperty('longitude');

    // houses: asc in 0-360 range, cusps array of 12
    expect(body.houses).toBeDefined();
    expect(body.houses.asc).toBeGreaterThanOrEqual(0);
    expect(body.houses.asc).toBeLessThan(360);
    expect(body.houses.cusps).toBeInstanceOf(Array);
    expect(body.houses.cusps.length).toBe(12);

    // aspects: non-empty array
    expect(body.aspects).toBeInstanceOf(Array);
    expect(body.aspects.length).toBeGreaterThan(0);
    expect(body.aspects[0]).toHaveProperty('planet1');
    expect(body.aspects[0]).toHaveProperty('planet2');
    expect(body.aspects[0]).toHaveProperty('type');

    // returnUTC and nextReturnUTC are ISO strings
    expect(body.returnUTC).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    expect(body.nextReturnUTC).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    expect(body.calculatedAt).toBeDefined();
  });

  // EPHEM-01: nearest mode dispatches correctly (returns past return when birthday was recent)
  it('nearest mode returns the closest return to searchFromUTC', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/solar-return',
      headers: { 'x-api-key': 'test-key' },
      payload: {
        natalSunLongitude: lennonSunLon,
        targetYear: 2025,
        mode: 'nearest',
        lat: 53.4,
        lng: -3.0,
        searchFromUTC: '2025-10-16T00:00:00.000Z', // ~7 days after Lennon's Oct 9 birthday
      },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    // The nearest return should be the Oct 2025 return (days ago), not Oct 2026 (months away)
    const returnDate = new Date(body.returnUTC);
    expect(returnDate.getFullYear()).toBe(2025);
    expect(returnDate.getMonth()).toBe(9); // October (0-indexed)
  });

  // EPHEM-01: specific_year mode dispatches correctly
  it('specific_year mode returns the return within the target calendar year', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/solar-return',
      headers: { 'x-api-key': 'test-key' },
      payload: {
        natalSunLongitude: lennonSunLon,
        targetYear: 2025,
        mode: 'specific_year',
        lat: 53.4,
        lng: -3.0,
        searchFromUTC: '2025-01-01T00:00:00.000Z',
      },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    const returnDate = new Date(body.returnUTC);
    expect(returnDate.getFullYear()).toBe(2025);
  });

  // EPHEM-03: nextReturnUTC is 355-370 days after returnUTC
  it('nextReturnUTC is 355-370 days after returnUTC', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/solar-return',
      headers: { 'x-api-key': 'test-key' },
      payload: {
        natalSunLongitude: lennonSunLon,
        targetYear: 2026,
        mode: 'next',
        lat: 53.4,
        lng: -3.0,
        searchFromUTC: '2026-03-01T00:00:00.000Z',
      },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    const returnMs = new Date(body.returnUTC).getTime();
    const nextReturnMs = new Date(body.nextReturnUTC).getTime();
    const daysDiff = (nextReturnMs - returnMs) / (1000 * 60 * 60 * 24);
    expect(daysDiff).toBeGreaterThan(355);
    expect(daysDiff).toBeLessThan(370);
  });

  // EPHEM-04: route accepts natalSunLongitude as input (no birthUTC recomputation)
  it('rejects request missing natalSunLongitude', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/solar-return',
      headers: { 'x-api-key': 'test-key' },
      payload: {
        targetYear: 2026,
        mode: 'next',
        lat: 53.4,
        lng: -3.0,
        searchFromUTC: '2026-03-01T00:00:00.000Z',
      },
    });
    expect(response.statusCode).toBe(400);
  });
});
