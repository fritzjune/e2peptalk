'use client';
import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useCartLines, useDrawer } from './cart';

const nav = [['Shop', '/shop'], ['About', '/about'], ['Contact', '/contact']];
const icon = 'flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-mist';

export default function Header() {
  const path = usePathname();
  const router = useRouter();
  const { setOpen } = useDrawer();
  const count = useCartLines().reduce((n, l) => n + l.quantity, 0);
  const [panel, setPanel] = useState<'menu' | 'search' | null>(null);
  const toggle = (p: 'menu' | 'search') => setPanel((v) => (v === p ? null : p));
  const svg = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, 'aria-hidden': true } as const;

  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-white/90 backdrop-blur">
      <div className="wrap flex h-18 items-center justify-between gap-1">
        <button className={`${icon} -ml-2 md:hidden`} onClick={() => toggle('menu')} aria-expanded={panel === 'menu'} aria-label="Menu">
          <svg {...svg}><path d={panel === 'menu' ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'} /></svg>
        </button>
        <Link href="/" onClick={() => setPanel(null)} className="mr-auto whitespace-nowrap font-display text-lg font-black sm:text-2xl md:mr-0">E2 Peptalk<span className="text-aqua">.</span></Link>
        <nav aria-label="Main" className="hidden gap-10 md:flex">
          {nav.map(([label, href]) => (
            <Link key={href} href={href} aria-current={path === href ? 'page' : undefined} className="border-b-2 border-transparent py-2 text-sm font-semibold transition hover:border-gold aria-[current=page]:border-aqua">{label}</Link>
          ))}
        </nav>
        <div className="flex items-center">
          <button className={icon} onClick={() => toggle('search')} aria-expanded={panel === 'search'} aria-label="Search">
            <svg {...svg}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          </button>
          <Link className={icon} href="/account" aria-label="Account" onClick={() => setPanel(null)}>
            <svg {...svg}><circle cx="12" cy="8" r="4" /><path d="M4 21c1-5 15-5 16 0" /></svg>
          </Link>
          <button className={`${icon} relative`} onClick={() => { setPanel(null); setOpen(true); }} aria-label={`Shopping bag, ${count} item${count === 1 ? '' : 's'}`}>
            <svg {...svg}><path d="M5 8h14l-1 13H6zM9 9V6a3 3 0 016 0v3" /></svg>
            {count > 0 && <motion.span key={count} initial={{ scale: 0.4 }} animate={{ scale: 1 }} className="absolute right-0 top-0 min-w-5 rounded-full bg-aqua px-1 text-center text-xs font-bold leading-5">{count}</motion.span>}
          </button>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {panel && (
          <motion.div key={panel} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-ink/10 bg-white">
            {panel === 'menu' ? (
              <nav aria-label="Mobile" className="wrap flex flex-col py-3">
                {nav.map(([label, href]) => <Link key={href} href={href} onClick={() => setPanel(null)} className="py-3 font-display text-3xl font-black">{label}</Link>)}
              </nav>
            ) : (
              <form className="wrap flex gap-2 py-4" role="search" onSubmit={(e) => {
                e.preventDefault();
                const q = String(new FormData(e.currentTarget).get('q') ?? '').trim();
                setPanel(null);
                router.push(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
              }}>
                <label htmlFor="site-search" className="sr-only">Search products</label>
                <input id="site-search" name="q" type="search" autoFocus placeholder="Search products…" className="field" />
                <button className="btn-dark">Search</button>
              </form>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
