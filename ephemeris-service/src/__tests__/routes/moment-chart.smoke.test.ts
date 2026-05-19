import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../../server.js';

describe('POST /moment-chart', () => {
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
      url: '/moment-chart',
      headers: { 'x-api-key': 'test-key' },
      payload: { momentUTC: '2026-04-27T18:00:00.000Z', lat: 40.7, lng: -74.0 },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.positions).toBeInstanceOf(Array);
    expect(body.positions.length).toBeGreaterThanOrEqual(10);
    expect(body.calculatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
