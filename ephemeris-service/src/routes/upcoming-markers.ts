import type { FastifyInstance } from 'fastify';
import * as swe from 'sweph';
import { scanUpcomingMarkers } from '../lib/markers.js';

const { SE_GREG_CAL } = swe.constants;

interface UpcomingMarkersRequest {
  fromUTC: string;
  windowDays?: number;
}

function utcToJD(iso: string): number {
  const d = new Date(iso);
  return swe.julday(
    d.getUTCFullYear(),
    d.getUTCMonth() + 1,
    d.getUTCDate(),
    d.getUTCHours() + d.getUTCMinutes() / 60,
    SE_GREG_CAL
  );
}

export async function upcomingMarkersRoute(app: FastifyInstance) {
  app.post<{ Body: UpcomingMarkersRequest }>('/upcoming-markers', {
    schema: {
      body: {
        type: 'object',
        required: ['fromUTC'],
        properties: {
          fromUTC: { type: 'string' },
          windowDays: { type: 'integer', minimum: 1, maximum: 90 },
        },
      },
    },
  }, async (request, reply) => {
    const { fromUTC } = request.body;
    const windowDays = request.body.windowDays ?? 30;
    if (isNaN(new Date(fromUTC).getTime())) {
      return reply.code(400).send({ error: 'Invalid fromUTC' });
    }
    const startJD = utcToJD(fromUTC);
    const markers = scanUpcomingMarkers(startJD, windowDays);
    return reply.send({
      markers,
      windowDays,
      fromUTC,
      calculatedAt: new Date().toISOString(),
    });
  });
}
