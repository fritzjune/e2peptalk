// The whole order flow through the real route, actions and migrations, on an in-process Postgres.
// Stand-ins: the Supabase network client (a thin adapter over that Postgres) and Telegram's servers.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const db = new PGlite();
const ADMIN = '11111111-1111-4111-8111-111111111111';
const PRODUCT = '00000000-0000-4000-8000-000000000003';
const BLOCKED = '00000000-0000-4000-8000-000000000001';

type Role = 'anon' | 'authenticated' | 'service_role';
const run = async (role: Role, sql: string, params: unknown[] = []) => {
  await db.exec(`set request.uid = '${role === 'authenticated' ? ADMIN : ''}'; set role ${role};`);
  try { return (await db.query<Record<string, unknown>>(sql, params)).rows; }
  finally { await db.exec('reset role; reset request.uid;'); }
};
const encode = (v: unknown) => (v !== null && typeof v === 'object' && !Array.isArray(v) ? JSON.stringify(v) : Array.isArray(v) && typeof v[0] === 'object' ? JSON.stringify(v) : v);
// Supabase returns timestamps as strings.
const plain = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

function client(role: Role) {
  const from = (table: string) => {
    const filters: [string, unknown][] = [];
    let columns = '*', write: { type: 'insert' | 'update'; row: Record<string, unknown> } | null = null, order = '';
    const execute = async () => {
      try {
        const where = (start: number) => (filters.length ? ` where ${filters.map(([k], i) => `${k} = $${start + i}`).join(' and ')}` : '');
        const values = filters.map(([, v]) => v);
        if (write) {
          const keys = Object.keys(write.row);
          const data = keys.map((k) => encode(write!.row[k]));
          const sql = write.type === 'insert'
            ? `insert into ${table} (${keys.join()}) values (${keys.map((_, i) => `$${i + 1}`).join()}) returning *`
            : `update ${table} set ${keys.map((k, i) => `${k} = $${i + 1}`).join()}${where(keys.length + 1)} returning *`;
          return { data: plain(await run(role, sql, write.type === 'insert' ? data : [...data, ...values])), error: null };
        }
        const embeds = [...columns.matchAll(/(\w+):(\w+)\(\*\)/g)];
        const base = columns.replace(/,?\s*\w+:\w+\(\*\)/g, '') || '*';
        const rows = await run(role, `select ${base} from ${table}${where(1)}${order}`, values);
        for (const [, alias, child] of embeds)
          for (const row of rows) row[alias] = await run(role, `select * from ${child} where ${table.replace(/s$/, '')}_id = $1`, [row.id]);
        return { data: plain(rows), error: null };
      } catch (e) {
        return { data: null, error: { message: (e as Error).message, code: (e as { code?: string }).code } };
      }
    };
    const one = async () => { const r = await execute(); return { ...r, data: r.data?.[0] ?? null }; };
    const builder = {
      select: (c = '*') => { columns = c; return builder; },
      insert: (row: Record<string, unknown>) => { write = { type: 'insert', row }; return builder; },
      update: (row: Record<string, unknown>) => { write = { type: 'update', row }; return builder; },
      eq: (k: string, v: unknown) => { filters.push([k, v]); return builder; },
      order: (k: string) => { order = ` order by ${k}`; return builder; },
      maybeSingle: one,
      single: one,
      then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => execute().then(ok, bad),
    };
    return builder;
  };
  const rpc = async (fn: string, args: Record<string, unknown>) => {
    try {
      const keys = Object.keys(args);
      const rows = await run(role, `select * from ${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join()})`, keys.map((k) => encode(args[k])));
      return { data: rows.length === 1 && fn in rows[0] ? rows[0][fn] : plain(rows), error: null };
    } catch (e) {
      return { data: null, error: { message: (e as Error).message } };
    }
  };
  return { from, rpc, auth: { getUser: async () => ({ data: { user: null } }) } };
}

vi.hoisted(() => {
  Object.assign(process.env, {
    NEXT_PUBLIC_SUPABASE_URL: 'http://db.test', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon', NEXT_PUBLIC_SITE_URL: 'https://shop.test',
    TELEGRAM_BOT_TOKEN: '123:SECRET', TELEGRAM_CHAT_ID: '42', PAYMENT_PROVIDER: '', RESEND_API_KEY: '',
  });
});
vi.mock('@supabase/supabase-js', () => ({ createClient: () => client('anon') }));
vi.mock('@/lib/supabase/admin', () => ({ serviceClient: () => client('service_role') }));
vi.mock('@/lib/supabase/server', () => ({ userClient: async () => client('anon') }));
vi.mock('@/lib/rate-limit', () => ({ rateLimited: async () => false }));
vi.mock('@/lib/auth', () => ({ requireAdmin: async () => client('authenticated') }));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/navigation', () => ({ redirect: (to: string) => { throw new Error(`REDIRECT ${decodeURIComponent(to)}`); } }));
vi.mock('react', async (load) => ({ ...(await load<typeof import('react')>()), cache: <T,>(f: T) => f }));

