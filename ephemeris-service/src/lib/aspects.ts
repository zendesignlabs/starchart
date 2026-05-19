import * as swe from 'sweph';
import path from 'path';
import { fileURLToPath } from 'url';
import type { PlanetPosition, AspectEntry } from '../types.js';

// Set ephemeris path once at module load — mirrors lib/ephemeris.ts and lib/lunation.ts
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ephePath = process.env.SE_EPHE_PATH ?? path.resolve(__dirname, '../../ephe');
swe.set_ephe_path(ephePath);

const { SEFLG_SPEED, SEFLG_SWIEPH, SEFLG_EQUATORIAL } = swe.constants as typeof swe.constants & {
  SEFLG_SWIEPH?: number;
  SEFLG_EQUATORIAL: number;
};
const EPHE_FLAGS = (SEFLG_SWIEPH ?? 0) | SEFLG_SPEED;

// ASPECT_TABLE — declaration order MUST match the old ASPECT_ORBS Object.entries
// order (conjunction → sextile → square → trine → opposition) for /chart byte
// identity (RESEARCH §Pitfall 8). Minors appended after majors; insertion order
// is preserved by JS spec for string keys.
export const ASPECT_TABLE = {
  conjunction:    { angle:   0, defaultOrb: 8 },
  sextile:        { angle:  60, defaultOrb: 4 },
  square:         { angle:  90, defaultOrb: 7 },
  trine:          { angle: 120, defaultOrb: 7 },
  opposition:     { angle: 180, defaultOrb: 8 },
  // Minors (only when includeMinors: true)
  semisextile:    { angle:  30, defaultOrb: 2 },
  semisquare:     { angle:  45, defaultOrb: 2 },
  sesquiquadrate: { angle: 135, defaultOrb: 2 },
  quincunx:       { angle: 150, defaultOrb: 2 },
} as const;

type AspectName = keyof typeof ASPECT_TABLE;

const MAJOR_ASPECTS: ReadonlyArray<AspectName> = [
  'conjunction',
  'sextile',
  'square',
  'trine',
  'opposition',
];
const MINOR_ASPECTS: ReadonlyArray<AspectName> = [
  'semisextile',
  'semisquare',
  'sesquiquadrate',
  'quincunx',
];

export interface AspectConfig {
  positions: PlanetPosition[];
  /** Override applies a tighter cap; undefined = use per-aspect defaultOrb. */
  orb?: number;
  aspectTypes?: ReadonlyArray<AspectName>;
  /** Include minor aspects (semisextile, semisquare, sesquiquadrate, quincunx). Default false. */
  includeMinors?: boolean;
  /** Include parallels/contraparallels (implementation in plan 08-05). Default false. */
  includeParallels?: boolean;
  /** Required if includeParallels (declination is JD-dependent). */
  jd?: number;
}

/**
 * Configurable aspect computation. Primary implementation; computeAspects is a
 * thin wrapper that calls this with the major-aspects-only default config.
 *
 * Source: 08-RESEARCH §"Pattern: Configurable aspects with thin wrapper".
 * Byte-identity guard for /chart: chart-snapshot.test.ts.
 */
export function computeAspectsConfigurable(cfg: AspectConfig): AspectEntry[] {
  const aspects: AspectEntry[] = [];
  const types = cfg.aspectTypes ?? MAJOR_ASPECTS;
  const expanded: ReadonlyArray<AspectName> = cfg.includeMinors
    ? [...types, ...MINOR_ASPECTS.filter((m) => !types.includes(m))]
    : types;

  for (let i = 0; i < cfg.positions.length; i++) {
    for (let j = i + 1; j < cfg.positions.length; j++) {
      // 360° wrap-around (Aries-point safe — RESEARCH §Pitfall 1)
      let diff = Math.abs(cfg.positions[i].longitude - cfg.positions[j].longitude);
      if (diff > 180) diff = 360 - diff;

      for (const name of expanded) {
        const { angle, defaultOrb } = ASPECT_TABLE[name];
        const orbCap = cfg.orb !== undefined ? Math.min(cfg.orb, defaultOrb) : defaultOrb;
        if (Math.abs(diff - angle) <= orbCap) {
          aspects.push({
            planet1: cfg.positions[i].name,
            planet2: cfg.positions[j].name,
            type: name,
            orb: diff - angle,
          });
        }
      }
    }
  }

  if (cfg.includeParallels && cfg.jd !== undefined) {
    aspects.push(...findParallels(cfg.positions, cfg.jd, cfg.orb ?? 1.0));
  }

  return aspects;
}

/**
 * Backward-compat wrapper — preserves /chart byte-identity through the refactor.
 * Snapshot guard: chart-snapshot.test.ts (25,939-line Lennon natal response).
 *
 * Passes aspectTypes EXPLICITLY (don't rely on default) for byte-identity safety
 * per RESEARCH §Pitfall 8.
 */
export function computeAspects(positions: PlanetPosition[]): AspectEntry[] {
  return computeAspectsConfigurable({
    positions,
    aspectTypes: MAJOR_ASPECTS,
    includeMinors: false,
    includeParallels: false,
  });
}

// === Orb-change rate (applying/separating, retrograde-aware) ===

