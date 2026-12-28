import Image from 'next/image';
import Link from 'next/link';
import { purchaseState } from '@/lib/eligibility';
import { formatPHP } from '@/lib/format';
import type { Product } from '@/lib/types';
import ProductArt from './ProductArt';

export default function ProductCard({ product }: { product: Product }) {
  const state = purchaseState(product);
  return (
    <Link href={`/products/${product.slug}`} className="group block">
      <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-mist">
        <div className="h-full w-full transition duration-700 ease-out group-hover:scale-105">
          {product.image_url
            ? <Image src={product.image_url} alt={`${product.display_name} artwork`} fill sizes="(min-width:1024px) 25vw, 50vw" className="object-cover" />
            : <ProductArt artKey={product.art_key} className="h-full w-full" />}
        </div>
        <span className="absolute bottom-3 right-3 hidden rounded-full bg-white px-4 py-2 text-xs font-semibold opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100 sm:block">Take a look ♡</span>
      </div>
      <h3 className="mt-4 font-display text-xl font-black sm:text-2xl">{product.display_name}</h3>
      <p className="mt-1 line-clamp-2 text-sm text-ink/70">{product.ingredient_identity}</p>
      <p className="mt-2 text-sm font-semibold">{state.canBuy ? formatPHP(state.price) : <span className="text-gold-deep">{state.label}</span>}</p>
    </Link>
  );
}
