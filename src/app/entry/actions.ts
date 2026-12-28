'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ageFrom } from '@/lib/age';
import { safeNext } from '@/lib/safe-next';
import { BLOCK_COOKIE, createToken, GATE_COOKIE } from '@/lib/gate';
import { rateLimited } from '@/lib/rate-limit';

export async function enter(_: string, form: FormData): Promise<string> {
  if (await rateLimited('gate', 10)) return 'Too many tries. Please wait a minute.';
  const num = (k: string) => Number(String(form.get(k) ?? '').trim() || NaN);
  // The date is used for this check only. It is never stored or logged.
  const age = ageFrom(num('year'), num('month'), num('day'));
  if (age === null) return 'Please enter a real date in the past.';

  const jar = await cookies();
  const options = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/' };
  const configured = Number(process.env.AGE_THRESHOLD);
  const threshold = Number.isInteger(configured) && configured > 0 ? configured : 18;
  if (age < threshold || jar.has(BLOCK_COOKIE)) {
    jar.set(BLOCK_COOKIE, '1', { ...options, maxAge: 86400 });
    jar.delete(GATE_COOKIE);
    redirect('/entry/restricted');
  }
  jar.set(GATE_COOKIE, await createToken(), { ...options, maxAge: 30 * 86400 });
  const next = String(form.get('next') ?? '/');
  // Same-site paths only.
  redirect(safeNext(next));
}
