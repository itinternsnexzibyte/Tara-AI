# Tara AI — System Architecture

## Overview
Tara AI is a modular full-stack TypeScript monorepo (`pnpm` workspaces) designed as a clean modular monolith with a dedicated background worker:

- **`apps/web`**: React 19 + Vite + Tailwind CSS + TanStack Query + React Router + Recharts. Holds the public website of The Hyderabad Properties (open to everyone) and the role-based CRM (`/crm/*`). It is built twice: once for the browser, and once for the server (`src/server.tsx`), which draws public pages in advance.
- **`apps/api`**: Node.js + Express + Zod + Prisma + Socket.IO + Helmet + Pino. Owns authentication (Argon2 + JWT + rotating `HttpOnly` refresh cookies), RBAC, lead deduplication, inventory, Tara AI orchestration, signed webhooks, and reporting.
- **`apps/worker`**: optional BullMQ + Redis worker. The API does not need it: an automation tick inside the API runs every 5 minutes and handles follow-up sequences, reminders, expired holds and overdue alerts. The API does not add jobs to the BullMQ queues.
- **`packages/ui`**: Self-hosted `@fontsource` typography (Cormorant Garamond, Manrope, Noto Sans Telugu) and WCAG 2.2 AA accessible design tokens and components.
- **`packages/shared`**: Shared Zod contracts, E.164 phone normalization, phone masking, Indian lakh/crore currency formatting, and explainable lead scoring.
- **`packages/db`**: Prisma ORM schemas (PostgreSQL + `pgvector` for production, identical SQLite schema for zero-Docker local dev) and fictional development seed script.
- **`packages/adapters`**: Provider-independent interfaces for LLM, Voice/Telephony, WhatsApp Business Cloud API, S3-compatible storage, and HMAC webhook verification.

## Core Data Flow
`Authorized Lead Source → Validation & E.164 Normalization → Deduplication by (phone, projectId) → Consent Recording → CRM Persistence → Tara AI Qualification (Approved Knowledge + Live Inventory) → Executive Handoff → Follow-Up / Site Visit → Transactional Sale & Reporting`

## How a public page is served
`apps/api/src/website.ts` answers every page address:

1. It looks up what the address is about and answers 404 for unknown or unpublished pages.
2. It writes the title, description, canonical address, link preview and structured data into the HTML.
3. It draws the page's content with `apps/web/dist-server`. If drawing fails, the browser draws the page instead.
4. In the browser, the script takes over that content. Taps and typing from before that moment are kept and carried out afterwards (`EARLY` in `website.ts`, `Ready.tsx`).

Staff pages, share links and visit passes are marked `noindex`. The sitemap, `robots.txt` and `llms.txt` are written from the database. Old WordPress addresses redirect to the matching new page.

With the separate nginx image (`Dockerfile.web`), steps 1 to 3 do not happen and pages are drawn in the browser only. Use the single service in `render.yaml` when search results and link previews matter.

## Properties and projects
A **listing** is one home, plot or commercial space. A **project** is a development with units. Prices keep their unit (whole price, per square yard, per square foot or per month); `comparablePricePaise` holds a whole price for filters and stays empty when there is none.
