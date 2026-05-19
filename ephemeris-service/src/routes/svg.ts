import type { FastifyInstance } from 'fastify';
import { calculateNatalChart } from '../lib/ephemeris.js';
import { computeAspectsConfigurable } from '../lib/aspects.js';
import { generateNatalSVG } from '../lib/chart-svg.js';
import type { ChartRequest } from '../types.js';

export async function svgRoute(app: FastifyInstance) {
  app.post<{ Body: ChartRequest }>('/svg', {
    schema: {
      body: {
        type: 'object',
        required: ['birthUTC', 'lat', 'lng'],
        properties: {
          birthUTC: { type: 'string' },
          lat: { type: 'number' },
          lng: { type: 'number' },
        },
      },
    },
  }, async (request, reply) => {
    const partial = calculateNatalChart(request.body);
    const aspects = computeAspectsConfigurable({
      positions: partial.positions,
      includeMinors: true,
    });
    const chartData = { ...partial, aspects, calculatedAt: new Date().toISOString() };
    const svg = await generateNatalSVG(chartData);
    if (!svg) return reply.code(500).send({ error: 'SVG generation failed' });
    return reply.type('image/svg+xml').send(svg);
  });
}
