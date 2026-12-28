// Signed entry cookie. Web Crypto only, so it runs in proxy.ts and server actions alike.
export const GATE_COOKIE = 'e2_entry';
export const BLOCK_COOKIE = 'e2_restricted';
const MAX_AGE_MS = 30 * 86400_000;

function secret() {
  const s = process.env.GATE_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === 'production') throw new Error('GATE_SECRET must be at least 32 characters');
  return 'development-only-secret-not-for-production';
}

async function sign(value: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(value));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

function equal(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** The token carries only an expiry time: no birth date, no identity. */
export async function createToken(now = Date.now()) {
  const expires = String(now + MAX_AGE_MS);
  return `${expires}.${await sign(expires)}`;
}

export async function verifyToken(token: string | undefined, now = Date.now()) {
  const [expires, sig] = (token ?? '').split('.');
  if (!expires || !sig || !(Number(expires) > now)) return false;
  return equal(sig, await sign(expires));
}
