<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/mailslot-logo-on-dark.svg">
    <img src="assets/brand/mailslot-logo.svg" alt="Mailslot" width="320">
  </picture>
</p>

<p align="center"><b>Working contact forms on any static site, with one line.</b><br>A small service you host for free. Messages go to your inbox, Slack or Discord, and nowhere else.</p>

<p align="center">
  <a href="https://amancollective.github.io/mailslot/"><b>Setup page and form builder</b></a> ·
  <a href="#set-it-up">Set it up</a> ·
  <a href="docs/settings.md">All settings</a>
</p>

## What it does

A website made of plain HTML pages (on GitHub Pages, Netlify, a page builder that exports HTML, or a hand-made site) can't send email by itself. The usual fix is a paid form service that sees every message. Mailslot is the open source version you run yourself.

- **Point your form at it.** Your `<form action="…">` sends to your Mailslot address. Nothing else on your site changes.
- **Email, Slack or Discord.** Sends through Resend, Postmark or SendGrid, and to Slack, Discord or any webhook.
- **Reply straight from your inbox.** The visitor's email address is set as the reply-to.
- **Spam protection built in:** a hidden field for bots, a too-fast check, a link limit, blocked words, a per-visitor limit, and only your own website can use your form.
- **Nothing lost silently.** If your email service is down, the visitor is told it didn't send, and your server log says why.
- **Free to host** on Netlify, Vercel or Render, or anywhere that runs Node or Docker. No database, no dependencies.

## Set it up

About ten minutes. You need a free account with an email service. [Resend](https://resend.com) is the quickest: add your domain there, follow its steps to verify it, and create an API key.

### 1. Deploy

Pick one:

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/amancollective/mailslot)
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/amancollective/mailslot&env=MAILSLOT_TO,MAILSLOT_FROM,RESEND_API_KEY,MAILSLOT_ALLOWED_ORIGINS)
[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/amancollective/mailslot)

Each one copies Mailslot into your GitHub account and asks for your settings.

| Host | Your form address |
| --- | --- |
| Netlify | `https://your-site.netlify.app/api/submit` |
| Vercel | `https://your-project.vercel.app/api/submit` |
| Render | `https://your-service.onrender.com/` |

### 2. Add your settings

| Setting | What to put |
| --- | --- |
| `MAILSLOT_TO` | The email address that should receive messages. |
| `MAILSLOT_FROM` | The sender, on the domain you verified, like `forms@yourdomain.com`. |
| `RESEND_API_KEY` | Your Resend key. (Or `POSTMARK_TOKEN` or `SENDGRID_API_KEY`.) |
| `MAILSLOT_ALLOWED_ORIGINS` | Your website's address, like `https://yourdomain.com`. |

Want messages in Slack or Discord too? Add `MAILSLOT_WEBHOOK_URL`. Every option is in **[docs/settings.md](docs/settings.md)**.

Open your form address in a browser. It says **Mailslot is ready**, or tells you which setting is missing.

### 3. Add the form to your site

The **[form builder](https://amancollective.github.io/mailslot/#builder)** writes the HTML for you. Or start from this:

```html
<form action="https://your-site.netlify.app/api/submit" method="POST">
  <label for="name">Name</label> <input id="name" name="name" required>
  <label for="email">Email</label> <input id="email" type="email" name="email" required>
  <label for="message">Message</label> <textarea id="message" name="message" required></textarea>
  <!-- Leave this empty: it catches spam bots -->
  <input name="_honey" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-10000px">
  <button type="submit">Send</button>
</form>
```

Send yourself a test message. Done.

## On your own server

You need [Node.js](https://nodejs.org) 22 or newer, or Docker.

```bash
git clone https://github.com/amancollective/mailslot.git
cd mailslot
cp .env.example .env     # then fill in .env
npm start
```

Mailslot listens on port 8787 (change it with `PORT`). Put it behind your usual web server with HTTPS, and set `MAILSLOT_TRUST_PROXY=true`.

With Docker:

```bash
docker build -t mailslot .
docker run -d --restart unless-stopped -p 8787:8787 --env-file .env mailslot
```

## Privacy

Messages go from your visitor's browser to your Mailslot, then to your email service or chat. Mailslot keeps nothing: no database, no copies, no tracking. Your server log records only whether each message was delivered, or why it was treated as spam.

## Questions

**Why not just use a form service?** They work, but they charge monthly once you pass a small limit, and every message goes through their servers. Mailslot is free to run and the messages are only seen by you and your email service.

**Will my messages land in spam?** Send from a domain you've verified with your email service (that's what `MAILSLOT_FROM` is for) and they arrive like any other email from your domain.

**Can it handle file uploads?** Not yet. Files in a form are ignored and the rest of the message is sent.

**Can several websites share one Mailslot?** Yes. List them all in `MAILSLOT_ALLOWED_ORIGINS`, and use a hidden `_subject` field in each form so you can tell them apart.

## Want help?

Mailslot is made by **Aman Dudeja**. If you'd like it set up and connected to your site and email for you, or a tool like this built for your business, get in touch at **[amandudeja.com](https://amandudeja.com)**.

## Contributing

Bug reports, new delivery services and fixes are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). Brand files and rules for the logo are in [docs/brand.md](docs/brand.md).

## Licence

Mailslot is released under the [GNU Affero General Public Licence, version 3](LICENSE). You can use it, change it and host it for free, for your own sites or your clients'. If you change it and offer it to other people as a service, you share your changes under the same licence, so hosted versions stay as open as this one.

The fonts in `site/fonts` keep their own [SIL Open Font Licence](site/fonts/README.md). The Mailslot name and logo are covered by the rules in [docs/brand.md](docs/brand.md#using-the-name-and-logo).
