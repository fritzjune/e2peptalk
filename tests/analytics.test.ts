import { describe, expect, it } from 'vitest';
import { customers, filterOrders, summarize, timeline, toCsv, topProducts, type AdminOrder } from '@/lib/analytics';

const now = '2026-12-24T04:00:00Z';
const order = (id: string, created_at: string, email: string, extra: Partial<AdminOrder> = {}): AdminOrder => ({
  id,
  reference: id,
  created_at,
  customer: { name: 'Sample Person', email, phone: '09170000000', address: '1 Test St', city: 'Testville', province: 'Test', postal_code: '1000' },
  total_centavos: 10_000,
  payment_status: 'unpaid',
  fulfillment_status: 'pending',
  is_test: false,
  items: [{ product_id: 'p', name: 'SAMPLE A', quantity: 2, unit_price_centavos: 5_000 }],
  ...extra,
});

describe('admin analytics', () => {
  const orders = [
    // 1 a.m. on Dec 24 in Manila, still Dec 23 in UTC.
    order('a', '2026-12-23T17:00:00Z', 'one@example.com', { payment_status: 'paid' }),
    order('b', '2026-12-20T04:00:00Z', 'ONE@example.com', { fulfillment_status: 'cancelled' }),
    order('c', '2026-10-01T04:00:00Z', 'two@example.com'),
    order('d', '2026-12-22T04:00:00Z', 'test@example.com', { is_test: true, payment_status: 'paid' }),
  ];

  it('filters by range and hides test orders', () => {
    expect(filterOrders(orders, '7', false, now).map((o) => o.id)).toEqual(['a', 'b']);
    expect(filterOrders(orders, 'all', true, now)).toHaveLength(4);
  });

  it('counts revenue from paid orders only and one customer per email', () => {
    expect(summarize(filterOrders(orders, '7', false, now))).toEqual({ orders: 2, revenue: 10_000, average: 10_000, customers: 1 });
  });

  it('buckets by Philippine date and keeps empty periods', () => {
    const days = timeline(filterOrders(orders, '7', false, now), '7', now);
    expect(days).toHaveLength(7);
    expect(days.at(-1)).toEqual({ key: '2026-12-24', orders: 1, revenue: 10_000 });
    expect(timeline(orders, 'all', now).map((b) => b.key)).toEqual(['2026-10', '2026-11', '2026-12']);
  });

  it('leaves cancelled orders out of product totals', () => {
    expect(topProducts(orders.slice(0, 2))).toEqual([{ label: 'SAMPLE A', value: 2 }]);
    expect(customers(orders.slice(0, 2))[0]).toMatchObject({ email: 'one@example.com', orders: 2, paid: 10_000, items: [{ name: 'SAMPLE A', quantity: 2 }] });
  });

  it('neutralises spreadsheet formulas in exports', () => {
    expect(toCsv([['=HYPERLINK("x")', 'a "b"']])).toBe(`"'=HYPERLINK(""x"")","a ""b"""`);
  });
});
