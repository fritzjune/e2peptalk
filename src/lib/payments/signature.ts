import { createHmac, timingSafeEqual } from 'node:crypto';

export const signPayload = (body: string, secret: string) => createHmac('sha256', secret).update(body).digest('hex');

export function validSignature(body: string, signature: string, secret: string) {
  const expected = Buffer.from(signPayload(body, secret));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
