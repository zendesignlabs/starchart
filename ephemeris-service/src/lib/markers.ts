import * as swe from 'sweph';
import path from 'path';
import { fileURLToPath } from 'url';
import { jdToUTCString } from './solar-return.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ephePath = process.env.SE_EPHE_PATH ?? path.resolve(__dirname, '../../ephe');
swe.set_ephe_path(ephePath);

const C = swe.constants as typeof swe.constants & {
  SEFLG_SWIEPH?: number;
  SE_ECL_TOTAL: number;
  SE_ECL_ANNULAR: number;
  SE_ECL_PARTIAL: number;
  SE_ECL_ANNULAR_TOTAL: number;
  SE_ECL_PENUMBRAL: number;
};
const EPHE_FLAGS = (C.SEFLG_SWIEPH ?? 0) | C.SEFLG_SPEED;

// Eclipse type bit flags (sweph constants — values: TOTAL=4, ANNULAR=8, PARTIAL=16,
// ANNULAR_TOTAL/HYBRID=32, PENUMBRAL=64). Result.flag is a bitmask; multiple bits may be set
// (e.g. SE_ECL_TOTAL | SE_ECL_CENTRAL=5). We test `(flag & k) === k` per label.
// Order matters for SOLAR: ANNULAR_TOTAL (hybrid, 32) checked before its components when both set.
const SOLAR_TYPE_LABEL: Array<[number, string]> = [
  [C.SE_ECL_ANNULAR_TOTAL ?? 32, 'hybrid'],
  [C.SE_ECL_TOTAL ?? 4, 'total'],
  [C.SE_ECL_ANNULAR ?? 8, 'annular'],
  [C.SE_ECL_PARTIAL ?? 16, 'partial'],
];

const LUNAR_TYPE_LABEL: Array<[number, string]> = [
  [C.SE_ECL_TOTAL ?? 4, 'total'],
  [C.SE_ECL_PARTIAL ?? 16, 'partial'],
  [C.SE_ECL_PENUMBRAL ?? 64, 'penumbral'],
];

const BODIES: { name: string; id: number }[] = [
  { name: 'Sun',     id: C.SE_SUN },
  { name: 'Moon',    id: C.SE_MOON },
  { name: 'Mercury', id: C.SE_MERCURY },
  { name: 'Venus',   id: C.SE_VENUS },
  { name: 'Mars',    id: C.SE_MARS },
  { name: 'Jupiter', id: C.SE_JUPITER },
  { name: 'Saturn',  id: C.SE_SATURN },
  { name: 'Uranus',  id: C.SE_URANUS },
  { name: 'Neptune', id: C.SE_NEPTUNE },
  { name: 'Pluto',   id: C.SE_PLUTO },
  { name: 'Chiron',  id: C.SE_CHIRON },
  { name: 'Node',    id: C.SE_TRUE_NODE },
];

const SIGNS = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];

/**
 * Sub-day station bisection.
 *
 * When daily sampling shows a longitudinal speed-sign flip between jdLow and jdHigh,
 * bisect within that 24-hour window to find the JD where the planet's speed crosses
 * zero (i.e. the actual station).
 *
 * 8 iterations on a 24-hour window → 24h / 2^8 = ≈5.6-minute precision.
 * Well under ENG-08's ±1-hour station-accuracy target.
 *
 * Source: 08-RESEARCH §9 + §Pitfall 6 — daily-resolution station detection
 * misses sub-day events (up to 24h off); bisection refines to within minutes.
 *
 * File-private (not exported) — only `scanUpcomingMarkers` consumes it.
 */
/**
 * Sub-day ingress bisection.
 *
 * When daily sampling shows the body crossing into `currSign` between jdLow and
 * jdHigh, bisect within that 24-hour window to find the JD where the longitude
 * first falls in `currSign`.
 *
 * 12 iterations → 24h / 2^12 ≈ 21-second precision. Works for both direct and
 * retrograde ingresses (including Pisces↔Aries 0°/360° wrap) because we compare
 * the discrete sign-floor at each midpoint, not raw longitudes.
 */
