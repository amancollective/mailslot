# Contributing to Mailslot

Thanks for helping. Mailslot is a small, dependable form backend. Changes that keep it small, with no dependencies, are the easiest to accept.

## Before you start

- **Bugs:** open an issue with the "Something's broken" form. Say what you did, what you expected and what you saw.
- **Ideas:** open an issue with the "Idea" form before writing code, so we can agree on the shape first.
- **Small fixes** (typos, docs, a clear bug) can go straight to a pull request.

## Working on the code

You need [Node.js](https://nodejs.org) 22 or newer. There's nothing to install: Mailslot has no dependencies.

```bash
cp .env.example .env   # then fill it in
npm run dev     # the API at http://localhost:8787
npm test        # run the tests
```

How it fits together:

| Path | What it does |
| --- | --- |
| `src/handler.js` | Takes a submission and decides what happens: checks, spam filtering, delivery, the reply. |
| `src/config.js` | Reads your settings from environment variables and checks them. |
| `src/spam.js` | The spam checks: hidden field, timing, links and blocked words. |
| `src/deliver.js` | Sends submissions by email (Resend, Postmark, SendGrid) or to a webhook (Slack, Discord or any URL). |
| `src/ratelimit.js` | A simple per-visitor limit. |
| `server.mjs` | Runs Mailslot as a normal Node server (also used by the Docker image). |
| `src/web.js` | Turns a standard web request into a submission and back, for hosts that use them. |
| `netlify/functions/`, `api/` | The same handler, wrapped for Netlify and Vercel. |
| `site/` | The setup page published on GitHub Pages. `site/snippet.js` writes the form HTML in the form builder. |
| `docs/settings.md` | Every setting, explained. |
| `test/` | Tests using Node's built-in test runner. |

## Guidelines

- **No dependencies.** Use what Node 22 has built in.
- **Never lose a submission silently.** If delivery fails, the visitor sees a clear message and the server logs why.
- **New delivery services** go in `src/deliver.js` with a test that checks the exact request sent.
- **Secrets only from environment variables,** never in code, logs or replies.
- **Plain language.** Messages and docs are read by people who aren't developers. Say what to do, not what went wrong inside.
- Add or update tests with your change, and run `npm test` before opening a pull request.

## Pull requests

Keep each one to a single change, describe what someone would see before and after, and add a screenshot for anything visual.

By contributing, you agree that your contribution is licensed under the [GNU Affero General Public Licence, version 3](LICENSE).

## Be kind

Assume good intent, keep feedback about the work, and help newcomers. Harassment of any kind isn't welcome here.
