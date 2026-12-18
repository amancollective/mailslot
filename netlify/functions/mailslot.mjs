// Mailslot on Netlify. Your form posts to https://your-site.netlify.app/api/submit
import { handleRequest } from '../../src/web.js';

export default (request, context) => handleRequest(request, context.ip);

export const config = { path: '/api/submit' };
