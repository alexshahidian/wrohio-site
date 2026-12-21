# Western Reserve Real Estate

Static site for [wrohio.com](https://wrohio.com), deployed on Cloudflare Pages.

## Contact form environment variables

The contact, valuation, community, and recruiting forms post to `/api/contact`. That Pages Function sends mail through Cloudflare Email Sending.

Set these in the Cloudflare Pages project (Production and Preview):

| Variable | Purpose |
| --- | --- |
| `CF_ACCOUNT_ID` | Cloudflare account ID used in the Email Sending API URL |
| `CF_EMAIL_API_TOKEN` | API token with **Email Sending: Edit** |
| `CONTACT_TO_EMAIL` | Inbox that receives inquiries. Defaults to `info@wrohio.com` if unset |

Optional:

| Variable | Purpose |
| --- | --- |
| `CONTACT_FROM_EMAIL` | Verified sender on the onboarded domain. Defaults to `info@wrohio.com` |

The sending domain (`wrohio.com`) must be onboarded under Email Service → Email Sending. If the required variables are missing, the form returns a clear error and asks the visitor to call or email instead.

Local preview:

```bash
npx wrangler pages dev . --port 8788
```
