import type { Metadata } from 'next';
import Link from 'next/link';
import ProductArt from '@/components/ProductArt';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-mist px-6 text-center">
      <div className="float absolute h-[min(36rem,110vw)] w-[min(36rem,110vw)] overflow-hidden rounded-full opacity-80"><ProductArt artKey="nade" className="h-full w-full" /></div>
      <div className="rise relative">
        <h1 className="text-[clamp(3.5rem,13vw,10rem)] leading-[0.9]">FOUR OHH FOUR ♡</h1>
        <p className="mx-auto mt-6 max-w-md text-lg">Ay, this page wandered off, mareh. Let’s get you somewhere lovely.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn-dark">Go home</Link>
          <Link href="/shop" className="btn-line bg-white">Explore the shop</Link>
        </div>
      </div>
    </main>
  );
}
