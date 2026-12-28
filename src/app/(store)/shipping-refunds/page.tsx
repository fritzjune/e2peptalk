import type { Metadata } from 'next';
import Prose from '@/components/Prose';
import { getContent } from '@/lib/data';

export const metadata: Metadata = { title: 'Shipping and refunds', alternates: { canonical: '/shipping-refunds' } };

export default async function Page() {
  return <Prose title="Shipping and refunds" body={(await getContent()).shipping_body} />;
}
