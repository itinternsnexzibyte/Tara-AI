# Tara AI — Production Deployment & Rollback Guide

## 1. Prerequisites
- Managed PostgreSQL 16+ with `pgvector` extension enabled (`CREATE EXTENSION IF NOT EXISTS vector;`)
- Managed Redis 7+ (for BullMQ background queues)
- S3-compatible object storage bucket (AWS S3, Cloudflare R2, or MinIO)
- HTTPS termination (Cloudflare / Nginx + Let's Encrypt / managed load balancer)

## 2. Environment Configuration
Copy `.env.example` to your secret manager (never commit `.env` to Git) and configure:
- `DATABASE_URL` (PostgreSQL SSL connection string)
- `REDIS_URL`
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (random 64-char hex strings)
- `CORS_ORIGIN` and `PUBLIC_WEB_URL` (the website's address, such as `https://thehyderabadproperties.com`). Search results, link previews and the sitemap use `PUBLIC_WEB_URL`
- Provider keys as approved: `LLM_API_KEY`, `WHATSAPP_*`, `VOICE_*`, `META_APP_SECRET`, `S3_*`

Every variable is listed in `.env.example`. A production server also needs `PUBLIC_API_URL` and `PUBLIC_WEB_URL` for links and Twilio signatures, and refuses webhooks from any provider whose secret is not set.

## 3. Database
Take a backup first (see the [backup runbook](rollback-and-backups.md)). Then use one of these.

**Schema push (what Render does now).** It stops instead of dropping data:
```bash
pnpm db:generate && pnpm --filter @tara/db push
```

**Migrations.** On a new database, run `migrate deploy`. On a database that already has tables, run the schema push once, mark the baseline as applied, and use `migrate deploy` from then on:
```bash
cd packages/db
npx prisma migrate resolve --applied 0_init --schema=prisma/schema.prisma   # existing database only
npx prisma migrate deploy --schema=prisma/schema.prisma
```

**First administrator.** Set `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` (10 characters or more), start the API once, sign in, change the password and remove both variables. Sample data is not loaded in production unless `SEED_DEMO_DATA=true`.

**Uploads.** Without `S3_*`, files are kept on the server's disk. Render clears that disk on every deploy, so set up S3-compatible storage before uploading real photos. Use two buckets: `S3_BUCKET` is public, and `S3_PRIVATE_BUCKET` must have no public access, because it holds photos owners send in.

## 4. Build & Deploy Containers
```bash
docker build -f Dockerfile.api -t tara-api:v1.0.0 .
docker build -f Dockerfile.web -t tara-web:v1.0.0 .
```

### Render: one service for the website and API
Search results, link previews, 404 pages and old-site redirects only work when the API serves the pages. A Render **Static Site** cannot do this: it answers every address with the same `index.html`. If the API's address shows `{"code":"NOT_FOUND"}` instead of the homepage, its build leaves the website out.

To move from two services (`tara-api` and the static `tara-web`) to one, open `tara-api` in Render:

1. **Settings → Build Command:** `pnpm install --frozen-lockfile && pnpm db:generate && pnpm --filter @tara/db push && pnpm build`
2. **Settings → Start Command:** `node apps/api/dist/server.js`
3. **Environment:** set `PUBLIC_WEB_URL` to the address visitors will use (the service's own address until the domain is connected). Add that address to `CORS_ORIGIN`, separated by a comma. Remove `VITE_API_URL`, or leave it empty.
4. Deploy, then check: `/` shows the homepage, `/sitemap.xml` lists pages at the right address, and `/no-such-page` answers 404.
5. Connect the domain to `tara-api`, not to `tara-web`, and update `PUBLIC_WEB_URL` and `CORS_ORIGIN`.
6. In `tara-web`, replace the rewrite rule with a **Redirect** from `/*` to `https://<new address>/*`. Render never applies a rule to a file that exists, so its homepage keeps answering. Suspend `tara-web` once nobody uses the old address.

## 5. Backup & Restore Drill
- Schedule daily `pg_dump --format=custom` backups to encrypted S3 with 30-day retention.
- Verify restore quarterly into a staging database:
  ```bash
  pg_restore --clean --if-exists --dbname="$STAGING_DATABASE_URL" backup.dump
  ```

## 6. Rollback Procedure
1. Redeploy the previous container image tag (`tara-api:vX.Y.Z`, `tara-web:vX.Y.Z`).
2. Keep database migrations backward-compatible (additive columns first; drop unused columns only in a follow-up release).
3. Monitor `GET /api/health` and Pino error logs until green.

## Importing the old WordPress listings
`pnpm --filter @tara/api import:wordpress` reads the public API of the old website and prints a report. It changes nothing.

Add `--apply` to create the listings as unpublished drafts and copy their photos into the configured storage. Every draft lists what a person must check, and it cannot be published until someone marks it as reviewed. Running it again leaves existing listings alone.

The command refuses a database on another computer unless you add `--allow-remote`. Set up S3-compatible storage first, or the photos stay on the computer that ran the command.
