import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle, parseBody } from '../src/handler.js';
import { createLimiter } from '../src/ratelimit.js';
import { handleRequest } from '../src/web.js';
import { env, fakeFetch, form, headers, quiet } from './helpers.js';

const ctx = (extra = {}) => ({ env: env(), fetch: fakeFetch(), limiter: createLimiter({ limit: 100 }), log: quiet, ...extra });
const post = (fields, h = {}, c = ctx()) => handle({ method: 'POST', headers: headers(h), body: form(fields), ip: '1.2.3.4' }, c);

test('a normal form post is delivered and thanks the visitor', async () => {
  const c = ctx();
  const r = await post({ name: 'Rosa', email: 'rosa@example.org', message: 'Hello' }, {}, c);
  assert.equal(r.status, 200);
  assert.match(r.body, /Thanks, your message has been sent/);
  assert.match(r.body, /href="https:\/\/shop.example.com\/contact"/);
  assert.equal(c.fetch.calls.length, 1);
  assert.equal(c.fetch.calls[0].body.reply_to, 'rosa@example.org');
});

test('fetch() callers get JSON and CORS', async () => {
  const r = await post({ message: 'Hello' }, { accept: 'application/json' });
  assert.equal(r.headers['Content-Type'], 'application/json; charset=utf-8');
  assert.equal(r.headers['Access-Control-Allow-Origin'], 'https://shop.example.com');
  assert.deepEqual(JSON.parse(r.body), { ok: true, message: 'Thanks, your message has been sent.' });
});

test('redirects only to your own site', async () => {
  const good = await post({ message: 'Hi', _next: 'https://shop.example.com/thanks' });
  assert.equal(good.status, 303);
  assert.equal(good.headers.Location, 'https://shop.example.com/thanks');
  const bad = await post({ message: 'Hi', _next: 'https://evil.example/phish' });
  assert.equal(bad.status, 200);
  const set = await post({ message: 'Hi' }, {}, ctx({ env: env({ MAILSLOT_REDIRECT: 'https://shop.example.com/merci' }) }));
  assert.equal(set.headers.Location, 'https://shop.example.com/merci');
});

test('posts from other websites are refused', async () => {
  const c = ctx();
  const r = await post({ message: 'Hi' }, { origin: 'https://other.example', referer: 'https://other.example/' }, c);
  assert.equal(r.status, 403);
  assert.equal(c.fetch.calls.length, 0);
});

test('spam is dropped quietly but looks the same to the bot', async () => {
  const c = ctx();
  const r = await post({ message: 'Hi', _honey: 'http://spam' }, {}, c);
  assert.equal(r.status, 200);
  assert.equal(c.fetch.calls.length, 0);
});

test('empty forms, floods and huge posts are turned away', async () => {
  assert.equal((await post({ _honey: '' })).status, 400);
  const c = ctx({ limiter: createLimiter({ limit: 1 }) });
  assert.equal((await post({ message: 'a' }, {}, c)).status, 200);
  assert.equal((await post({ message: 'b' }, {}, c)).status, 429);
  assert.equal((await post({ message: 'x'.repeat(120 * 1024) })).status, 413);
});

test('if the email service fails, the visitor is told it was not sent', async () => {
  const r = await post({ message: 'Hi' }, {}, ctx({ fetch: fakeFetch(500) }));
  assert.equal(r.status, 502);
  assert.match(r.body, /couldn&#39;t be sent|couldn't be sent/);
});

test('an unfinished setup never pretends to send', async () => {
  const r = await post({ message: 'Hi' }, {}, ctx({ env: {} }));
  assert.equal(r.status, 500);
  const page = await handle({ method: 'GET', headers: {} }, ctx({ env: {} }));
  assert.match(page.body, /isn't set up yet/);
  assert.match((await handle({ method: 'GET', headers: {} }, ctx())).body, /ready for messages/);
});

test('preflight requests', async () => {
  const r = await handle({ method: 'OPTIONS', headers: headers() }, ctx());
  assert.equal(r.status, 204);
  assert.equal(r.headers['Access-Control-Allow-Methods'], 'POST, OPTIONS');
});

test('reads JSON and multipart bodies; ignores files', () => {
  assert.deepEqual(parseBody('{"name":"Ana","tags":["a","b"]}', 'application/json'), { name: 'Ana', tags: 'a, b' });
  const b = 'XyZ';
  const body = `--${b}\r\nContent-Disposition: form-data; name="name"\r\n\r\nAna\r\n--${b}\r\nContent-Disposition: form-data; name="file"; filename="a.txt"\r\nContent-Type: text/plain\r\n\r\nsecret\r\n--${b}\r\nContent-Disposition: form-data; name="message"\r\n\r\nTwo\r\nlines\r\n--${b}--\r\n`;
  assert.deepEqual(parseBody(body, `multipart/form-data; boundary=${b}`), { name: 'Ana', message: 'Two\nlines' });
  assert.deepEqual(parseBody('a=1&a=2&b=x', 'application/x-www-form-urlencoded'), { a: '1, 2', b: 'x' });
});

test('the Netlify and Vercel wrapper speaks Request and Response', async () => {
  const saved = globalThis.fetch;
  const f = fakeFetch();
  globalThis.fetch = f;
  try {
    const req = new Request('https://forms.example.com/api/submit', { method: 'POST', headers: { ...headers(), accept: 'application/json' }, body: form({ message: 'Hello from the edge' }) });
    const res = await handleRequest(req, '5.6.7.8', env());
    assert.equal(res.status, 200);
    assert.equal((await res.json()).ok, true);
    assert.equal(f.calls.length, 1);
  } finally { globalThis.fetch = saved; }
});
