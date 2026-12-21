# Tara AI — Database Schema Reference

Source of truth: `packages/db/prisma/schema.prisma` (PostgreSQL 16 + `pgvector`).

## Core Entities
| Table | Purpose | Key Constraints |
|---|---|---|
| `User` | Staff accounts (Admin, Manager, Executive) | `email` unique, Argon2 `passwordHash` |
| `RefreshToken` | Rotating session refresh tokens | `tokenHash` unique, `revokedAt` |
| `Location` | Hyderabad growth corridors | `name` unique |
| `Project` | Real estate projects & approvals | `slug` unique, prices in integer paise |
| `Unit` | Individual flats / plots / villas | `unique(projectId, number)`, integer `pricePaise` |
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
