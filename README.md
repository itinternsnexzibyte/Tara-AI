<p align="center"><img src="docs/readme/hero.svg" alt="Tara AI: real estate website, lead CRM and bilingual AI sales assistant" width="100%"></p>

<p align="center">
<a href="https://github.com/itinternsnexzibyte/Tara-AI/actions/workflows/ci.yml"><img src="https://github.com/itinternsnexzibyte/Tara-AI/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
<img src="https://img.shields.io/badge/Node-20%2B-101014?logo=nodedotjs" alt="Node 20 or newer">
<img src="https://img.shields.io/badge/pnpm-10-101014?logo=pnpm" alt="pnpm 10">
<img src="https://img.shields.io/badge/TypeScript-strict-4169E1?logo=typescript&logoColor=white" alt="TypeScript strict">
<img src="https://img.shields.io/badge/React-19-101014?logo=react" alt="React 19">
<img src="https://img.shields.io/badge/PostgreSQL-16-101014?logo=postgresql" alt="PostgreSQL 16">
</p>

<p align="center">
<a href="#see-it-in-action">Demo</a> · <a href="#features">Features</a> · <a href="#screenshots">Screenshots</a> · <a href="#quick-start">Quick start</a> · <a href="#architecture">Architecture</a> · <a href="#api-reference">API</a> · <a href="#deployment">Deployment</a> · <a href="#current-limitations">Limitations</a>
</p>

Tara AI is a full-stack platform for real estate teams. It combines a property website for Hyderabad buyers, an AI assistant that chats in English and Telugu, and a role-based CRM that follows each lead from first enquiry to booking.

Prices and availability come from the inventory database. Project approvals are quoted only after an admin has verified them, and Tara answers from knowledge your team has approved.

> [!NOTE]
> All projects, people, phone numbers and registration numbers shown here are fictional seed data. The screenshots were taken from the app running locally, with no external providers connected.

## See it in action

### The property website

<p align="center"><img src="docs/readme/tour-website.webp" alt="Animated tour of the landing page, home page, project list and project detail page" width="92%"></p>

### Chatting with Tara AI

Tara answers a pricing question, takes a site-visit slot, then switches to Telugu. This recording uses the built-in database-grounded replies, without an LLM key.

<p align="center"><img src="docs/readme/tour-chat.webp" alt="Animated demo of the Tara AI chat in English and Telugu" width="92%"></p>

### Running sales in the CRM

<p align="center"><img src="docs/readme/tour-crm.webp" alt="Animated tour of the admin dashboard, leads, pipeline, voice agent, inventory, knowledge base and settings" width="92%"></p>

## How a lead moves through Tara

<p align="center"><img src="docs/readme/flow.svg" alt="Enquiry, consent, Tara AI, lead score, handoff, site visit, booking" width="100%"></p>

1. **Enquiry:** a buyer uses a form, a campaign page or the chat. Staff can also add leads or import a CSV.
2. **Consent:** the phone number is normalized to E.164, matched against existing leads for that project, and stored with a consent record.
3. **Tara AI:** the assistant learns the buyer's location, property type, budget and timeline.
4. **Lead score:** each lead gets a score with written reasons.
5. **Handoff:** hot leads, and anyone who asks for a person, are flagged for a sales executive.
6. **Site visit:** the team schedules visits and works through follow-ups.
7. **Booking:** recording a sale marks the lead as converted and updates the unit.

### Lead scoring

<p align="center"><img src="docs/readme/score.svg" alt="Budget fit 30, location or property type 20, buying within 3 months 30, site visit 20" width="88%"></p>

## Features

### For buyers

| Feature | What it does |
|:--|:--|
| Project search | Filters by location, property type, budget and status |
| Live unit map | Shows which units are available, reserved or sold |
| Compare and EMI | Compares up to 3 units with an estimated monthly payment |
| Unit holds | Sends a hold request for staff to approve |
| Family sharing | Creates an expiring link to a shortlist |
| Visit pass | Gives a visitor a shareable page for a booked visit |
| Bilingual chat | Answers in English or Telugu, and respects opt-out requests |

### For sales teams

| Feature | What it does |
|:--|:--|
| Role dashboards | Separate home screens for admins, managers and executives |
| Lead management | Search, filters, CSV import, owner assignment and an activity timeline |
| Pipeline | Drag-and-drop board, with a keyboard-friendly "Move to" menu |
| Inventory | Unit status changes appear on the website and in Tara's answers |
| Hold approvals | Approved holds reserve the unit and expire automatically |
| Knowledge base | Tara uses only the entries your team approves |
| Marketing | Tracked links, campaign landing pages and ad copy built from verified facts |
| Voice and messaging | Consoles for AI calls, WhatsApp and SMS, active once a provider is connected |
| Reporting | Funnel, source, campaign and agent metrics, plus CSV export |

