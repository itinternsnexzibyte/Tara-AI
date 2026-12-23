<p align="center"><img src="docs/readme/hero.svg" alt="The Hyderabad Properties: property website, sales CRM and the Tara AI assistant" width="100%"></p>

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

This is the website and sales system of **The Hyderabad Properties**. It has three parts:

- **The property website**, open to everyone: search, property and project pages, favourites, comparison, owner submissions, news and enquiries.
- **Tara**, an AI assistant that answers in English and Telugu from published properties and approved knowledge.
- **The CRM**, where staff follow each lead from first enquiry to booking and manage what the website shows.

Prices and availability come from the database. Approvals are quoted only after an admin has verified them.

> [!NOTE]
> The properties, projects and people in these pictures are fictional sample data. The company's contact details are real. The pictures were taken from the app running locally, with no outside service connected.

## See it in action

### The property website

<p align="center"><img src="docs/readme/tour-website.webp" alt="Slideshow of the homepage, property results, a property, comparison, a project and the owner form" width="92%"></p>

### Chatting with Tara AI

Tara answers about the property on the visitor's screen, then switches to Telugu. These replies are built from the database, without an AI model connected.

<p align="center"><img src="docs/readme/tour-chat.webp" alt="Slideshow of the Tara chat in English and Telugu" width="92%"></p>

### Running sales in the CRM

<p align="center"><img src="docs/readme/tour-crm.webp" alt="Slideshow of the admin dashboard, leads, pipeline, listings, knowledge and an executive's day" width="92%"></p>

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

### For visitors

| Feature | What it does |
|:--|:--|
| Property search | Filters for area, type, price, rooms, size, furnishing, facing and amenities. They live in the address, so a search can be shared |
| Honest prices | Rates per square yard and monthly rents always show their unit and are never sorted as whole prices |
| Property page | Photo viewer, key facts, floor plans, map, similar properties, enquiry, WhatsApp and visit request. Parts without data stay hidden |
| Favourites | Kept in the browser for guests and moved into the account at sign-in |
| Compare | Up to four properties side by side; up to three units inside a project, with an estimated monthly payment |
| Submit a property | Owners send details and photos. Nothing is public until staff approve and publish it |
| Post a requirement | Tells the team what a buyer is looking for |
| Projects | Live unit map and hold requests |
| Family sharing and visit pass | An expiring link to a shortlist, and a page to confirm, move or cancel a visit |
| Tara | Answers in English or Telugu and respects opt-out requests |

### For sales teams

| Feature | What it does |
|:--|:--|
| Role dashboards | Separate home screens for admins, managers and executives |
| Lead management | Search, saved views, CSV and Excel import, duplicate review, assignment and an activity timeline |
| Pipeline | Drag-and-drop board, with a keyboard-friendly "Move to" menu |
| Listings | Add, edit, review and publish individual properties. Old-website imports arrive as drafts |
| Owner submissions | Review what owners send in; approving creates a draft listing |
| Articles | Write and publish news and market insights |
| Inventory | Unit status changes appear on the website and in Tara's answers |
| Hold approvals | Approved holds reserve the unit and expire automatically |
| Knowledge base | Tara uses only the entries your team approves |
| Marketing | Tracked links, campaign landing pages and ad copy built from verified facts |
| Conversations | Staff can take over a chat from Tara and hand it back |
| Follow-ups | Configurable sequence that stops when the customer replies, opts out or buys |
| Voice and messaging | AI calls, WhatsApp, SMS and email, active once a provider is connected |
| Reporting | Funnel, source, campaign and agent metrics, plus CSV and Excel export |

## Screenshots

### Website

<table>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/home.webp" alt="Homepage" width="100%"><br><b>Homepage</b><br>Search, featured properties and areas</td>
<td width="50%" valign="top"><img src="docs/readme/screens/properties.webp" alt="Properties" width="100%"><br><b>Properties</b><br>Filters, sorting, grid or list</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/property.webp" alt="Property" width="100%"><br><b>Property</b><br>Photos, facts, map and enquiry</td>
<td width="50%" valign="top"><img src="docs/readme/screens/compare.webp" alt="Compare" width="100%"><br><b>Compare</b><br>Up to four properties side by side</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/project-detail.webp" alt="Project" width="100%"><br><b>Project</b><br>Prices, verified approvals and an enquiry form</td>
<td width="50%" valign="top"><img src="docs/readme/screens/submit.webp" alt="Submit your property" width="100%"><br><b>Submit your property</b><br>Owners send details for review</td>
</tr>
</table>

