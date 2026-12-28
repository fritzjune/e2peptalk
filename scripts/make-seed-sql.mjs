// Regenerates supabase/seed.sql from src/lib/seed.ts (Node 24 runs TypeScript imports directly).
import { writeFileSync } from 'node:fs';
import { seedProducts } from '../src/lib/seed.ts';

const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
const rows = seedProducts.map((p) =>
  `  (${[p.id, p.slug, p.display_name, p.ingredient_identity, p.category, p.short_description, p.description].map(q).join(', ')}, ${p.featured}, ${p.sort_order}, ${q(p.art_key)}, 'published')`);
writeFileSync(new URL('../supabase/seed.sql', import.meta.url), `-- Initial catalog. Every verification and permission flag starts OFF.
insert into public.products
  (id, slug, display_name, ingredient_identity, category, short_description, description, featured, sort_order, art_key, status)
values
${rows.join(',\n')}
on conflict (slug) do nothing;
`);
console.log('Wrote supabase/seed.sql');