## Screenshots

### Website

<table>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/landing.webp" alt="Landing page" width="100%"><br><b>Landing page</b><br>Product overview with live project and unit counts</td>
<td width="50%" valign="top"><img src="docs/readme/screens/home.webp" alt="Home" width="100%"><br><b>Home</b><br>Property search and featured projects</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/projects.webp" alt="Projects" width="100%"><br><b>Projects</b><br>Listings with filters</td>
<td width="50%" valign="top"><img src="docs/readme/screens/project-detail.webp" alt="Project detail" width="100%"><br><b>Project detail</b><br>Pricing, verified approvals and an enquiry form</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/unit-map-compare.webp" alt="Unit map and comparison" width="100%"><br><b>Unit map and comparison</b><br>Availability with EMI estimates</td>
<td width="50%" valign="top"><img src="docs/readme/screens/contact.webp" alt="Book a site visit" width="100%"><br><b>Book a site visit</b><br>Enquiry form with explicit consent</td>
</tr>
</table>

### Tara AI assistant

<table>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/chat-en.webp" alt="English" width="100%"><br><b>English</b><br>Replies cite their source and last update</td>
<td width="50%" valign="top"><img src="docs/readme/screens/chat-te.webp" alt="Telugu" width="100%"><br><b>Telugu</b><br>The same conversation continues in Telugu</td>
</tr>
</table>

### CRM

<table>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/admin.webp" alt="Admin dashboard" width="100%"><br><b>Admin dashboard</b><br>Organization-wide leads, trends and sources</td>
<td width="50%" valign="top"><img src="docs/readme/screens/manager.webp" alt="Manager dashboard" width="100%"><br><b>Manager dashboard</b><br>Team pipeline, hot leads and unassigned leads</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/my-day.webp" alt="My Day" width="100%"><br><b>My Day</b><br>An executive's overdue items, tasks and calls</td>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-pipeline.webp" alt="Pipeline" width="100%"><br><b>Pipeline</b><br>Leads grouped by stage</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-leads.webp" alt="Leads" width="100%"><br><b>Leads</b><br>Score, stage, source and owner at a glance</td>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-lead-detail.webp" alt="Lead profile" width="100%"><br><b>Lead profile</b><br>Requirements, AI summary and timeline</td>
</tr>
</table>

<details>
<summary><b>More CRM screens</b></summary>
<br>

<table>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-voice-agent.webp" alt="Voice agent" width="100%"><br><b>Voice agent</b><br>Scripts, calling hours and score thresholds</td>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-whatsapp.webp" alt="WhatsApp and SMS" width="100%"><br><b>WhatsApp and SMS</b><br>Templates and message history</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-properties.webp" alt="Properties" width="100%"><br><b>Properties</b><br>Unit prices and status</td>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-holds.webp" alt="Hold requests" width="100%"><br><b>Hold requests</b><br>Approve or reject a buyer's hold</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-knowledge.webp" alt="AI knowledge" width="100%"><br><b>AI knowledge</b><br>Approve what Tara can say</td>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-marketing.webp" alt="Marketing" width="100%"><br><b>Marketing</b><br>Tracked links and ad copy</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-landing-pages.webp" alt="Landing page builder" width="100%"><br><b>Landing page builder</b><br>Publish a tracked campaign page</td>
<td width="50%" valign="top"><img src="docs/readme/screens/campaign-page.webp" alt="Campaign page" width="100%"><br><b>Campaign page</b><br>The published result</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-insights.webp" alt="Insights" width="100%"><br><b>Insights</b><br>Funnel, agent and campaign performance</td>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-reports.webp" alt="Reports" width="100%"><br><b>Reports</b><br>Conversion and lead attribution</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-follow-ups.webp" alt="Follow-ups" width="100%"><br><b>Follow-ups</b><br>Outstanding tasks</td>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-site-visits.webp" alt="Site visits" width="100%"><br><b>Site visits</b><br>Upcoming visits</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-users.webp" alt="Team and roles" width="100%"><br><b>Team and roles</b><br>Staff accounts and access</td>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-settings.webp" alt="Integrations" width="100%"><br><b>Integrations</b><br>Connection status for each provider</td>
</tr>
</table>

