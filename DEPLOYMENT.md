# Deployment notes

## Contact form

`functions/api/contact.js` handles `POST /api/contact`.

Required Cloudflare Pages environment variables:

- `CF_ACCOUNT_ID`
- `CF_EMAIL_API_TOKEN`
- `CONTACT_TO_EMAIL` (optional fallback: `info@wrohio.com`)

Optional: `CONTACT_FROM_EMAIL` (defaults to `info@wrohio.com`). The from-address must belong to a domain onboarded for Cloudflare Email Sending.

Until those values are set on a preview or production deployment, the form shows an honest fallback asking the visitor to call `(216) 767-6078` or email `info@wrohio.com`.
