import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { hasSupabase } from '@/lib/env';
import { formatDate, formatPHP } from '@/lib/format';
import { userClient } from '@/lib/supabase/server';
import type { Order } from '@/lib/types';

export const metadata: Metadata = { title: 'Order history', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function Orders() {
  if (!hasSupabase) redirect('/account');
  const db = await userClient();
  const user = (await db.auth.getUser()).data.user;
  if (!user) redirect('/account');
  const { data } = await db.from('orders').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
  const orders = (data ?? []) as Order[];
  return (
    <div className="wrap py-16">
      <h1 className="text-5xl">Order history</h1>
      {orders.length === 0 ? <p className="mt-6">No orders yet, mamsh.</p> : (
        <ul className="mt-8 divide-y divide-ink/10">
          {orders.map((o) => (
            <li key={o.id} className="flex flex-wrap justify-between gap-2 py-4">
              <Link className="font-semibold underline" href={`/order/${o.id}?t=${o.public_token}`}>{o.reference} · {formatDate(o.created_at)}</Link>
              <span className="text-sm">{o.payment_status.replace(/_/g, ' ')} · {o.fulfillment_status} · {formatPHP(o.total_centavos)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
