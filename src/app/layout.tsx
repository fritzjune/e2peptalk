import type { Metadata, Viewport } from 'next';
import { Fraunces, Inter } from 'next/font/google';
import { siteUrl } from '@/lib/env';
import './globals.css';

const fraunces = Fraunces({ subsets: ['latin'], weight: ['900'], variable: '--font-fraunces', display: 'swap' });
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'E2 Peptalk — A little wellness. A lot to discover.', template: '%s | E2 Peptalk' },
  description: 'E2 Peptalk is a Filipino wellness storefront. Explore, learn, and discover — with honest product information.',
  openGraph: { siteName: 'E2 Peptalk', locale: 'en_PH', type: 'website' },
  other: { 'geo.region': 'PH', 'geo.placename': 'Philippines' },
};
export const viewport: Viewport = { themeColor: '#43c6d9' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-PH" className={`${fraunces.variable} ${inter.variable}`} data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