function refineIngressJD(
  planetId: number,
  jdLow: number,
  jdHigh: number,
  prevSign: number
): number {
  const signAt = (jd: number): number => {
    const r = swe.calc_ut(jd, planetId, EPHE_FLAGS) as { data: number[] };
    return Math.floor((((r.data[0] % 360) + 360) % 360) / 30);
  };
  for (let i = 0; i < 12; i++) {
    const mid = (jdLow + jdHigh) / 2;
    if (signAt(mid) === prevSign) {
      jdLow = mid;
    } else {
      jdHigh = mid;
    }
  }
  return jdHigh;
}

function refineStationJD(planetId: number, jdLow: number, jdHigh: number): number {
  const speedAt = (jd: number): number => {
    const r = swe.calc_ut(jd, planetId, EPHE_FLAGS) as { data: number[] };
    return r.data[3]; // index 3 = longitudinal speed (degrees/day)
  };
  const speedLow = speedAt(jdLow);
  for (let i = 0; i < 8; i++) {
    const mid = (jdLow + jdHigh) / 2;
    const speedMid = speedAt(mid);
    if (Math.sign(speedMid) === Math.sign(speedLow)) {
      jdLow = mid;
    } else {
      jdHigh = mid;
    }
  }
  return (jdLow + jdHigh) / 2;
}

export interface Marker {
  type: 'ingress' | 'station' | 'eclipse';
  momentUTC: string;
  body: string;
  detail?: string;
}

/**
 * Find solar + lunar eclipses in the window [startJD, startJD + windowDays].
 *
 * Implementation: forward-walks `swe.sol_eclipse_when_glob` and `swe.lun_eclipse_when`
 * starting at startJD, advancing the search cursor past each eclipse maximum until the
 * next call returns a JD beyond the window or signals an error.
 *
 * Eclipse-type classification: result.flag is a bitmask. For solar, the annular-total
 * (hybrid) bit equals the sum of the annular and total bits in some encodings, so we
 * test ANNULAR_TOTAL first via `(flag & k) === k`. Total/annular/partial are mutually
 * exclusive in practice. Lunar uses total/partial/penumbral.
 *
 * NOTE: sweph .d.ts (v2.10.0-10) declares `sol_eclipse_when_glob` `backwards` as `number`
 *       and `lun_eclipse_when` as `boolean`. RESEARCH §Pitfall 7 documented this asymmetry.
 *       Empirically the runtime C++ binding (sweph/src/functions/sol_eclipse_when_glob.cpp)
 *       declares argument 4 as TRUEFALSE for BOTH functions — passing a number throws
 *       "Argument 4 should be a boolean - backwards search". The .d.ts is incorrect.
 *       We pass `false` (forward) to both. Cast through unknown to satisfy the wrong .d.ts.
 */
export function findEclipses(startJD: number, windowDays: number): Marker[] {
  const endJD = startJD + windowDays;
  const markers: Marker[] = [];

  // Solar eclipses (forward search through window)
  let cursor = startJD;
  while (cursor < endJD) {
    const r = swe.sol_eclipse_when_glob(
      cursor,
      EPHE_FLAGS,
      0 /* any type */,
      false as unknown as number /* forward — runtime expects boolean despite .d.ts */,
    ) as { flag: number; error?: string; data: number[] };
    if (r.flag < 0 || !Number.isFinite(r.data?.[0]) || r.data[0] >= endJD) break;
    const matched = SOLAR_TYPE_LABEL.find(([bit]) => (r.flag & bit) === bit);
    const label = matched ? matched[1] : 'unknown';
    markers.push({
      type: 'eclipse',
      momentUTC: jdToUTCString(r.data[0]),
      body: 'Sun',
      detail: `solar eclipse (${label})`,
    });
    cursor = r.data[0] + 1; // advance past this eclipse to find next
  }

  // Lunar eclipses (forward search through window)
  cursor = startJD;
  while (cursor < endJD) {
    const r = swe.lun_eclipse_when(
      cursor,
      EPHE_FLAGS,
      0 /* any type */,
      false /* forward */,
    ) as { flag: number; error?: string; data: number[] };
    if (r.flag < 0 || !Number.isFinite(r.data?.[0]) || r.data[0] >= endJD) break;
    const matched = LUNAR_TYPE_LABEL.find(([bit]) => (r.flag & bit) === bit);
    const label = matched ? matched[1] : 'unknown';
    markers.push({
      type: 'eclipse',
      momentUTC: jdToUTCString(r.data[0]),
      body: 'Moon',
      detail: `lunar eclipse (${label})`,
    });
    cursor = r.data[0] + 1;
  }

  return markers;
}

