'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { CartLines, Totals, useQuote } from '@/components/cart';

const fields = [
  ['name', 'Full name', 'name', 'sm:col-span-2', true], ['phone', 'Mobile number', 'tel', '', true], ['email', 'Email (optional)', 'email', '', false],
  ['address', 'Complete delivery address (house, street, barangay)', 'street-address', 'sm:col-span-2', true],
  ['city', 'City / Municipality', 'address-level2', '', true], ['province', 'Province', 'address-level1', '', true],
  ['postal_code', 'Postal code (optional)', 'postal-code', '', false],
] as const;

const confirmations = [
  ['confirmDetails', 'I have reviewed my selected products and order details.'],
  ['confirmWarnings', 'I understand the applicable product information and warnings.'],
  ['confirmProfessional', 'I have consulted a qualified healthcare professional to determine whether this product is appropriate and safe for me.'],
] as const;

export default function Checkout() {
  const { quote, empty, error } = useQuote();
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  // Same request key for retries of an identical order, a new one when anything changes.
  const attempt = useRef({ body: '', id: '' });
  const sending = useRef(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!quote || sending.current) return;
    const data = new FormData(e.currentTarget);
    const payload = {
      customer: Object.fromEntries([...fields.map(([n]) => n), 'notes'].map((n) => [n, String(data.get(n) ?? '')])),
      lines: quote.items.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity })),
      ...Object.fromEntries(confirmations.map(([n]) => [n, data.get(n) === 'on'])),
    };
    const body = JSON.stringify(payload);
    if (attempt.current.body !== body) attempt.current = { body, id: crypto.randomUUID() };
    sending.current = true; setBusy(true); setFailure('');
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...payload, requestId: attempt.current.id }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      // The bag is cleared on the confirmation page, after the order really exists.
      window.location.assign(result.url);
    } catch (err) {
      setFailure(err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.');
      sending.current = false; setBusy(false);
    }
  }

  if (empty || error || !quote)
    return <div className="wrap py-16"><h1 className="text-5xl">Checkout</h1><p className="mt-6" role="status">{error || (empty ? 'Your bag is empty.' : 'Loading…')}</p><Link href="/shop" className="btn-dark mt-6">Back to shop</Link></div>;

  return (
    <div className="wrap py-10">
      <h1 className="text-4xl sm:text-6xl">Checkout</h1>
      {quote.payment?.isTest && <p className="mt-4 rounded-2xl border-2 border-dashed border-gold-deep p-4 font-semibold">TEST MODE: {quote.payment.label}. Do not enter real customer details.</p>}
      <div className="mt-8 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <form onSubmit={submit} className="order-2 grid h-fit gap-4 sm:grid-cols-2 lg:order-1">
          {fields.map(([name, label, auto, span, required]) => (
            <div key={name} className={span}>
              <label className="label" htmlFor={name}>{label}</label>
              <input className="field" id={name} name={name} autoComplete={auto} type={name === 'email' ? 'email' : name === 'phone' ? 'tel' : 'text'} inputMode={name === 'postal_code' ? 'numeric' : undefined} required={required} />
            </div>
          ))}
          <div className="sm:col-span-2">
            <label className="label" htmlFor="notes">Order notes (optional)</label>
            <textarea className="field" id="notes" name="notes" rows={3} maxLength={500} />
          </div>
          <fieldset className="space-y-3 rounded-3xl border-2 border-gold p-5 sm:col-span-2">
            <legend className="px-2 font-semibold">Before you order</legend>
            <p className="font-semibold">Before placing your order, please consult a qualified healthcare professional to determine whether this product is appropriate and safe for you. E2 Peptalk does not diagnose, prescribe, or replace professional medical advice.</p>
            {confirmations.map(([name, text]) => (
              <label key={name} className="flex gap-3 text-sm">
                <input type="checkbox" name={name} required className="mt-0.5 h-5 w-5 shrink-0" /><span>{text}</span>
              </label>
            ))}
            <p className="text-xs text-ink/60">Ticking these boxes is not medical clearance and does not guarantee that a product is safe for you.</p>
          </fieldset>
          <p className="text-sm sm:col-span-2">{quote.payment?.label ? `Payment: ${quote.payment.label}. Nothing is charged on this page.` : ''} By placing the order you agree to the <Link href="/terms" className="underline">terms</Link> and <Link href="/privacy" className="underline">privacy policy</Link>.</p>
          {failure && <p role="alert" className="text-red-700 sm:col-span-2">{failure}</p>}
          <button className="btn-dark sm:col-span-2" disabled={busy || !quote.canCheckout}>{busy ? 'Placing order…' : quote.payment?.isTest ? 'Place test order' : 'Place Order'}</button>
          {!quote.canCheckout && <p className="text-sm sm:col-span-2">This order cannot be placed yet. Check your bag for flagged items.</p>}
        </form>
        <aside className="order-1 h-fit rounded-3xl bg-mist p-6 lg:order-2"><h2 className="text-2xl">Order summary</h2><CartLines quote={quote} /><Totals quote={quote} /><Link href="/shop" className="mt-3 block text-center text-sm underline">Continue shopping</Link></aside>
      </div>
    </div>
  );
}
