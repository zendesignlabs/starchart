import Fastify from 'fastify';
import cors from '@fastify/cors';
import path from 'path';
import { config } from 'dotenv';
import { fileURLToPath } from 'url';
import { chartRoute } from './routes/chart.js';
import { svgRoute } from './routes/svg.js';
import { svgBiwheelRoute } from './routes/svg-biwheel.js';
import { pdfRoutes } from './routes/pdf.js';
import { paranRoute } from './routes/parans.js';
import { solarReturnRoute } from './routes/solar-return.js';
import { momentChartRoute } from './routes/moment-chart.js';
import { aspectsAtMomentRoute } from './routes/aspects-at-moment.js';
import { lunationRoute } from './routes/lunation.js';
import { transitsToNatalRoute } from './routes/transits-to-natal.js';
import { upcomingMarkersRoute } from './routes/upcoming-markers.js';

config();

export async function buildApp() {
  const app = Fastify({ logger: true });

  await app.register(cors);

  app.addHook('onRequest', async (request, reply) => {
    const key = request.headers['x-api-key'];
    if (key !== process.env.EPHEMERIS_API_KEY) {
      reply.code(401).send({ error: 'Unauthorized' });
    }
  });

  app.get('/health', async () => {
    return { ok: true };
  });

  await app.register(chartRoute);
  await app.register(svgRoute);
  await app.register(svgBiwheelRoute);
  await app.register(pdfRoutes);
  await app.register(paranRoute);
  await app.register(solarReturnRoute);
  await app.register(momentChartRoute);
  await app.register(aspectsAtMomentRoute);
  await app.register(lunationRoute);
  await app.register(transitsToNatalRoute);
  await app.register(upcomingMarkersRoute);

  return app;
}

export async function start() {
  const app = await buildApp();
  const port = parseInt(process.env.PORT ?? '3001', 10);
  await app.listen({ port, host: '0.0.0.0' });
}

// Start server when run directly (or via PM2)
const currentFile = fileURLToPath(import.meta.url);
const scriptArg = process.argv[1] ? path.resolve(process.argv[1]) : '';
const isMain = scriptArg === currentFile || scriptArg.endsWith('/server.js');
if (isMain) {
  start().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
