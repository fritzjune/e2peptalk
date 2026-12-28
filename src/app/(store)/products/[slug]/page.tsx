import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AddToCart } from '@/components/cart';
import { Reveal } from '@/components/motion';
import { getProduct, listDocuments } from '@/lib/data';
import { siteUrl } from '@/lib/env';
import { isPubliclyListed, purchaseState } from '@/lib/eligibility';
import { formatPHP, parsePairs } from '@/lib/format';
import Gallery from './Gallery';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) return { title: 'Not found' };
  return {
    title: product.display_name,
    description: product.short_description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: { title: product.display_name, images: product.image_url ? [product.image_url] : undefined },
    robots: isPubliclyListed(product) ? undefined : { index: false },
  };
}

const beforeYou = [
  'Your health always comes first, mareh! ♡',
  'Before considering any product, take time to review your personal medical history, existing health conditions, known allergies, current medications, and any previous reactions to medications or treatments.',
  'Please consult a qualified healthcare professional to determine whether a product is appropriate for your individual circumstances.',
  'Do not rely on online descriptions, social media posts, or testimonials as a substitute for professional medical advice.',
  'Your safety matters more than anything. No pressure, just informed decisions. ♡',
];
const skincareNote = [
  'Every skin type and skincare routine is different.',
  'Take time to understand the ingredients, review product information, and consider your individual skin needs.',
  'If you’re unsure about a product or have a skin concern, consult a qualified dermatologist.',
];
const kindLabel = { guide: 'Product guide', coa: 'Certificate of analysis', manufacturer: 'Manufacturer document', other: 'Supporting document' };

export default async function ProductPage({ params }: Props) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();
  const state = purchaseState(product);
  const docs = await listDocuments(product.id);
  const guide = docs.find((d) => d.kind === 'guide');
  const others = docs.filter((d) => d !== guide);
  const images = [product.image_url, ...product.gallery].filter((x): x is string => Boolean(x));
  const verified = product.identity_verified && product.documentation_verified;
  const facts: [string, string][] = verified ? ([
    ['Net content', product.net_content],
    ['Packaging', product.packaging],
    ['Manufacturer', product.manufacturer],
    ['Intended use', product.intended_use],
    ['Ingredient highlights', product.ingredient_highlights],
    ['FDA reference', product.regulatory_verified ? product.fda_reference : ''],
  ] as [string, string][]).filter(([, v]) => v) : [];
  const specs = [...facts, ...parsePairs(product.specifications, ':')];

  // Structured data only for products that can actually be bought.
  const jsonLd = state.canBuy && {
    '@context': 'https://schema.org', '@type': 'Product', name: product.display_name, description: product.short_description,
    image: images.length ? images : undefined,
    offers: { '@type': 'Offer', priceCurrency: 'PHP', price: (state.price / 100).toFixed(2), availability: 'https://schema.org/InStock', url: `${siteUrl}/products/${product.slug}` },
  };

  return (
    <div className="wrap py-10">
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />}
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-ink/60"><Link href="/shop" className="underline">Shop</Link> / {product.display_name}</nav>
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
        <Gallery images={images} artKey={product.art_key} name={product.display_name} />
        <div className="rise min-w-0">
          <p className="eyebrow">MEET YOUR NEXT DISCOVERY ♡</p>
          <h1 className="mt-3 break-words text-4xl sm:text-5xl">{product.display_name}</h1>
          <p className="mt-4 text-sm font-semibold uppercase tracking-wide text-ink/60">{product.identity_verified ? 'Verified ingredient identity' : 'Listed identity — not verified'}</p>
          <p className="text-lg font-semibold">{product.ingredient_identity}</p>
          <p className="mt-4 text-lg text-ink/75">{product.short_description}</p>

          <div className="mt-8 rounded-3xl border border-ink/10 p-6">
            {state.canBuy ? (
              <>
                <p className="font-display text-4xl font-black">{formatPHP(state.price)}</p>
                <p className="mb-4 mt-1 text-sm text-aqua-deep">{state.label} · {state.stock} available</p>
                <AddToCart productId={product.id} max={state.stock} />
              </>
            ) : (
              <>
                <p className="text-sm text-ink/70">{state.reason} We are not accepting payment or orders for it.</p>
              </>
            )}
          </div>

          <dl className="mt-8 divide-y divide-ink/10 border-y border-ink/10 text-sm">
            {[...(product.category === 'Pending verification' ? [] : [['Category', product.category]]), ...specs].map(([k, v]) => <div key={k} className="flex justify-between gap-6 py-3"><dt className="font-semibold">{k}</dt><dd className="text-right">{v}</dd></div>)}
          </dl>
          <p className="mt-6 whitespace-pre-line text-ink/80">{product.description}</p>
          {product.warnings && (
            <div className="mt-6 rounded-3xl bg-cream p-6">
              <h2 className="text-xl">Warnings and limitations</h2>
              <p className="mt-2 whitespace-pre-line text-sm">{product.warnings}</p>
            </div>
          )}
        </div>
      </div>

      <Reveal className="mt-20 rounded-[2.5rem] bg-mist p-8 sm:p-12">
        <h2 className="text-3xl sm:text-4xl">YOUR PRODUCT GUIDE ♡</h2>
        <p className="mt-4 max-w-2xl">Everything you need to know, all in one place. Take a closer look at the product information and available documentation.</p>
        {guide
          ? <a className="btn-dark mt-6" href={`/api/documents/${guide.id}`}>DOWNLOAD PRODUCT GUIDE ♡</a>
          : <p className="mt-6 font-semibold text-aqua-deep">Your product guide is coming soon. Please check back later. ♡</p>}
        {others.length > 0 && (
          <ul className="mt-6 space-y-2">
            {others.map((d) => <li key={d.id}><a className="underline" href={`/api/documents/${d.id}`}>{kindLabel[d.kind]}: {d.title}</a></li>)}
          </ul>
        )}
      </Reveal>

      <Reveal className="mt-6 rounded-[2.5rem] border-2 border-gold p-8 sm:p-12">
        {product.product_class !== 'cosmetic' && <p className="eyebrow">Before You Explore</p>}
        <h2 className="mt-3 text-3xl sm:text-4xl">{product.product_class === 'cosmetic' ? 'YOUR SKINCARE. YOUR WAY.' : 'YOUR WELLNESS COMES FIRST.'}</h2>
        <div className="mt-5 max-w-2xl space-y-4">{(product.product_class === 'cosmetic' ? skincareNote : beforeYou).map((t) => <p key={t}>{t}</p>)}</div>
      </Reveal>
    </div>
  );
}
