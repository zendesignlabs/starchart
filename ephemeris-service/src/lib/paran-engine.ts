import * as swe from 'sweph';
import path from 'path';
import { fileURLToPath } from 'url';
import { ParanType } from './paran-types.js';
import type { ParanHitInfo } from './paran-types.js';
import { getAngleContacts, orbWithinLimit, bisectParanLatitude } from './paran-primitives.js';

// Set ephemeris path using the same pattern as acg.ts
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ephePath = process.env.SE_EPHE_PATH ?? path.resolve(__dirname, '../../ephe');
swe.set_ephe_path(ephePath);

const { SEFLG_EQUATORIAL, SEFLG_SWIEPH, SEFLG_SPEED } = swe.constants as typeof swe.constants & {
  SEFLG_SWIEPH?: number;
};

const EPHE_FLAGS = (SEFLG_SWIEPH ?? 0) | SEFLG_EQUATORIAL | SEFLG_SPEED;

// 7 classical planets for paran calculation
const PARAN_PLANETS = [
  { const: swe.constants.SE_SUN, name: 'Sun' },
  { const: swe.constants.SE_MOON, name: 'Moon' },
  { const: swe.constants.SE_MERCURY, name: 'Mercury' },
  { const: swe.constants.SE_VENUS, name: 'Venus' },
  { const: swe.constants.SE_MARS, name: 'Mars' },
  { const: swe.constants.SE_JUPITER, name: 'Jupiter' },
  { const: swe.constants.SE_SATURN, name: 'Saturn' },
];

const LAT_STEP = 0.5; // 0.5 degree latitude iteration steps

interface BodyPosition {
  name: string;
  ra: number;
  dec: number;
}

/**
 * Compute planet-to-planet paran contacts.
 *
 * A paran occurs when two planets simultaneously contact different angles
 * (Rise, Set, Culminate, AntiCulm) at a specific latitude on Earth.
 *
 * Example: "Uranus Setting / Venus Anticulminating at Latitude 35°N47'"
 *
 * @param jd_ut - Julian Day in Universal Time
 * @param birthLng - Birth longitude (passed through to ParanHitInfo.longitude for map plotting)
 * @param orbDeg - Maximum orb in degrees (default 1.0, range 0.1-2.0)
 * @param latLimit - Maximum absolute latitude to iterate to (default 66.5)
 * @returns Array of ParanHitInfo sorted by absolute latitude ascending, then chartPoint1 name
 */
