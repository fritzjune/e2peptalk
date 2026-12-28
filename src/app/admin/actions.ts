'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { contentSchema } from '@/lib/content';
import { missingRequirements } from '@/lib/eligibility';
import { hasSupabase } from '@/lib/env';
import { notifyOrder } from '@/lib/notify';
import { orderById } from '@/lib/orders';
import { rateLimited } from '@/lib/rate-limit';
import { userClient } from '@/lib/supabase/server';
import { detectFile } from '@/lib/upload';

type Db = Awaited<ReturnType<typeof requireAdmin>>;
const back = (path: string, key: 'saved' | 'error', message: string): never => {
  revalidatePath('/', 'layout');
  redirect(`${path}?${key}=${encodeURIComponent(message)}`);
};
const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const uuid = (v: string) => z.uuid().parse(v);

export async function login(form: FormData) {
  if (!hasSupabase) redirect('/admin/login');
  if (await rateLimited('login', 8)) redirect('/admin/login?error=Too+many+attempts');
  const db = await userClient();
  const { error } = await db.auth.signInWithPassword({ email: str(form, 'email'), password: str(form, 'password') });
  if (error) redirect('/admin/login?error=Wrong+email+or+password');
  redirect('/admin');
}

export async function logout() {
  if (hasSupabase) await (await userClient()).auth.signOut();
  redirect('/admin/login');
}

/** Returns the stored path, or null when no file was chosen. */
async function upload(db: Db, file: FormDataEntryValue | null, bucket: 'media' | 'documents', folder: string, path: string) {
  if (!(file instanceof File) || file.size === 0) return null;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectFile(bytes, bucket === 'media' ? 'image' : 'pdf');
  if (!type) back(path, 'error', bucket === 'media' ? 'Images must be JPG, PNG or WebP under 4 MB.' : 'Documents must be PDF under 4 MB.');
  const name = `${folder}/${crypto.randomUUID()}.${type!.ext}`;
  const { error } = await db.storage.from(bucket).upload(name, bytes, { contentType: type!.mime });
  if (error) back(path, 'error', `Upload failed: ${error.message}`);
  return name;
}
const publicUrl = (db: Db, name: string) => db.storage.from('media').getPublicUrl(name).data.publicUrl;

const productSchema = z.object({
  display_name: z.string().min(1, 'Name is required').max(80),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Slug: lowercase letters, numbers and hyphens only'),
  ingredient_identity: z.string().max(200),
  category: z.string().min(1, 'Category is required').max(60),
  short_description: z.string().max(300),
  description: z.string().max(6000),
  specifications: z.string().max(3000),
  price: z.string().regex(/^(\d+(\.\d{1,2})?)?$/, 'Price must be a number such as 1500 or 1500.50'),
  stock: z.coerce.number().int().min(0).max(100000),
  sort_order: z.coerce.number().int(),
  art_key: z.string().max(30),
  status: z.enum(['draft', 'published', 'archived']),
  sale_status: z.enum(['approved', 'pending', 'restricted', 'unavailable']),
  product_class: z.enum(['unclassified', 'cosmetic', 'supplement', 'merchandise', 'prescription', 'injectable', 'research']),
  net_content: z.string().max(120),
  packaging: z.string().max(200),
  manufacturer: z.string().max(200),
  fda_reference: z.string().max(120),
  intended_use: z.string().max(500),
  ingredient_highlights: z.string().max(500),
  warnings: z.string().max(2000),
});
const flags = ['identity_verified', 'documentation_verified', 'regulatory_verified', 'promotion_permitted', 'purchase_permitted'] as const;

export async function saveProduct(form: FormData) {
  const db = await requireAdmin();
  const id = str(form, 'id') ? uuid(str(form, 'id')) : null;
  const path = `/admin/products/${id ?? 'new'}`;
  const parsed = productSchema.safeParse(Object.fromEntries([...form.keys()].map((k) => [k, str(form, k)])));
  if (!parsed.success) back(path, 'error', parsed.error.issues[0].message);
  const { price, ...fields } = parsed.data!;
  const checks = Object.fromEntries(flags.map((f) => [f, form.get(f) === 'on'])) as Record<(typeof flags)[number], boolean>;
  if (checks.purchase_permitted && !(checks.identity_verified && checks.documentation_verified && checks.regulatory_verified && checks.promotion_permitted))
    back(path, 'error', 'Purchase can only be permitted after all verifications and public promotion are ticked.');

  const row = {
    ...fields, ...checks,
    featured: form.get('featured') === 'on',
    price_centavos: price && Number(price) > 0 ? Math.round(Number(price) * 100) : null,
  };
  if (row.sale_status === 'approved') {
    const missing = missingRequirements(row);
    if (missing.length) back(path, 'error', `Cannot approve yet. Missing: ${missing.join('; ')}.`);
  }
  const result = id
    ? await db.from('products').update(row).eq('id', id).select('id, gallery').single()
    : await db.from('products').insert(row).select('id, gallery').single();
  if (result.error) back(path, 'error', result.error.code === '23505' ? 'That slug is already used.' : result.error.message);
  const saved = result.data!;
  const target = `/admin/products/${saved.id}`;

  const media: { image_url?: string | null; gallery?: string[] } = {};
  const main = await upload(db, form.get('image'), 'media', saved.id, target);
  if (main) media.image_url = publicUrl(db, main);
  else if (form.get('remove_image') === 'on') media.image_url = null;
  const removed = new Set(form.getAll('remove_gallery').map(String));
  const added: string[] = [];
  for (const file of form.getAll('gallery_files')) {
    const name = await upload(db, file, 'media', saved.id, target);
    if (name) added.push(publicUrl(db, name));
  }
  if (removed.size || added.length) media.gallery = [...(saved.gallery as string[]).filter((u) => !removed.has(u)), ...added];
  if (Object.keys(media).length) await db.from('products').update(media).eq('id', saved.id);
  back(target, 'saved', 'Product saved.');
}

