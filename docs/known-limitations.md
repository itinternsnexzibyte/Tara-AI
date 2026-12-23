# Known limitations

A service that is not connected is shown as "Not connected". The app never pretends that a message or call was sent.

## Needs your accounts and keys
None of these connections has been tested against the real provider, because no keys were available.

| Feature | Set these |
|:--|:--|
| AI model (without it, Tara answers from the database and approved knowledge) | `LLM_API_KEY` |
| AI calls | `VOICE_API_KEY`, `VOICE_ASSISTANT_ID`, `VOICE_PHONE_NUMBER_ID`, `VOICE_WEBHOOK_SECRET` |
| WhatsApp | `WHATSAPP_*`, or `TWILIO_*` |
| SMS | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_SMS_FROM` |
| Email and password reset | `BREVO_API_KEY` or `SMTP_*`, with `SMTP_FROM` |
| Meta lead forms | `META_APP_SECRET`, `META_VERIFY_TOKEN`, `META_PAGE_ACCESS_TOKEN` |
| Meta ad spend | `META_ADS_ACCESS_TOKEN`, `META_AD_ACCOUNT_ID` |
| Google lead forms | `GOOGLE_LEAD_WEBHOOK_KEY` |
| Property portals | `PORTAL_WEBHOOK_SECRET` |
| Permanent file storage | `S3_*` |

## Limits in the software
1. Google Ads spend is typed in by hand. Only Meta spend can be fetched.
2. Campaigns are created on the ad platforms; the CRM tracks them but does not publish ads.
3. PDF text is not read automatically. Word and text files are.
4. New chat messages appear within a few seconds by checking for them, not by a live socket.
5. Lead sources are a fixed list.
6. Automation runs inside the API every 5 minutes. On a free Render plan the server sleeps when idle, and automation waits until it wakes.
7. The person who submits a property gets no automatic message when it is approved or declined. Staff call or message them.
8. Uploaded photos are kept as JPEG in two sizes, not as AVIF or WebP.
9. With the separate nginx image, pages are drawn in the browser only, so link previews show no property details. The single Render service does not have this limit.
10. Accounts from the old WordPress website are not moved. Customers register again.
11. Privacy policy and terms are drafts. They describe what the software does today and need a lawyer.

## Before launch
Have a lawyer review consent wording, call recording, DND and calling hours (09:30–19:30 IST), and data retention. Practise one database restore.
