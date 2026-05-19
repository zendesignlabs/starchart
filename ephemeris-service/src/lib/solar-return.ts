import * as swe from 'sweph';
import path from 'path';
import { fileURLToPath } from 'url';

// Set ephemeris path once — mirrors ephemeris.ts approach so tests work standalone
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ephePath = process.env.SE_EPHE_PATH ?? path.resolve(__dirname, '../../ephe');
swe.set_ephe_path(ephePath);

const { SE_SUN, SE_GREG_CAL, SEFLG_SPEED, SEFLG_SWIEPH } = swe.constants as typeof swe.constants & {
  SEFLG_SWIEPH?: number;
};

// Prefer SWIEPH+SPEED when available; otherwise just SPEED (matches ephemeris.ts)
const EPHE_FLAGS = (SEFLG_SWIEPH ?? 0) | SEFLG_SPEED;

/**
 * Find the Julian Day where the Sun's longitude equals natalSunLongitude,
 * searching forward from startJD using Newton-Raphson bisection.
 *
 * Converges in 3-4 iterations (50-iteration safety cap).
 * Precision: |diff| < 0.0001 degrees (~9 seconds of arc).
 * Always returns a JD >= startJD (forward-only search).
 */
export function findSolarReturn(natalSunLongitude: number, startJD: number): number {
  let jd = startJD;

  for (let i = 0; i < 50; i++) {
    const result = swe.calc_ut(jd, SE_SUN, EPHE_FLAGS);
    const res = result as { flag: number; error?: string; data: number[] };

    if (res.flag < 0) {
      throw new Error(
        `Swiss Ephemeris error at iteration ${i}: ${res.error ?? `flag=${res.flag}`}`
      );
    }

    // Angular difference with wraparound handling
    let diff = ((res.data[0] - natalSunLongitude) + 360) % 360;
    if (diff > 180) diff -= 360;

    // Convergence threshold: ~9 seconds of arc precision
    if (Math.abs(diff) < 0.0001) break;

    // Newton step: approximate days per degree
    jd -= diff / 360 * 365.25;
  }

  // If convergence landed before startJD, push forward by ~1 year and refine
  if (jd < startJD) {
    jd += 365.25;
    // One more convergence pass to land on the correct future return
    for (let i = 0; i < 50; i++) {
      const result = swe.calc_ut(jd, SE_SUN, EPHE_FLAGS);
      const res = result as { flag: number; error?: string; data: number[] };

      if (res.flag < 0) {
        throw new Error(`Swiss Ephemeris error at refinement iteration ${i}: flag=${res.flag}`);
      }

      let diff = ((res.data[0] - natalSunLongitude) + 360) % 360;
      if (diff > 180) diff -= 360;

      if (Math.abs(diff) < 0.0001) break;
      jd -= diff / 360 * 365.25;
    }
  }

  return jd;
}

/**
 * Find the nearest solar return to nowJD — bidirectional search.
 *
 * Computes two candidates:
 * - Forward: findSolarReturn from nowJD (next return)
 * - Backward: findSolarReturn from nowJD - 185 (previous return)
 *
 * Returns whichever has smaller |delta| from nowJD.
 * This correctly handles the case where a birthday was recent (picks past return,
 * not the future one 358 days away).
 */
export function findNearestReturn(natalSunLongitude: number, nowJD: number): number {
  const forwardJD = findSolarReturn(natalSunLongitude, nowJD);
  const backwardJD = findSolarReturn(natalSunLongitude, nowJD - 185);

  const forwardDelta = Math.abs(forwardJD - nowJD);
  const backwardDelta = Math.abs(backwardJD - nowJD);

  return backwardDelta <= forwardDelta ? backwardJD : forwardJD;
}

/**
 * Find the solar return occurring within the specified calendar year.
 *
 * Starts search from Jan 1 of targetYear minus 2 days (guard for edge cases).
 * Returns null if the found return falls outside targetYear boundaries.
 */
export function findSolarReturnForYear(natalSunLongitude: number, targetYear: number): number | null {
  const startJD = swe.julday(targetYear, 1, 1, 0, SE_GREG_CAL) - 2;
  const returnJD = findSolarReturn(natalSunLongitude, startJD);

  // Validate the result falls within the target calendar year
  const d = swe.revjul(returnJD, SE_GREG_CAL);
  if (d.year !== targetYear) {
    return null;
  }

  return returnJD;
}

/**
 * Convert a Julian Day number to an ISO 8601 UTC string.
 *
 * Example: jdToUTCString(2461323.1) => "2026-10-09T14:23:07.000Z"
 */
export function jdToUTCString(jd: number): string {
  const d = swe.revjul(jd, SE_GREG_CAL);

  const wholeHours = Math.floor(d.hour);
  const totalSeconds = Math.round((d.hour % 1) * 3600);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  const year = String(d.year).padStart(4, '0');
  const month = String(d.month).padStart(2, '0');
  const day = String(d.day).padStart(2, '0');
  const hh = String(wholeHours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');

  return `${year}-${month}-${day}T${hh}:${mm}:${ss}.000Z`;
}
