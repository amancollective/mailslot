export const env = (extra = {}) => ({
  MAILSLOT_TO: 'owner@example.com',
  MAILSLOT_FROM: 'forms@example.com',
  RESEND_API_KEY: 're_test_key',
  MAILSLOT_ALLOWED_ORIGINS: 'https://shop.example.com',
  ...extra,
});

/** A fetch that records requests and answers with `status`. */
export function fakeFetch(status = 200) {
  const calls = [];
  const fn = async (url, init) => { calls.push({ url, ...init, body: JSON.parse(init.body) }); return new Response('{}', { status }); };
  fn.calls = calls;
  return fn;
}

export const form = (fields) => new URLSearchParams(fields).toString();
export const headers = (extra = {}) => ({ origin: 'https://shop.example.com', referer: 'https://shop.example.com/contact', 'content-type': 'application/x-www-form-urlencoded', ...extra });
export const quiet = () => {};
