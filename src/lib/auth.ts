import 'server-only';
import { redirect } from 'next/navigation';
import { hasSupabase } from './env';
import { userClient } from './supabase/server';

/** Call at the top of every admin page AND every admin action. RLS is the second lock. */
export async function requireAdmin() {
  if (!hasSupabase) redirect('/admin/login');
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/admin/login');
  const { data } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (data?.role !== 'admin') redirect('/admin/login?error=Not+an+admin+account');
  return db;
}
