import type { FastifyInstance } from 'fastify';
import * as swe from 'sweph';
import { findSolarReturn, findNearestReturn, findSolarReturnForYear, jdToUTCString } from '../lib/solar-return.js';
import { calculateNatalChart } from '../lib/ephemeris.js';
import { computeAspects } from '../lib/aspects.js';
import type { SolarReturnRequest } from '../types.js';

const { SE_GREG_CAL } = swe.constants;

export async function solarReturnRoute(app: FastifyInstance) {
  app.post<{ Body: SolarReturnRequest }>('/solar-return', {
    schema: {
      body: {
        type: 'object',
        required: ['natalSunLongitude', 'targetYear', 'mode', 'lat', 'lng', 'searchFromUTC'],
        properties: {
          natalSunLongitude: { type: 'number', minimum: 0, maximum: 360 },
          targetYear: { type: 'integer' },
          mode: { type: 'string', enum: ['next', 'nearest', 'specific_year'] },
          lat: { type: 'number', minimum: -90, maximum: 90 },
          lng: { type: 'number', minimum: -180, maximum: 180 },
          searchFromUTC: { type: 'string' },
        },
      },
    },
  }, async (request, reply) => {
    const { natalSunLongitude, targetYear, mode, lat, lng, searchFromUTC } = request.body;

    // Parse searchFromUTC to Julian Day
    const searchDate = new Date(searchFromUTC);
    if (isNaN(searchDate.getTime())) {
      return reply.code(400).send({ error: 'Invalid searchFromUTC' });
    }
    const searchJD = swe.julday(
      searchDate.getUTCFullYear(),
      searchDate.getUTCMonth() + 1,
      searchDate.getUTCDate(),
      searchDate.getUTCHours() + searchDate.getUTCMinutes() / 60,
      SE_GREG_CAL
    );

    // Find solar return JD based on mode
    let returnJD: number | null;
    if (mode === 'next') {
      returnJD = findSolarReturn(natalSunLongitude, searchJD);
    } else if (mode === 'nearest') {
      returnJD = findNearestReturn(natalSunLongitude, searchJD);
    } else {
      // specific_year
      returnJD = findSolarReturnForYear(natalSunLongitude, targetYear);
    }

    if (returnJD === null) {
      return reply.code(404).send({ error: `No solar return found in year ${targetYear}` });
    }

    // Convert return JD to UTC string
    const returnUTC = jdToUTCString(returnJD);

    // Calculate next return for coverage window (start from returnJD + 2 to avoid same event)
    const nextReturnJD = findSolarReturn(natalSunLongitude, returnJD + 2);
    const nextReturnUTC = jdToUTCString(nextReturnJD);

    // Validate coverage window (355-370 days)
    const daysDiff = nextReturnJD - returnJD;
    if (daysDiff < 355 || daysDiff > 370) {
      return reply.code(500).send({ error: `Coverage window invalid: ${daysDiff.toFixed(1)} days` });
    }

    // Calculate full chart at return moment using existing calculateNatalChart
    // Pass returnUTC as birthUTC — same function, different moment
    const partial = calculateNatalChart({ birthUTC: returnUTC, lat, lng });
    const aspects = computeAspects(partial.positions);

    return reply.send({
      returnUTC,
      nextReturnUTC,
      positions: partial.positions,
      houses: partial.houses,
      aspects,
      calculatedAt: new Date().toISOString(),
    });
  });
}
