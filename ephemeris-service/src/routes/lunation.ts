import type { FastifyInstance } from 'fastify';
import * as swe from 'sweph';
import { findLunation, currentPhaseAngle, phaseName, lunationToFields } from '../lib/lunation.js';

const { SE_GREG_CAL } = swe.constants;

interface LunationRequest {
  momentUTC: string;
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

export async function lunationRoute(app: FastifyInstance) {
  app.post<{ Body: LunationRequest }>('/lunation', {
    schema: {
      body: {
        type: 'object',
        required: ['momentUTC'],
        properties: { momentUTC: { type: 'string' } },
      },
    },
  }, async (request, reply) => {
    const { momentUTC } = request.body;
    if (isNaN(new Date(momentUTC).getTime())) {
      return reply.code(400).send({ error: 'Invalid momentUTC' });
    }
    const jd = utcToJD(momentUTC);

    // Three bisection lookups
    const prevNewJD = findLunation(0, jd, 'backward');
    const nextFullJD = findLunation(180, jd, 'forward');
    const nextNewJD = findLunation(0, nextFullJD + 1, 'forward'); // start from after the full moon

    const angle = currentPhaseAngle(jd);

    return reply.send({
      previousNewMoon: lunationToFields(prevNewJD),
      nextFullMoon: lunationToFields(nextFullJD),
      nextNewMoon: lunationToFields(nextNewJD),
      currentPhase: { angle, name: phaseName(angle) },
      calculatedAt: new Date().toISOString(),
    });
  });
}
