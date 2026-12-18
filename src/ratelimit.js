// A simple per-visitor limit, kept in memory. On serverless hosts each copy keeps its own count,
// so treat it as a brake on floods rather than an exact count.

export function createLimiter({ limit = 5, windowMinutes = 10, now = () => Date.now() } = {}) {
  const hits = new Map();
  const windowMs = windowMinutes * 60 * 1000;
  return {
    /** True when this visitor may send another message. */
    allow(key) {
      if (!limit) return true;
      const t = now();
      const list = (hits.get(key) || []).filter((x) => t - x < windowMs);
      if (list.length >= limit) { hits.set(key, list); return false; }
      list.push(t);
      hits.set(key, list);
      if (hits.size > 10000) for (const [k, v] of hits) if (!v.some((x) => t - x < windowMs)) hits.delete(k);
      return true;
    },
  };
}
