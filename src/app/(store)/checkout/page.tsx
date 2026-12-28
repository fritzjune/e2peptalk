'use client';
import Link from 'next/link';
import { useState } from 'react';
import { CartLines, Totals, useQuote } from '@/components/cart';

const fields = [
  ['name', 'Full name', 'name', 'sm:col-span-2'], ['email', 'Email', 'email', ''], ['phone', 'Mobile number', 'tel', ''],
  ['address', 'Street address, barangay', 'street-address', 'sm:col-span-2'], ['city', 'City / Municipality', 'address-level2', ''],
  ['province', 'Province', 'address-level1', ''], ['postal_code', 'Postal code', 'postal-code', ''],
] as const;

export default function Checkout() {
  const { quote, empty, error } = useQuote();
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!quote) return;
    const data = new FormData(e.currentTarget);
    setBusy(true); setFailure('');
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          customer: Object.fromEntries(fields.map(([n]) => [n, String(data.get(n) ?? '')])),
          lines: quote.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
          consent: data.get('consent') === 'on',
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      // The bag is cleared on the confirmation page, after the order really exists.
      window.location.assign(body.url);
    } catch (err) {
      setFailure(err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  }

  if (empty || error || !quote)
    return <div className="wrap py-16"><h1 className="text-5xl">Checkout</h1><p className="mt-6" role="status">{error || (empty ? 'Your bag is empty.' : 'Loading…')}</p><Link href="/shop" className="btn-dark mt-6">Back to shop</Link></div>;

  return (
    <div className="wrap py-14">
      <h1 className="text-5xl">Checkout ♡</h1>
      {quote.payment?.isTest && <p className="mt-4 rounded-2xl border-2 border-dashed border-gold-deep p-4 font-semibold">TEST MODE: {quote.payment.label}. Do not enter real customer details.</p>}
      <div className="mt-8 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <form onSubmit={submit} className="grid h-fit gap-4 sm:grid-cols-2">
          {fields.map(([name, label, auto, span]) => (
            <div key={name} className={span}>
              <label className="label" htmlFor={name}>{label}</label>
              <input className="field" id={name} name={name} autoComplete={auto} type={name === 'email' ? 'email' : name === 'phone' ? 'tel' : 'text'} inputMode={name === 'postal_code' ? 'numeric' : undefined} required />
            </div>
          ))}
          <label className="flex gap-3 text-sm sm:col-span-2">
            <input type="checkbox" name="consent" required className="mt-0.5 h-5 w-5 shrink-0" />
            <span>I agree to the <Link href="/terms" className="underline">terms</Link> and <Link href="/privacy" className="underline">privacy policy</Link>.</span>
          </label>
          {failure && <p role="alert" className="text-red-700 sm:col-span-2">{failure}</p>}
          <button className="btn-dark sm:col-span-2" disabled={busy || !quote.canCheckout}>{busy ? 'Placing order…' : quote.payment?.isTest ? 'Place test order' : 'Continue to payment'}</button>
          {!quote.payment && <p className="text-sm sm:col-span-2">Online checkout is not open yet. No payment can be made.</p>}
        </form>
        <aside className="h-fit rounded-3xl bg-mist p-6"><h2 className="text-2xl">Order summary</h2><CartLines quote={quote} /><Totals quote={quote} /></aside>
      </div>
    </div>
  );
}
