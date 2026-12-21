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
- `CORS_ORIGIN` (e.g. `https://tarahomes.in`)
- Provider keys as approved: `LLM_API_KEY`, `WHATSAPP_*`, `VOICE_*`, `META_APP_SECRET`, `S3_*`

## 3. Database Migration
```bash
pnpm db:generate
pnpm --filter @tara/db exec prisma migrate deploy --schema=prisma/schema.prisma
```
Do **not** run `pnpm db:seed` in production; create the first Admin account via a one-time bootstrap script or SQL insert with an Argon2 hash.

## 4. Build & Deploy Containers
```bash
docker build -f Dockerfile.api -t tara-api:v1.0.0 .
docker build -f Dockerfile.web -t tara-web:v1.0.0 .
```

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
