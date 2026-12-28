import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import type { Product, ProductDocument } from '@/lib/types';
import { addDocument, deleteProduct, updateDocument } from '../../../actions';
import { card, Notice, type Flash } from '../../../ui';
import ProductForm from '../ProductForm';

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Flash }) {
  const db = await requireAdmin();
  const { id } = await params;
  const load = (columns: string) => db.from('products').select(columns).eq('id', id).maybeSingle();
  const full = await load('*, variants:product_variants(*)');
  // Before migration 0004 there is no sizes table; the product must still be editable.
  const { data } = full.error ? await load('*') : full;
  if (!data) notFound();
  const product = data as unknown as Product;
  const docs = ((await db.from('product_documents').select('*').eq('product_id', id).order('created_at')).data ?? []) as ProductDocument[];

  return (
    <>
      <h1 className="mb-6 text-4xl">{product.display_name}</h1>
      <Notice {...await searchParams} />
      <ProductForm key={JSON.stringify(product)} product={product} />

      <section className={`${card} mt-8`}>
        <h2 className="text-2xl">Guides, COAs and documents</h2>
        <p className="mt-1 text-sm text-ink/70">PDF under 4 MB. Files stay hidden until marked reviewed.</p>
        <ul className="my-4 divide-y divide-ink/10">
          {docs.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="mr-auto"><strong className="uppercase">{d.kind}</strong> · {d.title} · {d.reviewed ? 'Visible' : 'Awaiting review'}</span>
              <form action={updateDocument} className="flex gap-2">
                <input type="hidden" name="id" value={d.id} /><input type="hidden" name="product_id" value={id} />
                <button name="intent" value={d.reviewed ? 'hide' : 'approve'} className="btn-line">{d.reviewed ? 'Hide' : 'Mark reviewed'}</button>
                <button name="intent" value="delete" className="btn-line text-red-700">Delete</button>
              </form>
            </li>
          ))}
        </ul>
        <form action={addDocument} className="grid gap-3 md:grid-cols-4">
          <input type="hidden" name="product_id" value={id} />
          <select name="kind" className="field" aria-label="Document type"><option value="guide">Product guide</option><option value="coa">COA</option><option value="manufacturer">Manufacturer document</option><option value="other">Other</option></select>
          <input name="title" className="field" placeholder="Title" aria-label="Title" required />
          <input name="file" type="file" accept="application/pdf" aria-label="PDF file" required className="self-center" />
          <button className="btn-dark">Upload</button>
        </form>
      </section>

      <section className={`${card} mt-8 border-red-200`}>
        <h2 className="text-2xl">Delete product</h2>
        <p className="mt-1 text-sm text-ink/70">Permanent. To keep the record, set status to Archived instead.</p>
        <form action={deleteProduct} className="mt-3 flex flex-wrap items-center gap-4">
          <input type="hidden" name="id" value={id} />
          <label className="flex items-center gap-2"><input type="checkbox" name="confirm" required className="h-5 w-5" />I understand this cannot be undone</label>
          <button className="btn-line text-red-700">Delete</button>
        </form>
      </section>
    </>
  );
}
