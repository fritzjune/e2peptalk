import LiveRefresh from '@/components/admin/LiveRefresh';
import { OrderTracker, type TrackerFilters } from '@/components/admin/OrderTracker';
import { ADMIN_ORDER_COLUMNS, ADMIN_ORDER_LIMIT, type AdminOrder } from '@/lib/analytics';
import { requireAdmin } from '@/lib/auth';
import { Notice } from '../../ui';

export default async function Orders({ searchParams }: { searchParams: Promise<TrackerFilters> }) {
  const db = await requireAdmin();
  const { data, error } = await db.from('orders').select(ADMIN_ORDER_COLUMNS).order('created_at', { ascending: false }).limit(ADMIN_ORDER_LIMIT);
  const orders = (data ?? []) as AdminOrder[];
  const initial = await searchParams;
  return (
    <>
      <h1 className="mb-6 text-4xl">Orders &amp; customers</h1>
      <LiveRefresh />
      <Notice error={error ? `Could not load orders: ${error.message}` : undefined} />
      {orders.length === ADMIN_ORDER_LIMIT && <p className="mb-4 text-sm">Showing the latest {ADMIN_ORDER_LIMIT} orders only.</p>}
      <OrderTracker key={JSON.stringify(initial)} orders={orders} initial={initial} />
    </>
  );
}
