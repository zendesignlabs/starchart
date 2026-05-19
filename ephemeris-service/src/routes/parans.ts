import type { FastifyInstance } from 'fastify';
import { computeParans } from '../lib/paran-engine.js';
import type { ParanRequest } from '../lib/paran-types.js';
import * as swe from 'sweph';

const { SE_GREG_CAL } = swe.constants;

export async function paranRoute(app: FastifyInstance) {
  app.post<{ Body: ParanRequest }>('/parans', {
    schema: {
      body: {
        type: 'object',
        required: ['birthUTC', 'lat', 'lng'],
        properties: {
          birthUTC: { type: 'string' },
          lat: { type: 'number', minimum: -90, maximum: 90 },
          lng: { type: 'number', minimum: -180, maximum: 180 },
          orbDeg: { type: 'number', minimum: 0.1, maximum: 2.0 },
          latLimit: { type: 'number', minimum: 0, maximum: 89 },
        },
      },
    },
  }, async (request, reply) => {
    const { birthUTC, lat: _lat, lng, orbDeg = 1.0, latLimit = 66.5 } = request.body;
    const birthDate = new Date(birthUTC);
    if (isNaN(birthDate.getTime())) {
      return reply.code(400).send({ error: 'Invalid birthUTC' });
    }

    const jd = swe.julday(
      birthDate.getUTCFullYear(),
      birthDate.getUTCMonth() + 1,
      birthDate.getUTCDate(),
      birthDate.getUTCHours() + birthDate.getUTCMinutes() / 60 + birthDate.getUTCSeconds() / 3600,
      SE_GREG_CAL
    );

    const parans = computeParans(jd, lng, orbDeg, latLimit);
    return reply.send(parans);
  });
}
