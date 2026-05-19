import * as swe from 'sweph';
import path from 'path';
import { fileURLToPath } from 'url';
import type { AcgLines } from '../types.js';
import { PLANET_NAMES } from '../types.js';

// Set ephemeris path (in case this module is loaded without ephemeris.ts being loaded first).
// Use same logic as ephemeris.ts so we never overwrite with a relative path.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ephePath = process.env.SE_EPHE_PATH ?? path.resolve(__dirname, '../../ephe');
swe.set_ephe_path(ephePath);

const {
  SE_SUN,
  SE_MOON,
  SE_MERCURY,
  SE_VENUS,
  SE_MARS,
  SE_JUPITER,
  SE_SATURN,
  SE_URANUS,
  SE_NEPTUNE,
  SE_PLUTO,
  SE_CHIRON,
  SE_MEAN_NODE,
} = swe.constants;

const SE_PLANETS = [
  SE_SUN,
  SE_MOON,
  SE_MERCURY,
  SE_VENUS,
  SE_MARS,
  SE_JUPITER,
  SE_SATURN,
  SE_URANUS,
  SE_NEPTUNE,
  SE_PLUTO,
  SE_CHIRON,
  SE_MEAN_NODE,
] as const;

const OBLIQUITY = 23.4367; // mean obliquity of ecliptic (constant; sufficient for ACG)
const OBLIQUITY_RAD = OBLIQUITY * Math.PI / 180;
const LAT_STEP = 0.5; // 0.5° steps for smoother curves
const MAX_LAT = 66;

// Convert ecliptic longitude + latitude to right ascension (degrees)
function eclipticToRA(lon: number, lat: number): number {
  const lonRad = lon * Math.PI / 180;
  const latRad = lat * Math.PI / 180;
  const sinRA = Math.sin(lonRad) * Math.cos(OBLIQUITY_RAD) - Math.tan(latRad) * Math.sin(OBLIQUITY_RAD);
  const cosRA = Math.cos(lonRad);
  let ra = Math.atan2(sinRA, cosRA) * 180 / Math.PI;
  return ((ra % 360) + 360) % 360;
}

export function computeACGLines(
  jd: number,
  birthLat: number,
  birthLng: number
): AcgLines {
  const lines: AcgLines = {};
  const birthHouses = swe.houses(jd, birthLat, birthLng, 'P');
  const birthARMC = birthHouses.data.points[2]; // ARMC = ascmc index 2

  for (let pi = 0; pi < SE_PLANETS.length; pi++) {
    const planet = SE_PLANETS[pi];
    const name = PLANET_NAMES[pi];
    const pos = swe.calc_ut(jd, planet, 0);
    const planetLon = pos.data[0];  // ecliptic longitude
    const planetLat = pos.data[1];  // ecliptic latitude
    const planetRA = eclipticToRA(planetLon, planetLat); // right ascension

    // MC line: geographic longitude where planet culminates (near-vertical line)
    // Planet culminates when local ARMC = planet's RA (not ecliptic longitude)
    const mcEarthLng = normalizeLng(birthLng + (planetRA - birthARMC));
    const mcLine: Array<[number, number]> = [
      [mcEarthLng, -MAX_LAT],
      [mcEarthLng, MAX_LAT],
    ];
    const icLine: Array<[number, number]> = [
      [normalizeLng(mcEarthLng + 180), -MAX_LAT],
      [normalizeLng(mcEarthLng + 180), MAX_LAT],
    ];

    // AC line: for each latitude, find the longitude where ASC = planetLon
    const acLine: Array<[number, number]> = [];
    for (let lat = -MAX_LAT; lat <= MAX_LAT; lat += LAT_STEP) {
      let prevAsc: number | null = null;
      let prevLng: number | null = null;
      for (let lng = -180; lng <= 180; lng += 2) {
        const lngShift = lng - birthLng;
        const armc = normalizeDeg(birthARMC + lngShift);
        try {
          const result = swe.houses_armc(armc, lat, OBLIQUITY, 'P');
          const asc = result.data.points[0];
          if (prevAsc !== null && prevLng !== null) {
            const diff1 = angDiff(prevAsc, planetLon);
            const diff2 = angDiff(asc, planetLon);
            if (diff1 * diff2 < 0) {
              // Bisect within the [prevLng, lng] bracket for ~0.06° precision
              let lo = prevLng, hi = lng;
              let loDiff = diff1;
              for (let b = 0; b < 5; b++) {
                const mid = (lo + hi) / 2;
                const midArmc = normalizeDeg(birthARMC + (mid - birthLng));
                try {
                  const midRes = swe.houses_armc(midArmc, lat, OBLIQUITY, 'P');
                  const midDiff = angDiff(midRes.data.points[0], planetLon);
                  if (loDiff * midDiff < 0) {
                    hi = mid;
                  } else {
                    lo = mid;
                    loDiff = midDiff;
                  }
                } catch { break; }
              }
              acLine.push([(lo + hi) / 2, lat]);
              break;
            }
          }
          prevAsc = asc;
          prevLng = lng;
        } catch {
          /* skip invalid house calc */
        }
      }
    }
    const dcLine: Array<[number, number]> = acLine.map(([lng, lat]) => [
      normalizeLng(lng + 180),
      lat,
    ]);

    lines[`${name}_MC`] = mcLine;
    lines[`${name}_IC`] = icLine;
    lines[`${name}_AC`] = acLine;
    lines[`${name}_DC`] = dcLine;
  }
  return lines;
}

function normalizeLng(lng: number): number {
  while (lng > 180) lng -= 360;
  while (lng < -180) lng += 360;
  return lng;
}

function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function angDiff(a: number, b: number): number {
  let d = a - b;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}
