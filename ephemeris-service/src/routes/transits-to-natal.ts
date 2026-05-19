import type { FastifyInstance } from 'fastify';
import * as swe from 'sweph';
import { calculateNatalChart } from '../lib/ephemeris.js';
import { PLANET_NAME_TO_ID } from '../lib/aspects.js';

const { SE_GREG_CAL, SEFLG_SPEED } = swe.constants;
const SEFLG_SWIEPH = (swe.constants as typeof swe.constants & { SEFLG_SWIEPH?: number }).SEFLG_SWIEPH ?? 0;
const EPHE_FLAGS = SEFLG_SWIEPH | SEFLG_SPEED;

interface NatalPos { name: string; longitude: number }
interface TransitsToNatalRequest {
  momentUTC: string;
  natalPositions: NatalPos[];
  orb?: number;
  includeMinors?: boolean;
}

const ASPECTS = [
  { name: 'conjunction', angle: 0,   orb: 8 },
  { name: 'sextile',     angle: 60,  orb: 4 },
  { name: 'square',      angle: 90,  orb: 7 },
  { name: 'trine',       angle: 120, orb: 7 },
  { name: 'opposition',  angle: 180, orb: 8 },
];

const HOUR_AS_DAY = 1 / 24;
const DIRECTION_EPS = 1e-6;

function utcToJD(iso: string): number {
  const d = new Date(iso);
  return swe.julday(
    d.getUTCFullYear(),
    d.getUTCMonth() + 1,
    d.getUTCDate(),
    d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600,
    SE_GREG_CAL
  );
}

function getWholeSignHouse(planetLon: number, ascLon: number | null): number | null {
  if (ascLon === null) return null;
  const ascSign = Math.floor((((ascLon % 360) + 360) % 360) / 30);
  const planetSign = Math.floor((((planetLon % 360) + 360) % 360) / 30);
  return ((planetSign - ascSign + 12) % 12) + 1;
}

function angularSeparation(a: number, b: number): number {
  let diff = Math.abs(a - b) % 360;
  if (diff > 180) diff = 360 - diff;
  return diff;
}

function findAspectsBetween(
  transiting: { name: string; longitude: number }[],
  natal: NatalPos[],
  orbCap: number,
) {
  const out: { transitingPlanet: string; natalPlanet: string; type: string; angle: number; orb: number }[] = [];
  for (const t of transiting) {
    for (const n of natal) {
      const sep = angularSeparation(t.longitude, n.longitude);
      for (const a of ASPECTS) {
        const orbActual = sep - a.angle;
        if (Math.abs(orbActual) <= Math.min(a.orb, orbCap)) {
          out.push({ transitingPlanet: t.name, natalPlanet: n.name, type: a.name, angle: a.angle, orb: orbActual });
        }
      }
    }
  }
  return out;
}

export async function transitsToNatalRoute(app: FastifyInstance) {
  app.post<{ Body: TransitsToNatalRequest }>('/transits-to-natal', {
    schema: {
      body: {
        type: 'object',
        required: ['momentUTC', 'natalPositions'],
        properties: {
          momentUTC: { type: 'string' },
          natalPositions: {
            type: 'array',
            items: {
              type: 'object',
              required: ['name', 'longitude'],
              properties: {
                name: { type: 'string' },
                longitude: { type: 'number' },
              },
            },
          },
          orb: { type: 'number', minimum: 0, maximum: 15 },
          includeMinors: { type: 'boolean' },
        },
      },
    },
  }, async (request, reply) => {
    const { momentUTC, natalPositions } = request.body;
    const orb = request.body.orb ?? 1.0;
    if (isNaN(new Date(momentUTC).getTime())) {
      return reply.code(400).send({ error: 'Invalid momentUTC' });
    }

    // Single-shot natal chart at momentUTC (was: two shots at t0/t0+1h).
    // Direction is derived per-aspect via JD-based 1-hour transiting sample,
    // with natal longitude held constant (natal positions are static historical values).
    const jd = utcToJD(momentUTC);
    const chart = calculateNatalChart({ birthUTC: momentUTC, lat: 0, lng: 0 });
    const transiting = chart.positions.map(p => ({ name: p.name, longitude: p.longitude }));

    const aspectsRaw = findAspectsBetween(transiting, natalPositions, orb);
    const ascNatal = natalPositions.find(p => p.name === 'Ascendant')?.longitude ?? null;

    // Build a quick lookup for natal longitudes
    const natalLonByName = new Map<string, number>();
    for (const n of natalPositions) natalLonByName.set(n.name, n.longitude);

    const aspectsOut = aspectsRaw.map(asp => {
      const transitingId = PLANET_NAME_TO_ID[asp.transitingPlanet];
      const natalLon = natalLonByName.get(asp.natalPlanet) ?? null;
      let direction: 'applying' | 'separating' | null = null;

      if (transitingId !== undefined && natalLon !== null) {
        // Sample transiting body 1 hour ahead. Natal stays fixed.
        // Mirrors the spirit of computeOrbChangeRate (orb-rate over 1h) but
        // with natal held constant — natal positions are not real sweph IDs
        // at the queried moment; they're historical values supplied by caller.
        const r = swe.calc_ut(jd + HOUR_AS_DAY, transitingId, EPHE_FLAGS) as {
          flag: number; error?: string; data: number[];
        };
        if (r.flag >= 0) {
          const lon1 = r.data[0];
          let diff1 = Math.abs(lon1 - natalLon) % 360;
          if (diff1 > 180) diff1 = 360 - diff1;
          const orb1 = Math.abs(diff1 - asp.angle);
          const orb0 = Math.abs(asp.orb);
          direction = Math.abs(orb1 - orb0) < DIRECTION_EPS
            ? null
            : (orb1 < orb0 ? 'applying' : 'separating');
        }
      }

      const natalHouse = natalLon !== null ? getWholeSignHouse(natalLon, ascNatal) : null;
      return { ...asp, direction, natalHouse };
    });

    return reply.send({
      aspects: aspectsOut,
      orb,
      includeMinors: request.body.includeMinors ?? false,
      calculatedAt: new Date().toISOString(),
    });
  });
}
