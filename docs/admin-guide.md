# Tara AI — Admin & Operations Guide

## Sample Accounts (Seeded in Dev / Fresh Neon DB)
| Role | Email | Password | Landing Route |
| :--- | :--- | :--- | :--- |
| Admin | `admin.tara@gmail.com` | `Admin@1234` | `/admin` |
| Sales Manager | `manager.tara@gmail.com` | `Manager@1234` | `/manager` |
| Sales Executive | `executive.tara@gmail.com` | `Executive@1234` | `/my-day` |

These accounts have published passwords. Switch them off in **Team & Roles** before real customers use the site.

## Opening form
Visitors fill in a short form (name, mobile, email, message) before they can use the website. Each entry becomes a lead with an urgent "Call back" follow-up due within 5 minutes, or 5 minutes after calling hours next begin.

- With calling connected (`VOICE_*`), Tara dials Indian mobiles by herself. If a call fails, the lead's executive is told at once.
- Without it, or for a foreign number, the executive gets the task and a notification, and has to make the call.
- It is asked once per browser. Signed-in people, the privacy and terms pages, ad landing pages and private links are not asked.
- **Settings → Opening form on the website** changes its text or switches it off.

## Staff logins
Each group has its own login page: `/crm/login/admin`, `/crm/login/manager` and `/crm/login/executive`. `/crm/login` lets people choose. An account used at the wrong login is refused and pointed to the right one.

| Login | Roles |
|:--|:--|
| Admin | Super Admin, Admin, Business Owner, Support Administrator |
| Manager | Sales Manager, Marketing Manager |
| Sales Executive | Sales Executive, Inside Sales Executive, Field Sales Executive |

## Supported Roles (RBAC Matrix)
- **All Records:** `SUPER_ADMIN`, `ADMIN`, `BUSINESS_OWNER`, `SUPPORT_ADMIN`
- **Team + Unassigned:** `MANAGER`, `MARKETING_MANAGER`
- **Assigned Only:** `EXECUTIVE`, `INSIDE_SALES_EXECUTIVE`, `FIELD_SALES_EXECUTIVE`

## Key Admin Workflows
1. **Verified Project Approvals:** Open **Projects**, choose the project and press **Mark as verified** only after inspecting official HMDA/GHMC/TS RERA documents. Public pages and Tara AI will only quote approvals marked verified. Until then, sentences about approvals in Tara's knowledge are left out of her answers.
2. **Knowledge Approval:** Add project FAQs/pricing notes in `/crm/knowledge`. Tara AI only retrieves chunks with `approved = true`.
3. **Unit Holds & Inventory Concurrency:** Customers can request a unit hold from `/projects/:slug`. Managers/Admins approve or reject holds via `/api/holds/:id`; approving sets the unit to `RESERVED` and sets an expiry timestamp (`holdHours`). Overdue holds expire automatically and restore `AVAILABLE`.
4. **Tara AI Configuration:** Prompt, tone, languages (`en`, `te`), calling window (`Asia/Kolkata`), and scoring thresholds persist in the `AiAgentConfig` database table with an auto-incremented `promptVersion`.
5. **WhatsApp & SMS (Twilio):** Outbound dispatch supports `channel: "WHATSAPP"` and `channel: "SMS"` via `POST /api/whatsapp/send`. Inbound replies (form-encoded or JSON) hit `POST /api/webhooks/whatsapp`, log to the lead's conversation, and auto-stop sequences on `STOP` / `UNSUBSCRIBE`.
6. **Role permissions:** In **Team & Roles**, tick what each role may do. Super Admin and Admin always keep every permission.
7. **Automation:** **Settings** controls the follow-up days, reminders, score weights and duplicate rules. Automatic sending, customer reminders and WhatsApp auto-replies start switched off; until you turn them on, each step becomes a task for the executive.
8. **Templates:** Create messages in **Message Templates** and approve them. Editing one returns it to draft.
9. **Ads:** Create a campaign, then a landing page or a tracked link. **Get spend from Meta** fills in spend once Meta is connected; otherwise type it in.
10. **Tara's answers:** After changing her settings or knowledge, press **Run check** in **Tara Settings**. You can restore an earlier version there.
11. **Failed provider messages:** **Integrations** lists them with **Try again**.
12. **Customer data requests:** **Customer Data** downloads or erases one person's records. Erasing cannot be undone.

## The property website
1. **Listings:** open **Listings** and press **Add listing**. A draft can be published once nothing is listed as missing. Tick **Verified** only after checking the property's documents yourself.
2. **Imported listings:** they arrive as drafts with notes on what to check. Confirm the price, unit and availability, mark the draft as reviewed, then publish.
3. **Owner submissions:** open **Owner submissions**, look at the details and photos, then approve or decline. Approving creates a draft listing; it does not publish it. Call the owner yourself, because they get no automatic message.
4. **Articles:** write in **Articles** and publish when ready. Use only figures you can source.
5. **Rent:** the menu shows it once a rental is published.
6. **Requirements and property enquiries** arrive in **Leads**, with the property's reference on the timeline.
