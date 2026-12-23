# Tara AI — REST API Documentation

All error responses follow `{ code: string, message: string, fields?: Record<string, string> }`.
Protected endpoints require `Authorization: Bearer <accessToken>` and enforce backend RBAC.

Each staff endpoint checks a permission (see `packages/shared/src/permissions.ts`), and lists return only records the role may see. All paths start with `/api`.

The TDS names some groups differently: `/properties` is `/projects`, `/property-units` is `/units`, and lead sources are a fixed list in `packages/shared/src/constants.ts`.

## Public
| Method | Path | Purpose |
|:--|:--|:--|
| GET | `/health` | API and database status |
| GET | `/projects`, `/projects/:slugOrId`, `/public/live-stats` | Catalogue and live units |
| GET | `/listings`, `/listings/facets`, `/listings/:slug` | Published individual properties; filters, sorting and pages are in `listingQuerySchema` |
| POST | `/public/enquiries` | Enquiry with consent, source, UTM and landing page; can name a listing and a visit date. `callback: true` plans a call and answers with `callBy` |
| GET | `/public/welcome` | Text of the opening form and whether it is on |
| GET | `/articles`, `/articles/:slug` | Published news and insights |
| POST | `/public/submissions` | A property sent in by its owner, with photos; stored privately for review |
| GET, POST, DELETE | `/favourites`, `/favourites/:listingId` | Saved properties; needs an account |
| GET, POST | `/chat/sessions/:id/messages` | Chat with Tara, and staff replies |
| GET | `/public/ai-agent` | Tara's name, languages and welcome text |
| GET | `/public/landing-pages/:slug` | Campaign page |
| POST | `/public/holds` | Request a unit hold |
| POST, GET | `/share-links`, `/public/share/:token` | Shortlist links |
| GET, POST | `/public/visit-pass/:visitId`, `.../respond` | See, confirm, move or cancel a visit |
| GET, POST | `/webhooks/:provider` | `whatsapp`, `meta`, `google`, `portal`, `voice`; signed, repeats ignored |
| GET | `/sitemap.xml`, `/llms.txt` | Search engines and AI assistants; also served without `/api`, with `/robots.txt` |

## Accounts
`POST /auth/register` (customers only), `/auth/login` (staff login pages add `portal`: `admin`, `manager` or `executive`; other accounts then get 403), `/auth/refresh` (add `?optional=1` for an empty answer instead of 401 when nobody is signed in), `/auth/logout`, `/auth/change-password`, `/auth/forgot-password`, `/auth/reset-password`; `GET /auth/me`; `GET, POST /users`, `PATCH /users/:id`; `GET /roles`, `PUT /roles/:role/permissions`

## Leads
`GET, POST /leads`; `GET, PATCH /leads/:id`; `POST /leads/:id/consents`; `POST /leads/import/parse`, `/leads/import`; `GET /import-jobs`; `GET /leads/duplicates`, `POST /leads/duplicates/scan`, `/leads/duplicates/:id/merge`, `/leads/duplicates/:id/dismiss`; `GET, POST /saved-views`, `DELETE /saved-views/:id`

## Conversations and calls
`GET /conversations`, `/conversations/:id`; `POST /conversations/:id/take-over`, `/reply`, `/release`; `POST /whatsapp/send` (WhatsApp, SMS or email); `GET, POST /calls`

## Follow-ups, visits, sales and inventory
`GET, POST /follow-ups`, `PATCH /follow-ups/:id`; `GET, POST /site-visits`, `PATCH /site-visits/:id`; `GET, POST /sales`, `PATCH /sales/:id`; `POST /projects`, `PATCH /projects/:id`, `POST /projects/:id/media`; `GET, POST /manage/listings`, `GET, PATCH /manage/listings/:id`, `POST /manage/listings/:id/media`; `GET /manage/submissions`, `/manage/submissions/:id`, `POST .../approve`, `.../reject`, `DELETE /manage/submissions/:id`; `GET, POST /manage/articles`, `GET, PATCH /manage/articles/:id`, `POST /manage/articles/:id/media`; `POST /units`, `PATCH /units/:id`, `GET /units/:id/history`; `GET /holds`, `PATCH /holds/:id`

## Marketing
`GET, POST /campaigns`, `PATCH /campaigns/:id`, `POST /campaigns/sync-spend`; `GET /marketing/analytics`; `GET, POST /landing-pages`, `PATCH /landing-pages/:id`, `GET /landing-pages/:id/qr.svg`; `/marketing/assets`; `/message-templates`; `POST /marketing/ad-copy`

## Tara
`GET, PATCH /ai-agent/config`; `GET /ai-agent/versions`, `POST /ai-agent/versions/:id/restore`; `GET, POST /ai-agent/evaluations`; `/knowledge` with `/approve`, `/versions` and `/restore`; `GET, POST /knowledge-documents`; `/ai-department/*`

## Reports and administration
`GET /dashboard/admin`, `/dashboard/manager`, `/dashboard/executive`, `/dashboard/insights`; `GET /reports/overview`, `/reports/performance`, `/reports/export` (CSV or Excel); `GET /settings`, `PUT /settings/:key`; `POST /automation/run`; `GET /audit-logs`; `GET /integrations`, `POST /integrations/test-llm`; `GET /webhook-events`, `POST /webhook-events/:id/replay`; `GET /notifications`; `GET /privacy/leads/:id/export`, `POST /privacy/leads/:id/erase`, `GET /privacy/retention`, `POST /privacy/retention/run`
