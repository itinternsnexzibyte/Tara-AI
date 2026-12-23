# Specification coverage

Checked on 22 December 2026 against the TRD ("TRD", 20-day version) and the Technical Development Specification ("TDS").

- **Done**: built, saved to the database and permission-checked.
- **Needs keys**: built and tested with sample provider messages, never against the real provider.
- **Partial** or **Not done**: see the note.

| Area | Spec | Status | Notes |
|:--|:--|:--|:--|
| Projects, units, media, archive, change history | TRD 3, TDS 4.9 | Done | Permanent photo storage needs S3 |
| Public website | TDS 4.2 | Done | Open to everyone since the redesign; staff pages still need an account |
| Property marketplace (listings, favourites, comparison, submissions, news) | Redesign brief | Done | Added after the TRD |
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
Results of the redesign, 23 December 2026:

| Check | Result |
|:--|:--|
| API tests, on SQLite | 115 of 115 passed |
| Unit tests | 31 of 31 passed |
| Browser tests on a production build, on SQLite | 55 of 55 passed |
| Every public page and link opened at 1440 and 360 pixels | 69 addresses: no console errors, broken images, dead links or sideways scrolling |
| Upgrade of a filled copy of the older database | 228 rows in 36 tables unchanged; 4 tables added |
| PostgreSQL migrations compared with the schema | 40 tables, no differences. They were compared, not run: no PostgreSQL server was available |

Lighthouse 13.9, mobile, production build on a local computer, one run per page:

| Page | Performance | Accessibility | Best practices | SEO | Main content | Layout shift |
|:--|:--|:--|:--|:--|:--|:--|
| Homepage | 93 | 100 | 100 | 100 | 1.8 s | 0 |
| Properties | 94 | 100 | 100 | 100 | 1.8 s | 0 |
| A property | 89 | 100 | 100 | 100 | 1.6 s | 0 |
| A project | 85 | 100 | 100 | 100 | 1.7 s | 0 |
| Contact | 92 | 100 | 100 | 100 | 0.9 s | 0 |

Performance moved between 79 and 96 from run to run, depending on how fast the computer was running at the time. The live server will give other numbers.

The browser tests open every CRM screen at 1440 and 360 pixels, and cover: ad visit to CRM lead, lead to completed visit, moving a visit, adding a project with a photo, template and knowledge approval, live chat takeover, and blocked access for executives.
