import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../../server.js';

describe('POST /transits-to-natal', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    process.env.EPHEMERIS_API_KEY = 'test-key';
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns 200 + plausible body', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/transits-to-natal',
      headers: { 'x-api-key': 'test-key' },
      payload: {
        momentUTC: '2026-04-27T18:00:00.000Z',
        natalPositions: [
          { name: 'Sun', longitude: 196.5 },
          { name: 'Moon', longitude: 12.3 },
          { name: 'Ascendant', longitude: 80.0 },
        ],
        orb: 1,
        includeMinors: false,
      },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.aspects).toBeInstanceOf(Array);
    expect(body.calculatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
