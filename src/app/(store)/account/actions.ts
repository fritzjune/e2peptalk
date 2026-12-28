'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { siteUrl } from '@/lib/env';
import { rateLimited } from '@/lib/rate-limit';
import { userClient } from '@/lib/supabase/server';

export async function sendLink(_: string, form: FormData): Promise<string> {
  if (await rateLimited('magic', 4)) return 'Too many requests. Please wait a minute.';
  const email = z.email().safeParse(form.get('email'));
  if (!email.success) return 'Enter a valid email address.';
  const supabase = await userClient();
  const { error } = await supabase.auth.signInWithOtp({ email: email.data, options: { emailRedirectTo: `${siteUrl}/account/confirm` } });
  return error ? 'We could not send the link. Please try again later.' : 'Check your email for your sign-in link. ♡';
}

export async function signOut() {
  await (await userClient()).auth.signOut();
  redirect('/account');
}