/**
 * Scan a window of `windowDays` days starting at `startJD` (inclusive).
 * For each body, compare each day's longitude/speed against the previous day's:
 *   - Ingress: floor(longitude/30) changes (sign change)
 *   - Station: speed sign flips
 * Eclipses are appended via `findEclipses` (real detection — Phase 8 ENG-06).
 *
 * Stations and ingresses are refined sub-day via `refineStationJD` and
 * `refineIngressJD` (both ≈21s–5min precision via bisection inside the daily
 * window where the change was detected). The spike's job is to measure cost, not over-optimize.
 */
export function scanUpcomingMarkers(startJD: number, windowDays: number): Marker[] {
  const markers: Marker[] = [];
  // positions[d][bodyIdx] = { lon, speed }
  const positions: { lon: number; speed: number }[][] = [];
  for (let d = 0; d <= windowDays; d++) {
    const jd = startJD + d;
    const day: { lon: number; speed: number }[] = [];
    for (const b of BODIES) {
      const r = swe.calc_ut(jd, b.id, EPHE_FLAGS) as { flag: number; data: number[] };
      // r.data[0] = longitude, r.data[3] = speed in longitude
      day.push({ lon: r.data[0], speed: r.data[3] });
    }
    positions.push(day);
    if (d > 0) {
      for (let i = 0; i < BODIES.length; i++) {
        const prev = positions[d - 1][i];
        const curr = positions[d][i];
        // Ingress
        const prevSign = Math.floor(((prev.lon % 360) + 360) % 360 / 30);
        const currSign = Math.floor(((curr.lon % 360) + 360) % 360 / 30);
        if (prevSign !== currSign) {
          const jdPrev = startJD + (d - 1);
          const jdCurr = startJD + d;
          const ingressJD = refineIngressJD(BODIES[i].id, jdPrev, jdCurr, prevSign);
          markers.push({
            type: 'ingress',
            momentUTC: jdToUTCString(ingressJD),
            body: BODIES[i].name,
            detail: `enters ${SIGNS[currSign]}`,
          });
        }
        // Station: speed sign flip (skip Sun + Moon — they don't station)
        if (BODIES[i].name !== 'Sun' && BODIES[i].name !== 'Moon' && Math.sign(prev.speed) !== Math.sign(curr.speed) && prev.speed !== 0 && curr.speed !== 0) {
          // Sub-day bisection within the 24h window where speed-sign flipped.
          // Plan 08-04 — closes ENG-06 station accuracy + ENG-08 ±1-hour target.
          const jdPrev = startJD + (d - 1);
          const jdCurr = startJD + d;
          const stationJD = refineStationJD(BODIES[i].id, jdPrev, jdCurr);
          markers.push({
            type: 'station',
            momentUTC: jdToUTCString(stationJD),
            body: BODIES[i].name,
            // curr.speed (post-flip daily sample) gives unambiguous post-station sign;
            // speed at refined stationJD is ≈0 and noisy — do NOT re-evaluate at stationJD.
            detail: curr.speed < 0 ? 'station retrograde' : 'station direct',
          });
        }
      }
    }
  }
  // Append real eclipse markers (Phase 8 ENG-06)
  markers.push(...findEclipses(startJD, windowDays));
  // Sort chronologically
  markers.sort((a, b) => a.momentUTC.localeCompare(b.momentUTC));
  return markers;
}
