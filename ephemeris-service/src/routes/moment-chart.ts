import type { FastifyInstance } from 'fastify';
import { calculateNatalChart } from '../lib/ephemeris.js';

interface MomentChartRequest {
  momentUTC: string;
  lat: number;
  lng: number;
  planets?: string[];  // optional filter; ignored in spike (return all)
}

export async function momentChartRoute(app: FastifyInstance) {
  app.post<{ Body: MomentChartRequest }>('/moment-chart', {
    schema: {
      body: {
        type: 'object',
        required: ['momentUTC', 'lat', 'lng'],
        properties: {
          momentUTC: { type: 'string' },
          lat: { type: 'number', minimum: -90, maximum: 90 },
          lng: { type: 'number', minimum: -180, maximum: 180 },
          planets: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  }, async (request, reply) => {
    const { momentUTC, lat, lng } = request.body;
    if (isNaN(new Date(momentUTC).getTime())) {
      return reply.code(400).send({ error: 'Invalid momentUTC' });
    }
    // Reuse existing natal-chart computation — returns positions + houses for any moment.
    const partial = calculateNatalChart({ birthUTC: momentUTC, lat, lng });
    return reply.send({
      positions: partial.positions,
      houses: partial.houses,
      calculatedAt: new Date().toISOString(),
    });
  });
}
