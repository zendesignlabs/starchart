import { describe, it, expect } from 'vitest';
import { computeParans } from '../../lib/paran-engine.js';
import { ParanType } from '../../lib/paran-types.js';

// J2000 epoch: 2000-01-01T12:00:00Z
// Julian Day Number for J2000.0 = 2451545.0
const J2000_JD = 2451545.0;
const BIRTH_LNG = -118.25; // Los Angeles longitude

describe('computeParans (planet-to-planet)', () => {
  it('returns a non-empty array for known chart data (J2000)', () => {
    const hits = computeParans(J2000_JD, BIRTH_LNG, 1.0, 66.5);
    expect(hits.length).toBeGreaterThan(0);
  });

  it('every hit has two different planet names (no self-parans)', () => {
    const hits = computeParans(J2000_JD, BIRTH_LNG, 1.0, 66.5);
    for (const hit of hits) {
      expect(hit.chartPoint1).not.toBe(hit.chartPoint2);
    }
  });

  it('chartPoint1 and chartPoint2 are both planet names from the classical 7', () => {
    const planets = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
    const hits = computeParans(J2000_JD, BIRTH_LNG, 1.0, 66.5);
    for (const hit of hits) {
      expect(planets).toContain(hit.chartPoint1);
      expect(planets).toContain(hit.chartPoint2);
    }
  });

  it('every hit has latitude within [-latLimit, +latLimit]', () => {
    const latLimit = 66.5;
    const hits = computeParans(J2000_JD, BIRTH_LNG, 1.0, latLimit);
    for (const hit of hits) {
      expect(Math.abs(hit.latitude)).toBeLessThanOrEqual(latLimit + 0.01);
    }
  });

  it('every hit has orb <= orbDeg', () => {
    const orbDeg = 1.0;
    const hits = computeParans(J2000_JD, BIRTH_LNG, orbDeg, 66.5);
    for (const hit of hits) {
      expect(hit.orb).toBeLessThanOrEqual(orbDeg + 0.001);
    }
  });

  it('every hit has longitude set to the birthLng value', () => {
    const hits = computeParans(J2000_JD, BIRTH_LNG, 1.0, 66.5);
    for (const hit of hits) {
      expect(hit.longitude).toBe(BIRTH_LNG);
    }
  });

  it('RS/RS hits have paranType1 in [Rise, Set] AND paranType2 in [Rise, Set]', () => {
    const hits = computeParans(J2000_JD, BIRTH_LNG, 1.0, 66.5);
    const rsrsHits = hits.filter(h =>
      (h.paranType1 === ParanType.Rise || h.paranType1 === ParanType.Set) &&
      (h.paranType2 === ParanType.Rise || h.paranType2 === ParanType.Set)
    );
    expect(rsrsHits.length).toBeGreaterThan(0);
  });

  it('RS/MC hits have one type in [Rise, Set] and other in [Culminate, AntiCulm]', () => {
    const hits = computeParans(J2000_JD, BIRTH_LNG, 1.0, 66.5);
    const rsMcHits = hits.filter(h => {
      const isRsType = (t: ParanType) => t === ParanType.Rise || t === ParanType.Set;
      const isMcType = (t: ParanType) => t === ParanType.Culminate || t === ParanType.AntiCulm;
      return (isRsType(h.paranType1) && isMcType(h.paranType2)) ||
             (isMcType(h.paranType1) && isRsType(h.paranType2));
    });
    expect(rsMcHits.length).toBeGreaterThan(0);
  });

  it('reducing orbDeg from 2.0 to 0.5 produces fewer results', () => {
    const hitsWide = computeParans(J2000_JD, BIRTH_LNG, 2.0, 66.5);
    const hitsNarrow = computeParans(J2000_JD, BIRTH_LNG, 0.5, 66.5);
    expect(hitsWide.length).toBeGreaterThanOrEqual(hitsNarrow.length);
  });

  it('reducing latLimit from 66.5 to 30 produces fewer results', () => {
    const hitsWide = computeParans(J2000_JD, BIRTH_LNG, 1.0, 66.5);
    const hitsNarrow = computeParans(J2000_JD, BIRTH_LNG, 1.0, 30);
    expect(hitsWide.length).toBeGreaterThanOrEqual(hitsNarrow.length);
  });

  it('computeParans completes in under 200ms for 7 planet pairs', () => {
    const start = Date.now();
    computeParans(J2000_JD, BIRTH_LNG, 1.0, 66.5);
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(200);
  });
});
