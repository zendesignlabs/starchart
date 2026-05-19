import type { FastifyInstance } from 'fastify';
import { calculateNatalChart } from '../lib/ephemeris.js';
import { computeAspects } from '../lib/aspects.js';
import { generateBiwheelSVG } from '../lib/chart-svg.js';

interface BiwheelRequest {
  natal: { birthUTC: string; lat: number; lng: number };
  transit: { momentUTC: string; lat: number; lng: number };
}

export async function svgBiwheelRoute(app: FastifyInstance) {
  app.post<{ Body: BiwheelRequest }>('/svg/biwheel', {
    schema: {
      body: {
        type: 'object',
        required: ['natal', 'transit'],
        properties: {
          natal: {
            type: 'object',
            required: ['birthUTC', 'lat', 'lng'],
            properties: {
              birthUTC: { type: 'string' },
              lat: { type: 'number' },
              lng: { type: 'number' },
            },
          },
          transit: {
            type: 'object',
            required: ['momentUTC', 'lat', 'lng'],
            properties: {
              momentUTC: { type: 'string' },
              lat: { type: 'number' },
              lng: { type: 'number' },
            },
          },
        },
      },
    },
  }, async (request, reply) => {
    const { natal, transit } = request.body;

    const natalPartial = calculateNatalChart({ birthUTC: natal.birthUTC, lat: natal.lat, lng: natal.lng });
    const natalAspects = computeAspects(natalPartial.positions);
    const natalChart = { ...natalPartial, aspects: natalAspects, calculatedAt: new Date().toISOString() };

    const transitPartial = calculateNatalChart({ birthUTC: transit.momentUTC, lat: transit.lat, lng: transit.lng });
    const transitAspects = computeAspects(transitPartial.positions);
    const transitChart = { ...transitPartial, aspects: transitAspects, calculatedAt: new Date().toISOString() };

    const svg = await generateBiwheelSVG(natalChart, transitChart);
    if (!svg) return reply.code(500).send({ error: 'SVG generation failed' });
    return reply.type('image/svg+xml').send(svg);
  });
}
