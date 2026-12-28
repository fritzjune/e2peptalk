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
import { notifyAdmin, retryNotification } from '@/lib/telegram';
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

/** Rows from the size editor. Returns a message when something could not be saved. */
async function saveVariants(db: Db, productId: string, form: FormData) {
  const column = (name: string) => form.getAll(name).map((v) => String(v).trim());
  const [ids, labels, prices, stocks, states] = ['v_id', 'v_label', 'v_price', 'v_stock', 'v_state'].map(column);
  for (const [i, label] of labels.entries()) {
    const id = ids[i] ? uuid(ids[i]) : null;
    if (id && states[i] === 'delete') {
      const { error } = await db.from('product_variants').delete().eq('id', id);
      if (error) return error.code === '23503' ? `Size “${label}” has orders. Set it to Disabled instead.` : error.message;
      continue;
    }
    if (!label) continue;
    const price = Number(prices[i] || 0);
    const stock = Number(stocks[i] || 0);
    if (!Number.isFinite(price) || price < 0 || !Number.isInteger(stock) || stock < 0) return `Size “${label}”: enter a valid price and stock.`;
    const row = { product_id: productId, label: label.slice(0, 60), price_centavos: price ? Math.round(price * 100) : null, stock, active: states[i] !== 'disabled', sort_order: i };
    const { error } = id ? await db.from('product_variants').update(row).eq('id', id) : await db.from('product_variants').insert(row);
    if (error) return error.message;
  }
  return '';
}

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
    ? await db.from('products').update(row).eq('id', id).select('id').single()
    : await db.from('products').insert(row).select('id').single();
  if (result.error) back(path, 'error', result.error.code === '23505' ? 'That slug is already used.' : result.error.message);
  const saved = result.data!;
  const target = `/admin/products/${saved.id}`;

  const problem = await saveVariants(db, saved.id, form);
  if (problem) back(target, 'error', problem);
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

export async function updateOrder(form: FormData) {
  const db = await requireAdmin();
  const id = uuid(str(form, 'id'));
  const path = `/admin/orders/${id}`;
  const input = z.object({
    status: z.enum(['', 'pending', 'confirmed', 'processing', 'shipped', 'completed', 'cancelled']),
    payment: z.enum(['', 'unpaid', 'awaiting_verification', 'paid', 'failed', 'refunded']),
    note: z.string().max(2000),
  }).safeParse({ status: str(form, 'status'), payment: str(form, 'payment'), note: str(form, 'note') });
  if (!input.success) back(path, 'error', 'That update is not valid.');
  const { status, payment, note } = input.data!;
  const { data, error } = await db.rpc('admin_update_order', { p_order: id, p_status: status, p_payment: payment, p_note: note });
  if (error) back(path, 'error', error.message);
  const changed = data as { status: boolean; payment: boolean };
  if (changed.status || changed.payment) {
    const order = await orderById(id);
    if (changed.status) await Promise.all([notifyAdmin(order, 'status'), status !== 'pending' && status !== '' ? notifyOrder(order, status) : null]);
    if (changed.payment && payment !== '') await Promise.all([notifyAdmin(order, 'payment'), notifyOrder(order, payment)]);
  }
  back(path, 'saved', 'Order updated.');
}

export async function retryTelegram(form: FormData) {
  await requireAdmin();
  const path = `/admin/orders/${uuid(str(form, 'order_id'))}`;
  const result = await retryNotification(uuid(str(form, 'id')));
  back(path, result.status === 'sent' ? 'saved' : 'error', result.status === 'sent' ? 'Telegram notification sent.' : `Telegram still not delivered: ${result.error}`);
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
