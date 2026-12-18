// Reads Mailslot's settings from environment variables and checks them.
// Every setting is explained in docs/settings.md.

const list = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);
const num = (v, d) => (v === undefined || v === '' ? d : Number(v));
const EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]+$/;

/**
 * @param {Record<string,string|undefined>} env
 * @returns {{ ok: boolean, errors: string[], warnings: string[], config: object }}
 */
export function readConfig(env = {}) {
  const errors = [], warnings = [];
  const config = {
    to: list(env.MAILSLOT_TO),
    from: (env.MAILSLOT_FROM || '').trim(),
    fromName: (env.MAILSLOT_FROM_NAME || 'Website form').trim(),
    subject: (env.MAILSLOT_SUBJECT || 'New message from your website').trim(),
    resendKey: env.RESEND_API_KEY || '',
    postmarkToken: env.POSTMARK_TOKEN || '',
    sendgridKey: env.SENDGRID_API_KEY || '',
    webhooks: list(env.MAILSLOT_WEBHOOK_URL),
    allowedOrigins: list(env.MAILSLOT_ALLOWED_ORIGINS).map((o) => o.replace(/\/+$/, '').toLowerCase()),
    redirect: (env.MAILSLOT_REDIRECT || '').trim(),
    minSeconds: num(env.MAILSLOT_MIN_SECONDS, 3),
    maxLinks: num(env.MAILSLOT_MAX_LINKS, 3),
    blockedWords: list(env.MAILSLOT_BLOCKED_WORDS).map((w) => w.toLowerCase()),
    rateLimit: num(env.MAILSLOT_RATE_LIMIT, 5),
    rateWindowMinutes: num(env.MAILSLOT_RATE_WINDOW_MINUTES, 10),
    honeypot: (env.MAILSLOT_HONEYPOT_FIELD || '_honey').trim(),
  };
  config.emailProvider = config.resendKey ? 'resend' : config.postmarkToken ? 'postmark' : config.sendgridKey ? 'sendgrid' : null;

  if (!config.emailProvider && !config.webhooks.length) {
    errors.push('Nowhere to send messages. Set an email service key (RESEND_API_KEY, POSTMARK_TOKEN or SENDGRID_API_KEY) or MAILSLOT_WEBHOOK_URL.');
  }
  if (config.emailProvider) {
    if (!config.to.length) errors.push('MAILSLOT_TO is empty. Set it to the email address that should receive the messages.');
    for (const a of config.to) if (!EMAIL.test(a)) errors.push(`MAILSLOT_TO: "${a}" isn't an email address.`);
    if (!config.from) errors.push('MAILSLOT_FROM is empty. Set it to an address on a domain you have verified with your email service.');
    else if (!EMAIL.test(config.from)) errors.push(`MAILSLOT_FROM: "${config.from}" isn't an email address.`);
  }
  for (const w of config.webhooks) if (!/^https:\/\//i.test(w)) errors.push(`MAILSLOT_WEBHOOK_URL: "${w}" must start with https://.`);
  if (config.redirect && !/^https?:\/\//i.test(config.redirect)) errors.push('MAILSLOT_REDIRECT must be a full address starting with https://.');
  for (const o of config.allowedOrigins) if (!/^https?:\/\/[^/]+$/.test(o)) errors.push(`MAILSLOT_ALLOWED_ORIGINS: "${o}" should look like https://example.com, with no path.`);
  if (!config.allowedOrigins.length) warnings.push('MAILSLOT_ALLOWED_ORIGINS is empty, so any website can post to this form. Set it to your site\'s address.');
  for (const k of ['minSeconds', 'maxLinks', 'rateLimit', 'rateWindowMinutes']) {
    if (!Number.isFinite(config[k]) || config[k] < 0) errors.push(`${k} must be a number of 0 or more.`);
  }
  return { ok: !errors.length, errors, warnings, config };
}

export const isEmail = (v) => EMAIL.test(String(v || '').trim());
