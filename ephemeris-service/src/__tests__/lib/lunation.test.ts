import { describe, it, expect } from 'vitest';
import * as swe from 'sweph';
import {
  findLunation,
  currentPhaseAngle,
  phaseName,
  // RED — not yet exported by lunation.ts; lands in plan 08-06
  lunationToFields,
  detectVoidOfCourse,
} from '../../lib/lunation.js';

const { SE_GREG_CAL, SE_SUN, SE_MOON } = swe.constants as typeof swe.constants;
const SEFLG_SWIEPH = (swe.constants as { SEFLG_SWIEPH?: number }).SEFLG_SWIEPH ?? 0;
const EPHE_FLAGS = SEFLG_SWIEPH | swe.constants.SEFLG_SPEED;

const SIGNS = [
  'Aries',
  'Taurus',
  'Gemini',
  'Cancer',
  'Leo',
  'Virgo',
  'Libra',
  'Scorpio',
  'Sagittarius',
  'Capricorn',
  'Aquarius',
  'Pisces',
];

describe('findLunation (existing — Phase 7 baseline)', () => {
  // Source: timeanddate.com / NASA — new moon 2024-12-30 22:27 UTC
  // (RESEARCH §10 Astrodienst gold-standard fixtures, Pitfall 5 cross-year lunation)
  it('new moon at 2024-12-30 22:27 UTC ±5 min when searched backward from 2025-01-15', () => {
    const startJD = swe.julday(2025, 1, 15, 12, SE_GREG_CAL);
    const newMoonJD = findLunation(0, startJD, 'backward');

    // Convert resulting JD to UTC date components
    const d = swe.revjul(newMoonJD, SE_GREG_CAL);
    expect(d.year).toBe(2024);
    expect(d.month).toBe(12);
    expect(d.day).toBe(30);
    // hourFloat is the hour-of-day; 22:27 ≈ 22.45 hours
    expect(d.hour).toBeGreaterThanOrEqual(22);
    expect(d.hour).toBeLessThan(23);
  });

  // Regression guard for the bisection postcondition (currently GREEN —
  // ships as a hard correctness invariant any future refactor must preserve).
  it('result satisfies |signed_diff(Sun-Moon, target)| < 0.0001 deg', () => {
    const startJD = swe.julday(2025, 1, 15, 12, SE_GREG_CAL);
    const newMoonJD = findLunation(0, startJD, 'backward');

    const sun = swe.calc_ut(newMoonJD, SE_SUN, EPHE_FLAGS) as { data: number[] };
    const moon = swe.calc_ut(newMoonJD, SE_MOON, EPHE_FLAGS) as { data: number[] };
    let diff = ((moon.data[0] - sun.data[0]) + 360) % 360;
    if (diff > 180) diff -= 360;
    expect(Math.abs(diff)).toBeLessThan(0.0001);
  });

  it('currentPhaseAngle + phaseName classify the 2024-12-30 new moon as "new"', () => {
    const startJD = swe.julday(2025, 1, 15, 12, SE_GREG_CAL);
    const newMoonJD = findLunation(0, startJD, 'backward');
    const angle = currentPhaseAngle(newMoonJD);
    // Angle should be very near 0 (or 360) at exact new moon
    const wrapped = Math.min(angle, 360 - angle);
    expect(wrapped).toBeLessThan(0.01);
    expect(phaseName(angle)).toBe('new');
  });
});

describe('lunationToFields (Phase 8 — sign+degree enrichment, RED until plan 08-06)', () => {
  // Source: NASA / timeanddate.com — new moon 2024-12-30 22:27 UTC
  // Cross-year boundary fixture per RESEARCH §Pitfall 5
  it('returns { utc, sign, degree } shape', () => {
    const startJD = swe.julday(2025, 1, 15, 12, SE_GREG_CAL);
    const newMoonJD = findLunation(0, startJD, 'backward');
    const fields = lunationToFields(newMoonJD);

    expect(fields).toHaveProperty('utc');
    expect(fields).toHaveProperty('sign');
    expect(fields).toHaveProperty('degree');
    expect(typeof fields.utc).toBe('string');
    expect(SIGNS).toContain(fields.sign);
    expect(fields.degree).toBeGreaterThanOrEqual(0);
    expect(fields.degree).toBeLessThan(30);
  });

  it('cross-year — backward search from 2025-01-15 returns utc starting "2024-"', () => {
    const startJD = swe.julday(2025, 1, 15, 12, SE_GREG_CAL);
    const prevNewMoonJD = findLunation(0, startJD, 'backward');
    const fields = lunationToFields(prevNewMoonJD);
    expect(fields.utc).toMatch(/^2024-/);
  });

  it('cross-year — forward search from 2025-01-15 returns utc starting "2025-"', () => {
    const startJD = swe.julday(2025, 1, 15, 12, SE_GREG_CAL);
    const nextNewMoonJD = findLunation(0, startJD, 'forward');
    const fields = lunationToFields(nextNewMoonJD);
    expect(fields.utc).toMatch(/^2025-/);
  });
});

describe('detectVoidOfCourse (Phase 8 integration smoke — RED until plan 08-06)', () => {
  // Source: serenastro.com — sample JDs from the 2026 window. Detail-level
  // VOC assertions live in voc.test.ts; this file only smoke-tests the symbol.
  it('returns an object with isVOC: boolean', () => {
    const jd = swe.julday(2026, 4, 27, 18, SE_GREG_CAL);
    const result = detectVoidOfCourse(jd);
    expect(typeof result).toBe('object');
    expect(result).toHaveProperty('isVOC');
    expect(typeof result.isVOC).toBe('boolean');
  });
});
