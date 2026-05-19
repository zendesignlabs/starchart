import { performance } from 'node:perf_hooks';
import { writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { hostname } from 'node:os';
import { Agent, setGlobalDispatcher } from 'undici';

setGlobalDispatcher(new Agent({ connections: 50, pipelining: 1 }));

const ENDPOINTS = [
  { name: 'moment-chart',       path: '/moment-chart',       body: { momentUTC: '2026-04-27T18:00:00.000Z', lat: 40.7, lng: -74.0 } },
  { name: 'aspects-at-moment',  path: '/aspects-at-moment',  body: { momentUTC: '2026-04-27T18:00:00.000Z', orb: 1, includeMinors: false } },
  { name: 'lunation',           path: '/lunation',           body: { momentUTC: '2026-04-27T18:00:00.000Z' } },
  { name: 'transits-to-natal',  path: '/transits-to-natal',  body: { momentUTC: '2026-04-27T18:00:00.000Z', natalPositions: [{ name: 'Sun', longitude: 196.5 }, { name: 'Moon', longitude: 12.3 }], orb: 1, includeMinors: false } },
  { name: 'upcoming-markers',   path: '/upcoming-markers',   body: { fromUTC: '2026-04-27T18:00:00.000Z', windowDays: 30 } },
];

function percentile(samples: number[], p: number): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
}

async function timeOne(host: string, ep: typeof ENDPOINTS[number], apiKey: string): Promise<number> {
  const t0 = performance.now();
  const res = await fetch(`${host}${ep.path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': apiKey },
    body: JSON.stringify(ep.body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${ep.path}: ${await res.text()}`);
  await res.json();
  return performance.now() - t0;
}

async function main() {
  if (process.argv.includes('--help')) {
    console.log('Usage: TARGET_HOST=https://... API_KEY=... [WARMUP_RUNS=10] [MEASURED_RUNS=100] [CONCURRENT_USERS=1] [LABEL=droplet] npx tsx bench/dashboard-fanout.ts');
    console.log('Output: ./bench/results/<label>-<timestamp>.json with perEndpoint p50/p95, fanout1user p50/p95, fanout5users p50/p95');
    process.exit(0);
  }
  const TARGET_HOST = process.env.TARGET_HOST;
  const API_KEY = process.env.API_KEY;
  if (!TARGET_HOST || !API_KEY) { console.error('TARGET_HOST and API_KEY required'); process.exit(1); }
  const WARMUP = parseInt(process.env.WARMUP_RUNS ?? '10', 10);
  const MEASURED = parseInt(process.env.MEASURED_RUNS ?? '100', 10);
  const LABEL = process.env.LABEL ?? 'unlabeled';

  // 1. Health check
  const health = await fetch(`${TARGET_HOST}/health`, { headers: { 'x-api-key': API_KEY } });
  if (!health.ok) { console.error(`/health failed: ${health.status}`); process.exit(1); }

  // 2. Warmup (sequential, discarded)
  for (let i = 0; i < WARMUP; i++) {
    for (const ep of ENDPOINTS) await timeOne(TARGET_HOST, ep, API_KEY).catch(() => {});
  }

  // 3. Per-endpoint isolation (sequential, MEASURED runs each)
  const perEndpoint: Record<string, { samples: number[]; p50: number; p95: number; mean: number; min: number; max: number }> = {};
  for (const ep of ENDPOINTS) {
    const samples: number[] = [];
    for (let i = 0; i < MEASURED; i++) samples.push(await timeOne(TARGET_HOST, ep, API_KEY));
    perEndpoint[ep.name] = {
      samples, p50: percentile(samples, 0.5), p95: percentile(samples, 0.95),
      mean: samples.reduce((a, b) => a + b, 0) / samples.length, min: Math.min(...samples), max: Math.max(...samples),
    };
  }

  // 4. Fanout 1 user (5 concurrent requests, MEASURED runs)
  const fanout1Samples: number[] = [];
  for (let i = 0; i < MEASURED; i++) {
    const t0 = performance.now();
    await Promise.all(ENDPOINTS.map(ep => timeOne(TARGET_HOST, ep, API_KEY)));
    fanout1Samples.push(performance.now() - t0);
  }
  const fanout1User = { samples: fanout1Samples, p50: percentile(fanout1Samples, 0.5), p95: percentile(fanout1Samples, 0.95) };

  // 5. Fanout 5 users (25 concurrent requests, MEASURED runs)
  const fanout5Samples: number[] = [];
  for (let i = 0; i < MEASURED; i++) {
    const t0 = performance.now();
    const all = Array.from({ length: 5 }, () => ENDPOINTS.map(ep => timeOne(TARGET_HOST, ep, API_KEY))).flat();
    await Promise.all(all);
    fanout5Samples.push(performance.now() - t0);
  }
  const fanout5Users = { samples: fanout5Samples, p50: percentile(fanout5Samples, 0.5), p95: percentile(fanout5Samples, 0.95) };

  // 6. Compute slowdownVsIsolation per endpoint
  const perEndpointInFanout: Record<string, number> = {};
  for (const ep of ENDPOINTS) {
    const inFanoutSamples: number[] = [];
    for (let i = 0; i < Math.min(20, MEASURED); i++) {
      const promises = ENDPOINTS.map(e => timeOne(TARGET_HOST, e, API_KEY));
      const times = await Promise.all(promises);
      const idx = ENDPOINTS.findIndex(e => e.name === ep.name);
      inFanoutSamples.push(times[idx]);
    }
    perEndpointInFanout[ep.name] = inFanoutSamples.reduce((a, b) => a + b, 0) / inFanoutSamples.length;
  }
  for (const name of Object.keys(perEndpoint)) {
    (perEndpoint[name] as any).slowdownVsIsolation = perEndpointInFanout[name] / perEndpoint[name].mean;
  }

  // 7. Write JSON
  const gitSHA = execSync('git rev-parse HEAD').toString().trim();
  const out = {
    label: LABEL, hostname: hostname(), targetHost: TARGET_HOST, gitSHA,
    nodeVersion: process.version, timestamp: new Date().toISOString(),
    warmupRuns: WARMUP, measuredRuns: MEASURED,
    perEndpoint, fanout1User, fanout5Users,
  };
  mkdirSync('./bench/results', { recursive: true });
  const filename = `./bench/results/${LABEL}-${Date.now()}.json`;
  writeFileSync(filename, JSON.stringify(out, null, 2));
  console.log(`Wrote ${filename}`);
  console.log(`p50/p95 per endpoint:`);
  for (const [name, m] of Object.entries(perEndpoint)) console.log(`  ${name}: p50=${m.p50.toFixed(1)}ms p95=${m.p95.toFixed(1)}ms slowdown=${(m as any).slowdownVsIsolation.toFixed(2)}x`);
  console.log(`fanout1user: p50=${fanout1User.p50.toFixed(1)}ms p95=${fanout1User.p95.toFixed(1)}ms`);
  console.log(`fanout5users: p50=${fanout5Users.p50.toFixed(1)}ms p95=${fanout5Users.p95.toFixed(1)}ms`);
}
main().catch(e => { console.error(e); process.exit(1); });
