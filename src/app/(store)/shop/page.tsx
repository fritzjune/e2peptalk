import type { Metadata } from 'next';
import Link from 'next/link';
import { Reveal } from '@/components/motion';
import ProductCard from '@/components/ProductCard';
import ShopHero from '@/components/ShopHero';
import { listProducts } from '@/lib/data';
import { inShopCollection, sellableClass } from '@/lib/eligibility';

export const metadata: Metadata = { title: 'Shop', description: 'A little self-care. A lot to discover.', alternates: { canonical: '/shop' } };

const chip = 'rounded-full border px-4 py-2.5 text-sm font-semibold';
const details = ['Product name', 'Verified ingredients', 'Net volume', 'Intended cosmetic use', 'Directions for topical application', 'Relevant warnings and precautions', 'Manufacturer information'];

export default async function Shop({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
  const { q = '', category = '' } = await searchParams;
  // The page is written as a skincare collection, so only topical cosmetics may appear in it.
  const listed = (await listProducts()).filter((p) => sellableClass(p) && inShopCollection(p));
  const all = listed.filter((p) => p.product_class === 'cosmetic');
  // Supplements and merchandise are not serums, so they sit in their own section.
  const others = listed.filter((p) => p.product_class !== 'cosmetic' && (!q || `${p.display_name} ${p.category}`.toLowerCase().includes(q.toLowerCase())));
  const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const products = all.filter((p) => (!category || p.category === category) && (!q || norm(`${p.display_name} ${p.ingredient_identity} ${p.category}`).includes(norm(q))));
  const categories = [...new Set(all.map((p) => p.category))];

  return (
    <>
      <ShopHero />

      <section className="wrap max-w-3xl py-20 text-center">
        <p className="eyebrow">YOUR EVERYDAY BEAUTY MOMENT</p>
        <h2 className="mt-4 text-3xl sm:text-5xl">GOOD SKINCARE STARTS WITH KNOWING WHAT YOU USE.</h2>
        <div className="mt-6 space-y-4 text-lg text-ink/75">
          <p>We believe skincare should be an enjoyable and informed experience.</p>
          <p>Explore product ingredients, formulations, application information, and packaging details before choosing what&apos;s appropriate for your skin.</p>
          <p>Because your skincare routine deserves more than pretty packaging.</p>
        </div>
      </section>

      <section id="collection" aria-labelledby="serum-collection" className="scroll-mt-24 bg-mist py-20">
        <div className="wrap">
          <p className="eyebrow">THE SERUM COLLECTION</p>
          <h2 id="serum-collection" className="mt-4 max-w-3xl text-3xl sm:text-5xl">A CLOSER LOOK AT YOUR SKINCARE ESSENTIALS.</h2>
          <div className="mt-6 max-w-2xl space-y-4 text-lg text-ink/75">
            <p>Explore our selection of topical skincare serums and beauty essentials.</p>
            <p>Discover the formulations, ingredients, and product details that make each listing unique.</p>
          </div>
          <h3 className="mt-10 text-sm uppercase tracking-widest">PRODUCT DETAILS</h3>
          <ul className="mt-4 flex max-w-3xl flex-wrap gap-2">
            {details.map((d) => <li key={d} className="rounded-full bg-white px-4 py-2 text-sm">{d}</li>)}
          </ul>
          <a href="#serums" className="btn-dark mt-8">EXPLORE SERUMS</a>

          <div id="serums" className="scroll-mt-24">
            {categories.length > 1 && (
              <nav aria-label="Categories" className="mt-10 flex flex-wrap gap-2">
                {['', ...categories].map((c) => <Link key={c} href={c ? `/shop?category=${encodeURIComponent(c)}` : '/shop'} aria-current={category === c ? 'true' : undefined} className={`${chip} ${category === c ? 'border-ink bg-ink text-white' : 'border-ink/20'}`}>{c || 'All'}</Link>)}
              </nav>
            )}
            {q && <p className="mt-6" role="status">{products.length} result{products.length === 1 ? '' : 's'} for “{q}”. <Link href="/shop" className="underline">Clear</Link></p>}
            {products.length === 0 ? (
              <p className="mt-10 rounded-3xl bg-white p-10 text-center">{all.length ? 'No match, mamsh. Try another name.' : 'No serums are listed yet. Balik ka soon! ♡'}</p>
            ) : (
              <ul className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                {products.map((p, i) => <li key={p.id}><Reveal className="h-full" delay={(i % 3) * 0.06}><ProductCard product={p} /></Reveal></li>)}
              </ul>
            )}
          </div>
        </div>
      </section>

      {others.length > 0 && (
        <section aria-labelledby="more" className="wrap pt-20">
          <h2 id="more" className="text-3xl sm:text-5xl">More from E2 Peptalk</h2>
          <ul className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((p) => <li key={p.id}><ProductCard product={p} /></li>)}
          </ul>
        </section>
      )}

      <section className="wrap max-w-3xl py-20 text-center">
        <h2 className="text-3xl sm:text-5xl">YOUR SKINCARE. YOUR WAY.</h2>
        <div className="mt-6 space-y-4 text-lg text-ink/75">
          <p>Every skin type and skincare routine is different.</p>
          <p>Take time to understand the ingredients, review product information, and consider your individual skin needs.</p>
          <p>If you&apos;re unsure about a product or have a skin concern, consult a qualified dermatologist.</p>
        </div>
      </section>

      <section className="bg-aqua py-20 text-center">
        <div className="wrap">
          <h2 className="text-3xl sm:text-5xl">READY FOR A LITTLE BEAUTY DISCOVERY?</h2>
          <p className="mt-6 text-lg">Explore the collection and find out more about our skincare offerings.</p>
          <p className="mt-8 text-lg font-semibold">A little wellness. A lot to discover.</p>
          <p className="mt-2 font-display text-3xl font-black">E2 PEPTALK 💗</p>
        </div>
      </section>
    </>
  );
}
