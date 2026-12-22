# Tara AI — System Architecture

## Overview
Tara AI is a modular full-stack TypeScript monorepo (`pnpm` workspaces) designed as a clean modular monolith with a dedicated background worker:

- **`apps/web`**: React 19 + Vite + Tailwind CSS + TanStack Query + React Router + Recharts. Serves both the Public Real Estate Website (`/` and `/projects/*`) and the Role-Based Tara CRM (`/crm/*`).
- **`apps/api`**: Node.js + Express + Zod + Prisma + Socket.IO + Helmet + Pino. Owns authentication (Argon2 + JWT + rotating `HttpOnly` refresh cookies), RBAC, lead deduplication, inventory, Tara AI orchestration, signed webhooks, and reporting.
- **`apps/worker`**: optional BullMQ + Redis worker. The API does not need it: an automation tick inside the API runs every 5 minutes and handles follow-up sequences, reminders, expired holds and overdue alerts. The API does not add jobs to the BullMQ queues.
- **`packages/ui`**: Self-hosted `@fontsource` typography (Lora, DM Sans, Noto Sans Telugu) and WCAG 2.2 AA accessible design tokens and components.
- **`packages/shared`**: Shared Zod contracts, E.164 phone normalization, phone masking, Indian lakh/crore currency formatting, and explainable lead scoring.
- **`packages/db`**: Prisma ORM schemas (PostgreSQL + `pgvector` for production, identical SQLite schema for zero-Docker local dev) and fictional development seed script.
- **`packages/adapters`**: Provider-independent interfaces for LLM, Voice/Telephony, WhatsApp Business Cloud API, S3-compatible storage, and HMAC webhook verification.

## Core Data Flow
`Authorized Lead Source → Validation & E.164 Normalization → Deduplication by (phone, projectId) → Consent Recording → CRM Persistence → Tara AI Qualification (Approved Knowledge + Live Inventory) → Executive Handoff → Follow-Up / Site Visit → Transactional Sale & Reporting`
