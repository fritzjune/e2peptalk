import type { Metadata } from 'next';
import ProductArt from '@/components/ProductArt';
import EntryForm from './EntryForm';

export const metadata: Metadata = { title: 'Welcome', alternates: { canonical: '/entry' } };

export default async function Entry({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = '/' } = await searchParams;
  return (
    <main className="grid min-h-dvh md:grid-cols-2">
      <div className="relative h-52 md:h-auto"><ProductArt artKey="tirza" float className="absolute inset-0 h-full w-full" /></div>
      <div className="flex items-center justify-center px-6 py-12">
        <div className="rise w-full max-w-md text-center">
          <p className="font-display text-2xl font-black">E2 Peptalk<span className="text-aqua">.</span></p>
          <h1 className="mt-6 text-4xl sm:text-5xl">Curious ka? Let’s talk. 💗</h1>
          <p className="mt-4 text-ink/70">Before we let you in, mamsh, tell us your birthday.</p>
          <EntryForm next={next} />
        </div>
      </div>
    </main>
  );
}
