import { requireAdmin } from '@/lib/auth';
import { contentSchema, defaultContent, type SiteContent } from '@/lib/content';
import { saveContent } from '../../actions';
import { card, Notice, type Flash } from '../../ui';

type Key = Exclude<keyof SiteContent, 'shipping_flat_centavos' | 'hero_image'>;
const groups: [string, [Key, string, number][]][] = [
  ['Homepage', [['hero_headline', 'Hero headline', 2], ['hero_copy', 'Hero supporting copy', 2], ['intro_title', 'Introduction title', 1], ['intro_body', 'Introduction text', 4], ['promise', 'Promise (one “Title: text” per line)', 4], ['cta_title', 'Closing call-to-action', 1]]],
  ['About', [['about_body', 'About page', 8]]],
  ['Contact', [['contact_email', 'Email', 1], ['contact_phone', 'Phone', 1], ['contact_address', 'Location', 1], ['contact_hours', 'Hours', 1], ['contact_whatsapp', 'WhatsApp number for questions, e.g. 09171234567 (leave blank to hide the button)', 1]]],
  ['Checkout', [['payment_instructions', 'How customers pay while there is no payment gateway', 4]]],
  ['Footer links', [['social_links', 'Social links (one “Label | https://…” per line)', 3], ['footer_links', 'Footer links (one “Label | /path” per line)', 4]]],
  ['Legal pages', [['privacy_body', 'Privacy policy', 10], ['terms_body', 'Terms and conditions', 10], ['shipping_body', 'Shipping and refunds', 8]]],
];

export default async function Content({ searchParams }: { searchParams: Flash }) {
  const db = await requireAdmin();
  const { data } = await db.from('site_content').select('data').eq('id', 'site').maybeSingle();
  const parsed = contentSchema.safeParse(data?.data ?? {});
  const content = parsed.success ? parsed.data : defaultContent;
  return (
    <>
      <h1 className="mb-6 text-4xl">Content</h1>
      <Notice {...await searchParams} />
      <p className="mb-4 text-sm text-ink/70">Featured products are chosen with the “Feature on the homepage” box on each product.</p>
      <form key={JSON.stringify(content)} action={saveContent} className="space-y-6">
        {groups.map(([title, fields]) => (
          <section key={title} className={`${card} space-y-4`}>
            <h2 className="text-2xl">{title}</h2>
            {fields.map(([name, label, rows]) => (
              <div key={name}><label className="label" htmlFor={name}>{label}</label>
                {rows === 1 ? <input className="field" id={name} name={name} defaultValue={content[name]} /> : <textarea className="field" id={name} name={name} rows={rows} defaultValue={content[name]} />}</div>
            ))}
            {title === 'Homepage' && (
              <div><label className="label" htmlFor="hero_file">Replace hero image (JPG, PNG, WebP under 4 MB)</label><input id="hero_file" name="hero_file" type="file" accept="image/jpeg,image/png,image/webp" />
                {content.hero_image && <label className="mt-2 flex gap-2"><input type="checkbox" name="reset_hero" />Go back to the default photo</label>}</div>
            )}
          </section>
        ))}
        <section className={card}><label className="label" htmlFor="shipping_pesos">Flat shipping fee in PHP (0 shows “To be confirmed”)</label>
          <input className="field max-w-xs" id="shipping_pesos" name="shipping_pesos" inputMode="decimal" defaultValue={content.shipping_flat_centavos / 100} /></section>
        <button className="btn-dark">Save content</button>
      </form>
    </>
  );
}
