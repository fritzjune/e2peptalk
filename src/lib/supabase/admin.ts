import 'server-only';
import { createClient } from '@supabase/supabase-js';

/** Bypasses row level security. Use only for checkout, webhooks and token-checked reads. */
export function serviceClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false } });
}
