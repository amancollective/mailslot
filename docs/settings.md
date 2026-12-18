# Mailslot settings

Mailslot reads its settings from environment variables. On Netlify, Vercel and Render you add them in the site's settings (usually under **Environment variables**) and redeploy. On your own server, put them in a `.env` file next to `server.mjs` (copy `.env.example`) or pass them to Docker with `--env-file`.

After changing settings, open your Mailslot address in a browser. It says "Mailslot is ready", or lists what's missing.

## Where messages go

| Setting | Example | What it does |
| --- | --- | --- |
| `MAILSLOT_TO` | `you@example.com` | Who receives the messages. Separate several addresses with commas. Needed for email. |
| `MAILSLOT_FROM` | `forms@example.com` | The sender. It must be on a domain you have verified with your email service, or the service will refuse to send. Needed for email. |
| `MAILSLOT_FROM_NAME` | `Juno Ceramics website` | The name shown next to the sender. Default: `Website form`. |
| `MAILSLOT_SUBJECT` | `New enquiry` | The email subject. If the form has a hidden `_subject` field, it's added to the end. Default: `New message from your website`. |
| `MAILSLOT_WEBHOOK_URL` | `https://hooks.slack.com/services/…` | Also (or only) post messages to Slack, Discord or any web address that accepts JSON. Separate several with commas. |

Replies go straight to the visitor: if the form has an `email` field, Mailslot sets it as the reply-to address, so pressing **Reply** in your inbox answers them.

## Email services

Set the key for one of these. If more than one is set, Mailslot uses the first in this list.

| Setting | Service | Where to get it |
| --- | --- | --- |
| `RESEND_API_KEY` | [Resend](https://resend.com) | Domains: add and verify your domain. API Keys: create a key with "Sending access". |
| `POSTMARK_TOKEN` | [Postmark](https://postmarkapp.com) | Your server's **API Tokens** tab. Verify your domain under Sender Signatures. |
| `SENDGRID_API_KEY` | [SendGrid](https://sendgrid.com) | Settings > API Keys. Verify your domain under Sender Authentication. |

## Keeping it yours

| Setting | Example | What it does |
| --- | --- | --- |
| `MAILSLOT_ALLOWED_ORIGINS` | `https://example.com,https://www.example.com` | Only forms on these websites are accepted. Strongly recommended: without it, anyone could use your Mailslot to send you mail. |
| `MAILSLOT_REDIRECT` | `https://example.com/thanks` | After a normal form post, send the visitor to this page. Without it, Mailslot shows a simple thank-you page with a link back. A form can also ask for a page with a hidden `_next` field, but only pages on your allowed websites are used. |
| `MAILSLOT_TRUST_PROXY` | `true` | Set this when Mailslot runs behind a proxy or load balancer (Render, Fly.io, nginx), so the per-visitor limit sees real visitors. Leave it off otherwise. |

## Spam and floods

| Setting | Default | What it does |
| --- | --- | --- |
| `MAILSLOT_MIN_SECONDS` | `3` | Forms sent sooner than this after the page opened are treated as spam. Needs the "Stay on the page" snippet, which records the time. `0` turns it off. |
| `MAILSLOT_MAX_LINKS` | `3` | Messages with more links than this are treated as spam. |
| `MAILSLOT_BLOCKED_WORDS` | (none) | Comma-separated words or phrases. Messages containing any of them are treated as spam. |
| `MAILSLOT_RATE_LIMIT` | `5` | How many messages one visitor can send in the time window. `0` turns the limit off. |
| `MAILSLOT_RATE_WINDOW_MINUTES` | `10` | The time window for the limit. |
| `MAILSLOT_HONEYPOT_FIELD` | `_honey` | The name of the hidden field that catches bots. Change it only if you also change your form. |

Spam is dropped without telling the sender, so bots get the same answer as people. Your server's log records each one with the reason, for example `Dropped as spam (5 links)`.

On Netlify and Vercel each running copy keeps its own count for the visitor limit, so it slows floods rather than counting exactly.

## Fields Mailslot understands

Any field your form sends is included in the message, in the order the form sends them. Fields that start with `_` are instructions to Mailslot and aren't shown:

| Field | What it does |
| --- | --- |
| `_subject` | Added to the end of the email subject. |
| `_next` | A thank-you page on your own website to send the visitor to. |
| `_honey` | The hidden spam trap. Leave it empty. |
| `_elapsed` | Seconds the visitor spent on the page, added by the snippet's script. |
| `email` | Used as the reply-to address. |

Mailslot accepts normal form posts, JSON (`Content-Type: application/json`) and `multipart/form-data`. File uploads are ignored. A message can be up to 100 KB, with up to 50 fields.

If a request asks for JSON (`Accept: application/json`), Mailslot answers with `{ "ok": true, "message": "Thanks, your message has been sent." }` or `{ "ok": false, "message": "…" }` and an HTTP status that matches.
