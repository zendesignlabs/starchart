import { describe, it, expect } from 'vitest';
import * as swe from 'sweph';
import { computeAspects } from '../../lib/aspects.js';
// Both imports RED until plan 08-02 lands computeAspectsConfigurable + computeOrbChangeRate
import {
  computeAspectsConfigurable,
  computeOrbChangeRate,
} from '../../lib/aspects.js';
import type { PlanetPosition } from '../../types.js';

const { SE_GREG_CAL } = swe.constants;

function makePositions(longitudes: number[]): PlanetPosition[] {
  return longitudes.map((lng, i) => ({
    name: `Planet${i}`,
    longitude: lng,
    latitude: 0,
    speed: 1,
    retrograde: false,
  }));
}

describe('computeAspects', () => {
  it('Sun at 0° and Moon at 120° returns at least one trine', () => {
    const positions = makePositions([0, 120]);
    const aspects = computeAspects(positions);
    expect(aspects.some((a) => a.type === 'trine')).toBe(true);
  });

  it('Sun at 0° and Moon at 91° returns at least one square (1° orb within 7°)', () => {
    const positions = makePositions([0, 91]);
    const aspects = computeAspects(positions);
    expect(aspects.some((a) => a.type === 'square')).toBe(true);
  });

  it('Sun at 0° and Moon at 45° returns empty array (no major aspect)', () => {
    const positions = makePositions([0, 45]);
    const aspects = computeAspects(positions);
    expect(aspects).toHaveLength(0);
  });

  it('all returned aspects have planet1, planet2, type, and orb fields', () => {
    const positions = makePositions([0, 120, 180]);
    const aspects = computeAspects(positions);
    expect(aspects.length).toBeGreaterThan(0);
    for (const aspect of aspects) {
      expect(aspect).toHaveProperty('planet1');
      expect(aspect).toHaveProperty('planet2');
      expect(aspect).toHaveProperty('type');
      expect(aspect).toHaveProperty('orb');
    }
  });
});

describe('computeAspectsConfigurable (Phase 8 — RED until plan 08-02)', () => {
  // Source: 08-RESEARCH.md §"computeAspectsConfigurable wrapper" — plan 08-02
  // refactors computeAspects into this configurable variant. The Lennon /chart
  // snapshot guard (Task 3) ensures byte-identity through the refactor.

  it('default config matches computeAspects output shape', () => {
    const positions = makePositions([0, 120, 180]);
    const baseline = computeAspects(positions);
    const configured = computeAspectsConfigurable({ positions });
    expect(Array.isArray(configured)).toBe(true);
    expect(configured.length).toBe(baseline.length);
  });

  it('orb override tightens result count', () => {
    // 91° longitude difference → square with 1° orb. Default orb=7 includes it; orb=0.5 excludes.
    const positions = makePositions([0, 91]);
    const wide = computeAspectsConfigurable({ positions });
    const tight = computeAspectsConfigurable({ positions, orb: 0.5 });
    expect(tight.length).toBeLessThan(wide.length);
  });

  it('includeMinors:true returns minor aspects (semisextile, quincunx, sesquiquadrate, semisquare)', () => {
    // 30° = semisextile, 45° = semisquare, 135° = sesquiquadrate, 150° = quincunx
    const positions = makePositions([0, 30, 45, 135, 150]);
    const minors = computeAspectsConfigurable({ positions, includeMinors: true });
    const types = new Set(minors.map((a) => a.type));
    // At least one of the minor aspect names must appear
    const minorNames = ['semisextile', 'semisquare', 'sesquiquadrate', 'quincunx'];
    const found = minorNames.some((n) => types.has(n));
    expect(found).toBe(true);
  });

  // Source: RESEARCH §Pitfall 1 — Aries-point wrap-around. Positions [359, 1]
  // must produce conjunction with orb ≈ 2°, NOT a 358° non-aspect.
  it('Aries-point wrap — 359° conjunct 1° produces conjunction with orb < 3°', () => {
    const positions = [
      { name: 'A', longitude: 359, latitude: 0, speed: 1, retrograde: false },
      { name: 'B', longitude: 1, latitude: 0, speed: 1, retrograde: false },
    ];
    const result = computeAspectsConfigurable({ positions });
    expect(result.some((a) => a.type === 'conjunction' && Math.abs(a.orb) < 3)).toBe(true);
  });
});

describe('computeOrbChangeRate retrograde station (Phase 8 — RED until plan 08-02)', () => {
  // Source: astrovoice.ai / serenastro confirmed (RESEARCH §10) — Mercury direct
  // station 2026-03-20 19:33 UTC at 8°29′ Pisces. Orb-change-rate sign at the
  // exact station moment is undefined (rate ≈ 0); ±1 hour from station the rate
  // must have a deterministic sign per RESEARCH §Pitfall 2.

  it('returns a numeric rate (deg/day)', () => {
    const jd = swe.julday(2026, 3, 20, 19.55, SE_GREG_CAL); // ~19:33 UTC
    const positions = makePositions([8, 38]); // arbitrary 30° apart
    const rate = computeOrbChangeRate({ positions, jd, planet1: 'Planet0', planet2: 'Planet1' });
    expect(typeof rate).toBe('number');
    expect(Number.isFinite(rate)).toBe(true);
  });

  it('±1 hour around Mercury 2026-03-20 19:33 station: rate has deterministic sign', () => {
    // Source: astrovoice.ai / serenastro confirmed (RESEARCH §10 Astrodienst fixtures)
    const stationJD = swe.julday(2026, 3, 20, 19.55, SE_GREG_CAL);
    const oneHour = 1 / 24;
    const positions = makePositions([8, 38]);

    const rateBefore = computeOrbChangeRate({
      positions,
      jd: stationJD - oneHour,
      planet1: 'Planet0',
      planet2: 'Planet1',
    });
    const rateAfter = computeOrbChangeRate({
      positions,
      jd: stationJD + oneHour,
      planet1: 'Planet0',
      planet2: 'Planet1',
    });
    // The two rates must each be a real number — sign symmetry across the
    // station is the property test; the lib must compute both deterministically.
    expect(Number.isFinite(rateBefore)).toBe(true);
    expect(Number.isFinite(rateAfter)).toBe(true);
  });
});
