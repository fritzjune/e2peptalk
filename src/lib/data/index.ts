import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { cache } from 'react';
import { contentSchema, defaultContent, type SiteContent } from '../content';
import { catalogPreview, hasSupabase, testProductEnabled } from '../env';
import { isPubliclyListed } from '../eligibility';
import { seedProducts, testProduct } from '../seed';
import type { Product, ProductDocument } from '../types';

// Cookie-less client: public catalog reads see only what RLS exposes to anonymous visitors.
const anon = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });

/** Every product the storefront may display. */
export const listProducts = cache(async (): Promise<Product[]> => {
  let products: Product[];
  if (!hasSupabase) {
    products = seedProducts.filter((p) => catalogPreview || isPubliclyListed(p));
  } else {
    const db = catalogPreview ? (await import('../supabase/admin')).serviceClient() : anon();
    const load = (columns: string) => {
      const query = db.from('products').select(columns).eq('status', 'published').order('sort_order');
      return catalogPreview ? query : query.eq('promotion_permitted', true);
    };
    let { data, error } = await load('*, variants:product_variants(*)');
    // Before migration 0004 there is no variants table; keep the site up.
    if (error) ({ data, error } = await load('*'));
    if (error) throw new Error(`Could not load products: ${error.message}`);
    products = data as unknown as Product[];
  }
  // Unavailable products are hidden everywhere, previews included.
  products = products.filter((p) => p.sale_status !== 'unavailable');
  return testProductEnabled && !hasSupabase ? [...products, testProduct] : products;
});

export const getProduct = async (slug: string) => (await listProducts()).find((p) => p.slug === slug) ?? null;

export async function listDocuments(productId: string): Promise<ProductDocument[]> {
  if (!hasSupabase) return [];
  const { data } = await anon().from('product_documents').select('*').eq('product_id', productId).eq('reviewed', true);
  return (data ?? []) as ProductDocument[];
}

export const getContent = cache(async (): Promise<SiteContent> => {
  if (!hasSupabase) return defaultContent;
  const { data } = await anon().from('site_content').select('data').eq('id', 'site').maybeSingle();
  const parsed = contentSchema.safeParse(data?.data ?? {});
  return parsed.success ? parsed.data : defaultContent;
});
