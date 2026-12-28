import type { Metadata } from 'next';
import { TalkButton } from '@/components/PeptalkCorner';
import { getContent } from '@/lib/data';
import { parsePairs, whatsappLink } from '@/lib/format';

export const metadata: Metadata = { title: 'Contact', description: 'Get in touch with E2 Peptalk.', alternates: { canonical: '/contact' } };

export default async function Contact() {
  const c = await getContent();
  const rows = [
    ['Email', c.contact_email, `mailto:${c.contact_email}`],
    ['Phone', c.contact_phone, `tel:${c.contact_phone.replace(/\s/g, '')}`],
    ['Location', c.contact_address, ''],
    ['Hours', c.contact_hours, ''],
  ].filter(([, v]) => v);
  const social = parsePairs(c.social_links, '|').filter(([, h]) => h.startsWith('https://'));
  const whatsapp = whatsappLink(c.contact_whatsapp);
  return (
    <div className="wrap grid gap-12 py-16 md:grid-cols-2">
      <div>
        <p className="eyebrow">Contact</p>
        <h1 className="mt-3 text-5xl sm:text-7xl">Let’s talk, mareh. 💗</h1>
        <p className="mt-5 max-w-md text-lg text-ink/70">For questions about orders and the catalog. For medical questions, please see a qualified healthcare professional.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <TalkButton className="btn-dark" />
          {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn-line">Ask us on WhatsApp</a>}
        </div>
        {whatsapp && <p className="mt-3 text-sm text-ink/60">WhatsApp is for questions only. We don’t take orders or payments by chat.</p>}
      </div>
      <dl className="divide-y divide-ink/10 rounded-[2.5rem] bg-mist px-8 py-4">
        {rows.map(([k, v, href]) => <div key={k} className="py-5"><dt className="eyebrow">{k}</dt><dd className="mt-1 text-xl font-semibold">{href ? <a href={href} className="underline">{v}</a> : v}</dd></div>)}
        {!c.contact_email && !c.contact_phone && <div className="py-5">Direct contact details are being set up. Balik ka soon! ♡</div>}
        {social.length > 0 && <div className="flex flex-wrap gap-4 py-5">{social.map(([l, h]) => <a key={h} href={h} target="_blank" rel="noopener noreferrer" className="font-semibold underline">{l}</a>)}</div>}
      </dl>
    </div>
  );
}
