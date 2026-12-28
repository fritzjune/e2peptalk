'use client';
import Link from 'next/link';
import { useState } from 'react';
import { customers, itemsText, manilaDay, toCsv, type AdminOrder } from '@/lib/analytics';
import { formatDate, formatPHP } from '@/lib/format';
import { card } from '@/app/admin/ui';

export type TrackerFilters = { q?: string; payment?: string; fulfillment?: string };

const toggle = (on: boolean) => `min-h-10 rounded-full px-4 text-sm font-semibold ${on ? 'bg-ink text-white' : 'border border-ink/20 bg-white'}`;
const th = 'py-2 pr-4 align-bottom';
const td = 'py-3 pr-4 align-top';

function download(name: string, rows: (string | number)[][]) {
  // The BOM makes Excel read ₱, É and ñ correctly.
  const url = URL.createObjectURL(new Blob(['\ufeff', toCsv(rows)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function Contact({ email, phone }: { email: string; phone: string }) {
  return <>{email && <a className="block underline" href={`mailto:${email}`}>{email}</a>}<a className="block whitespace-nowrap underline" href={`tel:${phone}`}>{phone}</a></>;
}

export function OrderTracker({ orders, initial }: { orders: AdminOrder[]; initial: TrackerFilters }) {
  const [view, setView] = useState<'orders' | 'customers'>('orders');
  const [query, setQuery] = useState(initial.q ?? '');
  const [payment, setPayment] = useState(initial.payment ?? '');
  const [fulfillment, setFulfillment] = useState(initial.fulfillment ?? '');

  const needle = query.trim().toLowerCase();
  const matches = orders.filter((o) =>
    (!payment || o.payment_status === payment) &&
    (!fulfillment || o.fulfillment_status === fulfillment) &&
    (!needle || [o.reference, o.id, o.customer.name, o.customer.email, o.customer.phone, itemsText(o.items)].join(' ').toLowerCase().includes(needle)));
  // Test orders stay out of customer totals.
  const people = customers(matches.filter((o) => !o.is_test));

  const exportCsv = () => {
    const day = manilaDay(new Date().toISOString());
    if (view === 'orders') {
      download(`e2-orders-${day}.csv`, [
        ['Reference', 'Date', 'Name', 'Email', 'Phone', 'Address', 'City', 'Province', 'Postal code', 'Items', 'Total (PHP)', 'Payment', 'Fulfillment', 'Test'],
        ...matches.map((o) => { const c = o.customer; return [o.reference, manilaDay(o.created_at), c.name, c.email, c.phone, c.address, c.city, c.province, c.postal_code, itemsText(o.items), (o.total_centavos / 100).toFixed(2), o.payment_status, o.fulfillment_status, o.is_test ? 'yes' : 'no']; }),
      ]);
    } else {
      download(`e2-customers-${day}.csv`, [
        ['Name', 'Email', 'Phone', 'City', 'Orders', 'Paid (PHP)', 'Last order', 'Items ordered'],
        ...people.map((p) => [p.name, p.email, p.phone, p.city, p.orders, (p.paid / 100).toFixed(2), manilaDay(p.lastOrder), itemsText(p.items)]),
      ]);
    }
  };

  const count = view === 'orders' ? matches.length : people.length;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1">
          <label className="label" htmlFor="order-search">Search name, email, phone or product</label>
          <input id="order-search" type="search" className="field" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <label className="text-sm font-semibold">Payment
          <select className="field mt-1.5" value={payment} onChange={(e) => setPayment(e.target.value)}>
            <option value="">All</option>
            {['unpaid', 'awaiting_verification', 'paid', 'failed', 'refunded'].map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">Fulfillment
          <select className="field mt-1.5" value={fulfillment} onChange={(e) => setFulfillment(e.target.value)}>
            <option value="">All</option>
            {['pending', 'confirmed', 'processing', 'shipped', 'completed', 'cancelled'].map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(['orders', 'customers'] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} className={toggle(view === v)} onClick={() => setView(v)}>{v === 'orders' ? 'By order' : 'By customer'}</button>)}
        <span role="status" className="text-sm text-ink/60">{count} {view === 'orders' ? (count === 1 ? 'order' : 'orders') : (count === 1 ? 'customer' : 'customers')}</span>
        <button type="button" className="btn-line ml-auto" onClick={exportCsv} disabled={count === 0}>Download CSV</button>
      </div>

      <div className={`${card} overflow-x-auto`}>
        {count === 0 ? (
          <p>{orders.length === 0 ? 'No orders yet.' : 'Nothing matches those filters.'}{view === 'customers' && matches.some((o) => o.is_test) && ' Test orders are not counted as customers.'}</p>
        ) : view === 'orders' ? (
          <table className="w-full min-w-[56rem] text-left text-sm">
            <thead><tr className="border-b border-ink/10">{['Order', 'Customer', 'Contact', 'What they ordered', 'Total', 'Payment', 'Order status'].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
            <tbody>
              {matches.map((o) => (
                <tr key={o.id} className="border-b border-ink/5">
                  <td className={td}><Link className="font-semibold underline" href={`/admin/orders/${o.id}`}>{o.reference}</Link>{o.is_test && ' (test)'}<span className="block whitespace-nowrap text-ink/60">{formatDate(o.created_at)}</span></td>
                  <td className={td}>{o.customer.name}<span className="block text-ink/60">{o.customer.city}</span></td>
                  <td className={td}><Contact email={o.customer.email} phone={o.customer.phone} /></td>
                  <td className={td}>{o.items.map((i) => <span key={`${i.product_id}:${i.variant_id}`} className="block">{i.name}{i.variant_label ? ` (${i.variant_label})` : ''} × {i.quantity}</span>)}</td>
                  <td className={`${td} whitespace-nowrap`}>{formatPHP(o.total_centavos)}</td>
                  <td className={`${td} capitalize`}>{o.payment_status.replace(/_/g, ' ')}</td>
                  <td className={`${td} capitalize`}>{o.fulfillment_status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full min-w-[48rem] text-left text-sm">
            <thead><tr className="border-b border-ink/10">{['Customer', 'Contact', 'Orders', 'Paid', 'Last order', 'What they ordered'].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.key} className="border-b border-ink/5">
                  <td className={td}>{p.name}<span className="block text-ink/60">{p.city}</span></td>
                  <td className={td}><Contact email={p.email} phone={p.phone} /></td>
                  <td className={td}>{p.orders}</td>
                  <td className={`${td} whitespace-nowrap`}>{formatPHP(p.paid)}</td>
                  <td className={`${td} whitespace-nowrap`}>{formatDate(p.lastOrder)}</td>
                  <td className={td}>{itemsText(p.items)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