</details>

### Mobile

<p align="center">
<img src="docs/readme/screens/m-landing.webp" alt="Landing page on mobile" width="23%">
<img src="docs/readme/screens/m-projects.webp" alt="Projects on mobile" width="23%">
<img src="docs/readme/screens/m-detail.webp" alt="Project detail on mobile" width="23%">
<img src="docs/readme/screens/m-admin.webp" alt="Admin dashboard on mobile" width="23%">
</p>

## Quick start

You need **Node.js 20+** and **pnpm 10**. This setup uses SQLite, so Docker isn't required.

**1. Clone and install**

```bash
git clone https://github.com/itinternsnexzibyte/Tara-AI.git
cd Tara-AI
pnpm install
cp .env.example .env
```

**2. Switch to SQLite** by changing this line in `.env`:

```dotenv
DATABASE_URL="file:./dev.db"
```

**3. Prepare the database and start the app**

```bash
pnpm db:generate
pnpm db:push
pnpm build
pnpm db:seed
pnpm db:seed
pnpm dev
```

> [!IMPORTANT]
> Run `pnpm build` before seeding, because the seed script uses the compiled shared package. On a new database, run the seed twice: the sample executive receives leads only on the second run.

| Open | URL |
|:--|:--|
| Website | http://localhost:5173 |
| CRM | http://localhost:5173/crm |
| Design system | http://localhost:5173/design-system |
| API health | http://localhost:4000/api/health |

### Sample accounts

| Role | Email | Password | Opens |
|:--|:--|:--|:--|
| Admin | `admin.tara@gmail.com` | `Admin@1234` | `/admin` |
| Sales Manager | `manager.tara@gmail.com` | `Manager@1234` | `/manager` |
| Sales Executive | `executive.tara@gmail.com` | `Executive@1234` | `/my-day` |

The website beyond the landing page also needs a login. The sign-in page has buttons that fill in these accounts.

<details>
<summary><b>Use PostgreSQL and Redis instead</b></summary>
<br>

Keep the `DATABASE_URL` from `.env.example`, start the services, then follow step 3:

```bash
docker compose up -d
```

This starts PostgreSQL 16 with `pgvector` on port 5432 and Redis 7 on port 6379.

</details>

## Architecture

```mermaid
flowchart LR
  Buyer([Buyer]) --> Web
  Staff([Sales team]) --> Web
  Web["apps/web<br/>React + Vite"] -->|REST| API["apps/api<br/>Express + Zod"]
  API --> DB[("PostgreSQL or SQLite<br/>Prisma")]
  API --> AD["packages/adapters"]
  Worker["apps/worker<br/>BullMQ"] --> DB
  Worker --> AD
  Redis[("Redis")] --> Worker
  AD -.optional.-> LLM["LLM"]
  AD -.optional.-> MSG["WhatsApp and SMS"]
  AD -.optional.-> Voice["Voice"]
  Hooks["Provider webhooks"] --> API
```

### How Tara answers a question

```mermaid
sequenceDiagram
  actor B as Buyer
  participant A as Chat API
  participant D as Database
  participant L as LLM (optional)
  B->>A: Message in English or Telugu
  alt Buyer asks to stop
    A-->>B: Confirm opt-out
  else Any other message
    A->>D: Find approved knowledge
    A->>D: Read available units
    A->>A: Update lead score
    alt LLM connected and responding
      A->>L: Send message with retrieved facts
      L-->>A: Reply
    else No LLM, or the call fails
      A->>A: Build reply from the same facts
    end
    A->>D: Save conversation
    A-->>B: Reply with suggested next steps
  end
```

### Project structure

```text
Tara-AI/
├── apps/
│   ├── web/         React website and CRM
│   ├── api/         Express API, auth and business logic
│   └── worker/      BullMQ consumers for calls and follow-ups
├── packages/
│   ├── ui/          Design tokens and shared components
│   ├── shared/      Zod schemas, constants, formatting and scoring
│   ├── db/          Prisma schemas, client and seed data
│   └── adapters/    LLM, voice, WhatsApp, storage and webhook adapters
├── docs/            Guides and README media
├── e2e/             Playwright tests
└── render.yaml      Render deployment
```

### Tech stack

