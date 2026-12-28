export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
export const hasSupabase = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
export const isProduction = process.env.VERCEL_ENV === 'production' || process.env.NEXT_PUBLIC_FORCE_PRODUCTION === 'true';
export const catalogPreview = !isProduction && process.env.CATALOG_PREVIEW === 'true';
export const testProductEnabled = !isProduction && process.env.ENABLE_TEST_PRODUCT === 'true';
