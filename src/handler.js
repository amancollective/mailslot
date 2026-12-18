// Takes one request and decides what happens: checks, spam filtering, delivery and the reply.
// It knows nothing about the host, so server.mjs, Netlify and Vercel all share it.
import { readConfig } from './config.js';
import { spamReason } from './spam.js';
import { composeMessage, deliver } from './deliver.js';
import { createLimiter } from './ratelimit.js';

const MAX_BODY = 100 * 1024;
const MAX_FIELDS = 50;
const MAX_FIELD = 10000;

/**
 * @param {{ method: string, headers: Record<string,string>, body?: string, ip?: string }} req headers in lower case
 * @param {{ env: object, fetch?: typeof fetch, limiter?: object, now?: number, log?: (level:string, msg:string)=>void }} ctx
 * @returns {Promise<{ status: number, headers: Record<string,string>, body: string }>}
 */
export async function handle(req, ctx) {
  const { ok, errors, warnings, config } = readConfig(ctx.env);
  const log = ctx.log || ((level, msg) => console[level === 'error' ? 'error' : 'log'](`[mailslot] ${msg}`));
  const now = ctx.now ?? Date.now();
  const origin = originOf(req.headers);
  const allowed = !config.allowedOrigins.length || (origin && config.allowedOrigins.includes(origin));
  const cors = allowed ? { 'Access-Control-Allow-Origin': config.allowedOrigins.length ? origin : '*', Vary: 'Origin' } : { Vary: 'Origin' };
  const json = wantsJson(req.headers);
  const reply = (status, message, extra = {}) => (json
    ? { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', ...extra }, body: JSON.stringify({ ok: status < 400, message }) }
    : { status, headers: { ...cors, 'Content-Type': 'text/html; charset=utf-8', ...extra }, body: page(status < 400 ? 'Thank you' : 'Not sent', message, backLink(req.headers, config)) });

  const method = (req.method || 'GET').toUpperCase();
  if (method === 'OPTIONS') {
    return { status: allowed ? 204 : 403, headers: { ...cors, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Accept', 'Access-Control-Max-Age': '86400' }, body: '' };
  }
  if (method === 'GET' || method === 'HEAD') return statusPage(ok, errors, warnings);
  if (method !== 'POST') return reply(405, 'Send the form with POST.', { Allow: 'GET, POST, OPTIONS' });

  if (!ok) {
    log('error', `Not set up: ${errors.join(' ')}`);
    return reply(500, 'This form isn\'t set up yet, so your message wasn\'t sent. Please contact the site owner another way.');
  }
  if (!allowed) {
    log('error', `Refused a post from ${origin || 'an unknown page'}. Add it to MAILSLOT_ALLOWED_ORIGINS if it's yours.`);
    return reply(403, 'This form only accepts messages from its own website.');
  }
  const limiter = ctx.limiter || defaultLimiter(config);
  if (!limiter.allow(req.ip || 'unknown')) return reply(429, 'You\'ve sent several messages in a short time. Please wait a few minutes and try again.');

  const body = req.body || '';
  if (new TextEncoder().encode(body).length > MAX_BODY) return reply(413, 'That message is too long to send.');
  let fields;
  try { fields = parseBody(body, req.headers['content-type'] || ''); } catch { return reply(400, 'The form couldn\'t be read. Please try again.'); }
  if (!Object.entries(fields).some(([k, v]) => !k.startsWith('_') && k !== config.honeypot && v.trim())) return reply(400, 'The form was empty, so nothing was sent.');

  const success = () => {
    const next = safeRedirect(fields._next, config) || config.redirect;
    if (!json && next) return { status: 303, headers: { ...cors, Location: next }, body: '' };
    return reply(200, 'Thanks, your message has been sent.');
  };

  const spam = spamReason(fields, config);
  if (spam) {
    // Bots get the same answer as people, so they don't learn to dodge the filter.
    log('info', `Dropped as spam (${spam}).`);
    return success();
  }

  const msg = composeMessage(fields, config, { page: pageOf(req.headers), receivedAt: new Date(now).toISOString() });
  const result = await deliver(msg, config, ctx.fetch || fetch);
  for (const f of result.failed) log('error', `${f.name} didn't accept the message: ${f.error}`);
  if (!result.delivered.length) return reply(502, 'Your message couldn\'t be sent just now. Please try again in a few minutes, or contact the site owner another way.');
  log('info', `Delivered to ${result.delivered.join(' and ')}.`);
  return success();
}

let shared = null;
function defaultLimiter(config) {
  if (!shared) shared = createLimiter({ limit: config.rateLimit, windowMinutes: config.rateWindowMinutes });
  return shared;
}

function originOf(h) {
  if (h.origin && h.origin !== 'null') return h.origin.replace(/\/+$/, '').toLowerCase();
  try { return h.referer ? new URL(h.referer).origin.toLowerCase() : null; } catch { return null; }
}
function pageOf(h) { try { const u = new URL(h.referer); return u.origin + u.pathname; } catch { return null; } }
function wantsJson(h) { return /application\/json/i.test(h.accept || '') || /application\/json/i.test(h['content-type'] || ''); }

function safeRedirect(next, config) {
  if (!next) return null;
  try {
    const u = new URL(next);
    if (!/^https?:$/.test(u.protocol)) return null;
    // Only send people back to the sites listed in MAILSLOT_ALLOWED_ORIGINS, never anywhere a form says.
    return config.allowedOrigins.includes(u.origin.toLowerCase()) ? u.href : null;
  } catch { return null; }
}
function backLink(h, config) {
  try {
    const u = new URL(h.referer);
    return !config.allowedOrigins.length || config.allowedOrigins.includes(u.origin.toLowerCase()) ? u.href : null;
  } catch { return null; }
}

/** Form fields from url-encoded, JSON or multipart bodies. Files are ignored. */
export function parseBody(body, type) {
  const out = {};
  const put = (k, v) => {
    k = String(k).slice(0, 100);
    if (!k || Object.keys(out).length >= MAX_FIELDS && !(k in out)) return;
    v = String(v ?? '').replace(/\r\n/g, '\n').slice(0, MAX_FIELD).trim();
    out[k] = k in out ? `${out[k]}, ${v}` : v; // checkboxes with the same name
  };
  if (/application\/json/i.test(type)) {
    const data = JSON.parse(body || '{}');
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('not an object');
    for (const [k, v] of Object.entries(data)) put(k, Array.isArray(v) ? v.join(', ') : typeof v === 'object' && v !== null ? JSON.stringify(v) : v);
  } else if (/multipart\/form-data/i.test(type)) {
    const boundary = (type.match(/boundary="?([^";]+)"?/i) || [])[1];
    if (!boundary) throw new Error('no boundary');
    for (const part of body.split(`--${boundary}`)) {
      const m = part.match(/^\r?\nContent-Disposition:\s*form-data;\s*name="([^"]*)"(;\s*filename="[^"]*")?[^\r\n]*\r?\n(?:[^\r\n]+\r?\n)*\r?\n([\s\S]*?)\r?\n?$/i);
      if (m && !m[2]) put(m[1], m[3]);
    }
  } else {
    for (const [k, v] of new URLSearchParams(body)) put(k, v);
  }
  return out;
}

function statusPage(ok, errors, warnings) {
  const items = (list) => list.map((e) => `<li>${escapeHtml(e)}</li>`).join('');
  const body = ok
    ? `<p>Mailslot is running and ready for messages. Point your form's <code>action</code> at this address.</p>${warnings.length ? `<p>One thing to look at:</p><ul>${items(warnings)}</ul>` : ''}`
    : `<p>Mailslot is running, but it isn't set up yet:</p><ul>${items(errors)}</ul><p>Add these settings where you host Mailslot, then redeploy. The setup guide explains each one.</p>`;
  return { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' }, body: page(ok ? 'Mailslot is ready' : 'Almost there', body, null, true) };
}

const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function page(title, message, back, raw = false) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#FBFAFF;color:#1E0F55;font:17px/1.55 system-ui,sans-serif}main{max-width:34rem;padding:32px}h1{font-size:1.6rem;margin:0 0 8px}a{color:#5B2EE6}p,li{color:#4C4275}code{background:#EEEAFE;padding:1px 5px;border-radius:4px}</style></head>
<body><main><h1>${escapeHtml(title)}</h1>${raw ? message : `<p>${escapeHtml(message)}</p>`}${back ? `<p><a href="${escapeHtml(back)}">Go back to the website</a></p>` : ''}</main></body></html>`;
}