export function computeParans(
  jd_ut: number,
  birthLng: number,
  orbDeg: number = 1.0,
  latLimit: number = 66.5
): ParanHitInfo[] {
  // Step 1: Pre-compute planet positions (equatorial) — once per call
  const planets: BodyPosition[] = [];
  for (const planet of PARAN_PLANETS) {
    const result = swe.calc_ut(jd_ut, planet.const, EPHE_FLAGS);
    planets.push({ name: planet.name, ra: result.data[0], dec: result.data[1] });
  }

  // Step 2: Build unique planet pairs (21 pairs from 7 planets)
  const planetPairs: Array<{ p1: BodyPosition; p2: BodyPosition }> = [];
  for (let i = 0; i < planets.length; i++) {
    for (let j = i + 1; j < planets.length; j++) {
      planetPairs.push({ p1: planets[i], p2: planets[j] });
    }
  }

  // Step 3: Collect hits — iterate both hemispheres
  const candidates: ParanHitInfo[] = [];
  const hemispheres = [1, -1];

  // RS/RS combinations (4)
  const rsrsCombos: Array<{
    p1Type: ParanType;
    p2Type: ParanType;
    getLst1: (c: ReturnType<typeof getAngleContacts>) => number | undefined;
    getLst2: (c: ReturnType<typeof getAngleContacts>) => number | undefined;
  }> = [
    { p1Type: ParanType.Rise, p2Type: ParanType.Rise, getLst1: c => c?.riseHA, getLst2: c => c?.riseHA },
    { p1Type: ParanType.Rise, p2Type: ParanType.Set, getLst1: c => c?.riseHA, getLst2: c => c?.setHA },
    { p1Type: ParanType.Set, p2Type: ParanType.Rise, getLst1: c => c?.setHA, getLst2: c => c?.riseHA },
    { p1Type: ParanType.Set, p2Type: ParanType.Set, getLst1: c => c?.setHA, getLst2: c => c?.setHA },
  ];

  // RS/MC combinations (8)
  const rsMcCombos: Array<{
    p1Type: ParanType;
    p2Type: ParanType;
    getLst1: (c: ReturnType<typeof getAngleContacts>) => number | undefined;
    getLst2: (c: ReturnType<typeof getAngleContacts>) => number | undefined;
  }> = [
    { p1Type: ParanType.Rise, p2Type: ParanType.Culminate, getLst1: c => c?.riseHA, getLst2: c => c?.culminateRA },
    { p1Type: ParanType.Rise, p2Type: ParanType.AntiCulm, getLst1: c => c?.riseHA, getLst2: c => c?.antiCulmRA },
    { p1Type: ParanType.Set, p2Type: ParanType.Culminate, getLst1: c => c?.setHA, getLst2: c => c?.culminateRA },
    { p1Type: ParanType.Set, p2Type: ParanType.AntiCulm, getLst1: c => c?.setHA, getLst2: c => c?.antiCulmRA },
    { p1Type: ParanType.Culminate, p2Type: ParanType.Rise, getLst1: c => c?.culminateRA, getLst2: c => c?.riseHA },
    { p1Type: ParanType.Culminate, p2Type: ParanType.Set, getLst1: c => c?.culminateRA, getLst2: c => c?.setHA },
    { p1Type: ParanType.AntiCulm, p2Type: ParanType.Rise, getLst1: c => c?.antiCulmRA, getLst2: c => c?.riseHA },
    { p1Type: ParanType.AntiCulm, p2Type: ParanType.Set, getLst1: c => c?.antiCulmRA, getLst2: c => c?.setHA },
  ];

  const allCombinations = [...rsrsCombos, ...rsMcCombos];

  const signedDiff = (lst1: number, lst2: number) => {
    let d = lst1 - lst2;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    return d;
  };

  for (const hemi of hemispheres) {
    const steps = Math.ceil(latLimit / LAT_STEP);

    for (let step = 0; step < steps; step++) {
      const lat = hemi * step * LAT_STEP;
      const latNext = hemi * (step + 1) * LAT_STEP;
      if (Math.abs(latNext) > latLimit) continue;

      for (const { p1, p2 } of planetPairs) {
        const p1Contacts = getAngleContacts(p1.ra, p1.dec, lat);
        const p1ContactsNext = getAngleContacts(p1.ra, p1.dec, latNext);
        const p2Contacts = getAngleContacts(p2.ra, p2.dec, lat);
        const p2ContactsNext = getAngleContacts(p2.ra, p2.dec, latNext);

        for (const combo of allCombinations) {
          if (!p1Contacts || !p2Contacts || !p1ContactsNext || !p2ContactsNext) continue;

          const lst1At = combo.getLst1(p1Contacts);
          const lst2At = combo.getLst2(p2Contacts);
          const lst1Next = combo.getLst1(p1ContactsNext);
          const lst2Next = combo.getLst2(p2ContactsNext);

          if (lst1At === undefined || lst2At === undefined ||
              lst1Next === undefined || lst2Next === undefined) continue;

          const diffAt = signedDiff(lst1At, lst2At);
          const diffNext = signedDiff(lst1Next, lst2Next);

          // Sign change detected — bisect to find exact latitude
          if (diffAt * diffNext < 0) {
            const exactLat = bisectParanLatitude(
              (testLat: number) => {
                const pc = getAngleContacts(p1.ra, p1.dec, testLat);
                const sc = getAngleContacts(p2.ra, p2.dec, testLat);
                if (!pc || !sc) return null;
                const l1 = combo.getLst1(pc);
                const l2 = combo.getLst2(sc);
                if (l1 === undefined || l2 === undefined) return null;
                return signedDiff(l1, l2);
              },
              lat,
              latNext,
              8
            );

            if (exactLat !== null && Math.abs(exactLat) <= latLimit) {
              const exactP1 = getAngleContacts(p1.ra, p1.dec, exactLat);
              const exactP2 = getAngleContacts(p2.ra, p2.dec, exactLat);
              if (exactP1 && exactP2) {
                const el1 = combo.getLst1(exactP1);
                const el2 = combo.getLst2(exactP2);
                if (el1 !== undefined && el2 !== undefined) {
                  const exactOrbCheck = orbWithinLimit(el1, el2, orbDeg);
                  if (exactOrbCheck.within) {
                    candidates.push({
                      chartPoint1: p1.name,
                      paranType1: combo.p1Type,
                      chartPoint2: p2.name,
                      paranType2: combo.p2Type,
                      latitude: exactLat,
                      longitude: birthLng,
                      orb: exactOrbCheck.orb,
                      isExact: exactOrbCheck.orb < 0.05,
                    });
                  }
                }
              }
            }
          } else {
            // Check if within orb at current lat (might be exact here)
            const orbCheck = orbWithinLimit(lst1At, lst2At, orbDeg);
            if (orbCheck.within && diffAt * diffNext >= 0) {
              // Already within orb — try to bisect for better precision if there's a sign change nearby
              // Otherwise skip to avoid duplicates (bisection handles the precise hits)
            }
          }
        }
      }
    }
  }

  // Step 4: Deduplication — remove hits within 0.1 degree of same planet pair/type combo
  const deduped: ParanHitInfo[] = [];
  for (const candidate of candidates) {
    const isDuplicate = deduped.some(existing =>
      existing.chartPoint1 === candidate.chartPoint1 &&
      existing.chartPoint2 === candidate.chartPoint2 &&
      existing.paranType1 === candidate.paranType1 &&
      existing.paranType2 === candidate.paranType2 &&
      Math.abs(existing.latitude - candidate.latitude) < 0.1
    );
    if (!isDuplicate) {
      deduped.push(candidate);
    }
  }

  // Step 5: Sort by absolute latitude ascending, then by chartPoint1 name
  deduped.sort((a, b) => {
    const latDiff = Math.abs(a.latitude) - Math.abs(b.latitude);
    if (Math.abs(latDiff) > 0.001) return latDiff;
    return a.chartPoint1.localeCompare(b.chartPoint1);
  });

  return deduped;
}
