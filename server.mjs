// Runs Mailslot as an ordinary Node server: `npm start`. The Docker image uses this too.
// Settings come from environment variables, or from a .env file next to this one.
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { handle } from './src/handler.js';
import { readConfig } from './src/config.js';

if (existsSync(new URL('./.env', import.meta.url))) {
  for (const line of readFileSync(new URL('./.env', import.meta.url), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

const port = Number(process.env.PORT) || 8787;
const trustProxy = process.env.MAILSLOT_TRUST_PROXY === 'true';

const server = createServer((req, res) => {
  const chunks = [];
  let size = 0;
  req.on('data', (c) => { size += c.length; if (size > 200 * 1024) req.destroy(); else chunks.push(c); });
  req.on('end', async () => {
    const forwarded = trustProxy ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '';
    try {
      const out = await handle({ method: req.method, headers: req.headers, body: Buffer.concat(chunks).toString('utf8'), ip: forwarded || req.socket.remoteAddress }, { env: process.env });
      res.writeHead(out.status, { 'X-Content-Type-Options': 'nosniff', ...out.headers });
      res.end(req.method === 'HEAD' ? '' : out.body);
    } catch (err) {
      console.error('[mailslot]', err);
      res.writeHead(500, { 'Content-Type': 'text/plain' }).end('Something went wrong.');
    }
  });
});

server.listen(port, () => {
  const { ok, errors, warnings } = readConfig(process.env);
  console.log(`Mailslot is listening on http://localhost:${port}`);
  for (const e of errors) console.log(`  Setting needed: ${e}`);
  for (const w of warnings) console.log(`  Note: ${w}`);
  if (ok) console.log('  Ready for messages.');
});
