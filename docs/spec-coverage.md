# Specification coverage

Checked on 22 December 2026 against the TRD ("TRD", 20-day version) and the Technical Development Specification ("TDS").

- **Done**: built, saved to the database and permission-checked.
- **Needs keys**: built and tested with sample provider messages, never against the real provider.
- **Partial** or **Not done**: see the note.

| Area | Spec | Status | Notes |
|:--|:--|:--|:--|
| Projects, units, media, archive, change history | TRD 3, TDS 4.9 | Done | Permanent photo storage needs S3 |
| Public website | TDS 4.2 | Partial | All pages exist, but visitors must sign in beyond the landing page |
| Campaigns, landing pages, QR codes, tracked links | TRD 4.2, 4.4 | Done | |
| Ad copy, videos and assets | TRD 4.3 | Done | AI video generation is out of scope in the TRD |
| Publishing ads to platforms | TRD 4.3 | Not done | The TRD allows it only where platform APIs permit |
| Website, manual, CSV and Excel leads | TRD 4.5, TDS 4.3 | Done | With field mapping, preview and error list |
| Meta, Google and portal leads | TRD 4.1, TDS 4.3 | Needs keys | Signed, repeats ignored, failures can be retried |
| Marketing analytics | TRD 4.6 | Partial | Meta spend needs keys; Google spend is typed in |
| Tara settings, versions, evaluations | TRD 5, 12 | Done | |
| Knowledge with approval, history and documents | TRD 5.2, 14 | Partial | PDF text is not read automatically |
| Website chat with human takeover | TRD 6 | Done | |
| WhatsApp, SMS, email | TRD 6, TDS 4.7 | Needs keys | Consent, opt-out and templates are enforced |
| AI voice calls in and out | TRD 6, TDS 4.5 | Needs keys | Transcript, summary, extraction and handoff are saved |
| Leads, statuses, filters, saved views, merge | TRD 7, TDS 4.4 | Done | |
| Explainable, adjustable scoring | TRD 8 | Done | Weights 30/20/30/20, staff can correct |
| Follow-up sequence (days 1, 2, 4, 7) | TRD 9, TDS 4.8 | Done | Automatic sending is off by default and needs keys |
| Field sales and location-based assignment | TRD 10 | Done | GPS tracking left out; the TRD asks for separate approval |
| Site visits, confirmation, feedback | TRD 11 | Done | Customer reminders need keys |
| Dashboards, reports, targets, export | TRD 12, TDS 4.1, 4.11 | Done | |
| Roles, permissions, audit log | TRD 13, TDS 4.10 | Done | Permissions can be edited per role |
| Consent, retention, export and erasure | TRD 17, TDS 8 | Done | Legal review is still needed |
| PostgreSQL migrations | TDS 5 | Done | Baseline added; Render still uses schema push |
| Real-time updates | TDS 2 | Partial | Chat checks for new messages every 5 seconds |
| Lead source catalogue | TDS 6 | Partial | Fixed list, not editable |
| Backup and restore test | TRD 18, TDS 10 | Not done | Steps are written; nobody has run a restore |
| Customer UAT and training | TRD 19, 20 | Not done | Needs your team; notes are in `training-notes.md` |

## Test evidence
| Check | Result |
|:--|:--|
| API tests | 48 of 48 passed on PostgreSQL and on SQLite |
| Provider message and website unit tests | 17 of 17 passed |
| Browser tests on a production build with PostgreSQL | 14 of 14 passed |
| Upgrade of a filled copy of the old database | All rows kept, no data-loss flag needed |

The browser tests open every CRM screen at 1440 and 360 pixels, and cover: ad visit to CRM lead, lead to completed visit, moving a visit, adding a project with a photo, template and knowledge approval, live chat takeover, and blocked access for executives.