/**
 * Rate of change of the relative ecliptic longitude (deg/day) between two
 * bodies in `positions`, evaluated at `jd`.
 *
 * Sign convention: returns `speed(planet1) - speed(planet2)`. Because
 * `PlanetPosition.speed` is signed (negative when retrograde, computed via
 * `SEFLG_SPEED`), this rate is retrograde-aware: a fast Mars approaching a
 * stationary Saturn yields a positive rate; a Mars retrograding past a direct
 * Saturn yields a negative rate. Stationary moments yield rates near zero.
 *
 * The rate is finite for any well-formed `PlanetPosition` (returned from
 * `calculateNatalChart` / `calc_ut` with `SEFLG_SPEED`). Returns 0 if either
 * named body is absent from `positions` (test fixtures may use arbitrary
 * names).
 *
 * Source: RESEARCH §4 (orb-change rate) / §Pitfall 2 (retrograde awareness).
 * Test fixtures: Mercury 2026-03-20 19:33 station ±1h — rate is finite at
 * both samples; sign symmetry across the station is the contract.
 *
 * Note: `jd` is accepted in the signature so callers may bind a specific
 * moment; the speed-based formula uses the speeds already snapshotted at
 * that JD inside `positions`. Plans 08-04/08-05/08-07 may wire a JD-aware
 * two-sample swe.calc_ut variant if higher fidelity is required.
 */
export function computeOrbChangeRate(cfg: {
  positions: PlanetPosition[];
  jd: number;
  planet1: string;
  planet2: string;
}): number {
  const p1 = cfg.positions.find((p) => p.name === cfg.planet1);
  const p2 = cfg.positions.find((p) => p.name === cfg.planet2);
  if (!p1 || !p2) return 0;
  // Signed-speed difference — retrograde-aware. Finite for any finite speeds.
  // jd is accepted in the signature (positions snapshot is bound to jd by caller)
  // but unused in this variant; reserved for plan 08-04/08-05/08-07 wiring.
  void cfg.jd;
  return p1.speed - p2.speed;
}

// === Equatorial declination + parallel/contraparallel detection ===

/**
 * Equatorial declination (δ) of a planet at a JD, in degrees.
 * Uses sweph's SEFLG_EQUATORIAL flag — sweph performs the ecliptic→equatorial
 * rotation with full obliquity nutation. Returns data[1] which is δ in this mode.
 *
 * Geocentric (no SEFLG_TOPOCTR) — sufficient for v1.2 per CONTEXT decisions.
 *
 * Source: RESEARCH §6 + §Pitfall 4 (parallels are equal declinations, NOT equal latitudes).
 */
export function computeDeclination(planetId: number, jd: number): number {
  const result = swe.calc_ut(jd, planetId, EPHE_FLAGS | SEFLG_EQUATORIAL) as {
    flag: number; error?: string; data: number[];
  };
  if (result.flag < 0) {
    throw new Error(`Declination calc error for planet ${planetId}: ${result.error ?? result.flag}`);
  }
  return result.data[1]; // declination in degrees, range [-90, +90]
}

// Map PlanetPosition.name → sweph planet ID. Names match
// types.ts PLANET_NAMES; NNode resolves to SE_TRUE_NODE to match lib/markers.ts.
// Exported in plan 08-07 for /aspects-at-moment + /transits-to-natal route wiring
// (need to translate aspect.planet1/planet2 strings → sweph IDs for swe.calc_ut).
export const PLANET_NAME_TO_ID: Record<string, number> = {
  Sun:     swe.constants.SE_SUN,
  Moon:    swe.constants.SE_MOON,
  Mercury: swe.constants.SE_MERCURY,
  Venus:   swe.constants.SE_VENUS,
  Mars:    swe.constants.SE_MARS,
  Jupiter: swe.constants.SE_JUPITER,
  Saturn:  swe.constants.SE_SATURN,
  Uranus:  swe.constants.SE_URANUS,
  Neptune: swe.constants.SE_NEPTUNE,
  Pluto:   swe.constants.SE_PLUTO,
  Chiron:  swe.constants.SE_CHIRON,
  NNode:   swe.constants.SE_TRUE_NODE,
};

/**
 * Detect parallel (|δ_A - δ_B| < orb) and contraparallel (|δ_A + δ_B| < orb)
 * pairs at a given JD.
 *
 * Returns AspectEntry[] where type is 'parallel' or 'contraparallel'.
 * orb default 1.0° (RESEARCH §Pattern: parallels orb).
 *
 * File-private — consumed only by computeAspectsConfigurable when
 * includeParallels && jd !== undefined.
 *
 * Source: RESEARCH §6 + §Pitfall 4.
 */
function findParallels(
  positions: PlanetPosition[],
  jd: number,
  orb: number
): AspectEntry[] {
  const out: AspectEntry[] = [];

  // Compute declination once per named planet
  const decl: Record<string, number> = {};
  for (const p of positions) {
    const id = PLANET_NAME_TO_ID[p.name];
    if (id === undefined) continue; // skip unknown bodies (e.g., Ascendant, test stubs)
    decl[p.name] = computeDeclination(id, jd);
  }

  // Pairwise check
  for (let i = 0; i < positions.length; i++) {
    for (let j = i + 1; j < positions.length; j++) {
      const a = positions[i].name;
      const b = positions[j].name;
      if (decl[a] === undefined || decl[b] === undefined) continue;
      const sumAbs = Math.abs(decl[a] + decl[b]);
      const diffAbs = Math.abs(decl[a] - decl[b]);
      if (diffAbs < orb) {
        out.push({
          planet1: a,
          planet2: b,
          type: 'parallel',
          orb: diffAbs,
        });
      } else if (sumAbs < orb) {
        out.push({
          planet1: a,
          planet2: b,
          type: 'contraparallel',
          orb: sumAbs,
        });
      }
    }
  }
  return out;
}

// Re-export the type for downstream callers (parallels.test.ts imports it).
export type { AspectName };
