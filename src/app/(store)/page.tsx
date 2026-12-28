import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Parallax, Reveal } from '@/components/motion';
import { TalkButton } from '@/components/PeptalkCorner';
import ProductArt from '@/components/ProductArt';
import ProductCard from '@/components/ProductCard';
import { getContent, listProducts } from '@/lib/data';
import { inShopCollection } from '@/lib/eligibility';
import { parsePairs } from '@/lib/format';
import { photos } from '@/lib/photos';

export const metadata: Metadata = { alternates: { canonical: '/' } };

export default async function Home() {
  const [content, products] = await Promise.all([getContent(), listProducts()]);
  const collection = products.filter((p) => p.product_class === 'cosmetic' && inShopCollection(p));
  const featured = collection.filter((p) => p.featured).slice(0, 3);
  const shown = featured.length ? featured : collection.slice(0, 3);

  return (
    <>
      <section className="relative bg-mist">
        <div className="wrap grid items-center gap-8 py-10 lg:grid-cols-[1.15fr_1fr] lg:py-16">
          <div className="rise relative z-10">
            <p className="eyebrow">A little wellness. A lot to discover.</p>
            <h1 className="mt-5 whitespace-pre-line text-[clamp(2.5rem,5.8vw,5.25rem)] leading-[0.95]">{content.hero_headline}</h1>
            <p className="mt-6 max-w-md text-lg text-ink/75">{content.hero_copy}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/shop" className="btn-dark">EXPLORE THE SHOP ♡</Link>
              <TalkButton />
            </div>
          </div>
          <div className="relative">
            <Parallax className="aspect-[4/5] rounded-t-full rounded-b-[2.5rem]">
              <Image src={content.hero_image || photos.hero} alt="Editorial portrait against a soft rose backdrop" fill priority sizes="(min-width:1024px) 45vw, 100vw" className="object-cover" />
            </Parallax>
            <div className="float absolute -bottom-6 -left-3 h-32 w-32 overflow-hidden rounded-full border-4 border-white shadow-xl sm:h-44 sm:w-44">
              <ProductArt artKey="duoe" className="h-full w-full" />
            </div>
          </div>
        </div>
      </section>

      <section className="wrap py-20" aria-labelledby="featured">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <h2 id="featured" className="text-4xl sm:text-5xl">Meet the collection</h2>
          <Link href="/shop" className="text-sm font-semibold underline underline-offset-4">See everything</Link>
        </div>
        {shown.length === 0 ? (
          <p className="rounded-3xl bg-mist p-10 text-center">Our catalog is being reviewed, mareh. Balik ka soon! ♡</p>
        ) : (
          <ul className="grid gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((p, i) => <li key={p.id}><Reveal className="h-full" delay={i * 0.08}><ProductCard product={p} /></Reveal></li>)}
          </ul>
        )}
      </section>

      <section className="bg-cream py-20">
        <div className="wrap grid items-center gap-10 md:grid-cols-2">
          <Parallax className="aspect-[5/6] rounded-[2.5rem]">
            <Image src={photos.intro} alt="A woman in a white robe enjoying a quiet self-care moment" fill sizes="(min-width:768px) 50vw, 100vw" className="object-cover" />
          </Parallax>
          <Reveal>
            <p className="eyebrow">Hello, we’re E2 Peptalk</p>
            <h2 className="mt-4 text-4xl sm:text-6xl">{content.intro_title}</h2>
            <p className="mt-6 max-w-lg text-lg text-ink/75">{content.intro_body}</p>
            <Link href="/about" className="btn-line mt-8">Our story</Link>
          </Reveal>
        </div>
      </section>

      <section className="wrap py-20" aria-labelledby="promise">
        <h2 id="promise" className="text-4xl sm:text-5xl">The E2 Peptalk promise</h2>
        <ol className="mt-10 grid gap-px overflow-hidden rounded-3xl bg-gold/50 md:grid-cols-3">
          {parsePairs(content.promise, ':').map(([title, body], i) => (
            <li key={title} className="bg-white p-8">
              <span className="font-display text-5xl font-black text-aqua">{i + 1}</span>
              <h3 className="mt-6 text-lg">{title}</h3>
              <p className="mt-2 text-ink/70">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-aqua py-20">
        <div className="wrap grid items-center gap-10 md:grid-cols-2">
          <Reveal>
            <h2 className="text-4xl sm:text-6xl">The Peptalk Corner 💗</h2>
            <p className="mt-5 max-w-md text-lg">Curious ka? Chat with our automated bestie about what’s in the catalog, where the documents are and how ordering works. For health questions, doon tayo sa healthcare professional.</p>
            <TalkButton className="btn-dark mt-8" />
          </Reveal>
          <Reveal delay={0.15} className="space-y-3" >
            <p className="ml-auto w-fit rounded-3xl rounded-br-md bg-ink px-5 py-3 text-white">Mareh, may guide ba kayo?</p>
            <p className="w-fit max-w-sm rounded-3xl rounded-bl-md bg-white px-5 py-3">Each product page shows its guide once it’s uploaded and reviewed. ♡</p>
          </Reveal>
        </div>
      </section>

      <section className="relative isolate overflow-hidden">
        <Image src={photos.outro} alt="Friends doing yoga together on a beach" fill sizes="100vw" className="-z-10 object-cover" />
        <div className="absolute inset-0 -z-10 bg-ink/55" />
        <Reveal className="wrap py-28 text-center text-white">
          <h2 className="text-4xl sm:text-6xl">{content.cta_title}</h2>
          <Link href="/shop" className="btn-aqua mt-8">EXPLORE THE SHOP ♡</Link>
        </Reveal>
      </section>
    </>
  );
}
