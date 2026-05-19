import { describe, it, expect } from 'vitest';
import * as swe from 'sweph';
import { calculateNatalChart } from '../../lib/ephemeris.js';
import {
  findSolarReturn,
  findNearestReturn,
  findSolarReturnForYear,
  jdToUTCString,
} from '../../lib/solar-return.js';

// John Lennon fixture: 1940-10-09T18:30:00Z, Liverpool, UK (53.4°N, -3.0°W)
const LENNON_FIXTURE = {
  birthUTC: '1940-10-09T18:30:00.000Z',
  lat: 53.4,
  lng: -3.0,
};

// Get the precise natal Sun longitude from the actual ephemeris
const LENNON = calculateNatalChart(LENNON_FIXTURE);
const LENNON_SUN_LON = LENNON.positions.find((p) => p.name === 'Sun')!.longitude;

const { SE_SUN, SE_GREG_CAL, SEFLG_SPEED, SEFLG_SWIEPH } = swe.constants as typeof swe.constants & {
  SEFLG_SWIEPH?: number;
};
const EPHE_FLAGS = (SEFLG_SWIEPH ?? 0) | SEFLG_SPEED;

describe('findSolarReturn', () => {
  it('next mode: returns JD within 0-366 days forward from start', () => {
    // Search from March 27, 2026
    const startJD = swe.julday(2026, 3, 27, 0, SE_GREG_CAL);
    const returnJD = findSolarReturn(LENNON_SUN_LON, startJD);

    const delta = returnJD - startJD;
    expect(delta).toBeGreaterThanOrEqual(0);
    expect(delta).toBeLessThanOrEqual(366);
  });

  it('Sun longitude at returned JD is within 0.001 degrees of natal Sun longitude', () => {
    const startJD = swe.julday(2026, 3, 27, 0, SE_GREG_CAL);
    const returnJD = findSolarReturn(LENNON_SUN_LON, startJD);

    const res = swe.calc_ut(returnJD, SE_SUN, EPHE_FLAGS) as { flag: number; data: number[] };
    expect(res.flag).toBeGreaterThanOrEqual(0);

    // Angular difference with wraparound
    let diff = ((res.data[0] - LENNON_SUN_LON) + 360) % 360;
    if (diff > 180) diff -= 360;
    expect(Math.abs(diff)).toBeLessThan(0.001);
  });
});

describe('findNearestReturn', () => {
  it('recent birthday: returns past return (small delta), NOT future return ~358 days out', () => {
    // Find a known 2026 return first
    const startJD2026 = swe.julday(2026, 1, 1, 0, SE_GREG_CAL);
    const knownReturnJD = findSolarReturn(LENNON_SUN_LON, startJD2026);

    // Set "now" to 7 days AFTER the known return
    const nowJD = knownReturnJD + 7;

    const nearestJD = findNearestReturn(LENNON_SUN_LON, nowJD);

    // Should return the past return (within ~10 days before nowJD), not the future one
    const delta = nearestJD - nowJD;
    expect(delta).toBeLessThan(0);       // past return
    expect(Math.abs(delta)).toBeLessThan(10); // within 10 days of now
  });
});

describe('findSolarReturnForYear', () => {
  it('specific year 2025: returned JD falls within calendar year 2025', () => {
    const returnJD = findSolarReturnForYear(LENNON_SUN_LON, 2025);
    expect(returnJD).not.toBeNull();

    const d = swe.revjul(returnJD!, SE_GREG_CAL);
    expect(d.year).toBe(2025);
  });

  it('coverage window: next return is 355-370 days after found return', () => {
    // Find 2026 return
    const returnJD = findSolarReturnForYear(LENNON_SUN_LON, 2026);
    expect(returnJD).not.toBeNull();

    // Find next return — start from returnJD + 2 (avoid floating-point same event)
    const nextReturnJD = findSolarReturn(LENNON_SUN_LON, returnJD! + 2);

    const window = nextReturnJD - returnJD!;
    expect(window).toBeGreaterThan(355);
    expect(window).toBeLessThan(370);
  });
});

describe('jdToUTCString', () => {
  it('returns a valid ISO 8601 UTC string format', () => {
    // Use a known JD: 2026-10-09 00:00:00 UTC
    const knownJD = swe.julday(2026, 10, 9, 0, SE_GREG_CAL);
    const result = jdToUTCString(knownJD);

    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it('correctly converts a known JD to expected date components', () => {
    // 2026-10-09 12:00:00 UTC
    const knownJD = swe.julday(2026, 10, 9, 12, SE_GREG_CAL);
    const result = jdToUTCString(knownJD);

    expect(result.startsWith('2026-10-09T')).toBe(true);
    expect(result).toContain('12:00:00');
  });
});
