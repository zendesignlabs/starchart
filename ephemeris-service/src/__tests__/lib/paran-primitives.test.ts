import { describe, it, expect } from 'vitest';
import { getAngleContacts, orbWithinLimit, bisectParanLatitude } from '../../lib/paran-primitives.js';

describe('getAngleContacts', () => {
  it('returns correct contacts for equatorial body on equator (ra=90, dec=0, lat=0)', () => {
    const contacts = getAngleContacts(90, 0, 0);
    expect(contacts).not.toBeNull();
    // cos(H) = -tan(0)*tan(0) = 0, so SDA = 90 degrees
    // riseHA = 90 - 90 = 0
    // setHA = 90 + 90 = 180
    // culminateRA = 90
    // antiCulmRA = 270
    expect(contacts!.riseHA).toBeCloseTo(0, 5);
    expect(contacts!.setHA).toBeCloseTo(180, 5);
    expect(contacts!.culminateRA).toBeCloseTo(90, 5);
    expect(contacts!.antiCulmRA).toBeCloseTo(270, 5);
  });

  it('returns null for circumpolar body (lat=70, dec=25)', () => {
    // |-tan(70) * tan(25)| = 2.747 * 0.466 = 1.28 > 1 => circumpolar
    const contacts = getAngleContacts(0, 25, 70);
    expect(contacts).toBeNull();
  });

  it('returns null for southern circumpolar body (lat=-70, dec=-25)', () => {
    const contacts = getAngleContacts(0, -25, -70);
    expect(contacts).toBeNull();
  });

  it('returns valid contacts for mid-latitude observer (ra=180, dec=10, lat=45)', () => {
    const contacts = getAngleContacts(180, 10, 45);
    expect(contacts).not.toBeNull();
    // SDA = acos(-tan(45)*tan(10)) = acos(-0.1763) ~ 100.15 degrees
    expect(contacts!.culminateRA).toBeCloseTo(180, 5);
    expect(contacts!.antiCulmRA).toBeCloseTo(0, 4);
    expect(contacts!.riseHA).toBeGreaterThanOrEqual(0);
    expect(contacts!.riseHA).toBeLessThan(360);
    expect(contacts!.setHA).toBeGreaterThanOrEqual(0);
    expect(contacts!.setHA).toBeLessThan(360);
  });

  it('returns 0-360 bounded values for wrap-around cases', () => {
    // ra=10, dec=0 at equator: riseHA = 10 - 90 = -80 => should wrap to 280
    const contacts = getAngleContacts(10, 0, 0);
    expect(contacts).not.toBeNull();
    expect(contacts!.riseHA).toBeCloseTo(280, 4);
    expect(contacts!.setHA).toBeCloseTo(100, 4);
    expect(contacts!.antiCulmRA).toBeCloseTo(190, 5);
  });
});

describe('orbWithinLimit', () => {
  it('returns within=true when diff < orb (0.5 < 1.0)', () => {
    const result = orbWithinLimit(100, 100.5, 1.0);
    expect(result.within).toBe(true);
    expect(result.orb).toBeCloseTo(0.5, 5);
  });

  it('returns within=false when diff > orb (2.0 > 1.0)', () => {
    const result = orbWithinLimit(100, 102, 1.0);
    expect(result.within).toBe(false);
    expect(result.orb).toBeCloseTo(2.0, 5);
  });

  it('returns within=true for wrap-around case (359, 1, orb=2)', () => {
    const result = orbWithinLimit(359, 1, 2.0);
    expect(result.within).toBe(true);
    expect(result.orb).toBeCloseTo(2.0, 5);
  });

  it('returns within=true for wrap-around case (0, 359, orb=1.5)', () => {
    const result = orbWithinLimit(0, 359, 1.5);
    expect(result.within).toBe(true);
    expect(result.orb).toBeCloseTo(1.0, 5);
  });

  it('returns within=true at exact boundary (orb equals limit)', () => {
    const result = orbWithinLimit(100, 101, 1.0);
    expect(result.within).toBe(true);
    expect(result.orb).toBeCloseTo(1.0, 5);
  });

  it('returns within=false when diff is 180 degrees (opposite)', () => {
    const result = orbWithinLimit(0, 180, 1.0);
    expect(result.within).toBe(false);
    expect(result.orb).toBeCloseTo(180, 5);
  });
});

describe('bisectParanLatitude', () => {
  it('finds zero crossing within expected precision (small bracket)', () => {
    // linear function: crosses zero at lat=40
    // Use 0.5 degree bracket as per plan spec
    const timeDiffFn = (lat: number) => lat - 40;
    const result = bisectParanLatitude(timeDiffFn, 39.75, 40.25);
    expect(result).not.toBeNull();
    expect(Math.abs(result! - 40)).toBeLessThan(0.02);
  });

  it('finds zero crossing near bracket boundary', () => {
    // crosses at lat=29.5
    const timeDiffFn = (lat: number) => lat - 29.5;
    const result = bisectParanLatitude(timeDiffFn, 28, 31);
    expect(result).not.toBeNull();
    expect(result!).toBeCloseTo(29.5, 1);
  });

  it('returns null when timeDiffFn returns null (circumpolar)', () => {
    // Always null — circumpolar at all latitudes in range
    const timeDiffFn = (_lat: number): number | null => null;
    const result = bisectParanLatitude(timeDiffFn, 60, 70);
    expect(result).toBeNull();
  });

  it('achieves <= 0.02 degree precision with default 5 iterations from 0.5 deg bracket', () => {
    // exact zero at 45.3
    const timeDiffFn = (lat: number) => lat - 45.3;
    const result = bisectParanLatitude(timeDiffFn, 45.0, 45.5, 5);
    expect(result).not.toBeNull();
    expect(Math.abs(result! - 45.3)).toBeLessThan(0.02);
  });
});
