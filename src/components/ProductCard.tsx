import Image from 'next/image';
import Link from 'next/link';
import { purchaseState } from '@/lib/eligibility';
import { formatPHP } from '@/lib/format';
import type { Product } from '@/lib/types';
import { QuickAdd } from './cart';
import ProductArt from './ProductArt';

export default function ProductCard({ product }: { product: Product }) {
  const state = purchaseState(product);
  const href = `/products/${product.slug}`;
  // Pack details and ingredients are shown only once they have been checked against documents.
  const verified = product.identity_verified && product.documentation_verified;
  const pack = verified ? [product.net_content, product.packaging].filter(Boolean).join(' · ') : '';
  return (
    <article className="group flex h-full flex-col">
      {/* The image repeats the name link, so it is skipped by keyboard and screen readers. */}
      <Link href={href} tabIndex={-1} aria-hidden="true" className="relative block aspect-square overflow-hidden rounded-[2rem] bg-white ring-1 ring-ink/5 transition duration-500 group-hover:shadow-[0_24px_60px_-28px_rgba(12,108,123,0.45)]">
        <div className="h-full w-full transition duration-700 ease-out group-hover:scale-105">
          {product.image_url
            ? <Image src={product.image_url} alt="" fill sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw" className="object-contain" />
            : <ProductArt artKey={product.art_key} className="h-full w-full" />}
        </div>
      </Link>
      <h3 className="mt-5 font-display text-2xl font-black"><Link href={href} className="hover:text-aqua-deep">{product.display_name}</Link></h3>
      <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-ink/60">{pack || 'Volume and packaging not yet verified'}</p>
      <p className="mt-3 line-clamp-2 text-sm text-ink/75">{product.short_description}</p>
      {verified && product.ingredient_highlights
        ? <p className="mt-2 line-clamp-2 text-sm"><span className="font-semibold">Ingredients:</span> {product.ingredient_highlights}</p>
        : <p className="mt-2 text-sm text-ink/60">{verified ? product.ingredient_identity : `Listed as ${product.ingredient_identity} (unverified)`}</p>}
      <div className="mt-auto flex items-center justify-between gap-3 pt-4">
        <p className="font-semibold">{state.canBuy && formatPHP(state.price)}</p>
        <Link href={href} aria-label={`Details for ${product.display_name}`} className="text-sm font-semibold underline underline-offset-4">Details</Link>
      </div>
      {state.canBuy && <QuickAdd productId={product.id} name={product.display_name} />}
    </article>
  );
}
