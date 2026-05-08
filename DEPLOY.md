# Deployment Guide

Hackathon-target deployment: **Vercel** (web) + **Railway** (server + Postgres + pgvector).

## Prerequisites

- Vercel account (free tier OK)
- Railway account (free trial OK; pgvector image pre-installed)
- TikHub.io API key (for real public-KOL fetching) — optional
- 火山方舟 Doubao API key — optional but recommended (LLM brand brief / risk reasons / contract scan)

## Environment variables

Both backend and seed scripts read from `.env`. Production values live in
each platform's dashboard (Railway env vars / Vercel project env vars).

| Var | Where | Required | Notes |
|-----|-------|----------|-------|
| `DATABASE_URL` | server | yes | Railway provides; pgvector auto-enabled |
| `JWT_SECRET` | server | yes | `openssl rand -base64 64`, ≥ 32 bytes |
| `OPENAI_API_KEY` | server | recommended | `ark-...` from 火山方舟 |
| `OPENAI_BASE_URL` | server | yes | `https://ark.cn-beijing.volces.com/api/v3` |
| `OPENAI_MODEL` | server | yes | dated form, e.g. `doubao-seed-2-0-pro-260215` |
| `OPENAI_MODEL_LITE` | server | yes | `doubao-seed-2-0-lite-260428` |
| `TIKHUB_API_KEY` | server (seed only) | optional | only needed when running `db:import-tikhub` |
| `TIKHUB_API_BASE` | server (seed only) | optional | default `https://api.tikhub.dev` |
| `PORT` | server | optional | Railway injects |
| `APP_URL` | server | optional | for CORS later, default `http://localhost:5173` |
| `VITE_API_BASE` | web | yes | server URL when not behind Vercel rewrites |

## Step 1: Database (Railway)

1. New project → **Add a database → Postgres**. Use the *pgvector*
   variant (Railway listing); if not available, use plain Postgres and
   `CREATE EXTENSION vector;` from a SQL console — pgvector should be
   pre-installed on Railway's image.
2. Copy `DATABASE_PUBLIC_URL` (or `DATABASE_URL`) for the next step.
3. Run migrations once from your local machine against the prod DB:
   ```bash
   DATABASE_URL='<railway prod url>' npm run db:migrate --workspace=server
   ```
4. Seed demo data (optional, for the "看 Demo" CTA on the landing page):
   ```bash
   DATABASE_URL='<railway prod url>' \
     npm run db:seed --workspace=server && \
     DATABASE_URL='<railway prod url>' \
     npm run db:seed-brands --workspace=server && \
     DATABASE_URL='<railway prod url>' \
     npm run db:synth-history --workspace=server && \
     DATABASE_URL='<railway prod url>' \
     npm run db:score --workspace=server && \
     DATABASE_URL='<railway prod url>' \
     npm run db:seed-settlements --workspace=server
   ```
   Optional: `db:import-tikhub` to replace 50 stub public_kol rows
   with real Douyin accounts (~$0.10).

## Step 2: Server (Railway)

1. From the same Railway project: **Add service → Deploy from GitHub
   repo**. Point at this repo, set:
   - **Root directory**: `server/`
   - **Start command**: `npm install --workspace=server && npm run build --workspace=server && npm run start --workspace=server`
   - Or use a Dockerfile if you prefer (not provided — Railway's
     buildpacks handle Node 20+ projects natively).
2. Set the env vars from the table above (DATABASE_URL, JWT_SECRET,
   OPENAI_*).
3. Once deployed, note the public URL (`https://<svc>.up.railway.app`).
   This is your `VITE_API_BASE`.

## Step 3: Web (Vercel)

1. Import the GitHub repo on Vercel.
2. **Framework preset**: Vite. **Root directory**: `web/`.
3. Set env var `VITE_API_BASE=https://<railway server url>`.
4. Add a `vercel.json` at the **repo root** with rewrites so the
   browser can keep hitting `/api/*` and `/auth/*` (no CORS hassle):
   ```json
   {
     "rewrites": [
       { "source": "/api/:path*", "destination": "https://<railway>/api/:path*" },
       { "source": "/auth/:path*", "destination": "https://<railway>/auth/:path*" }
     ]
   }
   ```
   Or, if you'd rather hit the server directly, set CORS on the server
   to allow your Vercel domain (`server/src/index.ts`'s `cors({origin:[...]}`).
5. Deploy. Verify the landing page loads and "看 Demo Dashboard" works.

## Step 4: Smoke-test the live demo

After deploy, walk the 5-minute demo path:

```
/                       landing page
  → 看 Demo Dashboard
/dashboard              4 KPI cards, 3 leaderboards
  → click red rank #1   (中国三农发布 in seeded data)
/creators/<id>          score hero, reasons, actions, 30-day chart
/brand                  pick brand → paste sample brief → AI 匹配 → top 20 + GMV
/contracts              upload PDF → 流式 SSE 风险条款（ ~75s with reasoning model）
/settlements            anomaly badges on top 4 rows
```

If the contract scan looks "stuck" for 50+ seconds, that is the
expected reasoning-model think-time before first delta — there is a
loading indicator in the UI.

## Costs (rough, assuming demo traffic only)

| Item | Monthly | Notes |
|------|---------|-------|
| Railway Postgres (pgvector) | ~$5 | Hobby tier |
| Railway server (Node) | ~$5 | Hobby tier |
| Vercel web | $0 | Free tier handles demo |
| Doubao Seed 2.0 Pro | < ¥10 | One contract scan = ~¥0.05; brief extract ~¥0.001 |
| TikHub | $5 one-time | covered the M1 + M2 enrichment |

## Local dev recap

```bash
# Postgres + pgvector
docker run -d --name agency-brain-postgres -p 5433:5432 \
  -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=agency_brain \
  pgvector/pgvector:pg16

# Bootstrap data
npm install
npm run db:migrate --workspace=server
npm run db:seed --workspace=server          # 200 creators
npm run db:seed-brands --workspace=server   # 5 demo brands
npm run db:synth-history --workspace=server # 30-day metrics
npm run db:score --workspace=server         # rule-based risk scores
npm run db:seed-settlements --workspace=server
# Optional: real TikHub data
npm run db:enrich-real --workspace=server

# Dev server
npm run dev   # web at :5173, server at :4000
```

## Known gaps (M5 → post-hackathon)

- pdfkit OCR fallback for scanned-image PDFs
- Multi-org switcher UI (schema supports many-to-many)
- Files-pack S3 presign for contract bytes
- Refresh tokens (current access tokens are 7-day non-rotating)
- Email verification + password reset
- Rate limiting on public endpoints (rate-limit pack is installed but
  not wired into routes)
