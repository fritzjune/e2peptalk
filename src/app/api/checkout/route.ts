import { checkoutSchema } from '@/lib/checkout-schema';
import { hasSupabase } from '@/lib/env';
import { notifyOrder } from '@/lib/notify';
import { createOrder, orderById, orderForRequest } from '@/lib/orders';
import { notifyAdmin } from '@/lib/telegram';
import { activeProvider } from '@/lib/payments';
import { quoteCart } from '@/lib/quote';
import { rateLimited } from '@/lib/rate-limit';
import { userClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  if (await rateLimited('checkout', 8)) return Response.json({ error: 'Too many attempts. Try again shortly.' }, { status: 429 });
  const parsed = checkoutSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });

  const { requestId, lines, customer } = parsed.data;
  // A repeat of a submission that already succeeded gets the same order back, even if stock has since run out.
  const earlier = await orderForRequest(requestId);
  if (earlier) return Response.json({ url: `/order/${earlier.id}?t=${earlier.token}` });

  const quote = await quoteCart(lines);
  const blocked = quote.items.find((i) => i.problem);
  if (blocked) return Response.json({ error: `${blocked.name}: ${blocked.problem}` }, { status: 409 });
  const provider = activeProvider();
  if (!provider) return Response.json({ error: 'Ordering is not open yet. No order was placed.' }, { status: 503 });

  try {
    const userId = hasSupabase ? (await (await userClient()).auth.getUser()).data.user?.id ?? null : null;
    const order = await createOrder(customer, quote, userId, provider.isTest, requestId, provider.id);
    // The order is saved. Nothing below may turn it into a failure for the customer.
    if (order.created) {
      const saved = await orderById(order.id);
      await Promise.all([notifyAdmin(saved, 'new_order'), notifyOrder(saved, 'received')]);
    }
    const redirectUrl = await provider.startPayment({ id: order.id, total_centavos: quote.total });
    return Response.json({ url: redirectUrl ?? `/order/${order.id}?t=${order.token}` });
  } catch (e) {
    console.error('checkout failed', e instanceof Error ? e.message : 'unknown');
    const stale = e instanceof Error && /INELIGIBLE|STOCK/.test(e.message);
    return Response.json(
      { error: stale ? 'An item just became unavailable. Please review your bag.' : 'We could not place the order. Please try again.' },
      { status: stale ? 409 : 500 },
    );
  }
}
