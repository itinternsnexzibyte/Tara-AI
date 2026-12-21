# Tara AI — Admin & Operations Guide

## Sample Accounts (Seeded in Dev / Fresh Neon DB)
| Role | Email | Password | Landing Route |
| :--- | :--- | :--- | :--- |
| Admin | `admin.tara@gmail.com` | `Admin@1234` | `/admin` |
| Sales Manager | `manager.tara@gmail.com` | `Manager@1234` | `/manager` |
| Sales Executive | `executive.tara@gmail.com` | `Executive@1234` | `/my-day` |

## Supported Roles (RBAC Matrix)
- **All Records:** `SUPER_ADMIN`, `ADMIN`, `BUSINESS_OWNER`, `SUPPORT_ADMIN`
- **Team + Unassigned:** `MANAGER`, `MARKETING_MANAGER`
- **Assigned Only:** `EXECUTIVE`, `INSIDE_SALES_EXECUTIVE`, `FIELD_SALES_EXECUTIVE`

## Key Admin Workflows
1. **Verified Project Approvals:** Open `Properties Admin` → edit project → set `approvalVerified = true` only after inspecting official HMDA/GHMC/TS RERA documents. Public pages and Tara AI will only quote approvals marked verified.
2. **Knowledge Approval:** Add project FAQs/pricing notes in `/crm/knowledge`. Tara AI only retrieves chunks with `approved = true`.
3. **Unit Holds & Inventory Concurrency:** Customers can request a unit hold from `/projects/:slug`. Managers/Admins approve or reject holds via `/api/holds/:id`; approving sets the unit to `RESERVED` and sets an expiry timestamp (`holdHours`). Overdue holds expire automatically and restore `AVAILABLE`.
4. **Tara AI Configuration:** Prompt, tone, languages (`en`, `te`), calling window (`Asia/Kolkata`), and scoring thresholds persist in the `AiAgentConfig` database table with an auto-incremented `promptVersion`.
5. **WhatsApp & SMS (Twilio):** Outbound dispatch supports `channel: "WHATSAPP"` and `channel: "SMS"` via `POST /api/whatsapp/send`. Inbound replies (form-encoded or JSON) hit `POST /api/webhooks/whatsapp`, log to the lead's conversation, and auto-stop sequences on `STOP` / `UNSUBSCRIBE`.
