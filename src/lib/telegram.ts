import 'server-only';
import { hasSupabase, siteUrl } from './env';
import { formatPHP } from './format';
import { serviceClient } from './supabase/admin';
import type { Order } from './types';

export type AlertKind = 'new_order' | 'payment' | 'status';
export type Delivery = { status: 'sent' | 'failed' | 'not_configured'; error: string };

const LIMIT = 4096;
/** One line of customer text: no control characters or line breaks, so nobody can forge lines in the alert. */
const clean = (s: string | undefined) => (s ?? '').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim();
const title: Record<AlertKind, string> = { new_order: 'NEW E2 PEPTALK ORDER', payment: 'E2 PEPTALK PAYMENT UPDATE', status: 'E2 PEPTALK ORDER UPDATE' };
const words = (s: string) => s.replace(/_/g, ' ').toUpperCase();

export function orderMessage(order: Order, kind: AlertKind): string {
  const c = order.customer;
  const tail = `\n\nOrder Status: ${words(order.fulfillment_status)}\nPayment Status: ${words(order.payment_status)}\n\nAdmin Dashboard: ${siteUrl}/admin/orders/${order.id}`;
  const head = [
    `${order.is_test ? '[TEST] ' : ''}${title[kind]}`, '',
    `Order Reference: ${order.reference}`,
    `Date: ${new Date(order.created_at).toLocaleString('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' })}`,
  ];
  const body = kind !== 'new_order' ? [`Customer: ${clean(c.name)}`, `Total: ${formatPHP(order.total_centavos)}`] : [
    '', 'CUSTOMER DETAILS',
    `Name: ${clean(c.name)}`, `Mobile: ${clean(c.phone)}`, `Email: ${clean(c.email) || 'not given'}`,
    '', 'DELIVERY ADDRESS',
    [c.address, c.city, c.province, c.postal_code].map(clean).filter(Boolean).join(', '),
    ...(clean(c.notes) ? ['', 'ORDER NOTES', clean(c.notes)] : []),
    '', 'ORDER DETAILS',
    ...order.items.map((i) => `${clean(i.name)}${i.variant_label ? ` (${clean(i.variant_label)})` : ''} × ${i.quantity}`),
    '', `Subtotal: ${formatPHP(order.subtotal_centavos)}`, `Delivery Fee: ${formatPHP(order.shipping_centavos)}`, `Total: ${formatPHP(order.total_centavos)}`,
  ];
  // The status and admin link always survive Telegram's length limit.
  return [...head, ...body].join('\n').slice(0, LIMIT - tail.length) + tail;
}

/** Sends plain text (no parse mode, so nothing is interpreted as markup). Never throws, never logs the token. */
export async function sendTelegram(text: string): Promise<Delivery> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return { status: 'not_configured', error: 'TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are not set.' };
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text, link_preview_options: { is_disabled: true } }),
      signal: AbortSignal.timeout(6000),
    });
    if (res.ok) return { status: 'sent', error: '' };
    const body = (await res.json().catch(() => null)) as { description?: string } | null;
    return { status: 'failed', error: `Telegram answered ${res.status}: ${body?.description ?? 'no detail'}`.slice(0, 300) };
  } catch (e) {
    // The error message can contain the request URL, which holds the token. Keep only its type.
    return { status: 'failed', error: `Could not reach Telegram (${e instanceof Error ? e.name : 'unknown'}).` };
  }
}

/** Records the alert first, then sends it, so a failure stays visible and can be retried. Never throws. */
export async function notifyAdmin(order: Order | null, kind: AlertKind) {
  if (!order) return;
  try {
    const message = orderMessage(order, kind);
    if (!hasSupabase) { await sendTelegram(message); return; }
    const db = serviceClient();
    const { data, error } = await db.from('notification_logs').insert({ order_id: order.id, event: kind, message, status: 'sending' }).select('id').single();
    if (error) console.error('could not record notification', error.code);
    const result = await sendTelegram(message);
    if (result.status !== 'sent') console.error('telegram alert not delivered', result.status);
    if (data) await db.from('notification_logs').update({ ...result, attempts: 1, updated_at: new Date().toISOString() }).eq('id', data.id);
  } catch (e) {
    console.error('notification failed', e instanceof Error ? e.name : 'unknown');
  }
}

/** Call only after requireAdmin(). */
export async function retryNotification(logId: string): Promise<Delivery> {
  const db = serviceClient();
  const { data } = await db.from('notification_logs').select('message, status, attempts').eq('id', logId).maybeSingle();
  if (!data) return { status: 'failed', error: 'Notification not found.' };
  if (data.status === 'sent') return { status: 'sent', error: '' };
  const result = await sendTelegram(data.message);
  await db.from('notification_logs').update({ ...result, attempts: data.attempts + 1, updated_at: new Date().toISOString() }).eq('id', logId);
  return result;
}