export async function deleteProduct(form: FormData) {
  const db = await requireAdmin();
  const id = uuid(str(form, 'id'));
  if (form.get('confirm') !== 'on') back(`/admin/products/${id}`, 'error', 'Tick the confirmation box to delete.');
  const { error } = await db.from('products').delete().eq('id', id);
  if (error) back(`/admin/products/${id}`, 'error', error.code === '23503' ? 'This product has orders. Set its status to Archived instead.' : error.message);
  back('/admin/products', 'saved', 'Product deleted.');
}

export async function addDocument(form: FormData) {
  const db = await requireAdmin();
  const productId = uuid(str(form, 'product_id'));
  const path = `/admin/products/${productId}`;
  const input = z.object({ kind: z.enum(['guide', 'coa', 'manufacturer', 'other']), title: z.string().min(1).max(120) })
    .safeParse({ kind: str(form, 'kind'), title: str(form, 'title') });
  if (!input.success) back(path, 'error', 'Choose a type and enter a title.');
  const name = await upload(db, form.get('file'), 'documents', productId, path);
  if (!name) back(path, 'error', 'Choose a PDF file.');
  const { error } = await db.from('product_documents').insert({ ...input.data!, product_id: productId, path: name! });
  if (error) back(path, 'error', error.message);
  back(path, 'saved', 'Uploaded. It stays hidden until you mark it reviewed.');
}

export async function updateDocument(form: FormData) {
  const db = await requireAdmin();
  const id = uuid(str(form, 'id'));
  const path = `/admin/products/${uuid(str(form, 'product_id'))}`;
  const intent = str(form, 'intent');
  if (intent === 'delete') {
    const { data } = await db.from('product_documents').delete().eq('id', id).select('path').single();
    if (data) await db.storage.from('documents').remove([data.path]);
    back(path, 'saved', 'Document deleted.');
  }
  await db.from('product_documents').update({ reviewed: intent === 'approve' }).eq('id', id);
  back(path, 'saved', intent === 'approve' ? 'Marked as reviewed and visible.' : 'Hidden from the storefront.');
}

export async function setFulfillment(form: FormData) {
  const db = await requireAdmin();
  const id = uuid(str(form, 'id'));
  const status = z.enum(['pending', 'processing', 'shipped', 'completed', 'cancelled']).parse(str(form, 'fulfillment_status'));
  const before = await db.from('orders').select('fulfillment_status').eq('id', id).maybeSingle();
  const { error } = await db.from('orders').update({ fulfillment_status: status }).eq('id', id);
  if (!error && status !== 'pending' && before.data?.fulfillment_status !== status) await notifyOrder(await orderById(id), status);
  back(`/admin/orders/${id}`, error ? 'error' : 'saved', error?.message ?? 'Order updated.');
}

export async function saveContent(form: FormData) {
  const db = await requireAdmin();
  const current = await db.from('site_content').select('data').eq('id', 'site').maybeSingle();
  const entries = Object.fromEntries(Object.keys(contentSchema.shape).filter((k) => form.has(k)).map((k) => [k, str(form, k).replace(/\r\n/g, '\n')]));
  const pesos = Number(str(form, 'shipping_pesos') || 0);
  if (!Number.isFinite(pesos) || pesos < 0) back('/admin/content', 'error', 'Shipping must be zero or more.');
  const parsed = contentSchema.safeParse({ ...(current.data?.data ?? {}), ...entries, shipping_flat_centavos: Math.round(pesos * 100) });
  if (!parsed.success) back('/admin/content', 'error', 'Some content could not be read.');
  const data = parsed.data!;
  const hero = await upload(db, form.get('hero_file'), 'media', 'site', '/admin/content');
  if (hero) data.hero_image = publicUrl(db, hero);
  else if (form.get('reset_hero') === 'on') data.hero_image = '';
  const { error } = await db.from('site_content').upsert({ id: 'site', data, updated_at: new Date().toISOString() });
  back('/admin/content', error ? 'error' : 'saved', error?.message ?? 'Content saved.');
}
