import type { FastifyInstance } from 'fastify';
import { calculateNatalChart } from '../lib/ephemeris.js';
import { computeAspects } from '../lib/aspects.js';
import { computeACGLines } from '../lib/acg.js';
import type { ChartRequest } from '../types.js';
import * as swe from 'sweph';

const { SE_GREG_CAL } = swe.constants;

export async function chartRoute(app: FastifyInstance) {
  app.post<{ Body: ChartRequest }>('/chart', {
    schema: {
      body: {
        type: 'object',
        required: ['birthUTC', 'lat', 'lng'],
        properties: {
          birthUTC: { type: 'string' },
          lat: { type: 'number', minimum: -90, maximum: 90 },
          lng: { type: 'number', minimum: -180, maximum: 180 },
        },
      },
    },
  }, async (request, reply) => {
    const { birthUTC, lat, lng } = request.body;
    const birthDate = new Date(birthUTC);
    if (isNaN(birthDate.getTime())) {
      return reply.code(400).send({ error: 'Invalid birthUTC' });
    }

    const partial = calculateNatalChart({ birthUTC, lat, lng });
    const aspects = computeAspects(partial.positions);

    const jd = swe.julday(
      birthDate.getUTCFullYear(),
      birthDate.getUTCMonth() + 1,
      birthDate.getUTCDate(),
      birthDate.getUTCHours() + birthDate.getUTCMinutes() / 60,
      SE_GREG_CAL
    );
    const acgLines = computeACGLines(jd, lat, lng);

    return reply.send({
      ...partial,
      aspects,
      acgLines,
      calculatedAt: new Date().toISOString(),
    });
  });
}