| Layer | Tools |
|:--|:--|
| Frontend | React 19, Vite 6, Tailwind CSS 4, TanStack Query, React Router 7, React Hook Form, Recharts |
| Backend | Node.js, Express 4, Zod, Socket.IO, Pino, Helmet |
| Data | Prisma 6, PostgreSQL 16, SQLite for local development |
| Background jobs | BullMQ, Redis 7 |
| Auth | Argon2, JWT access tokens, rotating refresh cookies |
| Testing | Vitest, Supertest, Playwright |
| Fonts | Lora, DM Sans, Noto Sans Telugu |

### Data model

This shows the main sales entities. The full schema has 26 models and is described in the [database guide](docs/database-schema.md).

```mermaid
erDiagram
  LOCATION ||--o{ PROJECT : contains
  PROJECT ||--o{ UNIT : offers
  PROJECT ||--o{ LEAD : attracts
  PROJECT ||--o{ KNOWLEDGE_CHUNK : describes
  USER ||--o{ LEAD : owns
  LEAD ||--o{ CONSENT : records
  LEAD ||--o{ ACTIVITY : logs
  LEAD ||--o{ CONVERSATION : has
  CONVERSATION ||--o{ MESSAGE : contains
  LEAD ||--o{ FOLLOW_UP : needs
  LEAD ||--o{ SITE_VISIT : books
  LEAD ||--o{ SALE : closes
```

## Roles and access

| Access | Roles |
|:--|:--|
| All records | Super Admin, Admin, Business Owner, Support Administrator |
| Team and unassigned records | Sales Manager, Marketing Manager |
| Assigned records only | Sales Executive, Inside Sales Executive, Field Sales Executive |

The CRM interface is currently built around the Admin, Sales Manager and Sales Executive roles.

## Configuration

Copy `.env.example` to `.env`. Only the database and the two JWT secrets matter for a basic setup; everything else is optional.

| Variables | Purpose | If left empty |
|:--|:--|:--|
| `DATABASE_URL` | PostgreSQL or SQLite connection | Set this explicitly |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Sign login sessions | Insecure development defaults are used |
| `PORT`, `CORS_ORIGIN` | API port and allowed website address | `4000` and `http://localhost:5173` |
| `REDIS_URL` | Background worker | The worker stays in standby |
| `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` | OpenAI-compatible model | Tara uses database-grounded replies |
| `WHATSAPP_*` or `TWILIO_*` | WhatsApp and SMS | Reported as not configured |
| `VOICE_API_KEY`, `VOICE_WEBHOOK_SECRET` | AI calls | No call is placed |
| `META_APP_SECRET`, `META_VERIFY_TOKEN` | Meta Lead Ads webhook | Signatures aren't checked |
| `S3_*` | Media storage | Local storage is used |

## API reference

All paths start with `/api`. "Staff" means any signed-in account; results are limited by role. See the [API guide](docs/api-documentation.md) for more.

<details>
<summary><b>Authentication and public endpoints</b></summary>
<br>

| Method | Path | Purpose |
|:--|:--|:--|
| POST | `/auth/register`, `/auth/login` | Create an account or sign in |
| POST | `/auth/refresh`, `/auth/logout` | Renew or end a session |
| GET | `/auth/me` | Current user (staff) |
| GET | `/health` | API and database status |
| GET | `/public/live-stats` | Project, unit and lead counts |
| GET | `/projects`, `/projects/:slugOrId` | Browse projects |
| POST | `/public/enquiries` | Submit an enquiry (rate limited) |
| POST | `/chat/sessions/:id/messages` | Chat with Tara |
| POST | `/public/holds` | Request a unit hold |
| POST | `/share-links` | Create a shortlist link |
| GET | `/public/share/:token` | Open a shortlist |
| GET | `/public/landing-pages/:slug` | Open a campaign page |
| GET | `/public/visit-pass/:visitId` | Open a visit pass |
| GET, POST | `/webhooks/:provider` | Verify and receive provider events |

</details>

<details>
<summary><b>CRM endpoints</b></summary>
<br>

