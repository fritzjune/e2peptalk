import type { Eligibility, Product } from './types';

/** The single source of truth for "can this be sold?". supabase/migrations mirrors it in SQL. */
export function isEligible(p: Eligibility): boolean {
  return (
    p.status === 'published' &&
    p.identity_verified &&
    p.documentation_verified &&
    p.regulatory_verified &&
    p.promotion_permitted &&
    p.purchase_permitted
  );
}

export type PurchaseState =
  | { canBuy: true; price: number; stock: number; label: string }
  | { canBuy: false; label: string; reason: string };

export function purchaseState(p: Product): PurchaseState {
  if (!isEligible(p))
    return { canBuy: false, label: 'Not available for purchase', reason: 'This product has not been cleared for sale.' };
  if (p.price_centavos === null || p.price_centavos <= 0)
    return { canBuy: false, label: 'Not available for purchase', reason: 'This product has no price yet.' };
  if (p.stock <= 0) return { canBuy: false, label: 'Out of stock', reason: 'This product is out of stock.' };
  return { canBuy: true, price: p.price_centavos, stock: p.stock, label: 'In stock' };
}

export const isPubliclyListed = (p: Eligibility) => p.status === 'published' && p.promotion_permitted;
