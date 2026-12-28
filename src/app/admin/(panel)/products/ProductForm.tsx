import { missingRequirements, productClassLabels, saleStatusLabels } from '@/lib/eligibility';
import type { Product } from '@/lib/types';
import { saveProduct } from '../../actions';
import { card } from '../../ui';

export default function ProductForm({ product: p }: { product?: Product }) {
  const input = (name: string, label: string, value: string | number = '', required = false) => (
    <div><label className="label" htmlFor={name}>{label}</label><input className="field" id={name} name={name} defaultValue={value} required={required} /></div>
  );
  const area = (name: string, label: string, value = '', rows = 3) => (
    <div className="md:col-span-2"><label className="label" htmlFor={name}>{label}</label><textarea className="field" id={name} name={name} rows={rows} defaultValue={value} /></div>
  );
  const check = (name: string, label: string, on?: boolean) => (
    <label className="flex min-h-10 items-center gap-3"><input type="checkbox" name={name} defaultChecked={on} className="h-5 w-5" />{label}</label>
  );
  const select = (name: string, label: string, options: Record<string, string>, value: string) => (
    <div><label className="label" htmlFor={name}>{label}</label>
      <select className="field" id={name} name={name} defaultValue={value}>{Object.entries(options).map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select></div>
  );
  const missing = p ? missingRequirements(p) : [];
  return (
    <form action={saveProduct} className="space-y-6">
      <input type="hidden" name="id" value={p?.id ?? ''} />
      <section className={`${card} grid gap-4 md:grid-cols-2`}>
        {input('display_name', 'Display name', p?.display_name, true)}
        {input('slug', 'Web address slug', p?.slug, true)}
        {input('ingredient_identity', 'Ingredient identity (exact, as documented)', p?.ingredient_identity)}
        {input('category', 'Category', p?.category ?? 'Collection', true)}
        {area('short_description', 'Short description', p?.short_description, 2)}
        {area('description', 'Full description', p?.description, 6)}
        {area('specifications', 'Specifications (one “Label: value” per line)', p?.specifications)}
        {input('price', 'Price in PHP (leave blank if not for sale)', p?.price_centavos ? p.price_centavos / 100 : '')}
        {input('stock', 'Stock', p?.stock ?? 0)}
        {input('sort_order', 'Sort order', p?.sort_order ?? 0)}
        {check('featured', 'Feature on the homepage', p?.featured)}
      </section>

      <section className={`${card} grid gap-4 md:grid-cols-2`}>
        <div className="md:col-span-2"><h2 className="text-2xl">Verified product facts</h2>
          <p className="mt-1 text-sm text-ink/70">Copy these from the actual label and manufacturer documents. Leave anything you cannot prove blank. Customers see them only once documentation is verified.</p></div>
        {input('net_content', 'Net content (e.g. 30 mL)', p?.net_content)}
        {input('packaging', 'Packaging (e.g. glass dropper bottle)', p?.packaging)}
        {input('manufacturer', 'Manufacturer', p?.manufacturer)}
        {input('fda_reference', 'Philippine FDA notification or registration number', p?.fda_reference)}
        {area('intended_use', 'Intended use (as authorized)', p?.intended_use, 2)}
        {area('ingredient_highlights', 'Ingredient highlights (from the ingredient list)', p?.ingredient_highlights, 2)}
        {area('warnings', 'Warnings and limitations', p?.warnings)}
      </section>

      <section className={card}>
        <h2 className="text-2xl">Eligibility</h2>
        <p className="mb-3 mt-1 text-sm text-ink/70">Tick only what you can prove with documents on file. A product is sellable only when it is Published, Approved, in a public category and fully documented.</p>
        {missing.length > 0 && (
          <div className="mb-4 rounded-2xl bg-cream p-4 text-sm"><p className="font-semibold">Not purchasable. Still missing:</p>
            <ul className="mt-1 list-disc pl-5">{missing.map((m) => <li key={m}>{m}</li>)}</ul></div>
        )}
        <div className="mb-4 grid gap-4 md:grid-cols-2">
          {select('sale_status', 'Sale status', saleStatusLabels, p?.sale_status ?? 'pending')}
          {select('product_class', 'What the product actually is', productClassLabels, p?.product_class ?? 'unclassified')}
        </div>
        <p className="mb-4 text-sm text-ink/70">Restricted: never purchasable and kept out of the shop. Unavailable: hidden from the website. Prescription, injectable and research products can never be approved here.</p>
        <label className="label" htmlFor="status">Publishing status</label>
        <select className="field mb-3 max-w-xs" id="status" name="status" defaultValue={p?.status ?? 'draft'}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select>
        {check('identity_verified', 'Identity verified', p?.identity_verified)}
        {check('documentation_verified', 'Documentation verified', p?.documentation_verified)}
        {check('regulatory_verified', 'Regulatory status verified (lawful to sell in the Philippines)', p?.regulatory_verified)}
        {check('promotion_permitted', 'Public promotion permitted (shows it on the website)', p?.promotion_permitted)}
        {check('purchase_permitted', 'Purchase permitted (also needs payment-provider approval)', p?.purchase_permitted)}
      </section>

      <section className={card}>
        <h2 className="text-2xl">Sizes or variants</h2>
        <p className="mb-3 mt-1 text-sm text-ink/70">Optional. When a product has sizes, each size sets its own price and stock, and the price and stock above are ignored. Leave the label blank to skip a row.</p>
        {[...[...(p?.variants ?? [])].sort((x, y) => x.sort_order - y.sort_order), undefined, undefined, undefined].map((v, i) => (
          <fieldset key={v?.id ?? `new-${i}`} className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-4">
            <legend className="sr-only">{v ? v.label : 'New size'}</legend>
            <input type="hidden" name="v_id" value={v?.id ?? ''} />
            <input name="v_label" className="field" placeholder="Size label" aria-label="Size label" defaultValue={v?.label ?? ''} maxLength={60} />
            <input name="v_price" className="field" placeholder="Price PHP" aria-label="Size price in PHP" inputMode="decimal" defaultValue={v?.price_centavos ? v.price_centavos / 100 : ''} />
            <input name="v_stock" className="field" placeholder="Stock" aria-label="Size stock" inputMode="numeric" defaultValue={v?.stock ?? ''} />
            <select name="v_state" className="field" aria-label="Size availability" defaultValue={v && !v.active ? 'disabled' : 'active'}>
              <option value="active">Enabled</option><option value="disabled">Disabled</option>{v && <option value="delete">Delete</option>}
            </select>
          </fieldset>
        ))}
      </section>
      <button className="btn-dark">Save product</button>
    </form>
  );
}
