import 'server-only';
import { siteUrl } from './env';
import { formatPHP } from './format';
import type { Order } from './types';

export type OrderEvent = 'received' | 'awaiting_verification' | 'unpaid' | 'confirmed' | 'paid' | 'failed' | 'refunded' | 'processing' | 'shipped' | 'completed' | 'cancelled';

const headlines: Record<OrderEvent, string> = {
  received: 'We received your order. Payment is not yet confirmed.',
  awaiting_verification: 'We are checking your payment.',
  unpaid: 'Your order is marked as not yet paid.',
  confirmed: 'Your order is confirmed.',
  paid: 'Your payment is confirmed.',
  failed: 'Your payment did not go through.',
  refunded: 'Your order has been refunded.',
  processing: 'We are preparing your order.',
  shipped: 'Your order is on its way.',
  completed: 'Your order is complete.',
  cancelled: 'Your order has been cancelled.',
};

/** Plain text only, so nothing a customer typed can turn into markup. */
export function orderEmail(order: Order, event: OrderEvent) {
  const lines = order.items.map((i) => `${i.name} x ${i.quantity}  ${formatPHP(i.unit_price_centavos * i.quantity)}`);
  return {
    subject: `${order.is_test ? '[TEST] ' : ''}E2 Peptalk order ${order.reference}: ${headlines[event]}`,
    text: [
      headlines[event], '', ...lines,
      `Shipping  ${formatPHP(order.shipping_centavos)}`,
      `Total  ${formatPHP(order.total_centavos)}`, '',
      `View your order: ${siteUrl}/order/${order.id}?t=${order.public_token}`,
    ].join('\n'),
  };
}

/**
 * Emails the customer through Resend. Does nothing until RESEND_API_KEY and ORDER_EMAIL_FROM are set.
 * Never throws: a mail outage must not fail an order or a payment webhook.
 */
export async function notifyOrder(order: Order | null, event: OrderEvent) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.ORDER_EMAIL_FROM;
  if (!order || !order.customer.email || !key || !from) return;
  const shopCopy = event === 'received' || event === 'paid' ? process.env.ORDER_NOTIFY_EMAIL : undefined;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from, to: [order.customer.email], bcc: shopCopy ? [shopCopy] : undefined, ...orderEmail(order, event) }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.error('order email rejected', res.status);
  } catch (e) {
    console.error('order email failed', e instanceof Error ? e.message : 'unknown');
  }
}
