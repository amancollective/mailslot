import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readConfig } from '../src/config.js';
import { spamReason } from '../src/spam.js';
import { createLimiter } from '../src/ratelimit.js';
import { env } from './helpers.js';

test('a complete setup is accepted', () => {
  const r = readConfig(env());
  assert.equal(r.ok, true);
  assert.equal(r.config.emailProvider, 'resend');
  assert.deepEqual(r.config.allowedOrigins, ['https://shop.example.com']);
});

test('missing settings are explained in plain words', () => {
  const r = readConfig({});
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /Nowhere to send messages/);
  const r2 = readConfig({ RESEND_API_KEY: 'k', MAILSLOT_TO: 'not-an-email' });
  assert.ok(r2.errors.some((e) => /isn't an email address/.test(e)));
  assert.ok(r2.errors.some((e) => /MAILSLOT_FROM is empty/.test(e)));
});

test('a webhook alone is enough, and must be https', () => {
  assert.equal(readConfig({ MAILSLOT_WEBHOOK_URL: 'https://hooks.slack.com/services/x' }).ok, true);
  assert.equal(readConfig({ MAILSLOT_WEBHOOK_URL: 'http://example.com' }).ok, false);
});

test('an open form gets a warning', () => {
  assert.match(readConfig(env({ MAILSLOT_ALLOWED_ORIGINS: '' })).warnings[0], /any website can post/);
});

test('spam checks', () => {
  const { config } = readConfig(env({ MAILSLOT_BLOCKED_WORDS: 'crypto, seo services' }));
  const now = 1_000_000_000;
  assert.equal(spamReason({ message: 'Hello there' }, config, now), null);
  assert.match(spamReason({ message: 'hi', _honey: 'x' }, config, now), /hidden field/);
  assert.match(spamReason({ message: 'hi', _elapsed: '1.2' }, config, now), /1.2 seconds after/);
  assert.equal(spamReason({ message: 'hi', _elapsed: '20' }, config, now), null);
  assert.match(spamReason({ message: 'a http://a b http://b c www.c d https://d' }, config, now), /4 links/);
  assert.match(spamReason({ message: 'We offer SEO SERVICES' }, config, now), /seo services/);
});

test('rate limit lets a few through, then waits', () => {
  let t = 0;
  const l = createLimiter({ limit: 2, windowMinutes: 1, now: () => t });
  assert.equal(l.allow('a'), true);
  assert.equal(l.allow('a'), true);
  assert.equal(l.allow('a'), false);
  assert.equal(l.allow('b'), true);
  t = 61_000;
  assert.equal(l.allow('a'), true);
});
