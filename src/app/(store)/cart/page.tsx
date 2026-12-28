'use client';
import Link from 'next/link';
import { CartLines, Totals, useQuote } from '@/components/cart';

export default function CartPage() {
  const { quote, empty, error, loading } = useQuote();
  return (
    <div className="wrap py-14">
      <h1 className="text-5xl sm:text-6xl">Your bag ♡</h1>
      {empty ? (
        <div className="mt-8"><p>Wala pang laman, mareh. Your bag is empty.</p><Link href="/shop" className="btn-dark mt-6">EXPLORE THE SHOP ♡</Link></div>
      ) : error ? (
        <p role="alert" className="mt-8 text-red-700">{error}</p>
      ) : !quote ? (
        <p className="mt-8" role="status">{loading ? 'Loading your bag…' : ''}</p>
      ) : (
        <div className="mt-8 grid gap-10 lg:grid-cols-[1.6fr_1fr]">
          <CartLines quote={quote} />
          <aside className="h-fit rounded-3xl bg-mist p-6">
            <h2 className="mb-4 text-2xl">Order summary</h2>
            <Totals quote={quote} />
            <Link href="/shop" className="mt-3 block text-center text-sm underline">Continue shopping</Link>
            {quote.canCheckout ? <Link href="/checkout" className="btn-dark mt-6 w-full">Checkout</Link> : (
              <p role="status" className="mt-6 rounded-2xl bg-white p-4 text-sm">
                {quote.items.some((i) => i.problem) ? 'Remove or fix the flagged items to continue.' : 'Ordering is not open yet. Nothing has been charged.'}
              </p>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
