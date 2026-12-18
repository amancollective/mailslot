import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readConfig } from '../src/config.js';
import { composeMessage, buildRequests, deliver } from '../src/deliver.js';
import { env, fakeFetch } from './helpers.js';

const fields = { name: 'Rosa <b>', email: 'rosa@example.org', message: 'Line one\nLine two', _subject: 'Wholesale', _honey: '' };
const cfg = (e) => readConfig(env(e)).config;

test('the message lists the fields, escapes HTML and sets reply-to', () => {
  const m = composeMessage(fields, cfg(), { page: 'https://shop.example.com/contact' });
  assert.equal(m.subject, 'New message from your website: Wholesale');
  assert.equal(m.replyTo, 'rosa@example.org');
  assert.match(m.text, /Name: Rosa <b>/);
  assert.match(m.text, /Message:\n {2}Line one\n {2}Line two/);
  assert.match(m.html, /Rosa &lt;b&gt;/);
  assert.ok(!m.text.includes('_honey') && !m.text.includes('Wholesale\n'));
  assert.match(m.text, /Sent from https:\/\/shop.example.com\/contact by Mailslot/);
});

test('subject lines cannot carry new lines', () => {
  const m = composeMessage({ message: 'x', _subject: 'Hi\r\nBcc: someone@evil.test' }, cfg());
  assert.ok(!/[\r\n]/.test(m.subject));
});

test('exact request for Resend', () => {
  const m = composeMessage(fields, cfg());
  const [r] = buildRequests(m, cfg());
  assert.equal(r.url, 'https://api.resend.com/emails');
  assert.equal(r.headers.Authorization, 'Bearer re_test_key');
  assert.deepEqual(Object.keys(r.body), ['from', 'to', 'subject', 'text', 'html', 'reply_to']);
  assert.equal(r.body.from, 'Website form <forms@example.com>');
  assert.deepEqual(r.body.to, ['owner@example.com']);
});

test('exact request for Postmark and SendGrid', () => {
  const base = { RESEND_API_KEY: '' };
  const pm = buildRequests(composeMessage(fields, cfg({ ...base, POSTMARK_TOKEN: 'pm' })), cfg({ ...base, POSTMARK_TOKEN: 'pm' }))[0];
  assert.equal(pm.url, 'https://api.postmarkapp.com/email');
  assert.equal(pm.headers['X-Postmark-Server-Token'], 'pm');
  assert.equal(pm.body.ReplyTo, 'rosa@example.org');
  assert.equal(pm.body.MessageStream, 'outbound');
  const sg = buildRequests(composeMessage(fields, cfg({ ...base, SENDGRID_API_KEY: 'sg' })), cfg({ ...base, SENDGRID_API_KEY: 'sg' }))[0];
  assert.equal(sg.url, 'https://api.sendgrid.com/v3/mail/send');
  assert.deepEqual(sg.body.personalizations, [{ to: [{ email: 'owner@example.com' }] }]);
  assert.deepEqual(sg.body.reply_to, { email: 'rosa@example.org' });
});

test('Slack, Discord and plain webhooks get their own shapes', () => {
  const c = cfg({ MAILSLOT_WEBHOOK_URL: 'https://hooks.slack.com/services/T/B/x, https://discord.com/api/webhooks/1/y, https://example.net/hook' });
  const reqs = buildRequests(composeMessage(fields, c), c);
  assert.deepEqual(reqs.map((r) => r.name), ['Resend', 'Slack', 'Discord', 'Webhook']);
  assert.match(reqs[1].body.text, /\*Name:\* Rosa &lt;b&gt;/);
  assert.deepEqual(reqs[2].body.allowed_mentions, { parse: [] });
  assert.equal(reqs[3].body.fields.email, 'rosa@example.org');
});

test('delivery reports what worked and what failed', async () => {
  const c = cfg({ MAILSLOT_WEBHOOK_URL: 'https://example.net/hook' });
  const f = async (url) => new Response('nope', { status: url.includes('resend') ? 200 : 500 });
  const r = await deliver(composeMessage(fields, c), c, f);
  assert.deepEqual(r.delivered, ['Resend']);
  assert.equal(r.failed[0].name, 'Webhook');
  const ok = fakeFetch();
  await deliver(composeMessage(fields, c), c, ok);
  assert.equal(ok.calls.length, 2);
  assert.equal(ok.calls[0].method, 'POST');
});
