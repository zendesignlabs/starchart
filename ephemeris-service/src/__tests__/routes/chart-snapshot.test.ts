import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../../server.js';
import type { FastifyInstance } from 'fastify';

// John Lennon natal — RESEARCH-canonical fixture used across the ephemeris suite
// (see solar-return.test.ts). Locked here as the byte-identity guard for the
// Phase 8 computeAspects → computeAspectsConfigurable refactor (plan 08-02).
const LENNON = { birthUTC: '1940-10-09T18:30:00.000Z', lat: 53.4, lng: -3.0 };
const TEST_KEY = 'test-key-chart-snapshot';

describe('POST /chart byte-identity snapshot (Phase 8 refactor guard)', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    process.env.EPHEMERIS_API_KEY = TEST_KEY;
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('Lennon natal chart matches checked-in snapshot (calculatedAt redacted)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/chart',
      headers: { 'x-api-key': TEST_KEY },
      payload: LENNON,
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { calculatedAt: string; [k: string]: unknown };
    // calculatedAt is wall-clock — redact before snapshot compare
    body.calculatedAt = '<redacted>';
    expect(body).toMatchSnapshot();
  });
});
