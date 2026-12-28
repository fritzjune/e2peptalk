import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { isPubliclyListed, missingRequirements, saleStatusLabels } from '@/lib/eligibility';
import { formatPHP } from '@/lib/format';
import type { Product } from '@/lib/types';
import { card, Notice, type Flash } from '../../ui';

export default async function Products({ searchParams }: { searchParams: Flash }) {
  const db = await requireAdmin();
  const { data } = await db.from('products').select('*').order('sort_order');
  const products = (data ?? []) as Product[];
  return (
    <>
      <div className="mb-6 flex items-center justify-between"><h1 className="text-4xl">Products</h1><Link href="/admin/products/new" className="btn-dark">New product</Link></div>
      <Notice {...await searchParams} />
      <div className={`${card} overflow-x-auto`}>
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead><tr className="border-b border-ink/10">{['Name', 'Publishing', 'Sale status', 'Public', 'Purchasable', 'Price', 'Stock'].map((h) => <th key={h} className="py-2 pr-4">{h}</th>)}</tr></thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="border-b border-ink/5">
                <td className="py-3 pr-4"><Link href={`/admin/products/${p.id}`} className="font-semibold underline">{p.display_name}</Link></td>
                <td className="pr-4 capitalize">{p.status}</td>
                <td className="pr-4">{saleStatusLabels[p.sale_status] ?? 'Run migration 0003'}</td>
                <td className="pr-4">{isPubliclyListed(p) ? 'Yes' : 'Hidden'}</td>
                <td className="pr-4">{missingRequirements(p).length === 0 ? 'Yes' : <span title={missingRequirements(p).join(', ')}>No · {missingRequirements(p).length} missing</span>}</td>
                <td className="pr-4">{p.price_centavos ? formatPHP(p.price_centavos) : '—'}</td>
                <td>{p.stock}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
