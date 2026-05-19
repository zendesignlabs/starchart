import * as swe from 'sweph';
import path from 'path';
import { fileURLToPath } from 'url';
import { jdToUTCString } from './solar-return.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ephePath = process.env.SE_EPHE_PATH ?? path.resolve(__dirname, '../../ephe');
swe.set_ephe_path(ephePath);

const { SE_SUN, SE_MOON, SEFLG_SPEED, SEFLG_SWIEPH } = swe.constants as typeof swe.constants & {
  SEFLG_SWIEPH?: number;
};
const EPHE_FLAGS = (SEFLG_SWIEPH ?? 0) | SEFLG_SPEED;

const SUN_MOON_RATE_DEG_PER_DAY = 12.19; // mean elongation rate

// === VOC + lunation enrichment constants (Phase 8 plan 08-06) ===

const C = swe.constants;

// Modern VOC planet set per 08-RESEARCH §7 / 08-CONTEXT.md (Sun-Pluto, Moon excluded)
const VOC_PLANET_IDS = [
  C.SE_SUN,
  C.SE_MERCURY,
  C.SE_VENUS,
  C.SE_MARS,
  C.SE_JUPITER,
  C.SE_SATURN,
  C.SE_URANUS,
  C.SE_NEPTUNE,
  C.SE_PLUTO,
];

// Ptolemaic aspect angles: conjunction, sextile, square, trine, opposition
const PTOLEMAIC_ANGLES = [0, 60, 90, 120, 180];

const SIGNS = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
];

const ASPECT_TOLERANCE_DEG = 0.1; // exact-aspect detection tolerance
const VOC_SCAN_STEP_JD = 30 / 60 / 24; // 30 minutes in JD units

/**
 * Find a Julian Day where (Moon longitude - Sun longitude) ≡ targetAngle (mod 360).
 *   targetAngle = 0   → new moon (conjunction)
 *   targetAngle = 180 → full moon (opposition)
 *   targetAngle = 90  → first quarter
 *   targetAngle = 270 → last quarter
 *
 * direction: 'forward' searches > startJD; 'backward' searches < startJD.
 * Convergence: |signed_diff| < 0.0001 deg, max 50 iterations (mirrors findSolarReturn).
 *
 * Algorithm: compute current sun-moon offset from target at startJD, then jump
 * deterministically to the correct side BEFORE Newton-Raphson refinement. This
 * avoids the previous bug where a blind 29.53-day backward nudge could land on
 * the wrong side of the most recent lunation event (e.g., querying for the
 * previous new moon from a mid-cycle cursor would converge two cycles back).
 */
