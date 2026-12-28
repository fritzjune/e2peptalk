import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';

// Runs the real migration in an in-process Postgres, with the Supabase bits stubbed.
const db = new PGlite();
const sql = (f: string) => readFileSync(new URL(`../supabase/${f}`, import.meta.url), 'utf8');
const ADMIN = '11111111-1111-4111-8111-111111111111';
const BUYER = '22222222-2222-4222-8222-222222222222';
const P1 = '00000000-0000-4000-8000-000000000001';
const customer = JSON.stringify({ name: 'Test', phone: '09170000000' });

const order = (qty: number, shipping = 500) =>
  db.query<{ order_id: string }>(`select * from place_order($1, $2, $3, null, true)`, [
    customer, JSON.stringify([{ productId: P1, quantity: qty }]), shipping,
  ]);

async function as<T>(role: 'anon' | 'authenticated' | 'service_role', uid: string, fn: () => Promise<T>) {
  await db.exec(`set request.uid = '${uid}'; set role ${role};`);
  try { return await fn(); } finally { await db.exec('reset role; reset request.uid;'); }
}

beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
  `);
  await db.exec(sql('migrations/0001_init.sql'));
  await db.exec(sql('seed.sql'));
  await db.exec(sql('migrations/0003_sale_status.sql'));
  await db.exec(sql('migrations/0004_orders.sql'));
  await db.exec(`insert into auth.users values ('${ADMIN}'), ('${BUYER}');
    update profiles set role = 'admin' where id = '${ADMIN}';`);
});

describe('database rules', () => {
  it('seeds 12 products, none purchasable or publicly visible', async () => {
    const all = await db.query<{ n: number }>(`select count(*)::int n from products where not purchase_permitted`);
    expect(all.rows[0].n).toBe(12);
    const seen = await as('anon', '', () => db.query(`select * from products`));
    expect(seen.rows).toHaveLength(0);
  });

  it('refuses to order an ineligible product', async () => {
    await expect(order(1)).rejects.toThrow('INELIGIBLE');
  });

  it('cannot permit purchase while verification is missing', async () => {
    await expect(db.exec(`update products set purchase_permitted = true where id = '${P1}'`))
      .rejects.toThrow('purchase_requires_verification');
  });

  it('hides order creation from the public API roles', async () => {
    await expect(as('anon', '', () => order(1))).rejects.toThrow('permission denied');
    await expect(as('authenticated', ADMIN, () => order(1))).rejects.toThrow('permission denied');
  });

  it('never approves a product without evidence or in a restricted category', async () => {
    const approve = (cls: string, fda: string) => db.exec(`update products set identity_verified = true,
      documentation_verified = true, regulatory_verified = true, promotion_permitted = true,
      manufacturer = 'M', net_content = '30 mL', product_class = '${cls}', fda_reference = '${fda}',
      sale_status = 'approved' where id = '${P1}'`);
    for (const [cls, fda] of [['injectable', 'X'], ['prescription', 'X'], ['research', 'X'], ['cosmetic', ' ']])
      await expect(approve(cls, fda)).rejects.toThrow('approval_requires_evidence');
    await expect(order(1)).rejects.toThrow('INELIGIBLE');
  });

  it('prices from the database, limits stock and verifies payments', async () => {
    await db.exec(`update products set identity_verified = true, documentation_verified = true,
      regulatory_verified = true, promotion_permitted = true, purchase_permitted = true,
      sale_status = 'approved', product_class = 'cosmetic', manufacturer = 'M', net_content = '30 mL', fda_reference = 'TEST',
      price_centavos = 1000, stock = 3 where id = '${P1}'`);
    await expect(order(4)).rejects.toThrow('STOCK');
    const id = (await order(2)).rows[0].order_id;
    const row = await db.query(`select total_centavos, payment_status from orders where id = $1`, [id]);
    expect(row.rows[0]).toEqual({ total_centavos: 2500, payment_status: 'unpaid' });

    const pay = async (event: string, status: string, amount: number) =>
      (await db.query<{ r: string }>(`select apply_payment_event('sandbox', $1, $2, $3, $4) r`, [event, id, status, amount])).rows[0].r;
    expect(await pay('e1', 'paid', 1)).toBe('amount_mismatch');
    expect(await pay('e2', 'paid', 2500)).toBe('applied');
    expect(await pay('e2', 'paid', 2500)).toBe('duplicate');
    expect(await pay('e3', 'failed', 2500)).toBe('ignored');
  });

  it('returns stock when an order is cancelled', async () => {
    const stock = async () => (await db.query<{ stock: number }>(`select stock from products where id = '${P1}'`)).rows[0].stock;
    const before = await stock();
    const { rows } = await db.query<{ id: string }>(`select id from orders limit 1`);
    await as('authenticated', ADMIN, () => db.query(`select admin_update_order($1, 'cancelled')`, [rows[0].id]));
    expect(await stock()).toBe(before + 2);
  });

  it('works without automatic API grants', async () => {
    await as('service_role', '', () => db.query(`select * from orders`));
    const open = await as('anon', '', () => db.query(`select * from products`));
    expect(open.rows).toHaveLength(1);
    await expect(as('anon', '', () => db.query(`select * from orders`))).rejects.toThrow('permission denied');
  });

  it('keeps orders private and payment status read-only', async () => {
    const other = await as('authenticated', BUYER, () => db.query(`select * from orders`));
    expect(other.rows).toHaveLength(0);
    await expect(as('authenticated', ADMIN, () => db.exec(`update orders set payment_status = 'refunded'`)))
      .rejects.toThrow('permission denied');
    await expect(as('authenticated', ADMIN, () => db.exec(`update orders set fulfillment_status = 'processing'`)))
      .rejects.toThrow('permission denied');
  });
});
