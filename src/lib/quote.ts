import 'server-only';
import { getContent, listProducts } from './data';
import { purchaseState } from './eligibility';
import { activeProvider } from './payments';
import type { CartLine } from './types';

/** Prices and validates a cart on the server. The browser only ever sends ids and quantities. */
export async function quoteCart(lines: CartLine[]) {
  const [products, content] = await Promise.all([listProducts(), getContent()]);
  const items = lines.map(({ productId, quantity }) => {
    const p = products.find((x) => x.id === productId);
    if (!p)
      return { productId, quantity, name: 'Unavailable item', slug: '', artKey: '', image: null, unitPrice: 0, problem: 'This item is no longer available. Please remove it.' };
    const state = purchaseState(p);
    const problem = !state.canBuy ? state.reason : quantity > state.stock ? `Only ${state.stock} left in stock.` : null;
    return { productId, quantity, name: p.display_name, slug: p.slug, artKey: p.art_key, image: p.image_url, unitPrice: state.canBuy ? state.price : 0, problem };
  });
  const subtotal = items.reduce((sum, i) => sum + (i.problem ? 0 : i.unitPrice * i.quantity), 0);
  const shipping = items.length ? content.shipping_flat_centavos : 0;
  const provider = activeProvider();
  return {
    items, subtotal, shipping, total: subtotal + shipping,
    payment: provider ? { label: provider.label, isTest: provider.isTest } : null,
    canCheckout: items.length > 0 && items.every((i) => !i.problem) && provider !== null,
  };
}
export type Quote = Awaited<ReturnType<typeof quoteCart>>;
