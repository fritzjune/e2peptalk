import Link from 'next/link';
import { DashboardCharts } from '@/components/admin/DashboardCharts';
import { ADMIN_ORDER_COLUMNS, ADMIN_ORDER_LIMIT, type AdminOrder } from '@/lib/analytics';
import { requireAdmin } from '@/lib/auth';
import { formatDate, formatPHP } from '@/lib/format';
import type { Product } from '@/lib/types';
import { card, Notice } from '../ui';

export default async function Dashboard() {
  const db = await requireAdmin();
  const [orderRes, productRes] = await Promise.all([
    db.from('orders').select(ADMIN_ORDER_COLUMNS).order('created_at', { ascending: false }).limit(ADMIN_ORDER_LIMIT),
    db.from('products').select('id, display_name, stock, status, updated_at').neq('status', 'archived').order('stock'),
  ]);
  const orders = (orderRes.data ?? []) as AdminOrder[];
  const products = (productRes.data ?? []) as (Product & { updated_at: string })[];
  const activity = [
    ...orders.slice(0, 8).map((o) => ({ at: o.created_at, href: `/admin/orders/${o.id}`, text: `${o.is_test ? 'Test order' : 'Order'} · ${o.customer.name} · ${formatPHP(o.total_centavos)}` })),
    ...products.map((p) => ({ at: p.updated_at, href: `/admin/products/${p.id}`, text: `${p.display_name} updated` })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);

  return (
    <>
      <h1 className="mb-6 text-4xl">Overview</h1>
      <Notice error={orderRes.error ? `Could not load orders: ${orderRes.error.message}` : undefined} />
      {orders.length === ADMIN_ORDER_LIMIT && <p className="mb-4 text-sm">Charts cover the latest {ADMIN_ORDER_LIMIT} orders only.</p>}
      <DashboardCharts orders={orders} now={new Date().toISOString()} />
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className={card}>
          <h2 className="mb-3 text-2xl">Stock overview</h2>
          <ul className="divide-y divide-ink/10">{products.map((p) => <li key={p.id} className="flex justify-between py-2"><Link className="underline" href={`/admin/products/${p.id}`}>{p.display_name}</Link><span className={p.stock <= 5 ? 'font-bold text-red-700' : ''}>{p.stock}{p.stock <= 5 && ' · low'}</span></li>)}</ul>
        </section>
        <section className={card}>
          <h2 className="mb-3 text-2xl">Recent activity</h2>
          <ul className="divide-y divide-ink/10">{activity.map((a) => <li key={a.href + a.at} className="flex justify-between gap-3 py-2"><Link className="underline" href={a.href}>{a.text}</Link><span className="shrink-0 text-sm text-ink/60">{formatDate(a.at)}</span></li>)}</ul>
        </section>
      </div>
    </>
  );
}
