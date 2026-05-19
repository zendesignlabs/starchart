import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../../server.js';

describe('POST /upcoming-markers', () => {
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
      url: '/upcoming-markers',
      headers: { 'x-api-key': 'test-key' },
      payload: { fromUTC: '2026-04-27T18:00:00.000Z', windowDays: 30 },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.markers).toBeInstanceOf(Array);
    expect(body.windowDays).toBe(30);
    expect(body.calculatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
