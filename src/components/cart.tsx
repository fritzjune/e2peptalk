'use client';
import { AnimatePresence, motion } from 'framer-motion';
import Image from 'next/image';
import Link from 'next/link';
import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { formatPHP } from '@/lib/format';
import type { Quote } from '@/lib/quote';
import type { CartLine } from '@/lib/types';
import ProductArt from './ProductArt';

const KEY = 'e2_bag';
const EMPTY: CartLine[] = [];
let snapshot: CartLine[] | null = null;
const listeners = new Set<() => void>();

function read(): CartLine[] {
  if (snapshot) return snapshot;
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    snapshot = Array.isArray(raw) ? raw.filter((l) => typeof l?.productId === 'string' && Number.isInteger(l?.quantity) && l.quantity > 0) : [];
  } catch {
    snapshot = [];
  }
  return snapshot;
}
function write(lines: CartLine[]) {
  snapshot = lines;
  try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* private mode */ }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  const onStorage = () => { snapshot = null; l(); };
  listeners.add(l);
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(l); window.removeEventListener('storage', onStorage); };
};

export const cartActions = {
  add(productId: string, quantity = 1) {
    const lines = read();
    const found = lines.find((l) => l.productId === productId);
    write(found
      ? lines.map((l) => (l === found ? { ...l, quantity: Math.min(99, l.quantity + quantity) } : l))
      : [...lines, { productId, quantity }]);
  },
  set(productId: string, quantity: number) {
    write(quantity < 1 ? read().filter((l) => l.productId !== productId)
      : read().map((l) => (l.productId === productId ? { ...l, quantity: Math.min(99, quantity) } : l)));
  },
  clear: () => write([]),
};

const DrawerContext = createContext<{ open: boolean; setOpen: (o: boolean) => void }>({ open: false, setOpen: () => {} });
export const useDrawer = () => useContext(DrawerContext);
export const useCartLines = () => useSyncExternalStore(subscribe, read, () => EMPTY);

/** Server-priced view of the bag, refreshed whenever it changes. */
export function useQuote(active = true) {
  const lines = useCartLines();
  const [result, setResult] = useState<{ key: string; quote: Quote | null; error: string }>({ key: '', quote: null, error: '' });
  const key = JSON.stringify(lines);
  useEffect(() => {
    if (!active || lines.length === 0) return;
    const controller = new AbortController();
    fetch('/api/quote', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lines }), signal: controller.signal })
      .then(async (r) => { if (!r.ok) throw new Error((await r.json()).error); return r.json(); })
      .then((quote: Quote) => setResult({ key, quote, error: '' }))
      .catch((e: Error) => { if (e.name !== 'AbortError') setResult({ key, quote: null, error: e.message || 'Could not load your bag.' }); });
    return () => controller.abort();
  }, [key, active, lines]);
  const empty = lines.length === 0;
  return { empty, quote: empty ? null : result.quote, error: empty ? '' : result.error, loading: !empty && result.key !== key };
}

export function CartLines({ quote }: { quote: Quote }) {
  return (
    <ul className="divide-y divide-ink/10">
      {quote.items.map((i) => (
        <li key={i.productId} className="flex gap-4 py-4">
          <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-2xl bg-mist">
            {i.image ? <Image src={i.image} alt="" fill sizes="80px" className="object-cover" /> : <ProductArt artKey={i.artKey} className="h-full w-full" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{i.name}</p>
            {i.problem ? <p role="alert" className="text-sm text-red-700">{i.problem}</p> : <p className="text-sm text-ink/70">{formatPHP(i.unitPrice)}</p>}
            <div className="mt-2 flex items-center gap-1">
              <button className="h-10 w-10 rounded-full border border-ink/20" onClick={() => cartActions.set(i.productId, i.quantity - 1)} aria-label={`Decrease ${i.name}`}>−</button>
              <span className="w-8 text-center text-sm font-semibold" aria-live="polite">{i.quantity}</span>
              <button className="h-10 w-10 rounded-full border border-ink/20" onClick={() => cartActions.set(i.productId, i.quantity + 1)} aria-label={`Increase ${i.name}`}>+</button>
              <button className="ml-auto min-h-10 text-sm underline" onClick={() => cartActions.set(i.productId, 0)}>Remove</button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Totals({ quote }: { quote: Quote }) {
  return (
    <dl className="space-y-2 text-sm">
      <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPHP(quote.subtotal)}</dd></div>
      <div className="flex justify-between"><dt>Shipping</dt><dd>{quote.shipping ? formatPHP(quote.shipping) : 'To be confirmed'}</dd></div>
      <div className="flex justify-between border-t border-ink/10 pt-2 text-base font-bold"><dt>Total</dt><dd>{formatPHP(quote.total)}</dd></div>
    </dl>
  );
}

function Drawer() {
  const { open, setOpen } = useDrawer();
  const { quote, empty, error, loading } = useQuote(open);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; opener?.focus(); };
  }, [open, setOpen]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div className="absolute inset-0 bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
          <motion.aside role="dialog" aria-modal="true" aria-label="Shopping bag" className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white p-6"
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 32, stiffness: 300 }}>
            <div className="flex items-center justify-between">
              <h2 className="text-2xl">Your bag</h2>
              <button ref={closeRef} className="h-11 w-11 rounded-full border border-ink/20" onClick={() => setOpen(false)} aria-label="Close bag">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {empty && <p className="mt-10 text-ink/70">Wala pang laman, mareh. Your bag is empty.</p>}
              {error && <p role="alert" className="mt-6 text-red-700">{error}</p>}
              {loading && !quote && <p className="mt-6 text-ink/70">Loading your bag…</p>}
              {quote && <CartLines quote={quote} />}
            </div>
            {quote && <Totals quote={quote} />}
            <Link href={empty ? '/shop' : '/cart'} onClick={() => setOpen(false)} className="btn-dark mt-4 w-full">{empty ? 'Explore the shop' : 'View bag & checkout'}</Link>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const value = useMemo(() => ({ open, setOpen }), [open]);
  return <DrawerContext.Provider value={value}>{children}<Drawer /></DrawerContext.Provider>;
}

export function QuickAdd({ productId, name }: { productId: string; name: string }) {
  const { setOpen } = useDrawer();
  return (
    <button className="btn-dark mt-3 w-full" aria-label={`Add ${name} to cart`} onClick={() => { cartActions.add(productId); setOpen(true); }}>Add to Cart</button>
  );
}

export function AddToCart({ productId, max }: { productId: string; max: number }) {
  const { setOpen } = useDrawer();
  const [qty, setQty] = useState(1);
  return (
    <div className="flex flex-wrap gap-3">
      <label className="sr-only" htmlFor="qty">Quantity</label>
      <select id="qty" className="field w-24" value={qty} onChange={(e) => setQty(Number(e.target.value))}>
        {Array.from({ length: Math.min(max, 10) }, (_, i) => <option key={i}>{i + 1}</option>)}
      </select>
      <button className="btn-dark flex-1" onClick={() => { cartActions.add(productId, qty); setOpen(true); }}>Add to bag ♡</button>
    </div>
  );
}
