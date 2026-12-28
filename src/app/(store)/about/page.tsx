import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Parallax } from '@/components/motion';
import { getContent } from '@/lib/data';
import { photos } from '@/lib/photos';

export const metadata: Metadata = { title: 'About', description: 'Who E2 Peptalk is and how we treat product information.', alternates: { canonical: '/about' } };

export default async function About() {
  const content = await getContent();
  return (
    <div className="wrap py-14">
      <p className="eyebrow">About</p>
      <h1 className="mt-3 max-w-4xl text-5xl sm:text-7xl">Friendly talk. Honest labels.</h1>
      <Parallax className="mt-10 aspect-[16/9] rounded-[2.5rem]">
        <Image src={photos.about} alt="A group of friends sitting together, arms around each other" fill priority sizes="100vw" className="object-cover" />
      </Parallax>
      <div className="mt-12 max-w-2xl whitespace-pre-line text-lg leading-relaxed">{content.about_body}</div>
      <Link href="/shop" className="btn-dark mt-10">EXPLORE THE SHOP ♡</Link>
    </div>
  );
}
