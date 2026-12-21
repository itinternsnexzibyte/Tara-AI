# Tara AI — REST API Documentation

All error responses follow `{ code: string, message: string, fields?: Record<string, string> }`.
Protected endpoints require `Authorization: Bearer <accessToken>` and enforce backend RBAC.

## Public Endpoints
- `GET /api/health` — Service & DB health check
- `GET /api/projects` — Filterable project catalogue (`location`, `propertyType`, `status`, `maxBudgetPaise`, `search`)
- `GET /api/projects/:slugOrId` — Project details + live unit availability
- `POST /api/public/enquiries` — Rate-limited enquiry ingestion with required consent & duplicate merge
- `POST /api/chat/sessions/:id/messages` — Bilingual (English/Telugu) Tara AI web chat
- `GET /api/sitemap.xml` — Dynamic XML sitemap
- `GET / POST /api/webhooks/:provider` — Signed HMAC-SHA256 idempotent webhook intake

## Authentication & Team
- `POST /api/auth/login`, `/refresh`, `/logout`, `GET /api/auth/me`
- `GET / POST / PATCH /api/users` — Admin user & role management

## CRM & Operations
- `GET / POST / PATCH /api/leads`, `GET /api/leads/:id`, `POST /api/leads/import` (preview & commit)
- `POST /api/projects`, `POST /api/units`, `PATCH /api/units/:id`, `POST /api/projects/:id/media`
- `GET / POST / PATCH /api/follow-ups`
- `GET / POST / PATCH /api/site-visits`
- `GET / POST /api/calls` (enforces consent & opt-out)
- `GET /api/conversations`, `POST /api/whatsapp/send`
- `GET / POST /api/campaigns`
- `GET / POST /api/sales` (transactional booking updating unit status & lead stage)
- `GET / POST /api/knowledge`, `PATCH /api/knowledge/:id/approve`
- `GET /api/notifications`, `GET /api/integrations`
- `GET /api/reports/overview`, `GET /api/dashboard`, `GET /api/reports/export` (CSV)
