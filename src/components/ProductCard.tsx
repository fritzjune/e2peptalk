import Link from 'next/link';
import { purchaseState } from '@/lib/eligibility';
import { buyChoices } from '@/lib/choices';
import type { Product } from '@/lib/types';
import BuyControls from './BuyControls';
import Wordmark from './Wordmark';

export default function ProductCard({ product }: { product: Product }) {
  const choices = buyChoices(product);
  const state = purchaseState(product);
  const verified = product.identity_verified && product.documentation_verified;
  return (
    <article className="group flex h-full flex-col rounded-[2rem] border border-ink/10 bg-white p-3 transition duration-500 hover:-translate-y-1 hover:border-gold hover:shadow-[0_30px_60px_-35px_rgba(12,108,123,0.5)]">
      <h3>
        <Link href={`/products/${product.slug}`} className="block rounded-3xl">
          <Wordmark name={product.display_name} category={verified ? product.category : undefined} className="min-h-56 rounded-3xl bg-gradient-to-br from-mist via-white to-cream" />
        </Link>
      </h3>
      <div className="flex flex-1 flex-col px-3 pb-3 pt-4">
        <p className="line-clamp-3 text-sm text-ink/75">{product.short_description}</p>
        <Link href={`/products/${product.slug}`} aria-label={`Details for ${product.display_name}`} className="mt-2 w-fit text-sm font-semibold underline underline-offset-4">Details</Link>
        <div className="mt-auto pt-5">
          {choices.length > 0
            ? <BuyControls productId={product.id} name={product.display_name} choices={choices} />
            : <p className="text-sm text-ink/60">Availability: {state.canBuy ? '' : state.label === 'Out of stock' ? 'Out of stock' : 'Not yet available'}</p>}
        </div>
      </div>
    </article>
  );
}
