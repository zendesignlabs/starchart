# Starchart

A writing lab for astrologers. Charts, maps, interpretations, and prose in one distraction-free editor.

Built for solo practitioners who write relocation and natal reports. Your ephemeris, astrocartography maps, interpretation library, and writing environment live in one place — no context-switching between Astro Gold, Google Docs, and a notes app.

## Architecture

```
starchart/
├── src/app/              # Next.js 15 App Router
│   ├── (marketing)/      # Static landing pages (/, /features, /about, /pricing)
│   ├── admin/            # Protected admin routes (people, reports, macros, settings)
│   ├── api/              # API routes (ephemeris, maps, cities, waitlist, etc.)
│   ├── login/            # Better-Auth login page
│   └── r/[shareToken]/   # Public read-only report pages
├── src/components/
│   ├── editor/           # TipTap editor, extensions (ChartBlock, MapBlock, MacroBlock, etc.)
│   ├── marketing/        # Landing page components (Nav, Footer, WaitlistForm, illustrations)
│   └── ui/               # shadcn components (neobrutalist themed)
├── ephemeris-service/    # Standalone Fastify service (Swiss Ephemeris + Puppeteer)
├── prisma/               # Prisma schema + seed script
└── scripts/              # Data loading scripts (cities, etc.)
```

## Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 15, React 19, TipTap v3, MapLibre GL JS, Tailwind CSS 4 |
| Backend | Next.js API routes, Prisma 7, Neon Postgres + PostGIS |
| Auth | Better-Auth (single admin user) |
| Ephemeris | Fastify + Swiss Ephemeris (`sweph`) on Digital Ocean |
| PDF | Puppeteer (same DO droplet — real Chrome for CSS Grid rendering) |
| Storage | Cloudflare R2 (images, map snapshots, PDFs) |
| Maps | MapLibre GL JS + MapTiler static maps/published snapshots |

## Prerequisites

- Node.js 20+
- A Neon Postgres database with PostGIS enabled
- The ephemeris service running (see below)
- MapTiler account/API key
- Cloudflare R2 bucket
- Optional: Ghost custom integrations for per-user Publishing → Ghost draft sync

## Setup

1. **Clone and install:**

```bash
git clone https://github.com/zendesignlabs/starchart.git
cd starchart
npm install
```

2. **Configure environment:**

```bash
cp .env.example .env
# Fill in all values — see .env.example for descriptions
```

For the optional Ghost bridge, set the public Starchart URL and make sure server-side secret encryption has a stable key:

```bash
NEXT_PUBLIC_APP_URL=https://your-starchart-domain.example
# Optional; falls back to NEON_AUTH_COOKIE_SECRET when omitted.
GHOST_CONFIG_ENCRYPTION_KEY=stable-random-secret
```

Each user connects their own Ghost custom integration under Settings → Publishing. Ghost sync is one-way: publish/snapshot the Writing in Starchart, then send or sync a Ghost draft from the editor publish menu. Final publishing happens in Ghost.

3. **Push the database schema:**

```bash
# Prisma uses DATABASE_URL from .env
npx prisma db push
```

> PostGIS `geom` column on the City table must be created manually after push:
> ```sql
> ALTER TABLE "City" ADD COLUMN geom geometry(Point, 4326);
> UPDATE "City" SET geom = ST_SetSRID(ST_MakePoint(lng, lat), 4326);
> CREATE INDEX "City_geom_idx" ON "City" USING GIST(geom);
> ```

4. **Seed data:**

```bash
# Seed admin user (uses SEED_EMAIL and SEED_PASSWORD from .env)
DATABASE_URL=<your-direct-url> npx tsx prisma/seed.ts

# Load city data (6,400+ cities + 56 sacred sites)
npm run load-cities
```

5. **Run the dev server:**

```bash
npm run dev
```

Open http://localhost:3000 — the landing page loads. Navigate to `/admin` to sign in.

## Ephemeris Service

The ephemeris service is a standalone Fastify server that wraps the Swiss Ephemeris C library (`sweph` native Node binding). It runs separately from the Next.js app because `sweph` requires native compilation and cannot run on Vercel.

**Location:** `ephemeris-service/`

