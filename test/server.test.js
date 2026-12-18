// Starts the real server and talks to it over HTTP. Nothing is delivered: the post is refused before that.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('npm start serves the status page and guards the form', async () => {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const child = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url))], {
    env: { PATH: process.env.PATH, PORT: String(port), MAILSLOT_TO: 'owner@example.com', MAILSLOT_FROM: 'forms@example.com', RESEND_API_KEY: 'k', MAILSLOT_ALLOWED_ORIGINS: 'https://shop.example.com' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    await new Promise((resolve, reject) => {
      child.stdout.on('data', (d) => { if (String(d).includes('Ready for messages')) resolve(); });
      child.on('exit', () => reject(new Error('server stopped')));
      setTimeout(() => reject(new Error('server did not start')), 5000);
    });
    const home = await fetch(`http://localhost:${port}/`);
    assert.equal(home.status, 200);
    assert.match(await home.text(), /ready for messages/);
    const refused = await fetch(`http://localhost:${port}/`, { method: 'POST', headers: { origin: 'https://elsewhere.example', 'content-type': 'application/x-www-form-urlencoded' }, body: 'message=hi' });
    assert.equal(refused.status, 403);
  } finally { child.kill(); }
});
