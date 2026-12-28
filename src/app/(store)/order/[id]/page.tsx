import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatDate, formatPHP } from '@/lib/format';
import { findOrder } from '@/lib/orders';
import ClearBag from './ClearBag';

export const metadata: Metadata = { title: 'Order confirmation', robots: { index: false }, referrer: 'no-referrer' };

// Payment status comes only from the database, which only verified webhooks can change.
const paymentText = {
  unpaid: 'Payment not yet confirmed. This page updates once the payment provider verifies it.',
  paid: 'Payment confirmed.',
  failed: 'Payment failed. No money has been recorded for this order.',
  refunded: 'This order has been refunded.',
};

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const order = await findOrder((await params).id, (await searchParams).t ?? '');
  if (!order) notFound();
  return (
    <div className="wrap max-w-2xl py-16">
      <ClearBag />
      {order.is_test && <p className="mb-6 rounded-2xl border-2 border-dashed border-gold-deep p-4 font-semibold">TEST ORDER — no money has moved.</p>}
      <h1 className="text-4xl sm:text-5xl">Order received ♡</h1>
      <p className="mt-4 break-all text-sm">Order <strong>{order.id}</strong> · {formatDate(order.created_at)}</p>
      <p className="mt-4 rounded-2xl bg-mist p-4" role="status">{paymentText[order.payment_status]}</p>
      <ul className="mt-6 divide-y divide-ink/10">
        {order.items.map((i) => <li key={i.product_id} className="flex justify-between py-3"><span>{i.name} × {i.quantity}</span><span>{formatPHP(i.unit_price_centavos * i.quantity)}</span></li>)}
      </ul>
      <p className="flex justify-between border-t border-ink/10 py-3"><span>Shipping</span><span>{order.shipping_centavos ? formatPHP(order.shipping_centavos) : 'To be confirmed'}</span></p>
      <p className="flex justify-between border-t border-ink/10 py-3 text-lg font-bold"><span>Total</span><span>{formatPHP(order.total_centavos)}</span></p>
      <p className="mt-2 text-sm text-ink/70">Save this page’s link to check your order later.</p>
      <Link href="/shop" className="btn-dark mt-8">Back to shop</Link>
    </div>
  );
}
