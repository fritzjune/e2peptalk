import Link from 'next/link';
import type { SiteContent } from '@/lib/content';
import { parsePairs, whatsappLink } from '@/lib/format';

const safe = (href: string) => /^(\/(?!\/)|https?:\/\/|mailto:|tel:)/i.test(href);

export default function Footer({ content }: { content: SiteContent }) {
  const links = parsePairs(content.footer_links, '|').filter(([, h]) => safe(h));
  const social = parsePairs(content.social_links, '|').filter(([, h]) => safe(h));
  const whatsapp = whatsappLink(content.contact_whatsapp);
  return (
    <footer className="bg-ink text-white">
      <div className="wrap grid gap-10 py-16 md:grid-cols-[2fr_1fr_1fr]">
        <div>
          <p className="font-display text-4xl font-black sm:text-5xl">E2 Peptalk<span className="text-aqua">.</span></p>
          <p className="mt-3 text-white/80">A little wellness. A lot to discover.</p>
          <p className="mt-1 text-gold">Curious ka? Let’s talk. 💗</p>
          {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn-aqua mt-5">Ask us on WhatsApp</a>}
        </div>
        <nav aria-label="Footer">
          <h2 className="mb-3 font-sans text-xs font-semibold uppercase tracking-widest text-gold">Explore</h2>
          {[['Shop', '/shop'], ['About', '/about'], ['Contact', '/contact'], ...links].map(([l, h]) => <Link key={l + h} href={h} className="block py-1.5 hover:text-aqua">{l}</Link>)}
        </nav>
        {social.length > 0 && (
          <div>
            <h2 className="mb-3 font-sans text-xs font-semibold uppercase tracking-widest text-gold">Follow</h2>
            {social.map(([l, h]) => <a key={l} href={h} target="_blank" rel="noopener noreferrer" className="block py-1.5 hover:text-aqua">{l}</a>)}
          </div>
        )}
      </div>
      <p className="wrap border-t border-white/15 py-6 text-xs text-white/60">© {new Date().getFullYear()} E2 Peptalk · Philippines. Information here is general and is not medical advice.</p>
    </footer>
  );
}
