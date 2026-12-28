import type { MetadataRoute } from 'next';
import { listProducts } from '@/lib/data';
import { isPubliclyListed } from '@/lib/eligibility';
import { siteUrl } from '@/lib/env';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = (await listProducts()).filter(isPubliclyListed);
  return ['', '/shop', '/about', '/contact', '/privacy', '/terms', '/shipping-refunds', ...products.map((p) => `/products/${p.slug}`)]
    .map((path) => ({ url: `${siteUrl}${path}` }));
}
