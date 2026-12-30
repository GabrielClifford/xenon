'use client';

import { useEffect, useMemo, useRef, useState, type ElementType } from 'react';
import { ArrowDown, ArrowUp, BarChart3, Banknote, Box, MessageCircle, Minus, ShoppingBag, UserCheck, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { change, loadReport, type ChannelId, type ChannelReport, type DayRow } from '@/lib/channels';

const naira = (n: number) => '₦' + Math.round(n).toLocaleString('en-NG');
const short = (n: number) => (n >= 1e6 ? `₦${+(n / 1e6).toFixed(1)}m` : n >= 1e3 ? `₦${+(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}k` : `₦${Math.round(n)}`);
const card = 'rounded-2xl border border-slate-200 bg-white shadow-sm';
const dayLabel = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const longDay = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const sum = (r: DayRow[], k: 'visits' | 'chats' | 'orders' | 'revenue' | 'profit') => r.reduce((n, x) => n + x[k], 0);

type Metric = 'revenue' | 'orders' | 'visits' | 'profit' | 'chats';
const metricLabel: Record<Metric, string> = { revenue: 'Revenue', orders: 'Orders', visits: 'Visitors', profit: 'Profit', chats: 'Chats' };
const money = (m: Metric) => m === 'revenue' || m === 'profit';
const fmt = (m: Metric, v: number) => (money(m) ? naira(v) : String(Math.round(v)));

function Delta({ now, before, pts }: { now: number; before: number; pts?: boolean }) {
  if (pts) {
    const d = +(now - before).toFixed(1);
    if (d === 0) return <span className="inline-flex items-center gap-0.5 text-xs font-medium text-slate-400"><Minus className="h-3 w-3" />0%</span>;
    return <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${d > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{d > 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}{Math.abs(d)}%</span>;
  }
  const c = change(now, before);
  if (c === null) return <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-600"><ArrowUp className="h-3 w-3" />New</span>;
  if (c === 0) return <span className="inline-flex items-center gap-0.5 text-xs font-medium text-slate-400"><Minus className="h-3 w-3" />0%</span>;
  return <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${c > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{c > 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}{Math.abs(c)}%</span>;
}

/** Smooth curve through points (Catmull-Rom turned into Bezier). */
function curve(p: [number, number][]): string {
  if (!p.length) return '';
  if (p.length === 1) return `M${p[0][0]},${p[0][1]}`;
  let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] ?? p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

function Spark({ values, id }: { values: number[]; id: string }) {
  const W = 96, H = 40, max = Math.max(...values, 1), min = Math.min(...values, 0);
  const pts: [number, number][] = values.map((v, i) => [values.length > 1 ? (i * (W - 4)) / (values.length - 1) + 2 : W / 2, H - 4 - ((v - min) / (max - min || 1)) * (H - 10)]);
  const line = curve(pts);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-8 w-full shrink-0 sm:h-10 sm:w-24" aria-hidden>
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#2563eb" stopOpacity=".22" /><stop offset="1" stopColor="#2563eb" stopOpacity="0" /></linearGradient></defs>
      {pts.length > 1 && <path d={`${line} L${pts[pts.length - 1][0]},${H} L${pts[0][0]},${H} Z`} fill={`url(#${id})`} />}
      <path d={line} fill="none" stroke="#2563eb" strokeWidth="1.8" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Tile({ icon: Icon, label, value, now, before, pts, spark, id }: { icon: ElementType; label: string; value: string; now: number; before: number; pts?: boolean; spark?: number[]; id: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600 sm:h-9 sm:w-9"><Icon className="h-4 w-4" /></span>
        <p className="text-xs leading-tight text-slate-500 sm:text-sm">{label}</p>
      </div>
      <div className="mt-2 flex flex-col gap-2 sm:mt-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="font-display text-lg font-bold text-slate-900 sm:text-xl">{value}</p>
          <Delta now={now} before={before} pts={pts} />
        </div>
        {spark && spark.length > 1 && <Spark values={spark} id={id} />}
      </div>
    </div>
  );
}

function SalesChart({ cur, prev, metric }: { cur: DayRow[]; prev: DayRow[]; metric: Metric }) {
  const W = 700, H = 260, L = 50, R = 12, T = 14, B = 26;
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const a = cur.map((r) => r[metric]);
  const b = prev.map((r) => r[metric]);
  const rawMax = Math.max(...a, ...b, 1);
  const step = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const max = Math.ceil(rawMax / step) * step;
  const x = (i: number) => L + (cur.length > 1 ? (i * (W - L - R)) / (cur.length - 1) : 0);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const pa: [number, number][] = a.map((v, i) => [x(i), y(v)]);
  const pb: [number, number][] = b.map((v, i) => [x(i), y(v)]);
  const empty = a.every((v) => v === 0) && b.every((v) => v === 0);
  const labelsAt = cur.length <= 10 ? cur.map((_, i) => i) : Array.from({ length: 8 }, (_, k) => Math.round((k * (cur.length - 1)) / 7));
  const move = (clientX: number) => {
    const el = ref.current; if (!el || !cur.length) return;
    const r = el.getBoundingClientRect();
    const px = ((clientX - r.left) / r.width) * W;
    setHover(Math.max(0, Math.min(cur.length - 1, Math.round(((px - L) / (W - L - R)) * (cur.length - 1)))));
  };
  const h = hover != null ? cur[hover] : null;
  return (
    <div className="relative">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="h-64 w-full touch-pan-y" onPointerMove={(e) => move(e.clientX)} onPointerDown={(e) => move(e.clientX)} onPointerLeave={() => setHover(null)} role="img" aria-label={`${metricLabel[metric]} over time`}>
        <defs><linearGradient id="perf-area" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#2563eb" stopOpacity=".18" /><stop offset="1" stopColor="#2563eb" stopOpacity="0" /></linearGradient></defs>
        {[0, 1, 2, 3, 4].map((i) => { const v = (max * i) / 4; return (<g key={i}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e2e8f0" /><text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#94a3b8">{money(metric) ? short(v) : Math.round(v)}</text></g>); })}
        {labelsAt.map((i) => <text key={i} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="#94a3b8">{dayLabel(cur[i].d)}</text>)}
        {!empty && pa.length > 1 && <path d={`${curve(pa)} L${x(cur.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill="url(#perf-area)" />}
        {!empty && <path d={curve(pb)} fill="none" stroke="#93c5fd" strokeWidth="2" strokeDasharray="5 5" strokeLinecap="round" />}
        {!empty && <path d={curve(pa)} fill="none" stroke="#2563eb" strokeWidth="2.8" strokeLinecap="round" />}
        {empty && <text x={W / 2} y={H / 2} textAnchor="middle" fontSize="14" fill="#94a3b8">No activity yet. Share your tracked link to get started.</text>}
        {h && hover != null && <g><line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="#93c5fd" /><circle cx={x(hover)} cy={y(a[hover])} r="5.5" fill="#2563eb" stroke="#fff" strokeWidth="2" /></g>}
      </svg>
      {h && hover != null && (
        <div className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg bg-slate-900 px-3 py-2 text-xs text-white shadow-lg" style={{ left: `${Math.min(86, Math.max(14, (x(hover) / W) * 100))}%`, top: 0 }}>
          <p className="text-slate-300">{longDay(h.d)}</p>
          <p className="mt-0.5 flex items-center gap-2 text-sm font-semibold">{fmt(metric, a[hover])}{(() => { const pv = b[hover] ?? 0; const c = change(a[hover], pv); return c === null ? <span className="text-emerald-400">New</span> : <span className={c >= 0 ? 'text-emerald-400' : 'text-rose-400'}>{c >= 0 ? '↑' : '↓'} {Math.abs(c)}%</span>; })()}</p>
          <p className="text-slate-400">Before: {fmt(metric, b[hover] ?? 0)}</p>
        </div>
      )}
      <div className="mt-1 flex justify-center gap-5 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-blue-600" />This period</span>
        <span className="inline-flex items-center gap-1.5"><i className="h-0 w-4 border-t-2 border-dashed border-blue-300" />Previous period</span>
      </div>
    </div>
  );
}

const maskPhone = (p: string) => (p.length > 6 ? `${p.slice(0, 4)}•••${p.slice(-3)}` : p);
const TABS = [['overview', 'Overview'], ['sales', 'Sales analytics'], ['products', 'Product performance'], ['customers', 'Customer analytics']] as const;
type Tab = (typeof TABS)[number][0];

export default function PerformancePanel({ businessId, channel, name, hasChats }: { businessId: string; channel: ChannelId; name: string; hasChats: boolean }) {
  const [days, setDays] = useState(30);
  const [tab, setTab] = useState<Tab>('overview');
  const [metric, setMetric] = useState<Metric>('revenue');
  const [rep, setRep] = useState<ChannelReport | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    setFailed(false);
    loadReport(createClient(), businessId, channel, days).then((r) => live && setRep(r)).catch(() => live && (setFailed(true), setRep(null)));
    return () => { live = false; };
  }, [businessId, channel, days]);

  const m = useMemo(() => {
    if (!rep) return null;
    const c = rep.series, p = rep.prev;
    const t = (r: DayRow[]) => ({ rev: sum(r, 'revenue'), ord: sum(r, 'orders'), vis: sum(r, 'visits'), chats: sum(r, 'chats'), profit: sum(r, 'profit') });
    const tc = t(c), tp = t(p);
    const conv = (x: typeof tc) => (x.vis > 0 ? Math.min(100, (x.ord / x.vis) * 100) : 0);
    const aov = (x: typeof tc) => (x.ord > 0 ? x.rev / x.ord : 0);
    const retRate = (s: { customers: number; returning: number }) => (s.customers > 0 ? (s.returning / s.customers) * 100 : 0);
    return { c, p, tc, tp, conv, aov, retRate };
  }, [rep]);

  const metrics: Metric[] = hasChats ? ['revenue', 'orders', 'visits', 'chats', 'profit'] : ['revenue', 'orders', 'visits', 'profit'];

  return (
    <div className={`${card} p-5 sm:p-6`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">Performance</h2>
          <p className="text-sm text-slate-500">What {name} is bringing to your store</p>
        </div>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Period" className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-blue-500">
          <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option>
        </select>
      </div>

      <div className="mt-4 flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-1" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition ${tab === k ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:bg-white'}`}>{label}</button>
        ))}
      </div>

      {failed && <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">Stats are not available yet. Run the sales_channels.sql file and then the channel_report.sql file in the Supabase SQL Editor, then refresh.</p>}
      {!failed && !m && <div className="mt-4 h-64 animate-pulse rounded-xl bg-slate-100" />}

      {m && rep && tab === 'overview' && (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-3">
            <Tile id="s1" icon={ShoppingBag} label="Total sales" value={naira(m.tc.rev)} now={m.tc.rev} before={m.tp.rev} spark={m.c.map((r) => r.revenue)} />
            <Tile id="s2" icon={Box} label="Total orders" value={String(m.tc.ord)} now={m.tc.ord} before={m.tp.ord} spark={m.c.map((r) => r.orders)} />
            <Tile id="s3" icon={Users} label="Store sessions" value={String(m.tc.vis)} now={m.tc.vis} before={m.tp.vis} spark={m.c.map((r) => r.visits)} />
            <Tile id="s4" icon={BarChart3} label="Conversion rate" value={`${m.conv(m.tc).toFixed(2)}%`} now={m.conv(m.tc)} before={m.conv(m.tp)} pts spark={m.c.map((r) => (r.visits ? Math.min(100, (r.orders / r.visits) * 100) : 0))} />
            <Tile id="s5" icon={Banknote} label="Average order value" value={naira(m.aov(m.tc))} now={m.aov(m.tc)} before={m.aov(m.tp)} spark={m.c.map((r) => (r.orders ? r.revenue / r.orders : 0))} />
            <Tile id="s6" icon={UserCheck} label="Returning customer rate" value={`${m.retRate(rep.cust).toFixed(0)}%`} now={m.retRate(rep.cust)} before={m.retRate(rep.prevCust)} pts />
            {hasChats && <Tile id="s7" icon={MessageCircle} label="Chats started" value={String(m.tc.chats)} now={m.tc.chats} before={m.tp.chats} spark={m.c.map((r) => r.chats)} />}
          </div>
          <div className="rounded-2xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900"><BarChart3 className="h-5 w-5 text-blue-600" />Sales overview</h3>
              <div className="flex max-w-full gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 text-sm">
                {metrics.map((k) => <button key={k} onClick={() => setMetric(k)} className={`rounded-md px-3 py-1 font-medium transition ${metric === k ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-white'}`}>{metricLabel[k]}</button>)}
              </div>
            </div>
            <div className="mt-3"><SalesChart cur={m.c} prev={m.p} metric={metric} /></div>
            {metric === 'profit' && <p className="mt-2 text-xs text-slate-500">Profit counts products that have a cost price set. Add costs in Products to see the full picture.</p>}
          </div>
        </div>
      )}

      {m && rep && tab === 'sales' && (() => {
        const best = [...m.c].sort((x, y) => y.revenue - x.revenue)[0];
        const wk = [0, 0, 0, 0, 0, 0, 0];
        m.c.forEach((r) => { wk[(new Date(r.d + 'T12:00:00').getDay() + 6) % 7] += r.revenue; });
        const wmax = Math.max(...wk, 1);
        const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        return (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
              <div className="col-span-2 rounded-xl border border-slate-200 p-4 sm:col-span-1"><p className="text-sm text-slate-500">Best day</p><p className="font-display text-xl font-bold">{best && best.revenue > 0 ? naira(best.revenue) : '–'}</p><p className="text-xs text-slate-500">{best && best.revenue > 0 ? longDay(best.d) : 'No sales yet'}</p></div>
              <div className="rounded-xl border border-slate-200 p-4"><p className="text-sm text-slate-500">Average per day</p><p className="font-display text-xl font-bold">{naira(m.tc.rev / Math.max(1, m.c.length))}</p><Delta now={m.tc.rev} before={m.tp.rev} /></div>
              <div className="rounded-xl border border-slate-200 p-4"><p className="text-sm text-slate-500">Profit</p><p className="font-display text-xl font-bold">{naira(m.tc.profit)}</p><Delta now={m.tc.profit} before={m.tp.profit} /></div>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <h3 className="font-semibold text-slate-900">Sales by day of the week</h3>
              <div className="mt-3 flex h-32 items-end gap-2">
                {wk.map((v, i) => <div key={i} className="flex flex-1 flex-col items-center gap-1"><div className="w-full rounded-t-md bg-blue-500/80" style={{ height: `${Math.max(2, (v / wmax) * 100)}%` }} title={naira(v)} /><span className="text-xs text-slate-500">{names[i]}</span></div>)}
              </div>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[34rem] text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">Sessions</th>{hasChats && <th className="px-3 py-2">Chats</th>}<th className="px-3 py-2">Orders</th><th className="px-3 py-2">Sales</th><th className="px-3 py-2">Avg order</th><th className="px-3 py-2">Conv.</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {[...m.c].reverse().slice(0, 31).map((r) => (
                    <tr key={r.d}><td className="px-3 py-2 text-slate-700">{dayLabel(r.d)}</td><td className="px-3 py-2">{r.visits}</td>{hasChats && <td className="px-3 py-2">{r.chats}</td>}<td className="px-3 py-2">{r.orders}</td><td className="px-3 py-2 font-medium">{naira(r.revenue)}</td><td className="px-3 py-2">{r.orders ? naira(r.revenue / r.orders) : '–'}</td><td className="px-3 py-2">{r.visits ? `${Math.min(100, (r.orders / r.visits) * 100).toFixed(1)}%` : '–'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {m && rep && tab === 'products' && (
        <div className="mt-4">
          {rep.products.length === 0 ? <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">No product sales from {name} in this period yet.</p> : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[30rem] text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-2">Product</th><th className="px-3 py-2">Units</th><th className="px-3 py-2">Sales</th><th className="px-3 py-2">Profit</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {rep.products.map((p, i) => (
                    <tr key={p.name + i}>
                      <td className="px-3 py-2"><p className="font-medium text-slate-800">{p.name}</p><div className="mt-1 h-1.5 w-full max-w-[12rem] rounded bg-slate-100"><div className="h-1.5 rounded bg-blue-500" style={{ width: `${Math.max(3, (p.revenue / Math.max(1, rep.products[0].revenue)) * 100)}%` }} /></div></td>
                      <td className="px-3 py-2">{p.units}</td><td className="px-3 py-2 font-medium">{naira(p.revenue)}</td><td className="px-3 py-2">{p.profit == null ? <span className="text-slate-400">No cost set</span> : naira(p.profit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {m && rep && tab === 'customers' && (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            <Tile id="c1" icon={Users} label="Customers" value={String(rep.cust.customers)} now={rep.cust.customers} before={rep.prevCust.customers} />
            <Tile id="c2" icon={UserCheck} label="Returning" value={String(rep.cust.returning)} now={rep.cust.returning} before={rep.prevCust.returning} />
            <Tile id="c3" icon={Users} label="New customers" value={String(rep.cust.customers - rep.cust.returning)} now={rep.cust.customers - rep.cust.returning} before={rep.prevCust.customers - rep.prevCust.returning} />
            <Tile id="c4" icon={Banknote} label="Orders per customer" value={rep.cust.customers ? (m.tc.ord / rep.cust.customers).toFixed(1) : '0'} now={rep.cust.customers ? m.tc.ord / rep.cust.customers : 0} before={rep.prevCust.customers ? m.tp.ord / rep.prevCust.customers : 0} />
          </div>
          {rep.customers.length === 0 ? <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">No customers from {name} in this period yet.</p> : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[28rem] text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-2">Customer</th><th className="px-3 py-2">Orders</th><th className="px-3 py-2">Spent</th><th className="px-3 py-2">Last order</th><th className="px-3 py-2" /></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {rep.customers.map((c) => (
                    <tr key={c.phone}><td className="px-3 py-2 text-slate-700">{maskPhone(c.phone)}</td><td className="px-3 py-2">{c.orders}</td><td className="px-3 py-2 font-medium">{naira(c.spent)}</td><td className="px-3 py-2">{c.last ? dayLabel(c.last.slice(0, 10)) : ''}</td><td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${c.returning ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{c.returning ? 'Returning' : 'New'}</span></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
