import type { FastifyInstance } from 'fastify';
import * as swe from 'sweph';
import { calculateNatalChart } from '../lib/ephemeris.js';
import {
  computeAspectsConfigurable,
  computeOrbChangeRate,
  ASPECT_TABLE,
} from '../lib/aspects.js';

const { SE_GREG_CAL } = swe.constants;

interface AspectsAtMomentRequest {
  momentUTC: string;
  orb?: number; // request-side cap (tighter than per-aspect defaults)
  includeMinors?: boolean;
}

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

export async function aspectsAtMomentRoute(app: FastifyInstance) {
  app.post<{ Body: AspectsAtMomentRequest }>(
    '/aspects-at-moment',
    {
      schema: {
        body: {
          type: 'object',
          required: ['momentUTC'],
          properties: {
            momentUTC: { type: 'string' },
            orb: { type: 'number', minimum: 0, maximum: 15 },
            includeMinors: { type: 'boolean' },
          },
        },
      },
    },
    async (request, reply) => {
      const { momentUTC } = request.body;
      const orb = request.body.orb ?? 1.0;
      const includeMinors = request.body.includeMinors ?? false;
      if (isNaN(new Date(momentUTC).getTime())) {
        return reply.code(400).send({ error: 'Invalid momentUTC' });
      }

      // Single-shot natal chart at momentUTC. Aspects are location-invariant
      // for non-house bodies — use lat/lng=0,0. Houses computed but ignored.
      const jd = utcToJD(momentUTC);
      const chart = calculateNatalChart({ birthUTC: momentUTC, lat: 0, lng: 0 });

      // computeAspectsConfigurable threads the orb override + includeMinors
      // flag straight through to the calculation (no post-filter required for
      // per-aspect orbs; we still post-filter by request-level orb cap below).
      const aspectsRaw = computeAspectsConfigurable({
        positions: chart.positions,
        orb,
        includeMinors,
      });

      // Direction via retrograde-aware orb-change rate
      // (08-02 + 08-05: signed-speed difference; sign flips correctly across stations).
      const filtered = aspectsRaw
        .filter((a) => Math.abs(a.orb) <= orb)
        .map((a) => {
          const aspectMeta = ASPECT_TABLE[a.type as keyof typeof ASPECT_TABLE];
          const angle = aspectMeta?.angle ?? 0;
          // Rate of change of relative longitude (deg/day, signed). Retrograde-aware
          // via the signed PlanetPosition.speed values produced under SEFLG_SPEED.
          const relRate = computeOrbChangeRate({
            positions: chart.positions,
            jd,
            planet1: a.planet1,
            planet2: a.planet2,
          });

          // Translate longitude-rate → orb-rate sign:
          // orb = (folded |Δlon|) - angle. Locally, d(folded |Δlon|)/dt = sign-of-fold × relRate.
          // Re-derive sign-of-fold from the current position pair so we don't hand-track
          // the modulo arithmetic.
          const p1 = chart.positions.find((p) => p.name === a.planet1);
          const p2 = chart.positions.find((p) => p.name === a.planet2);
          let direction: 'applying' | 'separating' = 'separating';
          if (p1 && p2) {
            // unfolded difference in [-180, 180]
            let d = ((p1.longitude - p2.longitude + 540) % 360) - 180;
            // d(folded|Δlon|)/dt = sign(d) × relRate when |d| < 180 (always here)
            const sepRate = (d >= 0 ? 1 : -1) * relRate;
            // Current orb sign
            const orbSign = a.orb >= 0 ? 1 : -1;
            // d|orb|/dt = sign(orb) × d(orb)/dt = sign(orb) × sepRate
            const orbAbsRate = orbSign * sepRate;
            // Applying: |orb| decreasing. Separating: |orb| increasing.
            direction = orbAbsRate < 0 ? 'applying' : 'separating';
            // Acknowledge the angle binding (informational; orb already encodes the offset).
            void angle;
          }

          return { ...a, direction };
        });

      return reply.send({
        aspects: filtered,
        orb,
        includeMinors,
        calculatedAt: new Date().toISOString(),
      });
    }
  );
}
