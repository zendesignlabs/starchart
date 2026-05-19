import { describe, it, expect } from 'vitest';
import { calculateNatalChart } from '../../lib/ephemeris.js';

// John Lennon fixture: 1940-10-09T18:30:00Z, Liverpool, UK (53.4°N, -3.0°W)
const LENNON_FIXTURE = {
  birthUTC: '1940-10-09T18:30:00.000Z',
  lat: 53.4,
  lng: -3.0,
};

describe('calculateNatalChart', () => {
  it('returns positions array of length 12', () => {
    const result = calculateNatalChart(LENNON_FIXTURE);
    expect(result.positions).toHaveLength(12);
  });

  it('Sun longitude for Lennon fixture is in Libra range (~180–210)', () => {
    const result = calculateNatalChart(LENNON_FIXTURE);
    const sun = result.positions.find((p) => p.name === 'Sun');
    expect(sun).toBeDefined();
    expect(sun!.longitude).toBeGreaterThan(190);
    expect(sun!.longitude).toBeLessThan(200);
  });

  it('houses.asc is a valid degree (0–360)', () => {
    const result = calculateNatalChart(LENNON_FIXTURE);
    expect(result.houses.asc).toBeGreaterThanOrEqual(0);
    expect(result.houses.asc).toBeLessThan(360);
  });

  it('houses.cusps has exactly 12 elements', () => {
    const result = calculateNatalChart(LENNON_FIXTURE);
    expect(result.houses.cusps).toHaveLength(12);
  });
});
