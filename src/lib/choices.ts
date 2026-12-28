import { activeVariants, purchaseState } from './eligibility';
import type { Product } from './types';

/** The buyable options for a product: one per in-stock size, or the product itself. Empty when it cannot be bought. */
export function buyChoices(p: Product) {
  const sizes = activeVariants(p);
  return (sizes.length ? sizes : [undefined]).flatMap((size) => {
    const state = purchaseState(p, size?.id);
    return state.canBuy ? [{ variantId: size?.id, label: size?.label ?? '', price: state.price, stock: state.stock }] : [];
  });
}
