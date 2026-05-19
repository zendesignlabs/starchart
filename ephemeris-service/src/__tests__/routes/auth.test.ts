import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../../server.js';

describe('auth guard', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    process.env.EPHEMERIS_API_KEY = 'test-key';
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health with correct x-api-key returns 200', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-api-key': 'test-key' },
    });
    expect(response.statusCode).toBe(200);
  });

  it('GET /health without x-api-key header returns 401 with error Unauthorized', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/health',
    });
    expect(response.statusCode).toBe(401);
    const body = response.json();
    expect(body.error).toBe('Unauthorized');
  });

  it('GET /health with wrong x-api-key value returns 401', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-api-key': 'wrong-key' },
    });
    expect(response.statusCode).toBe(401);
  });
});