export function findLunation(
  targetAngle: number,
  startJD: number,
  direction: 'forward' | 'backward'
): number {
  // Current offset at startJD, expressed as positive angle in [0, 360).
  // For target=0 new moon, this is sun-moon elongation (0 at new, increases waxing through 180 full back to 360).
  const sunStart = swe.calc_ut(startJD, SE_SUN, EPHE_FLAGS) as { flag: number; data: number[] };
  const moonStart = swe.calc_ut(startJD, SE_MOON, EPHE_FLAGS) as { flag: number; data: number[] };
  if (sunStart.flag < 0 || moonStart.flag < 0) {
    throw new Error(`Swiss Ephemeris error at startJD: sun=${sunStart.flag} moon=${moonStart.flag}`);
  }
  const currentOffset = (((moonStart.data[0] - sunStart.data[0] - targetAngle) % 360) + 360) % 360;

  // Days to the target, on the requested side.
  // Use a small epsilon so an exactly-at-target startJD jumps a full cycle in the requested direction.
  const ATEPS = 0.0001;
  let daysToTarget: number;
  if (direction === 'backward') {
    // Previous occurrence is `currentOffset` degrees back (in elongation phase).
    // If currentOffset ≈ 0 (already at target), jump a full cycle back.
    daysToTarget = (currentOffset < ATEPS ? 360 : currentOffset) / SUN_MOON_RATE_DEG_PER_DAY;
  } else {
    // Next occurrence is (360 - currentOffset) degrees forward.
    daysToTarget = (currentOffset < ATEPS ? 360 : 360 - currentOffset) / SUN_MOON_RATE_DEG_PER_DAY;
  }
  let jd = direction === 'backward' ? startJD - daysToTarget : startJD + daysToTarget;

  // Newton-Raphson refinement to convergence (≤0.0001° elongation residual).
  for (let i = 0; i < 50; i++) {
    const sun = swe.calc_ut(jd, SE_SUN, EPHE_FLAGS) as { flag: number; error?: string; data: number[] };
    const moon = swe.calc_ut(jd, SE_MOON, EPHE_FLAGS) as { flag: number; error?: string; data: number[] };
    if (sun.flag < 0 || moon.flag < 0) {
      throw new Error(`Swiss Ephemeris error iter ${i}: sun=${sun.flag} moon=${moon.flag}`);
    }
    let diff = (((moon.data[0] - sun.data[0] - targetAngle) % 360) + 360) % 360;
    if (diff > 180) diff -= 360;
    if (Math.abs(diff) < 0.0001) break;
    jd -= diff / SUN_MOON_RATE_DEG_PER_DAY;
  }

  // Direction guard: if Newton drifted across startJD (rare with the deterministic
  // initial step but possible at exact half-cycle), nudge back one cycle and refine.
  if (direction === 'backward' && jd >= startJD) {
    jd -= 29.53;
    for (let i = 0; i < 50; i++) {
      const sun = swe.calc_ut(jd, SE_SUN, EPHE_FLAGS) as { flag: number; data: number[] };
      const moon = swe.calc_ut(jd, SE_MOON, EPHE_FLAGS) as { flag: number; data: number[] };
      let diff = (((moon.data[0] - sun.data[0] - targetAngle) % 360) + 360) % 360;
      if (diff > 180) diff -= 360;
      if (Math.abs(diff) < 0.0001) break;
      jd -= diff / SUN_MOON_RATE_DEG_PER_DAY;
    }
  }
  if (direction === 'forward' && jd <= startJD) {
    jd += 29.53;
    for (let i = 0; i < 50; i++) {
      const sun = swe.calc_ut(jd, SE_SUN, EPHE_FLAGS) as { flag: number; data: number[] };
      const moon = swe.calc_ut(jd, SE_MOON, EPHE_FLAGS) as { flag: number; data: number[] };
      let diff = (((moon.data[0] - sun.data[0] - targetAngle) % 360) + 360) % 360;
      if (diff > 180) diff -= 360;
      if (Math.abs(diff) < 0.0001) break;
      jd -= diff / SUN_MOON_RATE_DEG_PER_DAY;
    }
  }

  return jd;
}

/** Compute Sun-Moon elongation at a JD (0-360, where 0 = new, 180 = full). */
export function currentPhaseAngle(jd: number): number {
  const sun = swe.calc_ut(jd, SE_SUN, EPHE_FLAGS) as { data: number[] };
  const moon = swe.calc_ut(jd, SE_MOON, EPHE_FLAGS) as { data: number[] };
  return ((moon.data[0] - sun.data[0]) + 360) % 360;
}

/** Coarse phase name from elongation angle. */
export function phaseName(angle: number): string {
  if (angle < 22.5) return 'new';
  if (angle < 67.5) return 'waxing_crescent';
  if (angle < 112.5) return 'first_quarter';
  if (angle < 157.5) return 'waxing_gibbous';
  if (angle < 202.5) return 'full';
  if (angle < 247.5) return 'waning_gibbous';
  if (angle < 292.5) return 'last_quarter';
  if (angle < 337.5) return 'waning_crescent';
  return 'new';
}

// === Void-of-Course detection (Phase 8 plan 08-06, ENG-05) ===

/** Compute angular separation handling 0/360 wrap, range [0, 180]. */
function ariesSafeDiff(a: number, b: number): number {
  let diff = Math.abs((a - b) % 360);
  if (diff > 180) diff = 360 - diff;
  return diff;
}

/**
 * Find the JD when the Moon crosses targetLon (mod 360).
 * The Moon moves ~13°/day, so a sign ingress is at most ~2.5 days away.
 * 30-minute step precision suffices for VOC purposes (RESEARCH §7).
 */
