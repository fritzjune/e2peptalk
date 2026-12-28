import { purchaseState } from './eligibility';
import { formatPHP } from './format';
import type { Product } from './types';

// Deliberately rule-based: every reply is a fixed script or a field from a product record,
// so it cannot invent claims, doses or advice.
export interface Reply {
  text: string;
  links?: { label: string; href: string }[];
}

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const MEDICAL = /(dos(e|age|ing)|gaano karami|ilang (mg|units?)|inject|turok|mix|reconstitut|pregnan|buntis|breastfeed|side effect|safe|pwede (ba )?sa ?akin|diabet|hypertens|allerg|sakit|diagnos|gamot|medication|weight|pumayat|payat|whiten|cure|treat)/;

export function answer(question: string, products: Product[], contactEmail: string): Reply {
  const q = plain(question);
  const contact = [{ label: contactEmail ? 'Talk to a human' : 'Contact page', href: '/contact' }];

  if (MEDICAL.test(q))
    return { text: 'Mareh, hindi ko masasagot ’yan. I’m an automated helper, not a health professional — I can’t advise on suitability, dosing, mixing or how to use anything. Please talk to a qualified doctor or pharmacist about your own situation. ♡' };

  const product = products.find((p) => q.includes(plain(p.display_name)) || q.includes(p.slug));
  if (product) {
    const state = purchaseState(product);
    const identity = product.identity_verified
      ? `Verified identity: ${product.ingredient_identity}.`
      : `Listed identity: ${product.ingredient_identity} — not yet verified.`;
    const about = product.identity_verified && product.documentation_verified && product.short_description
      ? ` ${product.short_description}` : ' I don’t have verified product information to share yet.';
    const price = state.canBuy ? `${state.label}, ${formatPHP(state.price)}.` : `${state.label}.`;
    return { text: `${product.display_name}. ${identity}${about} ${price}`, links: [{ label: `View ${product.display_name}`, href: `/products/${product.slug}` }] };
  }

  if (/(ship|deliver|refund|return)/.test(q))
    return { text: 'Here’s our shipping and refund information, pareh.', links: [{ label: 'Shipping & refunds', href: '/shipping-refunds' }] };
  if (/(pay|gcash|maya|bank|cod)/.test(q))
    return { text: 'Payment options only appear at checkout once a provider is approved and switched on. Please don’t send money to anyone outside checkout, ha. ♡', links: [{ label: 'View your bag', href: '/cart' }] };
  if (/(guide|coa|document|certificate)/.test(q))
    return { text: 'Product guides and documents show up on each product page only after they’re uploaded and reviewed.', links: [{ label: 'Browse the shop', href: '/shop' }] };
  if (/(human|agent|contact|email|tao|help)/.test(q))
    return { text: contactEmail ? `You can reach our team at ${contactEmail}.` : 'Human support details aren’t set up yet. Check the Contact page.', links: contact };
  if (/(product|shop|available|meron|list)/.test(q))
    return { text: products.length ? `In the catalog: ${products.map((p) => p.display_name).join(', ')}. Ask me about any one of them.` : 'The catalog is being prepared, mamsh.', links: [{ label: 'Browse the shop', href: '/shop' }] };

  return { text: 'I don’t have approved information on that yet, so I won’t guess. Try a product name, or ask a human. 💗', links: contact };
}
