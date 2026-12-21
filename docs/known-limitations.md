# Known Limitations & External Credential Gates

In line with `AGENTS.md`, no provider response is ever faked as real. Features requiring external credentials stay honestly gated until keys are supplied in Render / `.env`:

1. **Voice / Telephony Provider (`VOICE_API_KEY`, `VOICE_WEBHOOK_SECRET`):** Not yet configured on Render. Outbound AI voice calls record status `PROVIDER_NOT_CONFIGURED` cleanly without placing real calls.
2. **Email Channel (SMTP / Resend):** Adapter interface and `EMAIL` channel enum exist; live SMTP/Resend credentials are not configured yet.
3. **LLM API (`LLM_API_KEY`):** When unset, Tara AI uses deterministic, grounded DB/RAG responses (with source & verification dates) and template-based ad copy.
4. **Redis / BullMQ (`REDIS_URL`):** Render free tier runs without an always-on background worker. Day 1 follow-up tasks are created directly in the DB on enquiry ingestion.
5. **S3-Compatible Object Storage (`S3_*`):** Falls back to local storage in dev. Configure S3/R2/Supabase Storage for persistent production uploads.
6. **Meta Lead Ads / Google Ads / Portal Connectors:** Webhook intake (`/api/webhooks/meta`) is HMAC-verified and idempotent; live platform OAuth/API publishing requires approved developer apps and legal review.
7. **Legal / DND Compliance:** Review DPDP Act 2023 consent copy, TRAI DND / TCCCPR calling-window rules (`09:30–19:30 IST`), and call-recording consent wording with legal counsel before launching automated outbound campaigns.
