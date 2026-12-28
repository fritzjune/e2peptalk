import type { Metadata } from 'next';
import Prose from '@/components/Prose';
import { getContent } from '@/lib/data';

export const metadata: Metadata = { title: 'Terms and conditions', alternates: { canonical: '/terms' } };

export default async function Page() {
  return <Prose title="Terms and conditions" body={(await getContent()).terms_body} />;
}