### Tara AI assistant

<table>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/chat-en.webp" alt="English" width="100%"><br><b>English</b><br>Replies link to the property they are about</td>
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
<td width="50%" valign="top"><img src="docs/readme/screens/crm-listings.webp" alt="Listings" width="100%"><br><b>Listings</b><br>Individual properties, drafts included</td>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-properties.webp" alt="Projects" width="100%"><br><b>Projects</b><br>Projects, units, prices and status</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-knowledge.webp" alt="Tara's knowledge" width="100%"><br><b>Tara's knowledge</b><br>Approve what Tara can say</td>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-voice-agent.webp" alt="Tara settings" width="100%"><br><b>Tara settings</b><br>Scripts, calling hours and score thresholds</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-whatsapp.webp" alt="Send a message" width="100%"><br><b>Send a message</b><br>WhatsApp, SMS and email</td>
<td width="50%" valign="top"><img src="docs/readme/screens/crm-marketing.webp" alt="Marketing" width="100%"><br><b>Marketing</b><br>Tracked links and ad copy</td>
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
<img src="docs/readme/screens/m-home.webp" alt="Homepage on a phone" width="23%">
<img src="docs/readme/screens/m-properties.webp" alt="Properties on a phone" width="23%">
<img src="docs/readme/screens/m-property.webp" alt="A property on a phone" width="23%">
<img src="docs/readme/screens/m-admin.webp" alt="Admin dashboard on a phone" width="23%">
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
pnpm dev
```

> [!IMPORTANT]
> Run `pnpm build` before seeding, because the seed script uses the compiled shared package.

| Open | URL |
|:--|:--|
| Website | http://localhost:5173 |
| CRM | http://localhost:5173/crm |
| Design system | http://localhost:5173/design-system |
| API health | http://localhost:4000/api/health |

`pnpm dev` draws pages in the browser only. To see them as search engines do, with their content and details already in the HTML, run `pnpm build`, then `node apps/api/dist/server.js`, and open http://localhost:4000.

### Sample accounts

| Login | Email | Password | Opens |
|:--|:--|:--|:--|
| Admin | `admin.tara@gmail.com` | `Admin@1234` | `/admin` |
| Sales Manager | `manager.tara@gmail.com` | `Manager@1234` | `/manager` |
| Sales Executive | `executive.tara@gmail.com` | `Executive@1234` | `/my-day` |

The website needs no account. In development, the sign-in page has buttons that fill in these accounts.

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
  API -->|finished pages| Web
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
| Frontend | React 19, Vite 6, Tailwind CSS 4, TanStack Query, React Router 7, Recharts |
| Backend | Node.js, Express 4, Zod, Socket.IO, Pino, Helmet |
| Data | Prisma 6, PostgreSQL 16, SQLite for local development |
| Background jobs | BullMQ, Redis 7 |
| Auth | Argon2, JWT access tokens, rotating refresh cookies |
| Testing | Vitest, Supertest, Playwright |
| Fonts | Cormorant Garamond, Manrope, Noto Sans Telugu |

### Data model

This shows the main sales entities. The full schema has 40 models and is described in the [database guide](docs/database-schema.md).

```mermaid
erDiagram
  LOCATION ||--o{ PROJECT : contains
  LOCATION ||--o{ LISTING : contains
  USER ||--o{ FAVOURITE : saves
  LISTING ||--o{ FAVOURITE : in
  PROPERTY_SUBMISSION |o--o| LISTING : becomes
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

An administrator can change what each role may do in **Team & Roles**.

**Staff sign in** in the website's footer leads to three logins: Admin, Manager and Sales Executive. An account works only at the login of its own role, and its menu shows only what that role may open.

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
| `BREVO_API_KEY` or `SMTP_*`, with `SMTP_FROM` | Email and password resets | Reported as not configured |
| `VOICE_*` | AI calls | No call is placed |
| `META_*`, `GOOGLE_LEAD_WEBHOOK_KEY`, `PORTAL_WEBHOOK_SECRET` | Leads from ads and portals | Refused in production |
| `PUBLIC_WEB_URL` | The website's real address, used in search results, link previews, the sitemap and customer links | The first `CORS_ORIGIN` is used |
| `S3_*` | Media storage. `S3_PRIVATE_BUCKET` holds photos owners send in | Files stay on the server's disk |
| `BOOTSTRAP_ADMIN_*` | First administrator | No account is created |

## API reference

All paths start with `/api`. "Staff" means any signed-in account; results are limited by role.

<details>
<summary><b>Authentication and public endpoints</b></summary>
<br>

| Method | Path | Purpose |
|:--|:--|:--|
| POST | `/auth/register`, `/auth/login` | Create a customer account or sign in |
| POST | `/auth/refresh`, `/auth/logout` | Renew or end a session |
| GET | `/auth/me` | Current user (staff) |
| GET | `/health` | API and database status |
| GET | `/public/live-stats` | Project, unit and lead counts |
| GET | `/projects`, `/projects/:slugOrId` | Browse projects |
| GET | `/listings`, `/listings/facets`, `/listings/:slug` | Search published properties |
| GET | `/articles`, `/articles/:slug` | Published news |
| GET, POST, DELETE | `/favourites` | A signed-in visitor's saved properties |
| POST | `/public/submissions` | Send in a property for review |
| POST | `/public/enquiries` | Submit an enquiry (rate limited) |
| POST | `/chat/sessions/:id/messages` | Chat with Tara |
| POST | `/public/holds` | Request a unit hold |
| POST | `/share-links` | Create a shortlist link |
| GET | `/public/share/:token` | Open a shortlist |
| GET | `/public/landing-pages/:slug` | Open a campaign page |
| GET | `/public/visit-pass/:visitId` | Open a visit pass |
| GET, POST | `/webhooks/:provider` | Verify and receive provider events |

</details>

The [API guide](docs/api-documentation.md) lists the CRM endpoints.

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
| Burgundy | `#421522` | Main buttons and accents |
| Gold | `#C6A36A` | Rules and ornament; as text only on burgundy or charcoal |
| Ivory | `#F8F5EF` | Page background |
| Beige | `#EDE6DC` | Panels and image backgrounds |
| Charcoal | `#252525` | Text |

## Security

- Passwords are hashed with Argon2.
- Access tokens last 15 minutes. Refresh tokens last 7 days, rotate on use and are stored as hashes.
- API routes check roles, and record queries are limited to what each role may see.
- Outbound AI calls respect consent, opt-outs and the 09:30–19:30 IST calling window.
- Webhook signatures are always verified in production; a provider without a secret is refused. Repeated events are ignored.
- Public signup creates customer accounts only, and customers cannot reach staff data.
- Photos owners send in stay private until staff approve them, and their location data is removed in the browser.
- Requests are rate limited, and sign-ins are written to an audit log.

> [!WARNING]
> An older deployment may still hold the sample accounts above, whose passwords are published here, and staff accounts that people created for themselves. Review **Team & Roles** and switch them off before a public launch.

## Deployment

**Render:** [`render.yaml`](render.yaml) defines one service that builds the project and serves both the website and API. Set `DATABASE_URL` to a PostgreSQL database, and `CORS_ORIGIN` and `PUBLIC_WEB_URL` to your site's address.

**Docker:** build separate API and website images:

```bash
docker build -f Dockerfile.api -t tara-api .
docker build -f Dockerfile.web -t tara-web .
```

See the [deployment guide](docs/deployment.md) and [backup and rollback guide](docs/rollback-and-backups.md).

## Current limitations

- Calls, WhatsApp, SMS, email, ad platforms and the AI model need your own provider keys. Without them the app says "Not connected" and doesn't simulate a result.
- Without `S3_*` storage, uploaded files are lost when Render redeploys.
- The privacy policy and terms are drafts that a lawyer must review.
- Sample photographs must be replaced with real ones; see [image credits](docs/CREDITS.md).
- Calling and messaging campaigns need a legal review of consent and DND rules before launch.

The full list is in [known limitations](docs/known-limitations.md).

## Documentation

[Spec coverage](docs/spec-coverage.md) · [Architecture](docs/architecture.md) · [Admin guide](docs/admin-guide.md) · [API](docs/api-documentation.md) · [Database](docs/database-schema.md) · [Deployment](docs/deployment.md) · [Backups](docs/rollback-and-backups.md) · [Training notes](docs/training-notes.md) · [Image credits](docs/CREDITS.md) · [Launch checklist](docs/launch-checklist.md)

## Contributing

1. Read the project rules in [`AGENTS.md`](AGENTS.md).
2. Create a branch and include tests with your change.
3. Run `pnpm build`, `pnpm typecheck` and `pnpm test`.
4. Open a pull request. For interface changes, attach screenshots at 360 px and 1440 px.

<p align="center"><br><img src="apps/web/public/images/nexzibyte-logo.png" alt="Nexzibyte" width="150"><br><sub>Powered by Nexzibyte</sub></p>
