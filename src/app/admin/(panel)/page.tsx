import Link from 'next/link';
import { DashboardCharts } from '@/components/admin/DashboardCharts';
import LiveRefresh from '@/components/admin/LiveRefresh';
import { ADMIN_ORDER_COLUMNS, ADMIN_ORDER_LIMIT, totalSales, type AdminOrder } from '@/lib/analytics';
import { requireAdmin } from '@/lib/auth';
import { activeVariants } from '@/lib/eligibility';
import { formatDate, formatPHP } from '@/lib/format';
import type { Product } from '@/lib/types';
import { card, Notice } from '../ui';

export default async function Dashboard() {
  const db = await requireAdmin();
  const [orderRes, withSizes] = await Promise.all([
    db.from('orders').select(ADMIN_ORDER_COLUMNS).order('created_at', { ascending: false }).limit(ADMIN_ORDER_LIMIT),
    db.from('products').select('*, variants:product_variants(*)').neq('status', 'archived').order('stock'),
  ]);
  // Before migration 0004 there is no sizes table.
  const productRes = withSizes.error ? await db.from('products').select('*').neq('status', 'archived').order('stock') : withSizes;
  const orders = (orderRes.data ?? []) as AdminOrder[];
  // A product with sizes is stocked per size.
  const products = ((productRes.data ?? []) as (Product & { updated_at: string })[]).map((p) => {
    const sizes = activeVariants(p);
    return sizes.length ? { ...p, stock: sizes.reduce((sum, v) => sum + v.stock, 0) } : p;
  });
  const activity = [
    ...orders.slice(0, 8).map((o) => ({ at: o.created_at, href: `/admin/orders/${o.id}`, text: `${o.is_test ? 'Test order' : 'Order'} · ${o.customer.name} · ${formatPHP(o.total_centavos)}` })),
    ...products.map((p) => ({ at: p.updated_at, href: `/admin/products/${p.id}`, text: `${p.display_name} updated` })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);

  return (
    <>
      <h1 className="mb-6 text-4xl">Overview</h1>
      <LiveRefresh />
      <Notice error={orderRes.error ? `Could not load orders: ${orderRes.error.message}` : undefined} />
      {orders.length === ADMIN_ORDER_LIMIT && <p className="mb-4 text-sm">Charts cover the latest {ADMIN_ORDER_LIMIT} orders only.</p>}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[['Total orders', 'all'], ['Pending', 'pending'], ['Confirmed', 'confirmed'], ['Processing', 'processing'], ['Shipped', 'shipped'], ['Completed', 'completed'], ['Cancelled', 'cancelled']].map(([label, status]) => (
          <Link key={status} href={status === 'all' ? '/admin/orders' : `/admin/orders?fulfillment=${status}`} className={card}>
            <p className="text-sm text-ink/60">{label}</p>
            <p className="text-3xl font-bold">{orders.filter((o) => !o.is_test && (status === 'all' || o.fulfillment_status === status)).length}</p>
          </Link>
        ))}
        <div className={card}><p className="text-sm text-ink/60">Total sales (paid, not cancelled)</p><p className="text-2xl font-bold">{formatPHP(totalSales(orders))}</p></div>
      </div>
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
