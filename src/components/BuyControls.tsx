'use client';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { formatPHP } from '@/lib/format';
import { cartActions, useDrawer } from './cart';

export interface Choice { variantId?: string; label: string; price: number; stock: number }

/** Size picker, price, availability, Add to Cart and Buy Now. Rendered only for products that can be bought. */
export default function BuyControls({ productId, name, choices }: { productId: string; name: string; choices: Choice[] }) {
  const [index, setIndex] = useState(0);
  const { setOpen } = useDrawer();
  const router = useRouter();
  const id = useId();
  const choice = choices[index] ?? choices[0];
  const add = () => cartActions.add(productId, 1, choice.variantId);
  return (
    <div className="space-y-3">
      {choice.variantId && (
        <div>
          <label className="label" htmlFor={id}>Size</label>
          <select id={id} className="field" value={index} onChange={(e) => setIndex(Number(e.target.value))}>
            {choices.map((c, i) => <option key={c.variantId} value={i}>{c.label}</option>)}
          </select>
        </div>
      )}
      <p className="flex items-baseline justify-between gap-3">
        <span className="font-display text-3xl font-black">{formatPHP(choice.price)}</span>
        <span className="text-sm text-aqua-deep">In stock · {choice.stock}</span>
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn-line !px-3" aria-label={`Add ${name} to cart`} onClick={() => { add(); setOpen(true); }}>Add to Cart</button>
        <button type="button" className="btn-dark !px-3" aria-label={`Buy ${name} now`} onClick={() => { add(); router.push('/checkout'); }}>Buy Now</button>
      </div>
    </div>
  );
}
