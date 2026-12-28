import { notifyOrder } from '@/lib/notify';
import { orderById, recordPayment } from '@/lib/orders';
import { notifyAdmin } from '@/lib/telegram';
import { activeProvider } from '@/lib/payments';

export async function POST(request: Request, ctx: { params: Promise<{ provider: string }> }) {
  const { provider: id } = await ctx.params;
  const provider = activeProvider();
  if (!provider || provider.id !== id) return Response.json({ error: 'Not found' }, { status: 404 });
  const raw = await request.text();
  if (raw.length > 100_000) return Response.json({ error: 'Too large' }, { status: 413 });
  const event = provider.parseWebhook(raw, request.headers);
  if (!event) return Response.json({ error: 'Invalid signature or payload' }, { status: 401 });
  try {
    const result = await recordPayment(provider.id, event);
    // Only a newly applied event sends mail, so provider retries do not repeat it.
    if (result === 'applied') {
      const order = await orderById(event.orderId);
      await Promise.all([notifyAdmin(order, 'payment'), notifyOrder(order, event.status)]);
    }
    const rejected = result === 'unknown_order' || result === 'amount_mismatch';
    return Response.json({ result }, { status: rejected ? 422 : 200 });
  } catch (e) {
    console.error('webhook failed', e instanceof Error ? e.message : 'unknown');
    return Response.json({ error: 'Temporary failure' }, { status: 500 });
  }
}
