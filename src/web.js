// Adapts the shared handler to hosts that use standard Request and Response objects (Netlify, Vercel).
import { handle } from './handler.js';

export async function handleRequest(request, ip, env = process.env) {
  const headers = {};
  request.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });
  const body = ['POST', 'PUT'].includes(request.method) ? await request.text() : '';
  const out = await handle({ method: request.method, headers, body, ip }, { env });
  return new Response(out.status === 204 || request.method === 'HEAD' ? null : out.body, { status: out.status, headers: { 'X-Content-Type-Options': 'nosniff', ...out.headers } });
}
