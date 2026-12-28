import { listProducts } from '@/lib/data';
import { hasSupabase } from '@/lib/env';
import { serviceClient } from '@/lib/supabase/admin';

// Files sit in a private bucket. Only reviewed documents of listed products get a short-lived link.
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!hasSupabase) return new Response('Not found', { status: 404 });
  const db = serviceClient();
  const { data: doc } = await db.from('product_documents').select('*').eq('id', id).eq('reviewed', true).maybeSingle();
  const product = doc && (await listProducts()).find((p) => p.id === doc.product_id);
  if (!doc || !product) return new Response('Not found', { status: 404 });
  const { data } = await db.storage.from('documents').createSignedUrl(doc.path, 60, { download: true });
  return data ? Response.redirect(data.signedUrl, 302) : new Response('Not found', { status: 404 });
}
