import type { Metadata } from 'next';
import Prose from '@/components/Prose';
import { getContent } from '@/lib/data';

export const metadata: Metadata = { title: 'Privacy policy', alternates: { canonical: '/privacy' } };

export default async function Page() {
  return <Prose title="Privacy policy" body={(await getContent()).privacy_body} />;
}