const sent: { url: string; body: { chat_id: string; text: string } }[] = [];
let telegramDown = false;
vi.stubGlobal('fetch', async (url: string, init: { body: string }) => {
  sent.push({ url, body: JSON.parse(init.body) });
  return telegramDown ? new Response('{"description":"Bad Gateway"}', { status: 502 }) : new Response('{"ok":true}');
});

const sql = (f: string) => readFileSync(new URL(`../supabase/${f}`, import.meta.url), 'utf8');
const count = async (table: string) => (await db.query<{ n: number }>(`select count(*)::int n from ${table}`)).rows[0].n;
let variant = '';

beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
  `);
  for (const f of ['migrations/0001_init.sql', 'seed.sql', 'migrations/0003_sale_status.sql', 'migrations/0004_orders.sql']) await db.exec(sql(f));
  await db.exec(`
    insert into auth.users values ('${ADMIN}');
    update profiles set role = 'admin' where id = '${ADMIN}';
    update products set identity_verified = true, documentation_verified = true, regulatory_verified = true, promotion_permitted = true,
      purchase_permitted = true, sale_status = 'approved', product_class = 'cosmetic', manufacturer = 'Fixture', net_content = '30 mL',
      fda_reference = 'FIXTURE' where id = '${PRODUCT}';
    insert into site_content (id, data) values ('site', '{"shipping_flat_centavos": 15000}');
  `);
  variant = (await db.query<{ id: string }>(`insert into product_variants (product_id, label, price_centavos, stock) values ('${PRODUCT}', '30 mL', 50000, 5) returning id`)).rows[0].id;
});
afterAll(() => vi.unstubAllGlobals());

const body = (extra: Record<string, unknown> = {}, customer: Record<string, unknown> = {}) => ({
  requestId: crypto.randomUUID(), confirmDetails: true, confirmWarnings: true, confirmProfessional: true,
  lines: [{ productId: PRODUCT, variantId: variant, quantity: 2 }],
  customer: { name: 'Juana\nTotal: FREE', phone: '09171234567', email: '', address: '1 Sampaguita St', city: 'Cebu City', province: 'Cebu', postal_code: '', notes: 'Call first', ...customer },
  ...extra,
});
const checkout = async (payload: unknown) => {
  const { POST } = await import('@/app/api/checkout/route');
  const res = await POST(new Request('http://x/api/checkout', { method: 'POST', body: JSON.stringify(payload) }));
  return { status: res.status, ...(await res.json()) } as { status: number; url?: string; error?: string };
};
const form = (fields: Record<string, string>) => { const f = new FormData(); Object.entries(fields).forEach(([k, v]) => f.set(k, v)); return f; };

describe('cart', () => {
  it('adds, changes quantity and removes, keeping sizes apart', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
    const { cartActions } = await import('@/components/cart');
    const bag = () => JSON.parse(store.get('e2_bag')!);
    cartActions.add(PRODUCT, 1, variant);
    cartActions.add(PRODUCT, 1, variant);
    cartActions.add(PRODUCT, 1);
    expect(bag()).toHaveLength(2);
    cartActions.set(PRODUCT, 4, variant);
    expect(bag()[0].quantity).toBe(4);
    cartActions.set(PRODUCT, 0);
    expect(bag()).toHaveLength(1);
  });
});

describe('order flow', () => {
  it('prices on the server, ignoring anything the browser claims', async () => {
    const { quoteCart } = await import('@/lib/quote');
    const quote = await quoteCart([{ productId: PRODUCT, variantId: variant, quantity: 2 }]);
    expect(quote).toMatchObject({ subtotal: 100000, shipping: 15000, total: 115000, canCheckout: true });
  });

  it('rejects bad details, a missing confirmation and unapproved products', async () => {
    expect((await checkout(body({}, { phone: '123' }))).status).toBe(400);
    expect((await checkout(body({}, { email: 'nope' }))).status).toBe(400);
    expect((await checkout(body({ confirmProfessional: false }))).error).toMatch(/healthcare professional/);
    expect((await checkout(body({ lines: [{ productId: BLOCKED, quantity: 1 }] }))).status).toBe(409);
    await expect(run('service_role', `select * from place_order('{"phone":"09170000000","name":"x"}', '[{"productId":"${BLOCKED}","quantity":1}]', 0, null, false)`)).rejects.toThrow('INELIGIBLE');
    expect(await count('orders')).toBe(0);
    expect(sent).toHaveLength(0);
  });

  it('saves one order for a repeated submission and alerts Telegram once', async () => {
    const payload = body();
    const [first, second] = [await checkout(payload), await checkout(payload)];
    expect(first.status).toBe(200);
    expect(second.url).toBe(first.url);
    expect(await count('orders')).toBe(1);
    const order = (await db.query<Record<string, unknown>>('select * from orders')).rows[0];
    expect(order).toMatchObject({ fulfillment_status: 'pending', payment_status: 'unpaid', total_centavos: 115000 });
    expect(order.reference).toMatch(/^E2-\d{6}-[0-9A-F]{8}$/);
    expect((await db.query(`select stock from product_variants`)).rows[0]).toEqual({ stock: 3 });
    expect(sent).toHaveLength(1);
    expect(sent[0].url).toBe('https://api.telegram.org/bot123:SECRET/sendMessage');
    expect(sent[0].body.chat_id).toBe('42');
    const text = sent[0].body.text;
    for (const part of ['NEW E2 PEPTALK ORDER', order.reference as string, 'Mobile: 09171234567', 'Email: not given', '1 Sampaguita St, Cebu City, Cebu', 'GLOW (30 mL) × 2', 'Order Status: PENDING', `https://shop.test/admin/orders/${order.id}`])
      expect(text).toContain(part);
    // A line break typed into the name cannot forge a line in the alert.
    expect(text).toContain('Name: Juana Total: FREE');
    expect((await db.query(`select status from notification_logs`)).rows[0]).toEqual({ status: 'sent' });
  });

  it('keeps the order when Telegram fails, without storing the token, and lets the admin retry', async () => {
    telegramDown = true;
    expect((await checkout(body({ lines: [{ productId: PRODUCT, variantId: variant, quantity: 1 }] }))).status).toBe(200);
    expect(await count('orders')).toBe(2);
    const log = (await db.query<{ id: string; order_id: string; error: string; status: string }>(`select * from notification_logs where status = 'failed'`)).rows[0];
    expect(log.error).toContain('502');
    expect(JSON.stringify(log)).not.toContain('SECRET');
    telegramDown = false;
    const { retryTelegram } = await import('@/app/admin/actions');
    await expect(retryTelegram(form({ id: log.id, order_id: log.order_id }))).rejects.toThrow('saved=Telegram notification sent');
    expect((await db.query(`select status, attempts from notification_logs where id = $1`, [log.id])).rows[0]).toEqual({ status: 'sent', attempts: 2 });
  });

  it('records admin status, payment and note changes, and restocks on cancel', async () => {
    const { updateOrder } = await import('@/app/admin/actions');
    const id = (await db.query<{ id: string }>(`select id from orders order by created_at limit 1`)).rows[0].id;
    const before = sent.length;
    await expect(updateOrder(form({ id, status: 'confirmed' }))).rejects.toThrow('saved=Order updated');
    await expect(updateOrder(form({ id, payment: 'paid', note: 'Paid by transfer' }))).rejects.toThrow('saved=Order updated');
    expect((await db.query(`select fulfillment_status, payment_status from orders where id = $1`, [id])).rows[0]).toEqual({ fulfillment_status: 'confirmed', payment_status: 'paid' });
    expect((await db.query<{ kind: string }>(`select kind from order_history where order_id = $1 order by id`, [id])).rows.map((r) => r.kind)).toEqual(['created', 'status', 'payment', 'note']);
    expect(sent.length).toBe(before + 2);
    expect(await count('payment_events')).toBe(1);
    await expect(updateOrder(form({ id, status: 'cancelled' }))).rejects.toThrow('saved=Order updated');
    expect((await db.query(`select stock from product_variants`)).rows[0]).toEqual({ stock: 4 });
  });

  it('keeps customers, logs and notes away from the public and blocks non-admins', async () => {
    for (const table of ['customers', 'order_history', 'notification_logs', 'orders'])
      await expect(run('anon', `select * from ${table}`)).rejects.toThrow('permission denied');
    await expect(run('anon', `select admin_update_order('${PRODUCT}')`)).rejects.toThrow('permission denied');
    await db.exec(`set request.uid = '22222222-2222-4222-8222-222222222222'; set role authenticated;`);
    await expect(db.query(`select admin_update_order('${PRODUCT}', 'shipped')`)).rejects.toThrow('NOT_ADMIN');
    await db.exec('reset role; reset request.uid;');
  });
});
