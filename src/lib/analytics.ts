// Pure calculations behind the admin dashboard and order tracker.
import type { Order } from './types';

export type AdminOrder = Pick<Order, 'id' | 'reference' | 'created_at' | 'customer' | 'total_centavos' | 'payment_status' | 'fulfillment_status' | 'is_test' | 'items'>;
export const ADMIN_ORDER_COLUMNS = '*, items:order_items(*)';
export const ADMIN_ORDER_LIMIT = 1000;

export type Range = '7' | '30' | '90' | 'all';

const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' });
/** YYYY-MM-DD in Philippine time. */
export const manilaDay = (iso: string | number) => dayFormat.format(new Date(iso));

export function filterOrders(orders: AdminOrder[], range: Range, includeTest: boolean, now: string) {
  const from = range === 'all' ? '' : manilaDay(Date.parse(now) - (Number(range) - 1) * 86_400_000);
  return orders.filter((o) => (includeTest || !o.is_test) && manilaDay(o.created_at) >= from);
}

/** Email is optional at checkout, so the mobile number identifies anyone without one. */
const customerKey = (o: AdminOrder) => o.customer.email.toLowerCase() || o.customer.phone;

export function summarize(orders: AdminOrder[]) {
  const paid = orders.filter((o) => o.payment_status === 'paid');
  const revenue = paid.reduce((sum, o) => sum + o.total_centavos, 0);
  return {
    orders: orders.length,
    revenue,
    average: paid.length ? Math.round(revenue / paid.length) : 0,
    customers: new Set(orders.map(customerKey)).size,
  };
}

/** One bucket per day for a fixed range, one per month for "all". Empty periods are kept. */
export function timeline(orders: AdminOrder[], range: Range, now: string) {
  const keys: string[] = [];
  if (range === 'all') {
    const last = manilaDay(now).slice(0, 7);
    let month = orders.reduce((min, o) => (manilaDay(o.created_at).slice(0, 7) < min ? manilaDay(o.created_at).slice(0, 7) : min), last);
    while (month <= last) {
      keys.push(month);
      const [y, m] = month.split('-').map(Number);
      month = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
    }
  } else {
    for (let i = Number(range) - 1; i >= 0; i--) keys.push(manilaDay(Date.parse(now) - i * 86_400_000));
  }
  const buckets = new Map(keys.map((key) => [key, { key, orders: 0, revenue: 0 }]));
  for (const o of orders) {
    const bucket = buckets.get(manilaDay(o.created_at).slice(0, range === 'all' ? 7 : 10));
    if (!bucket) continue;
    bucket.orders += 1;
    if (o.payment_status === 'paid') bucket.revenue += o.total_centavos;
  }
  return [...buckets.values()];
}

/** Units ordered per product, cancelled orders left out. Extra products fold into "Other". */
export function topProducts(orders: AdminOrder[], limit = 8) {
  const units = new Map<string, number>();
  for (const o of orders) {
    if (o.fulfillment_status === 'cancelled') continue;
    for (const i of o.items) units.set(i.name, (units.get(i.name) ?? 0) + i.quantity);
  }
  const sorted = [...units].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  const rest = sorted.slice(limit).reduce((sum, r) => sum + r.value, 0);
  return rest ? [...sorted.slice(0, limit), { label: 'Other', value: rest }] : sorted;
}

export const countBy = <K extends string>(orders: AdminOrder[], keys: readonly K[], pick: (o: AdminOrder) => K) =>
  keys.map((label) => ({ label, value: orders.filter((o) => pick(o) === label).length }));

export const itemsText = (items: { name: string; quantity: number }[]) => items.map((i) => `${i.name} × ${i.quantity}`).join(', ');

/** Money received on real orders that still stand. */
export const totalSales = (orders: AdminOrder[]) =>
  summarize(orders.filter((o) => !o.is_test && o.fulfillment_status !== 'cancelled')).revenue;

/** One row per email address (or mobile number), using the details from that person's latest order. */
export function customers(orders: AdminOrder[]) {
  const byEmail = new Map<string, AdminOrder[]>();
  for (const o of [...orders].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
    const key = customerKey(o);
    byEmail.set(key, [...(byEmail.get(key) ?? []), o]);
  }
  return [...byEmail].map(([key, list]) => {
    const units = new Map<string, number>();
    for (const o of list) {
      if (o.fulfillment_status === 'cancelled') continue;
      for (const i of o.items) units.set(i.name, (units.get(i.name) ?? 0) + i.quantity);
    }
    return {
      key,
      email: list[0].customer.email.toLowerCase(),
      name: list[0].customer.name,
      phone: list[0].customer.phone,
      city: list[0].customer.city,
      orders: list.length,
      paid: summarize(list).revenue,
      lastOrder: list[0].created_at,
      items: [...units].map(([name, quantity]) => ({ name, quantity })),
    };
  });
}

/** CSV with a guard so spreadsheet apps never run a customer's text as a formula. */
export function toCsv(rows: (string | number)[][]) {
  return rows.map((row) => row.map((cell) => {
    let text = String(cell);
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  }).join(',')).join('\r\n');
}