function findMoonIngress(startJD: number, targetLon: number): number {
  let jd = startJD;
  let prevLon = (swe.calc_ut(jd, C.SE_MOON, EPHE_FLAGS) as { data: number[] }).data[0];
  for (let step = 0; step < 200; step++) {
    jd += VOC_SCAN_STEP_JD;
    const currLon = (swe.calc_ut(jd, C.SE_MOON, EPHE_FLAGS) as { data: number[] }).data[0];
    const prevSign = Math.floor(((prevLon % 360 + 360) % 360) / 30);
    const currSign = Math.floor(((currLon % 360 + 360) % 360) / 30);
    if (prevSign !== currSign) {
      return jd;
    }
    prevLon = currLon;
    void targetLon; // documented param: consumed implicitly via sign-index comparison
  }
  return jd; // fallback: ~4 days later
}

export interface VOCResult {
  isVOC: boolean;
  endsAtJD?: number;
  /**
   * Name of the sign the Moon ingresses into next (e.g., "Aries").
   * Wave 0 test contract (voc.test.ts) asserts `typeof nextSignIngress === 'string'`;
   * the JD of that ingress is conveyed via `endsAtJD`.
   */
  nextSignIngress?: string;
}

/**
 * Detect Void-of-Course Moon at a given JD.
 *
 * Algorithm (08-RESEARCH §7):
 *   1. Compute Moon's longitude at jd → currentSign = floor(lon / 30)
 *   2. Find next sign ingress JD (Moon crosses (currentSign+1)*30°)
 *   3. Scan from jd to nextIngressJD in 30-min steps; record latest JD where
 *      Moon makes a Ptolemaic aspect (within 0.1°) to any modern-set body.
 *   4. If lastAspectJD is null OR <= momentJD → Moon is VOC, ends at ingress.
 *      Otherwise → Moon is not VOC.
 */
export function detectVoidOfCourse(momentJD: number): VOCResult {
  const moonLon = (swe.calc_ut(momentJD, C.SE_MOON, EPHE_FLAGS) as { data: number[] }).data[0];
  const currentSign = Math.floor(((moonLon % 360 + 360) % 360) / 30);
  const nextSignDeg = ((currentSign + 1) * 30) % 360;
  const nextIngressJD = findMoonIngress(momentJD, nextSignDeg);

  let lastAspectJD: number | null = null;
  for (let jd = momentJD; jd <= nextIngressJD; jd += VOC_SCAN_STEP_JD) {
    const moonLonAtJD = (swe.calc_ut(jd, C.SE_MOON, EPHE_FLAGS) as { data: number[] }).data[0];
    for (const bodyId of VOC_PLANET_IDS) {
      const bodyLon = (swe.calc_ut(jd, bodyId, EPHE_FLAGS) as { data: number[] }).data[0];
      const sep = ariesSafeDiff(moonLonAtJD, bodyLon);
      for (const angle of PTOLEMAIC_ANGLES) {
        if (Math.abs(sep - angle) < ASPECT_TOLERANCE_DEG) {
          lastAspectJD = jd;
        }
      }
    }
  }

  const ingressSignIdx = Math.floor(((nextSignDeg % 360 + 360) % 360) / 30);
  const ingressSign = SIGNS[ingressSignIdx];

  if (lastAspectJD === null || lastAspectJD <= momentJD) {
    return {
      isVOC: true,
      endsAtJD: nextIngressJD,
      nextSignIngress: ingressSign,
    };
  }
  return {
    isVOC: false,
    endsAtJD: nextIngressJD,
    nextSignIngress: ingressSign,
  };
}

// === Lunation enrichment helper (Phase 8 plan 08-06, ENG-04) ===

export interface LunationFields {
  utc: string;
  sign: string;
  degree: number;
}

/**
 * Enrich a lunation JD with the Moon's sign and degree at that moment.
 * Used by /lunation route to return { utc, sign, degree } per ENG-04 spec.
 *
 * Convention: lunations are labeled by the MOON's sign (e.g., "Full Moon in Aquarius"
 * places the Moon in Aquarius; "New Moon in Leo" places both Sun and Moon in Leo).
 * For new moons (Sun ≈ Moon), sign and degree match the Sun. For full moons, the
 * Moon is at Sun + 180°, so its sign is opposite the Sun's.
 */
export function lunationToFields(jd: number): LunationFields {
  const moon = swe.calc_ut(jd, C.SE_MOON, EPHE_FLAGS) as { data: number[] };
  const lon = ((moon.data[0] % 360) + 360) % 360;
  const signIndex = Math.floor(lon / 30);
  return {
    utc: jdToUTCString(jd),
    sign: SIGNS[signIndex],
    degree: lon % 30,
  };
}
