// Spam checks. Each returns a reason, or null when the message looks fine.

const LINK = /\b(?:https?:\/\/|www\.)\S+/gi;

/**
 * @param {Record<string,string>} fields everything the form sent
 * @param {object} config from readConfig
 */
export function spamReason(fields, config) {
  // 1. The hidden field. People never see it, so only bots fill it in.
  if ((fields[config.honeypot] || '').trim()) return 'hidden field filled in';
  // 2. Too fast. The snippet counts the seconds between the page opening and the form being sent
  //    (on the visitor's own clock, so a wrong clock doesn't matter). A person needs a few seconds to type.
  const seconds = Number(fields._elapsed);
  if (fields._elapsed && Number.isFinite(seconds) && config.minSeconds > 0 && seconds < config.minSeconds) {
    return `sent ${seconds.toFixed(1)} seconds after the page opened`;
  }
  const text = Object.entries(fields).filter(([k]) => !k.startsWith('_')).map(([, v]) => v).join('\n');
  // 3. Too many links.
  const links = (text.match(LINK) || []).length;
  if (links > config.maxLinks) return `${links} links`;
  // 4. Words you've blocked.
  const lower = text.toLowerCase();
  const word = config.blockedWords.find((w) => lower.includes(w));
  if (word) return `contains "${word}"`;
  return null;
}
