import { checkoutSchema } from '@/lib/checkout-schema';
import { hasSupabase } from '@/lib/env';
import { notifyOrder } from '@/lib/notify';
import { createOrder, orderById } from '@/lib/orders';
import { activeProvider } from '@/lib/payments';
import { quoteCart } from '@/lib/quote';
import { rateLimited } from '@/lib/rate-limit';
import { userClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  if (await rateLimited('checkout', 8)) return Response.json({ error: 'Too many attempts. Try again shortly.' }, { status: 429 });
  const parsed = checkoutSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });

  const quote = await quoteCart(parsed.data.lines);
  const blocked = quote.items.find((i) => i.problem);
  if (blocked) return Response.json({ error: `${blocked.name}: ${blocked.problem}` }, { status: 409 });
  const provider = activeProvider();
  if (!provider) return Response.json({ error: 'Online checkout is not open yet. No payment has been taken.' }, { status: 503 });

  try {
    const userId = hasSupabase ? (await (await userClient()).auth.getUser()).data.user?.id ?? null : null;
    const order = await createOrder(parsed.data.customer, quote, userId, provider.isTest);
    await notifyOrder(await orderById(order.id), 'received');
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
