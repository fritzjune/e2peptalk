import 'server-only';
import { hasSupabase } from './env';
import { serviceClient } from './supabase/admin';
import type { Customer, Order } from './types';
import type { PaymentEvent } from './payments';
import type { Quote } from './quote';

// Without Supabase, sandbox orders live in memory and vanish when the dev server restarts.
const g = globalThis as unknown as { e2Orders?: Map<string, Order> };
const memory = (g.e2Orders ??= new Map<string, Order>());

const keys = ((globalThis as unknown as { e2Keys?: Map<string, string> }).e2Keys ??= new Map<string, string>());

/** The order already saved for this submission, if any. */
export async function orderForRequest(requestId: string): Promise<{ id: string; token: string } | null> {
  if (!hasSupabase) {
    const o = memory.get(keys.get(requestId) ?? '');
    return o ? { id: o.id, token: o.public_token } : null;
  }
  const { data } = await serviceClient().from('orders').select('id, public_token').eq('idempotency_key', requestId).maybeSingle();
  return data ? { id: data.id, token: data.public_token } : null;
}

export async function createOrder(customer: Customer, quote: Quote, userId: string | null, isTest: boolean, requestId: string, method: string) {
  if (!hasSupabase) {
    const existing = await orderForRequest(requestId);
    if (existing) return { ...existing, created: false };
    const id = crypto.randomUUID();
    const order: Order = {
      id, reference: `E2-LOCAL-${id.slice(0, 8).toUpperCase()}`, payment_method: method, public_token: crypto.randomUUID(), user_id: null, customer,
      subtotal_centavos: quote.subtotal, shipping_centavos: quote.shipping, total_centavos: quote.total,
      payment_status: 'unpaid', fulfillment_status: 'pending', is_test: true, created_at: new Date().toISOString(),
      items: quote.items.map((i) => ({ product_id: i.productId, variant_id: i.variantId ?? null, variant_label: i.variantLabel, name: i.name, unit_price_centavos: i.unitPrice, quantity: i.quantity })),
    };
    memory.set(order.id, order);
    keys.set(requestId, order.id);
    return { id: order.id, token: order.public_token, created: true };
  }
  const { data, error } = await serviceClient().rpc('place_order', {
    p_customer: customer,
    p_lines: quote.items.map((i) => ({ productId: i.productId, variantId: i.variantId ?? '', quantity: i.quantity })),
    p_shipping: quote.shipping,
    p_user: userId,
    p_test: isTest,
    p_key: requestId,
    p_method: method,
  });
  if (error) throw new Error(error.message);
  const row = (data as { order_id: string; token: string; created: boolean }[])[0];
  return { id: row.order_id, token: row.token, created: row.created };
}

/** Guests need both the order id and its secret token. */
export async function findOrder(id: string, token: string): Promise<Order | null> {
  const uuid = /^[0-9a-f-]{36}$/i;
  if (!uuid.test(id) || !uuid.test(token)) return null;
  if (!hasSupabase) {
    const o = memory.get(id);
    return o && o.public_token === token ? o : null;
  }
  const { data } = await serviceClient().from('orders').select('*, items:order_items(*)')
    .eq('id', id).eq('public_token', token).maybeSingle();
  return data as Order | null;
}

/** Server-only lookup for notifications. Never expose without the customer's token. */
export async function orderById(id: string): Promise<Order | null> {
  if (!hasSupabase) return memory.get(id) ?? null;
  const { data } = await serviceClient().from('orders').select('*, items:order_items(*)').eq('id', id).maybeSingle();
  return data as Order | null;
}

export async function recordPayment(provider: string, e: PaymentEvent): Promise<string> {
  if (!hasSupabase) {
    const o = memory.get(e.orderId);
    if (!o) return 'unknown_order';
    if (e.status === 'paid' && e.amountCentavos !== o.total_centavos) return 'amount_mismatch';
    if (o.payment_status === 'paid' && e.status !== 'refunded') return 'ignored';
    o.payment_status = e.status;
    return 'applied';
  }
  const { data, error } = await serviceClient().rpc('apply_payment_event', {
    p_provider: provider, p_event: e.eventId, p_order: e.orderId, p_status: e.status, p_amount: e.amountCentavos,
  });
  if (error) throw new Error(error.message);
  return data as string;
}