**What it does:**
- Calculates natal chart positions (all planets + North Node + Chiron)
- Computes house cusps and whole-sign houses
- Generates astrocartography (ACG) lines for all planet/angle combinations
- Renders natal wheel SVG charts (600x600px) via `@astrodraw/astrochart`
- Generates PDF reports via Puppeteer

**Setup:**

```bash
cd ephemeris-service
npm install
```

> `sweph` requires native compilation. On macOS you may need Xcode CLI tools. On Linux, ensure `build-essential` is installed.

**Run locally:**

```bash
npm run dev    # tsx watch mode on port 3001
```

**Deploy (Digital Ocean):**

The service runs on a DO droplet with PM2:

```bash
npm run build
pm2 start ecosystem.config.js
```

**Environment variable in the main app:**

```
EPHEMERIS_SERVICE_URL=https://ephemeris.example.com
EPHEMERIS_API_KEY=<shared-secret>
```

The droplet exposes only ports `80` and `443` publicly. A reverse proxy
(Caddy on the droplet) terminates TLS for `ephemeris.example.com`
and forwards to the Fastify service on `127.0.0.1:3001`. See
`ephemeris-service/deploy/nginx.conf.example` for an nginx-based
alternative.

## Key Concepts

- **Person** — A client with birth data. Chart data is calculated once and cached on the Person record.
- **Report** — A TipTap JSON document tied to a Person. Can be DRAFT or PUBLISHED. Published reports get a shareable URL and optional password protection.
- **Macro** — A reusable interpretation in the library. Inserted into reports as a deep copy (text-expander pattern, not a reference). Tagged with taxonomy: `planet-angle`, `cluster`, `paran`, `bridge`.
- **ChartBlock** — Inline natal wheel SVG in the editor.
- **MapBlock** — Interactive MapLibre map with ACG line overlays. Captures a static snapshot on publish.
- **CityCallout** — Cities near a selected ACG line, queried via PostGIS. Sacred sites marked with ✦.

## Self-hosting

Starchart is AGPL-3.0; you're welcome to run your own deployment. A few things to know before you start:

- **The canonical deployment lives at https://starchart.now.** If you self-host, please do not point your install at the canonical ephemeris service — that infrastructure is sized for the canonical deployment, not for arbitrary clones. Stand up your own.
- **You must run your own ephemeris service** from the `ephemeris-service/` directory (see "Ephemeris Service" above). The Next.js app requires `EPHEMERIS_SERVICE_URL` and `EPHEMERIS_API_KEY`; the chart routes return 500 if they're missing. There is no committed default that falls back to the canonical service.
- **A typical deployment shape:**
  - Next.js app on Vercel (or any Node-capable host)
  - Postgres on Neon, with PostGIS enabled
  - Cloudflare R2 for images, map snapshots, and PDFs
  - A small VPS (Hetzner, DO, Fly, etc.) for the ephemeris service + Puppeteer PDF rendering — Vercel can't run native `sweph`
  - MapTiler for the basemap
- **Per the AGPL**, if you operate a modified version as a network service, the corresponding source link must remain visible to your users. The app already renders this from `SOURCE_URL`; if you change anything material, update that constant to point at your fork.
- **What's in the repo and what's not**: this public repo is generated from a private working repo by a sync script that strips internal planning docs and canonical hostnames. Operational specifics (incident playbooks, internal retros) are not published. Everything required to stand up and run the app is here.

## Legal and attribution

Starchart is licensed as AGPL-3.0-or-later. The corresponding source link must remain visible in network-facing deployments.

City data is provided by [GeoNames](https://www.geonames.org/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The running app includes this attribution at `/legal`.

Privacy and legal launch surfaces live at `/privacy` and `/legal`. They intentionally include TODOs for operational details Zen must finalize before paid launch: privacy contact address, vendor regions/DPAs, and backup/deletion retention windows.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Production build |
| `npm run db:seed` | Seed admin user |
| `npm run load-cities` | Load GeoNames cities + sacred sites into PostGIS |

## Design System

Neobrutalist aesthetic throughout:
- **Border-radius:** 0px everywhere
- **Borders:** 4px solid black
- **Shadows:** Hard offset (no blur)
- **Palette:** Off-white (#FFFEF9), jet black (#0A0A0A), yellow (#FFE500), pink (#FF6B9D), blue (#00A8FF), green (#00FF87), purple (#BD00FF)
- **Fonts:** Space Grotesk (headings), Inter (body)
