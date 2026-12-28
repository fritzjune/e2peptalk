'use client';
import Link from 'next/link';
import { useState } from 'react';
import { countBy, filterOrders, summarize, timeline, topProducts, type AdminOrder, type Range } from '@/lib/analytics';
import { formatPHP } from '@/lib/format';
import { card } from '@/app/admin/ui';

const ranges: [Range, string][] = [['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['all', 'All time']];
const toggle = (on: boolean) => `min-h-10 rounded-full px-4 text-sm font-semibold ${on ? 'bg-ink text-white' : 'border border-ink/20 bg-white'}`;

const bucketLabel = (key: string) =>
  new Date(`${key.length === 7 ? `${key}-01` : key}T00:00:00Z`).toLocaleDateString('en-PH', { timeZone: 'UTC', month: 'short', ...(key.length === 7 ? { year: 'numeric' } : { day: 'numeric' }) });

export function DashboardCharts({ orders, now }: { orders: AdminOrder[]; now: string }) {
  const [range, setRange] = useState<Range>('30');
  const [includeTest, setIncludeTest] = useState(false);
  const [metric, setMetric] = useState<'orders' | 'revenue'>('orders');
  const [active, setActive] = useState<number | null>(null);

  const shown = filterOrders(orders, range, includeTest, now);
  const totals = summarize(shown);
  const series = timeline(shown, range, now);
  const max = Math.max(...series.map((b) => b[metric]), metric === 'orders' ? 1 : 100);
  const show = (value: number) => (metric === 'orders' ? `${value} ${value === 1 ? 'order' : 'orders'}` : formatPHP(value));
  const hidden = includeTest ? 0 : orders.filter((o) => o.is_test).length;
  const picked = active === null ? null : series[active];

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Date range" className="flex flex-wrap gap-2">
          {ranges.map(([value, label]) => <button key={value} type="button" aria-pressed={range === value} className={toggle(range === value)} onClick={() => { setRange(value); setActive(null); }}>{label}</button>)}
        </div>
        <label className="ml-auto flex items-center gap-2 text-sm"><input type="checkbox" checked={includeTest} onChange={(e) => setIncludeTest(e.target.checked)} />Include test orders{hidden > 0 && ` (${hidden} hidden)`}</label>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[['Paid revenue', formatPHP(totals.revenue)], ['Orders', totals.orders], ['Customers', totals.customers], ['Average paid order', formatPHP(totals.average)]].map(([label, value]) => (
          <div key={label} className={card}><p className="text-sm text-ink/60">{label}</p><p className="text-3xl font-bold">{value}</p></div>
        ))}
      </div>

      <section className={`${card} mt-6`}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-2xl">{metric === 'orders' ? 'Orders' : 'Paid revenue'} over time</h2>
          {(['orders', 'revenue'] as const).map((m) => <button key={m} type="button" aria-pressed={metric === m} className={toggle(metric === m)} onClick={() => setMetric(m)}>{m === 'orders' ? 'Orders' : 'Revenue'}</button>)}
        </div>
        <p aria-live="polite" className="mb-2 min-h-6 text-sm">
          {picked ? <><strong>{show(picked[metric])}</strong> · {bucketLabel(picked.key)}</> : <span className="text-ink/60">Hover or tab onto a bar for details. Peak scale: {show(max)}.</span>}
        </p>
        <div className="flex h-48 items-end gap-0.5 border-b border-ink/20" onMouseLeave={() => setActive(null)}>
          {series.map((b, i) => (
            <button key={b.key} type="button" aria-label={`${bucketLabel(b.key)}: ${show(b[metric])}`} onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)} className={`flex h-full min-w-0 flex-1 items-end justify-center ${active === i ? 'bg-mist' : ''}`}>
              <span className="w-full max-w-6 rounded-t bg-aqua-deep" style={{ height: `${(b[metric] / max) * 100}%` }} />
            </button>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs text-ink/60">
          <span>{series[0] && bucketLabel(series[0].key)}</span>
          {series.length > 1 && <span>{bucketLabel(series[series.length - 1].key)}</span>}
        </div>
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-semibold">View as table</summary>
          <div className="mt-2 max-h-64 overflow-auto">
            <table className="w-full text-left">
              <thead><tr className="border-b border-ink/10"><th className="py-1">Period</th><th>Orders</th><th>Paid revenue</th></tr></thead>
              <tbody>{series.map((b) => <tr key={b.key} className="border-b border-ink/5"><td className="py-1">{bucketLabel(b.key)}</td><td>{b.orders}</td><td>{formatPHP(b.revenue)}</td></tr>)}</tbody>
            </table>
          </div>
        </details>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Bars title="Most ordered" unit="units" rows={topProducts(shown)} href={(name) => (name === 'Other' ? null : `/admin/orders?q=${encodeURIComponent(name)}`)} />
        <Bars title="Fulfillment" unit="orders" rows={countBy(shown, ['pending', 'confirmed', 'processing', 'shipped', 'completed', 'cancelled'], (o) => o.fulfillment_status)} href={(s) => `/admin/orders?fulfillment=${s}`} />
        <Bars title="Payment" unit="orders" rows={countBy(shown, ['unpaid', 'awaiting_verification', 'paid', 'failed', 'refunded'], (o) => o.payment_status)} href={(s) => `/admin/orders?payment=${s}`} />
      </div>
    </>
  );
}

function Bars({ title, unit, rows, href }: { title: string; unit: string; rows: { label: string; value: number }[]; href: (label: string) => string | null }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <section className={card}>
      <h2 className="text-2xl">{title}</h2>
      <p className="mb-3 text-xs text-ink/60">Number of {unit}. Select a row to see the orders.</p>
      {rows.length === 0 ? <p className="text-sm">Nothing yet.</p> : (
        <ul className="space-y-2">
          {rows.map((r) => {
            const link = href(r.label);
            const body = (
              <>
                <span className="flex justify-between text-sm"><span className="capitalize">{r.label}</span><strong>{r.value}</strong></span>
                <span className="mt-1 block h-2.5"><span className="block h-full rounded-r bg-aqua-deep" style={{ width: `${(r.value / max) * 100}%` }} /></span>
              </>
            );
            return <li key={r.label}>{link ? <Link href={link} className="block rounded-lg px-1 py-0.5 hover:bg-mist">{body}</Link> : <div className="px-1 py-0.5">{body}</div>}</li>;
          })}
        </ul>
      )}
    </section>
  );
}
