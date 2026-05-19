import { readFileSync } from 'node:fs';
const path = process.argv[2];
if (!path) { console.error('Usage: node verify-output.mjs <path-to-results.json>'); process.exit(2); }
const j = JSON.parse(readFileSync(path, 'utf8'));
const REQUIRED_ENDPOINTS = ['moment-chart', 'aspects-at-moment', 'lunation', 'transits-to-natal', 'upcoming-markers'];
const errors = [];
for (const name of REQUIRED_ENDPOINTS) {
  const m = j.perEndpoint?.[name];
  if (!m) { errors.push(`missing perEndpoint.${name}`); continue; }
  if (typeof m.p50 !== 'number') errors.push(`perEndpoint.${name}.p50 not numeric`);
  if (typeof m.p95 !== 'number') errors.push(`perEndpoint.${name}.p95 not numeric`);
  if (typeof m.slowdownVsIsolation !== 'number') errors.push(`perEndpoint.${name}.slowdownVsIsolation not numeric`);
}
if (typeof j.fanout1User?.p95 !== 'number') errors.push('fanout1User.p95 not numeric');
if (typeof j.fanout5Users?.p95 !== 'number') errors.push('fanout5Users.p95 not numeric');
if (typeof j.perEndpoint?.['upcoming-markers']?.p95 !== 'number') errors.push('NON-NEGOTIABLE: upcoming-markers p95 missing');
if (errors.length) { console.error('VERIFY FAILED:'); for (const e of errors) console.error('  ' + e); process.exit(1); }
console.log('VERIFY OK: all 7 mandatory keys present and numeric');
