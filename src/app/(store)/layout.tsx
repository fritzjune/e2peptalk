import { CartProvider } from '@/components/cart';
import Footer from '@/components/Footer';
import Header from '@/components/Header';
import { MotionRoot } from '@/components/motion';
import PeptalkCorner from '@/components/PeptalkCorner';
import { getContent } from '@/lib/data';

// Picks up stock and content changes made outside the admin actions.
export const revalidate = 60;

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const content = await getContent();
  return (
    <MotionRoot>
      <CartProvider>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-full focus:bg-ink focus:px-5 focus:py-3 focus:text-white">Skip to content</a>
        <Header />
        <main id="main">{children}</main>
        <Footer content={content} />
        <PeptalkCorner />
      </CartProvider>
    </MotionRoot>
  );
}
