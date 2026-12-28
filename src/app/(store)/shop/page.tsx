import type { Metadata } from 'next';
import Link from 'next/link';
import { Reveal } from '@/components/motion';
import ProductCard from '@/components/ProductCard';
import { listProducts } from '@/lib/data';

export const metadata: Metadata = { title: 'Shop', description: 'Browse the E2 Peptalk catalog. Availability is shown clearly on every item.', alternates: { canonical: '/shop' } };

const chip = 'rounded-full border px-4 py-2.5 text-sm font-semibold';

export default async function Shop({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
  const { q = '', category = '' } = await searchParams;
  const all = await listProducts();
  const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const products = all.filter((p) => (!category || p.category === category) && (!q || norm(`${p.display_name} ${p.ingredient_identity} ${p.category}`).includes(norm(q))));
  const categories = [...new Set(all.map((p) => p.category))];

  return (
    <div className="wrap py-14">
      <p className="eyebrow">The catalog</p>
      <h1 className="mt-3 text-5xl sm:text-7xl">Shop ♡</h1>
      <p className="mt-4 max-w-xl text-ink/70">Browse, pareh. Each item says plainly whether it can be purchased.</p>
      {categories.length > 1 && (
        <nav aria-label="Categories" className="mt-8 flex flex-wrap gap-2">
          {['', ...categories].map((c) => <Link key={c} href={c ? `/shop?category=${encodeURIComponent(c)}` : '/shop'} aria-current={category === c ? 'true' : undefined} className={`${chip} ${category === c ? 'border-ink bg-ink text-white' : 'border-ink/20'}`}>{c || 'All'}</Link>)}
        </nav>
      )}
      {q && <p className="mt-6" role="status">{products.length} result{products.length === 1 ? '' : 's'} for “{q}”. <Link href="/shop" className="underline">Clear</Link></p>}
      {products.length === 0 ? (
        <p className="mt-10 rounded-3xl bg-mist p-10 text-center">{all.length ? 'No match, mamsh. Try another name.' : 'Our catalog is being reviewed. Balik ka soon! ♡'}</p>
      ) : (
        <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((p, i) => <li key={p.id}><Reveal delay={(i % 4) * 0.06}><ProductCard product={p} /></Reveal></li>)}
        </ul>
      )}
    </div>
  );
}
