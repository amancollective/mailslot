// Turns a submission into requests for email services and webhooks, and sends them.
// buildRequests() is pure, so the tests can check exactly what would be sent.
import { isEmail } from './config.js';

const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const oneLine = (s) => String(s).replace(/[\r\n]+/g, ' ').trim();
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const label = (k) => k.replace(/[_-]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

/**
 * @param {Record<string,string>} fields the form fields (Mailslot's own `_` fields are left out of the message)
 * @param {{ page?: string, receivedAt?: string }} meta
 */
export function composeMessage(fields, config, meta = {}) {
  const shown = Object.entries(fields).filter(([k]) => !k.startsWith('_') && k !== config.honeypot);
  const extra = fields._subject ? clip(oneLine(fields._subject), 150) : '';
  const subject = clip(oneLine(extra ? `${config.subject}: ${extra}` : config.subject), 200);
  const replyTo = [fields.email, fields._replyto, fields.Email].find((v) => isEmail(v))?.trim() || null;
  const lines = shown.map(([k, v]) => (v.includes('\n') ? `${label(k)}:\n  ${v.replace(/\r?\n/g, '\n  ')}` : `${label(k)}: ${v}`));
  const foot = meta.page ? `Sent from ${meta.page}` : 'Sent from your website';
  const text = `${lines.join('\n\n')}\n\n--\n${foot} by Mailslot.`;
  const html = `<table cellpadding="6" style="border-collapse:collapse;font:15px/1.5 sans-serif">${shown.map(([k, v]) =>
    `<tr><th align="left" valign="top" style="color:#4C4275;padding-right:16px">${esc(label(k))}</th><td style="white-space:pre-wrap">${esc(v)}</td></tr>`).join('')}</table><p style="color:#4C4275;font:13px sans-serif">${esc(foot)} by Mailslot.</p>`;
  return { subject, text, html, replyTo, fields: Object.fromEntries(shown), page: meta.page || null, receivedAt: meta.receivedAt || new Date().toISOString() };
}

/** Every request to make for one message: one email (if set up) and one per webhook. */
export function buildRequests(msg, config) {
  const out = [];
  const from = `${config.fromName.replace(/[<>"]/g, '')} <${config.from}>`;
  if (config.emailProvider === 'resend') {
    out.push({ name: 'Resend', url: 'https://api.resend.com/emails', headers: { Authorization: `Bearer ${config.resendKey}`, 'Content-Type': 'application/json' },
      body: { from, to: config.to, subject: msg.subject, text: msg.text, html: msg.html, ...(msg.replyTo ? { reply_to: msg.replyTo } : {}) } });
  } else if (config.emailProvider === 'postmark') {
    out.push({ name: 'Postmark', url: 'https://api.postmarkapp.com/email', headers: { 'X-Postmark-Server-Token': config.postmarkToken, Accept: 'application/json', 'Content-Type': 'application/json' },
      body: { From: from, To: config.to.join(', '), Subject: msg.subject, TextBody: msg.text, HtmlBody: msg.html, MessageStream: 'outbound', ...(msg.replyTo ? { ReplyTo: msg.replyTo } : {}) } });
  } else if (config.emailProvider === 'sendgrid') {
    out.push({ name: 'SendGrid', url: 'https://api.sendgrid.com/v3/mail/send', headers: { Authorization: `Bearer ${config.sendgridKey}`, 'Content-Type': 'application/json' },
      body: { personalizations: [{ to: config.to.map((email) => ({ email })) }], from: { email: config.from, name: config.fromName }, subject: msg.subject,
        content: [{ type: 'text/plain', value: msg.text }, { type: 'text/html', value: msg.html }], ...(msg.replyTo ? { reply_to: { email: msg.replyTo } } : {}) } });
  }
  for (const url of config.webhooks) out.push(webhookRequest(url, msg));
  return out;
}

function webhookRequest(url, msg) {
  const host = new URL(url).hostname;
  const pairs = Object.entries(msg.fields);
  if (host === 'hooks.slack.com') {
    const s = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const text = `*${s(msg.subject)}*\n${pairs.map(([k, v]) => `*${s(label(k))}:* ${s(v)}`).join('\n')}${msg.page ? `\n_${s(msg.page)}_` : ''}`;
    return { name: 'Slack', url, headers: { 'Content-Type': 'application/json' }, body: { text: clip(text, 3900) } };
  }
  if (/(^|\.)discord(app)?\.com$/.test(host)) {
    const content = `**${msg.subject}**\n${pairs.map(([k, v]) => `**${label(k)}:** ${v}`).join('\n')}`;
    return { name: 'Discord', url, headers: { 'Content-Type': 'application/json' }, body: { content: clip(content, 2000), allowed_mentions: { parse: [] } } };
  }
  return { name: 'Webhook', url, headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mailslot' },
    body: { subject: msg.subject, fields: msg.fields, replyTo: msg.replyTo, page: msg.page, receivedAt: msg.receivedAt } };
}

/**
 * Send to every destination. Resolves to { delivered: string[], failed: Array<{name, error}> }.
 * @param {typeof fetch} fetchFn
 */
export async function deliver(msg, config, fetchFn = fetch) {
  const delivered = [], failed = [];
  await Promise.all(buildRequests(msg, config).map(async (r) => {
    try {
      const res = await fetchFn(r.url, { method: 'POST', headers: r.headers, body: JSON.stringify(r.body), signal: AbortSignal.timeout(10000) });
      if (res.ok) delivered.push(r.name);
      else failed.push({ name: r.name, error: `${res.status} ${clip(await res.text().catch(() => ''), 300)}` });
    } catch (err) {
      failed.push({ name: r.name, error: err.message });
    }
  }));
  return { delivered, failed };
}
