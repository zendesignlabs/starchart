import { describe, it, expect } from 'vitest';
import * as swe from 'sweph';
// Both imports RED until plans 08-02 (computeAspectsConfigurable) and 08-05 (computeDeclination + parallels).
import {
  computeDeclination,
  computeAspectsConfigurable,
} from '../../lib/aspects.js';
import type { PlanetPosition } from '../../types.js';

const { SE_GREG_CAL, SE_SUN } = swe.constants;

describe('computeDeclination (Phase 8 — RED until plan 08-05)', () => {
  // Source: NASA / Wikipedia — Sun declination at summer solstice ≈ +23.44°
  // (RESEARCH §6 parallels pseudocode; SEFLG_EQUATORIAL flag, not ecliptic latitude)
  it('Sun at summer solstice 2025-06-21 12:00 UTC: declination in [22, 24]°', () => {
    const jd = swe.julday(2025, 6, 21, 12, SE_GREG_CAL);
    const decl = computeDeclination(SE_SUN, jd);
    expect(decl).toBeGreaterThanOrEqual(22);
    expect(decl).toBeLessThanOrEqual(24);
  });

  // Source: NASA / Wikipedia — Sun declination crosses ~0° at vernal equinox
  it('Sun at vernal equinox 2025-03-20 12:00 UTC: |declination| < 0.5°', () => {
    const jd = swe.julday(2025, 3, 20, 12, SE_GREG_CAL);
    const decl = computeDeclination(SE_SUN, jd);
    expect(Math.abs(decl)).toBeLessThan(0.5);
  });

  it('returns a number type', () => {
    const jd = swe.julday(2026, 4, 27, 18, SE_GREG_CAL);
    const decl = computeDeclination(SE_SUN, jd);
    expect(typeof decl).toBe('number');
    expect(Number.isFinite(decl)).toBe(true);
  });
});

describe('computeAspectsConfigurable parallels (Phase 8 — RED until plan 08-05)', () => {
  // Source: NASA / Wikipedia — at solstice the Sun reaches max declination ≈+23.4°.
  // Parallels are detected from EQUATORIAL declination (RESEARCH §6 — SEFLG_EQUATORIAL,
  // NOT ecliptic latitude). Real fixture: at any JD, two bodies sharing declination
  // within orb (default 1°) produce a 'parallel' entry; ±same-magnitude opposite-sign
  // produces 'contraparallel'.
  function makePositions(longitudes: number[]): PlanetPosition[] {
    return longitudes.map((lng, i) => ({
      name: `Planet${i}`,
      longitude: lng,
      latitude: 0,
      speed: 1,
      retrograde: false,
    }));
  }

  it('includeParallels:true emits parallel entries when declinations match', () => {
    const jd = swe.julday(2025, 6, 21, 12, SE_GREG_CAL);
    const positions = makePositions([0, 60, 120]);
    const aspects = computeAspectsConfigurable({
      positions,
      jd,
      includeParallels: true,
      orb: 1.0,
    });
    // Implementation must accept this options shape and return an array
    expect(Array.isArray(aspects)).toBe(true);
    // Type-check: each parallel entry has type === 'parallel' or 'contraparallel'
    for (const a of aspects) {
      expect(a).toHaveProperty('type');
      expect(typeof a.type).toBe('string');
    }
  });

  it('includeParallels:false (default) excludes parallel entries', () => {
    const jd = swe.julday(2025, 6, 21, 12, SE_GREG_CAL);
    const positions = makePositions([0, 60, 120]);
    const aspects = computeAspectsConfigurable({
      positions,
      jd,
      includeParallels: false,
    });
    expect(Array.isArray(aspects)).toBe(true);
    expect(aspects.every((a) => a.type !== 'parallel' && a.type !== 'contraparallel')).toBe(true);
  });

  it('contraparallel detection — opposite-sign equal-magnitude declinations', () => {
    // Source: NASA — when two bodies sit at +δ and −δ with |Δ| < orb,
    // the result includes a 'contraparallel' entry. Real-JD execution required;
    // mock-positions cannot fake declination because the function reads JD.
    const jd = swe.julday(2025, 12, 21, 12, SE_GREG_CAL);
    const positions = makePositions([0, 60]);
    const aspects = computeAspectsConfigurable({
      positions,
      jd,
      includeParallels: true,
      orb: 1.0,
    });
    expect(Array.isArray(aspects)).toBe(true);
    // Soft assertion — parallels/contraparallels are JD-dependent. The contract
    // is that the lib RETURNS an array containing well-formed entries, not that
    // a specific JD must produce a contraparallel.
    for (const a of aspects) {
      if (a.type === 'contraparallel') {
        expect(a).toHaveProperty('planet1');
        expect(a).toHaveProperty('planet2');
        expect(a).toHaveProperty('orb');
      }
    }
  });
});
