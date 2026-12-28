import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { logout } from '../actions';

export default async function Panel({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
      <header className="bg-ink text-white">
        <nav aria-label="Admin" className="wrap flex flex-wrap items-center gap-x-6 py-3 text-sm font-semibold">
          <span className="mr-auto font-display text-lg font-black">E2 Admin</span>
          {[['Overview', '/admin'], ['Products', '/admin/products'], ['Orders', '/admin/orders'], ['Content', '/admin/content'], ['View site', '/']].map(([l, h]) => <Link key={h} href={h} className="py-2 hover:text-aqua">{l}</Link>)}
          <form action={logout}><button className="py-2 hover:text-aqua">Sign out</button></form>
        </nav>
      </header>
      <main className="wrap py-8">{children}</main>
    </>
  );
}
