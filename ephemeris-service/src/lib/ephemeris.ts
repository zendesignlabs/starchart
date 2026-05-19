import * as swe from 'sweph';
import path from 'path';
import { fileURLToPath } from 'url';
import type { ChartRequest, HouseData, PlanetPosition, ChartData } from '../types.js';
import { PLANET_NAMES } from '../types.js';

// Set ephemeris path once at module load — process-wide, not per-request.
// Prefer SE_EPHE_PATH env so deployment can point to correct folder; else resolve from __dirname.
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
  SEFLG_SPEED,
  SE_GREG_CAL,
  // Some builds expose SWIEPH flag; fall back safely if not present
  SEFLG_SWIEPH,
} = swe.constants as typeof swe.constants & { SEFLG_SWIEPH?: number };

const PLANET_CONSTANTS = [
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

// Prefer SWIEPH+SPEED when available; otherwise just SPEED
const EPHE_FLAGS = (SEFLG_SWIEPH ?? 0) | SEFLG_SPEED;

export function calculateNatalChart(
  req: ChartRequest
): Omit<ChartData, 'aspects' | 'calculatedAt'> {
  const date = new Date(req.birthUTC);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const hour = date.getUTCHours() + date.getUTCMinutes() / 60;

  const jd = swe.julday(year, month, day, hour, SE_GREG_CAL);

  const positions: PlanetPosition[] = PLANET_CONSTANTS.map((planetConst, i) => {
    const result = swe.calc_ut(jd, planetConst, EPHE_FLAGS);

    // sweph returns { flag, error, data }; flag < 0 means error (not rc/serr)
    const res = result as { flag: number; error?: string; data: number[] };
    if (res.flag < 0) {
      throw new Error(
        `Swiss Ephemeris error for ${PLANET_NAMES[i]}: ${res.error ?? `flag=${res.flag}`}`
      );
    }

    const longitude = res.data[0];
    const latitude = res.data[1];
    const speed = res.data[3];

    return {
      name: PLANET_NAMES[i],
      longitude,
      latitude,
      speed,
      retrograde: speed < 0,
    };
  });

  const houseSystem = 'W'; // Whole Sign houses
  const housesResult = swe.houses(jd, req.lat, req.lng, houseSystem);

  const houses: HouseData = {
    cusps: housesResult.data.houses,
    asc: housesResult.data.points[0],
    mc: housesResult.data.points[1],
  };

  return { positions, houses };
}
