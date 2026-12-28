import 'server-only';
import { headers } from 'next/headers';

// Per server instance. Good enough to slow casual abuse; use a shared store (e.g. Upstash) at scale.
const hits = new Map<string, { n: number; reset: number }>();

export async function rateLimited(bucket: string, max: number, windowMs = 60_000) {
  const h = await headers();
  const key = `${bucket}:${h.get('x-forwarded-for')?.split(',')[0] ?? 'local'}`;
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    hits.set(key, { n: 1, reset: now + windowMs });
    return false;
  }
  return ++entry.n > max;
}
