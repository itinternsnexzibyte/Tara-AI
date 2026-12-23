# Tara AI — Database Schema Reference

Source of truth: `packages/db/prisma/schema.prisma` (PostgreSQL 16 + `pgvector`).

## Core Entities
| Table | Purpose | Key Constraints |
|---|---|---|
| `User` | Staff and website customer accounts | `email` unique, Argon2 `passwordHash` |
| `RefreshToken` | Rotating session refresh tokens | `tokenHash` unique, `revokedAt` |
| `Location` | Hyderabad growth corridors | `name` unique |
| `Project` | Real estate projects & approvals | `slug` unique, prices in integer paise |
| `Unit` | Individual flats / plots / villas | `unique(projectId, number)`, integer `pricePaise` |
| `Listing` | One home, plot or commercial space for sale or rent | `slug`, `referenceId`, `legacyWpId` unique; `comparablePricePaise` and `areaSqft` are derived for filters |
| `Favourite` | Listings an account has saved | `unique(userId, listingId)` |
| `PropertySubmission` | Properties sent in by owners, waiting for review | `status`, `consentAt` |
| `Article` | News and market insights | `slug` unique, drafts stay private |
| `Lead` | Centralized buyer prospects | E.164 `phone`, `unique(phone, projectId)`, `optedOut` |
| `Consent` | Recorded channel opt-in/out provenance | `leadId`, `channel`, `granted`, `source` |
| `Activity` | Append-only lead timeline | `leadId`, `type`, `actor`, `payloadJson` |
| `Conversation` & `Message` | Web chat / WhatsApp transcripts | `channel`, `providerId`, `toolCallsJson` |
| `Call` | Outbound AI call attempts | `providerCallId`, `status`, `summary` |
| `FollowUp` | Scheduled sales & automated tasks | `dueAt`, `status`, `outcome` |
| `SiteVisit` | Site visit slots & outcomes | `leadId`, `projectId`, `slotAt`, `status` |
| `KnowledgeChunk` | Approved RAG facts for Tara AI | `projectId`, `approved`, `version`, `embeddingJson` |
| `Campaign` | Marketing channel & UTM spend tracking | `channel`, `budgetPaise`, `utmCampaign` |
| `Sale` | Transactional bookings & conversions | `leadId`, `projectId`, `unitId`, `amountPaise` |
| `WebhookEvent` | Idempotent provider event ledger | `providerEventId` unique |
| `AuditLog` | Security & business audit trail | `userId`, `action`, `entityType`, `entityId` |
| `LandingPage`, `MarketingAsset` | Campaign pages, videos, images and copy | `slug` unique |
| `MessageTemplate` | WhatsApp, SMS and email templates | Only approved ones can be sent |
| `HoldRequest`, `UnitHistory`, `ShareLink` | Holds, unit changes and shortlist links | Holds expire |
| `DuplicateCandidate`, `ImportJob`, `SavedView` | Duplicate review, imports and saved filters | |
| `KnowledgeVersion`, `KnowledgeDocument` | Knowledge history and source files | |
| `AiAgentConfig`, `AiAgentConfigVersion`, `EvaluationRun` | Tara's settings, their history and test results | |
| `RolePermission`, `AppSetting` | Edited role permissions and CRM settings | |
| `PasswordResetToken`, `Notification` | Password resets and in-app alerts | Only a hash of the token is stored |

## Applying changes
Render runs `pnpm --filter @tara/db push`, which stops instead of losing data. A PostgreSQL baseline migration is in `packages/db/prisma/migrations/0_init`, followed by `1_listings`, `2_refresh_rotation` and `3_submissions_and_visits`; see the [deployment guide](deployment.md) to switch to migrations. SQLite is for local work only and uses `db push`.
