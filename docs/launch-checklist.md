# Launch checklist

The website is built and tested on a local computer only. These steps need the business.

## Content
- [ ] Confirm price, unit and availability of each imported property, then publish the ones to show
- [ ] Supply professional photographs and replace the sample ones ([image credits](CREDITS.md))
- [ ] Have a lawyer review the privacy policy, terms and consent wording
- [ ] Read the About page, common questions and the homepage's service descriptions, and correct anything you do not offer
- [ ] Check that the map pin on the Contact page is your office
- [ ] Open each social media link in the footer

## Accounts and settings (Render)
- [ ] `DATABASE_URL`: PostgreSQL. Take a backup before the first deploy
- [ ] `PUBLIC_WEB_URL` and `CORS_ORIGIN`: the website's final address
- [ ] Serve the website from the API service, not from a Static Site ([steps](deployment.md#render-one-service-for-the-website-and-api))
- [ ] `S3_*` and `S3_PRIVATE_BUCKET`: without them, uploaded photos disappear at every deploy
- [ ] `BREVO_API_KEY` and `SMTP_FROM`: without them, nobody can reset a password
- [ ] `LLM_API_KEY`: optional. Run the check in **Tara Settings** after connecting it
- [ ] WhatsApp, SMS and calls: optional; see [known limitations](known-limitations.md)
- [ ] Switch off every sample account in **Team & Roles**; their passwords are public
- [ ] Remove `SEED_DEMO_DATA` and `VITE_SHOW_DEMO_LOGINS` if they are set

## Try it on a test server first
- [ ] Send one enquiry, one property with photos and one visit request, and find each in the CRM
- [ ] Send yourself a password reset
- [ ] Share a property link on WhatsApp and look at its preview
- [ ] Upload a photo, deploy again and check that it is still there

## Switching the address
- [ ] Keep the old WordPress website reachable until the import is finished
- [ ] Point the domain to Render, then open a few old addresses, such as `/property/<name>/`, and check that they lead to the new pages
- [ ] Add the website to Google Search Console and submit `/sitemap.xml`. The old website told search engines to stay away, so appearing in results will take time
