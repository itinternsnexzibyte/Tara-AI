# Tara AI — Real Estate Website, Lead CRM & AI Sales Agent

Full-stack TypeScript monorepo built to the **Tara AI Build Specification**:

- **Public Website (`apps/web`)**: Home, Projects listing with live filters, Project detail with live unit inventory and **Tara AI bilingual (English/Telugu) chat**, About, Contact/Enquiry with consent & deduplication, and **Design System Gallery** (`/design-system`).
- **Tara CRM (`apps/web/crm`)**: Role-based auth (Admin, Manager, Executive), live DB-backed Overview & Recharts analytics, Leads search/filter/CSV import, Lead Profile with chronological activity timeline, Drag-and-Drop Pipeline with keyboard "Move to" menu, Properties & Unit Inventory admin, AI Call Console, Follow-ups, Site Visits, AI Knowledge approval, and Reports.
- **API & Worker (`apps/api`, `apps/worker`)**: Express + Zod + Prisma + Socket.IO + BullMQ + Pino, Argon2 password hashing, JWT + rotating `HttpOnly` refresh cookies, RBAC record-level ownership, signed idempotent webhooks, and pluggable LLM/WhatsApp/Voice adapters.
- **Design System (`packages/ui`)**: Exact colour tokens (`#0F4C45`, `#0A302C`, `#B8863B`, `#F6F7F4`, `#DDE8E2`), self-hosted `@fontsource` Lora / DM Sans / Noto Sans Telugu, and full button state matrix.

## Quick Start

```bash
pnpm install
pnpm db:generate
pnpm db:push
pnpm db:seed
pnpm dev
```

- Public Website: `http://localhost:5173`
- Design System Gallery: `http://localhost:5173/design-system`
- Tara CRM: `http://localhost:5173/crm`
- API Health: `http://localhost:4000/api/health`

## Production PostgreSQL + Redis

Start PostgreSQL (with `pgvector`) and Redis via Docker Compose:

```bash
docker compose up -d
```

Then set `DATABASE_URL` in `.env` to `postgresql://tara:tara_dev_password@localhost:5432/tara?schema=public` and run:

```bash
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

## Development Seed Accounts

- **Admin**: `admin@tarahomes.in` / `Admin@12345`
- **Manager**: `manager@tarahomes.in` / `Manager@12345`
- **Executive**: `priya@tarahomes.in` / `Exec@12345`
- **Executive**: `karthik@tarahomes.in` / `Exec@12345`
