import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { formatDate, formatPHP } from '@/lib/format';
import type { Order } from '@/lib/types';
import { setFulfillment } from '../../../actions';
import { card, Notice, type Flash } from '../../../ui';

export default async function OrderDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Flash }) {
  const db = await requireAdmin();
  const { id } = await params;
  const { data } = await db.from('orders').select('*, items:order_items(*)').eq('id', id).maybeSingle();
  if (!data) notFound();
  const order = data as Order;
  const events = (await db.from('payment_events').select('*').eq('order_id', id).order('received_at')).data ?? [];
  const c = order.customer;
  return (
    <>
      <h1 className="mb-2 text-3xl">Order {order.id.slice(0, 8)}{order.is_test && ' (TEST)'}</h1>
      <p className="mb-6 text-sm text-ink/60">{formatDate(order.created_at)}</p>
      <Notice {...await searchParams} />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className={card}>
          <h2 className="mb-2 text-2xl">Customer</h2>
          <p>{c.name}<br />{c.email}<br />{c.phone}<br />{c.address}, {c.city}, {c.province} {c.postal_code}</p>
        </section>
        <section className={card}>
          <h2 className="mb-2 text-2xl">Status</h2>
          <p className="mb-3">Payment: <strong className="capitalize">{order.payment_status}</strong> <span className="text-sm text-ink/60">(set only by verified provider events)</span></p>
          <form action={setFulfillment} className="flex gap-3">
            <input type="hidden" name="id" value={order.id} />
            <select name="fulfillment_status" defaultValue={order.fulfillment_status} className="field" aria-label="Fulfillment status">
              {['pending', 'processing', 'shipped', 'completed', 'cancelled'].map((s) => <option key={s}>{s}</option>)}
            </select>
            <button className="btn-dark">Update</button>
          </form>
          <p className="mt-2 text-xs text-ink/60">Cancelling returns the items to stock. It does not refund; do that with your payment provider.</p>
          <ul className="mt-4 text-sm">{events.map((e) => <li key={e.event_id}>{formatDate(e.received_at)} · {e.provider} · {e.status} · {formatPHP(e.amount_centavos)}</li>)}</ul>
        </section>
        <section className={`${card} lg:col-span-2`}>
          <h2 className="mb-2 text-2xl">Items</h2>
          <ul className="divide-y divide-ink/10">{order.items.map((i) => <li key={i.product_id} className="flex justify-between py-2"><span>{i.name} × {i.quantity}</span><span>{formatPHP(i.unit_price_centavos * i.quantity)}</span></li>)}</ul>
          <p className="mt-3 text-right font-bold">Total incl. shipping: {formatPHP(order.total_centavos)}</p>
        </section>
      </div>
    </>
  );
}