| Method | Path | Access |
|:--|:--|:--|
| GET | `/dashboard/admin` | Admin |
| GET | `/dashboard/manager` | Admin, Manager |
| GET | `/dashboard/executive` | Admin, Manager, Executive |
| GET | `/dashboard/insights` | Admins and managers |
| GET, POST | `/leads` | Staff |
| GET, PATCH | `/leads/:id` | Staff |
| POST | `/leads/import` | Admin, Manager |
| POST, PATCH | `/projects`, `/projects/:id` | Admins and managers |
| POST, PATCH | `/units`, `/units/:id` | Admin, Manager |
| GET | `/units/:id/history` | Staff |
| GET, POST, PATCH | `/follow-ups`, `/site-visits` | Staff |
| GET, POST | `/calls`, `/sales` | Staff |
| GET | `/conversations` | Staff |
| POST | `/whatsapp/send` | Staff |
| GET, POST | `/knowledge` | Staff read; Admin and Manager write |
| PATCH | `/knowledge/:id/approve` | Admin, Manager |
| GET, PATCH | `/holds`, `/holds/:id` | Staff read; admins and managers review |
| GET, POST | `/landing-pages`, `/campaigns` | Staff read; admins and managers write |
| POST | `/marketing/ad-copy` | Admins and managers |
| GET, PATCH | `/ai-agent/config` | Staff read; admins and managers write |
| GET | `/reports/overview`, `/reports/export` | Staff |
| GET, POST, PATCH | `/users`, `/users/:id` | Admin; managers can list |

</details>

## Development

| Command | What it does |
|:--|:--|
| `pnpm dev` | Runs the website, API and worker |
| `pnpm dev:web`, `pnpm dev:api`, `pnpm dev:worker` | Runs one app |
| `pnpm build` | Builds every package in order |
| `pnpm typecheck` | Checks TypeScript across the workspace |
| `pnpm test` | Runs the Vitest suites |
| `pnpm db:push` | Applies the schema to a development database |
| `pnpm db:migrate` | Creates a PostgreSQL migration |
| `pnpm db:seed` | Loads fictional sample data |

Run the API tests against a seeded database. The Playwright tests in `e2e/` expect a built app on port 4000 and Microsoft Edge:

```bash
pnpm exec playwright test
```

### Design system

Shared components live in `packages/ui`, with a live gallery at `/design-system`. Animations respect the reduced-motion setting.

| Token | Value | Use |
|:--|:--|:--|
| Dark | `#101014` | Navigation and hero sections |
| Accent | `#4169E1` | Primary actions and highlights |
| Slate | `#3D3D47` | Secondary text |
| Paper | `#F4F5F7` | Page background |
| Danger | `#C93B3B` | Errors and destructive actions |

## Security

- Passwords are hashed with Argon2.
- Access tokens last 15 minutes. Refresh tokens last 7 days, rotate on use and are stored as hashes.
- API routes check roles, and record queries are limited to what each role may see.
- Outbound AI calls respect consent, opt-outs and the 09:30–19:30 IST calling window.
- Webhook signatures are verified when the provider's secret is set. Repeated events are ignored.
- Requests are rate limited, and sign-ins are written to an audit log.

> [!WARNING]
> Before a public launch, change these development defaults:
> - Public signup lets a visitor choose the **Admin** or **Sales Manager** role.
> - A new deployment creates the sample accounts listed above, with their published passwords.
> - Webhooks are accepted without a signature check when the provider's secret is empty.

## Deployment

**Render:** [`render.yaml`](render.yaml) defines one service that builds the project and serves both the website and API. Set `DATABASE_URL` to a PostgreSQL database and `CORS_ORIGIN` to your site's address.

**Docker:** build separate API and website images:

```bash
docker build -f Dockerfile.api -t tara-api .
docker build -f Dockerfile.web -t tara-web .
```

See the [deployment guide](docs/deployment.md) and [backup and rollback guide](docs/rollback-and-backups.md).

## Current limitations

- Voice, WhatsApp, SMS and LLM features need your own provider credentials. The app reports a missing provider and doesn't simulate a result.
- Email delivery isn't connected yet.
- The worker can process call and follow-up queues, but the API doesn't add jobs to them yet.
- Socket.IO connections are set up, but the API doesn't send live events yet.
- Calling and messaging campaigns need a legal review of consent and DND rules before launch.

More detail is in [known limitations](docs/known-limitations.md).

## Documentation

[Architecture](docs/architecture.md) · [Admin guide](docs/admin-guide.md) · [API](docs/api-documentation.md) · [Database](docs/database-schema.md) · [Deployment](docs/deployment.md) · [Backups](docs/rollback-and-backups.md) · [Training notes](docs/training-notes.md)

## Contributing

1. Read the project rules in [`AGENTS.md`](AGENTS.md).
2. Create a branch and include tests with your change.
3. Run `pnpm build`, `pnpm typecheck` and `pnpm test`.
4. Open a pull request. For interface changes, attach screenshots at 360 px and 1440 px.

<p align="center"><br><img src="apps/web/public/images/nexzibyte-logo.png" alt="Nexzibyte" width="150"><br><sub>Powered by Nexzibyte</sub></p>
