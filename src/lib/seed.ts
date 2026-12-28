import type { Product } from './types';

// Initial catalog records only. Nothing here is a verified claim; every verification flag starts false.
const rows: [string, string, string][] = [
  ['tirza', 'TIRZA', 'Tirzepatide'],
  ['rete', 'RETÉ', 'Retatrutide'],
  ['glow', 'GLOW', 'GHK — exact form to confirm'],
  ['glee', 'GLEE', 'Exact GTT identity to confirm'],
  ['lipove', 'LIPOVÉ', 'Exact Lipovela formulation to confirm'],
  ['aque', 'AQUÉ', 'Exact Acqualyx formulation to confirm'],
  ['kpv', 'KPV', 'KPV — Lysine-Proline-Valine'],
  ['nade', 'NADÉ', 'NAD+ — exact form to confirm'],
  ['coppere', 'COPPERÉ', 'GHK-Cu — Copper Tripeptide-1'],
  ['duoe', 'DUOÉ', 'GHK + KPV — exact composition to confirm'],
  ['lemone', 'LEMONÉ', 'Exact Lemonbottle formulation to confirm'],
  ['amine', 'AMINÉ', 'Exact 5-Amino compound to confirm'],
];

export const seedProducts: Product[] = rows.map(([slug, name, identity], i) => ({
  id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
  slug,
  display_name: name,
  ingredient_identity: identity,
  category: 'Collection',
  short_description: `${name} is in our catalog while we confirm its details and documents.`,
  description: 'Verified product information has not been added yet. We would rather say nothing than guess, mareh.',
  specifications: '',
  price_centavos: null,
  stock: 0,
  featured: ['glow', 'coppere', 'kpv', 'nade'].includes(slug),
  sort_order: i + 1,
  art_key: slug,
  image_url: null,
  gallery: [],
  status: 'published',
  identity_verified: false,
  documentation_verified: false,
  regulatory_verified: false,
  promotion_permitted: false,
  purchase_permitted: false,
}));

/** Obviously fake, non-catalog item so cart and checkout can be exercised locally. */
export const testProduct: Product = {
  ...seedProducts[0],
  id: '00000000-0000-4000-8000-000000000099',
  slug: 'sandbox-test-tote',
  display_name: 'SANDBOX TEST TOTE',
  ingredient_identity: 'Test item — not a real product',
  category: 'Test',
  short_description: 'A pretend tote bag for testing checkout.',
  description: 'This item exists only in local development.',
  price_centavos: 10000,
  stock: 25,
  featured: false,
  sort_order: 99,
  art_key: 'tirza',
  identity_verified: true,
  documentation_verified: true,
  regulatory_verified: true,
  promotion_permitted: true,
  purchase_permitted: true,
};
