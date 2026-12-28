import type { Eligibility, Product, ProductClass, SaleStatus } from './types';

export const saleStatusLabels: Record<SaleStatus, string> = {
  approved: 'Approved for online sale',
  pending: 'Pending verification',
  restricted: 'Restricted',
  unavailable: 'Unavailable',
};

export const productClassLabels: Record<ProductClass, string> = {
  unclassified: 'Not yet classified',
  cosmetic: 'Topical cosmetic',
  supplement: 'Food supplement',
  merchandise: 'General merchandise',
  prescription: 'Prescription medicine',
  injectable: 'Injectable product',
  research: 'Research or experimental compound',
};

/** Categories that may be sold to the public without a prescription or professional. */
const publicClasses: ProductClass[] = ['cosmetic', 'supplement', 'merchandise'];

/**
 * The single source of truth for "can this be sold?": sellable only when this list is empty.
 * supabase/migrations/0003_sale_status.sql mirrors it. Missing values count as not met.
 */
export function missingRequirements(p: Eligibility): string[] {
  const filled = (v: string | undefined) => Boolean(v?.trim());
  const rules: [boolean, string][] = [
    [p.status === 'published', 'Publishing status set to Published'],
    [p.sale_status === 'approved', 'Sale status set to Approved for online sale'],
    [publicClasses.includes(p.product_class), 'A product category that can be sold to the public'],
    [p.identity_verified, 'Verified identity'],
    [p.documentation_verified, 'Verified manufacturer documents'],
    [p.regulatory_verified, 'Verified Philippine regulatory status'],
    [p.product_class === 'merchandise' || filled(p.fda_reference),
      p.product_class === 'supplement' ? 'FDA product registration (CPR) number'
        : p.product_class === 'cosmetic' ? 'FDA cosmetic notification number' : 'FDA registration or notification number'],
    [filled(p.manufacturer), 'Manufacturer name'],
    [filled(p.net_content), 'Net content (volume or quantity)'],
    [p.promotion_permitted, 'Permission to promote publicly'],
    [p.purchase_permitted, 'Permission to sell'],
  ];
  return rules.filter(([met]) => !met).map(([, label]) => label);
}

export const isEligible = (p: Eligibility) => missingRequirements(p).length === 0;

export type PurchaseState =
  | { canBuy: true; price: number; stock: number; label: string }
  | { canBuy: false; label: string; reason: string };

export function purchaseState(p: Product): PurchaseState {
  if (p.sale_status === 'restricted')
    return { canBuy: false, label: 'Restricted', reason: 'This product is not offered for public sale.' };
  if (!isEligible(p))
    return { canBuy: false, label: 'Not available for purchase', reason: 'This product has not been cleared for sale.' };
  if (p.price_centavos === null || p.price_centavos <= 0)
    return { canBuy: false, label: 'Not available for purchase', reason: 'This product has no price yet.' };
  if (p.stock <= 0) return { canBuy: false, label: 'Out of stock', reason: 'This product is out of stock.' };
  return { canBuy: true, price: p.price_centavos, stock: p.stock, label: 'In stock' };
}

export const isPubliclyListed = (p: Eligibility) =>
  p.status === 'published' && p.promotion_permitted && p.sale_status !== 'unavailable';

/** Restricted products are never part of the shopping collection, even when their page may be shown. */
export const inShopCollection = (p: Eligibility) => p.sale_status !== 'restricted' && p.sale_status !== 'unavailable';
