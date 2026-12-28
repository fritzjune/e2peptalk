import { notFound } from 'next/navigation';
import LiveRefresh from '@/components/admin/LiveRefresh';
import { requireAdmin } from '@/lib/auth';
import { formatPHP } from '@/lib/format';
import type { Order } from '@/lib/types';
import { retryTelegram, updateOrder } from '../../../actions';
import { card, Notice, type Flash } from '../../../ui';

const actions = [['confirmed', 'Confirm order'], ['processing', 'Mark as processing'], ['shipped', 'Mark as shipped'], ['completed', 'Mark as completed']] as const;
const payments = ['unpaid', 'awaiting_verification', 'paid', 'failed', 'refunded'];
const words = (s: string) => s.replace(/_/g, ' ');
const when = (iso: string) => new Date(iso).toLocaleString('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' });

interface History { id: number; kind: string; old_value: string; new_value: string; note: string; created_at: string }
interface Log { id: string; event: string; status: string; error: string; attempts: number; created_at: string }

export default async function OrderDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Flash }) {
  const db = await requireAdmin();
  const { id } = await params;
  const [orderRes, historyRes, logRes] = await Promise.all([
    db.from('orders').select('*, items:order_items(*)').eq('id', id).maybeSingle(),
    db.from('order_history').select('*').eq('order_id', id).order('id'),
    db.from('notification_logs').select('id, event, status, error, attempts, created_at').eq('order_id', id).order('created_at'),
  ]);
  if (!orderRes.data) notFound();
  const order = orderRes.data as Order;
  const history = (historyRes.data ?? []) as History[];
  const logs = (logRes.data ?? []) as Log[];
  const c = order.customer;
  return (
    <>
      <h1 className="mb-1 break-all text-3xl">Order {order.reference}{order.is_test && ' (TEST)'}</h1>
      <p className="text-sm text-ink/60">{when(order.created_at)}</p>
      <LiveRefresh />
      <Notice {...await searchParams} />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className={card}>
          <h2 className="mb-2 text-2xl">Customer</h2>
          <p>{c.name}<br /><a className="underline" href={`tel:${c.phone}`}>{c.phone}</a><br />{c.email ? <a className="underline" href={`mailto:${c.email}`}>{c.email}</a> : 'No email given'}</p>
          <h3 className="mt-3">Delivery address</h3>
          <p>{[c.address, c.city, c.province, c.postal_code].filter(Boolean).join(', ')}</p>
          {c.notes && <><h3 className="mt-3">Customer notes</h3><p className="whitespace-pre-line">{c.notes}</p></>}
        </section>

        <section className={card}>
          <h2 className="mb-2 text-2xl">Status</h2>
          <p>Order: <strong className="capitalize">{order.fulfillment_status}</strong><br />Payment: <strong className="capitalize">{words(order.payment_status)}</strong></p>
          <form action={updateOrder} className="mt-3 flex flex-wrap gap-2">
            <input type="hidden" name="id" value={order.id} />
            {actions.map(([value, label]) => <button key={value} name="status" value={value} className="btn-line !px-4" disabled={order.fulfillment_status === value}>{label}</button>)}
            <button name="status" value="cancelled" className="btn !px-4 border border-red-300 text-red-700" disabled={order.fulfillment_status === 'cancelled'}>Cancel order</button>
          </form>
          <form action={updateOrder} className="mt-4 flex gap-2">
            <input type="hidden" name="id" value={order.id} />
            <select key={order.payment_status} name="payment" defaultValue={order.payment_status} className="field" aria-label="Payment status">
              {payments.map((s) => <option key={s} value={s}>{words(s)}</option>)}
            </select>
            <button className="btn-dark !px-4">Save payment</button>
          </form>
          <p className="mt-2 text-xs text-ink/60">Mark as paid only after you have confirmed the money arrived. Cancelling returns items to stock; it does not refund.</p>
        </section>

        <section className={`${card} lg:col-span-2`}>
          <h2 className="mb-2 text-2xl">Items</h2>
          <ul className="divide-y divide-ink/10">{order.items.map((i) => <li key={`${i.product_id}:${i.variant_id}`} className="flex justify-between gap-3 py-2"><span>{i.name}{i.variant_label ? ` (${i.variant_label})` : ''} × {i.quantity} at {formatPHP(i.unit_price_centavos)}</span><span>{formatPHP(i.unit_price_centavos * i.quantity)}</span></li>)}</ul>
          <p className="mt-3 text-right text-sm">Subtotal {formatPHP(order.subtotal_centavos)} · Delivery {formatPHP(order.shipping_centavos)}</p>
          <p className="text-right font-bold">Total {formatPHP(order.total_centavos)}</p>
        </section>

        <section className={card}>
          <h2 className="mb-2 text-2xl">Internal notes and history</h2>
          <form action={updateOrder} className="mb-4 space-y-2">
            <input type="hidden" name="id" value={order.id} />
            <textarea name="note" rows={3} maxLength={2000} required className="field" aria-label="Internal note" placeholder="Only admins can see this" />
            <button className="btn-line">Add note</button>
          </form>
          <ul className="space-y-2 text-sm">{history.map((h) => <li key={h.id}><span className="text-ink/60">{when(h.created_at)}</span> · {h.kind === 'note' ? <span className="whitespace-pre-line">Note: {h.note}</span> : h.kind === 'created' ? 'Order placed' : `${h.kind === 'status' ? 'Order' : 'Payment'}: ${words(h.old_value)} → ${words(h.new_value)}`}</li>)}</ul>
        </section>

        <section className={card}>
          <h2 className="mb-2 text-2xl">Telegram notifications</h2>
          {logs.length === 0 && <p className="text-sm">None recorded.</p>}
          <ul className="space-y-3 text-sm">
            {logs.map((l) => (
              <li key={l.id}>
                <p><strong className={l.status === 'sent' ? '' : 'text-red-700'}>{words(l.status)}</strong> · {words(l.event)} · {when(l.created_at)} · attempts {l.attempts}</p>
                {l.error && <p className="text-ink/60">{l.error}</p>}
                {l.status !== 'sent' && (
                  <form action={retryTelegram}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="order_id" value={order.id} /><button className="btn-line mt-1">Retry</button></form>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
