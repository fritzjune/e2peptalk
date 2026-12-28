import type { Metadata } from 'next';
import Link from 'next/link';
import { hasSupabase } from '@/lib/env';
import { userClient } from '@/lib/supabase/server';
import { signOut } from './actions';
import SignIn from './SignIn';

export const metadata: Metadata = { title: 'Your account', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function Account() {
  const user = hasSupabase ? (await (await userClient()).auth.getUser()).data.user : null;
  return (
    <div className="wrap py-16">
      <h1 className="text-5xl">Your account</h1>
      {!hasSupabase ? <p className="mt-6">Accounts are not switched on yet. (Connect Supabase to enable them.)</p>
        : !user ? <><p className="mt-4 text-ink/70">No password needed. We’ll email you a link.</p><SignIn /></>
        : (
          <div className="mt-6 space-y-4">
            <p>Signed in as <strong>{user.email}</strong></p>
            <div className="flex flex-wrap gap-3">
              <Link href="/account/orders" className="btn-dark">Order history</Link>
              <form action={signOut}><button className="btn-line">Sign out</button></form>
            </div>
          </div>
        )}
    </div>
  );
}
