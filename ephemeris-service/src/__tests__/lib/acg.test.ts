import { describe, it, expect } from 'vitest';
import * as swe from 'sweph';
import { computeACGLines } from '../../lib/acg.js';

const { SE_GREG_CAL } = swe.constants;

// John Lennon birth fixture: 1940-10-09T18:30Z, Liverpool (lat=53.4, lng=-3.0)
const jd = swe.julday(1940, 10, 9, 18.5, SE_GREG_CAL);
const BIRTH_LAT = 53.4;
const BIRTH_LNG = -3.0;

describe('computeACGLines', () => {
  it('returns an object for Lennon fixture', () => {
    const result = computeACGLines(jd, BIRTH_LAT, BIRTH_LNG);
    expect(result).toBeDefined();
    expect(typeof result).toBe('object');
  });

  it('has MC, AC, DC, IC keys for Sun and Moon', () => {
    const result = computeACGLines(jd, BIRTH_LAT, BIRTH_LNG);
    for (const line of ['Sun_MC', 'Sun_AC', 'Sun_DC', 'Sun_IC', 'Moon_MC', 'Moon_AC', 'Moon_DC', 'Moon_IC']) {
      expect(result).toHaveProperty(line);
    }
  });

  it('each coordinate array has length > 0', () => {
    const result = computeACGLines(jd, BIRTH_LAT, BIRTH_LNG);
    for (const key of Object.keys(result)) {
      expect(result[key].length).toBeGreaterThan(0);
    }
  });

  it('no coordinate pair has lat outside [-66, 66]', () => {
    const result = computeACGLines(jd, BIRTH_LAT, BIRTH_LNG);
    for (const key of Object.keys(result)) {
      for (const [, lat] of result[key]) {
        expect(lat).toBeGreaterThanOrEqual(-66);
        expect(lat).toBeLessThanOrEqual(66);
      }
    }
  });

  it('each coordinate pair is [number, number] (lng, lat format)', () => {
    const result = computeACGLines(jd, BIRTH_LAT, BIRTH_LNG);
    for (const key of Object.keys(result)) {
      for (const pair of result[key]) {
        expect(Array.isArray(pair)).toBe(true);
        expect(pair.length).toBe(2);
        expect(typeof pair[0]).toBe('number');
        expect(typeof pair[1]).toBe('number');
      }
    }
  });
});
