import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Access restricted', robots: { index: false } };

// Deliberately no links: there is no way around the entry check from here.
export default function Restricted() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-ink px-6 text-center text-white">
      <div className="max-w-lg">
        <p className="font-display text-2xl font-black">E2 Peptalk<span className="text-aqua">.</span></p>
        <h1 className="mt-8 text-4xl sm:text-5xl">Not this time, ha. ♡</h1>
        <p className="mt-5 text-white/75">Sorry, you don’t meet the requirements to enter this site. Take care of yourself, and if you have wellness questions, talk to a parent, guardian or healthcare professional.</p>
      </div>
    </main>
  );
}
