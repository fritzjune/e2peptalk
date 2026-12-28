import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getContent } from '@/lib/data';
import { formatDate, formatPHP } from '@/lib/format';
import { findOrder } from '@/lib/orders';
import ClearBag from './ClearBag';

export const metadata: Metadata = { title: 'Order confirmation', robots: { index: false }, referrer: 'no-referrer' };

// Payment status comes only from the database, which only verified webhooks can change.
const paymentText = {
  unpaid: 'Not yet paid.',
  awaiting_verification: 'We are checking your payment.',
  paid: 'Payment confirmed.',
  failed: 'Payment failed. No money has been recorded for this order.',
  refunded: 'This order has been refunded.',
};

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const order = await findOrder((await params).id, (await searchParams).t ?? '');
  if (!order) notFound();
  const content = await getContent();
  const c = order.customer;
  return (
    <div className="wrap max-w-2xl py-16">
      <ClearBag />
      {order.is_test && <p className="mb-6 rounded-2xl border-2 border-dashed border-gold-deep p-4 font-semibold">TEST ORDER — no money has moved.</p>}
      <h1 className="text-4xl sm:text-5xl">Order received ♡</h1>
      <p className="mt-4 text-sm">Your order reference</p>
      <p className="break-all font-display text-2xl font-black sm:text-3xl">{order.reference}</p>
      <p className="mt-1 text-sm text-ink/70">{formatDate(order.created_at)} · Status: <strong className="capitalize">{order.fulfillment_status}</strong></p>
      <p className="mt-4 rounded-2xl bg-mist p-4" role="status">{paymentText[order.payment_status]}</p>
      {order.payment_method === 'manual' && order.payment_status === 'unpaid' && order.fulfillment_status !== 'cancelled' && (
        <div className="mt-4 rounded-2xl border border-gold p-4">
          <h2 className="text-xl">How payment works</h2>
          <p className="mt-1 whitespace-pre-line text-sm">{content.payment_instructions}</p>
        </div>
      )}
      <ul className="mt-6 divide-y divide-ink/10">
        {order.items.map((i) => <li key={`${i.product_id}:${i.variant_id ?? ''}`} className="flex justify-between gap-3 py-3"><span>{i.name}{i.variant_label ? ` (${i.variant_label})` : ''} × {i.quantity}</span><span>{formatPHP(i.unit_price_centavos * i.quantity)}</span></li>)}
      </ul>
      <p className="flex justify-between border-t border-ink/10 py-3"><span>Shipping</span><span>{order.shipping_centavos ? formatPHP(order.shipping_centavos) : 'To be confirmed'}</span></p>
      <p className="flex justify-between border-t border-ink/10 py-3 text-lg font-bold"><span>Total</span><span>{formatPHP(order.total_centavos)}</span></p>
      <div className="mt-4 rounded-2xl bg-mist p-4 text-sm">
        <p className="font-semibold">Delivering to</p>
        <p>{c.name} · {c.phone}<br />{[c.address, c.city, c.province, c.postal_code].filter(Boolean).join(', ')}</p>
        {c.notes && <p className="mt-1">Note: {c.notes}</p>}
      </div>
      <p className="mt-2 text-sm text-ink/70">Save this page’s link to check your order later.</p>
      <Link href="/shop" className="btn-dark mt-8">Back to shop</Link>
    </div>
  );
}
