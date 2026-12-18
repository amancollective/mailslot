// Mailslot on Vercel. Your form posts to https://your-project.vercel.app/api/submit
import { handleRequest } from '../src/web.js';

const ip = (request) => (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
const run = (request) => handleRequest(request, ip(request));

export const GET = run;
export const POST = run;
export const OPTIONS = run;
