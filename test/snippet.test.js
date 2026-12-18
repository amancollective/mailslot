import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSnippet } from '../site/snippet.js';
import { parseBody, handle } from '../src/handler.js';
import { env, fakeFetch, headers, quiet } from './helpers.js';
import { createLimiter } from '../src/ratelimit.js';

test('the snippet has the fields, the hidden spam field and the address', () => {
  const html = buildSnippet({ endpoint: 'https://forms.example.com/api/submit', fields: ['name', 'email', 'message'], button: 'Say hi', subject: 'Hello "there"' });
  assert.match(html, /action="https:\/\/forms.example.com\/api\/submit"/);
  assert.match(html, /name="_honey"/);
  assert.match(html, /<button type="submit">Say hi<\/button>/);
  assert.match(html, /value="Hello &quot;there&quot;"/);
  assert.ok(!html.includes('<script>'));
  assert.ok(buildSnippet({ endpoint: '', fields: ['message'], stay: true }).includes('_elapsed'));
});

test('a form built from the snippet is accepted by the handler', async () => {
  const html = buildSnippet({ endpoint: 'x', fields: ['name', 'email', 'phone', 'message'] });
  const names = [...html.matchAll(/name="([^"]+)"/g)].map((m) => m[1]);
  const body = new URLSearchParams(names.map((n) => [n, n === '_honey' ? '' : n === 'email' ? 'a@b.co' : 'hello'])).toString();
  assert.deepEqual(Object.keys(parseBody(body, 'application/x-www-form-urlencoded')), ['name', 'email', 'phone', 'message', '_honey']);
  const f = fakeFetch();
  const r = await handle({ method: 'POST', headers: headers(), body, ip: '9.9.9.9' }, { env: env(), fetch: f, limiter: createLimiter(), log: quiet });
  assert.equal(r.status, 200);
  assert.equal(f.calls.length, 1);
});
