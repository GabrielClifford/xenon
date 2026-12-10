'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowDown, ArrowUp, Check, LifeBuoy, Minus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { change, loadStats, type ChannelId, type ChannelStats } from '@/lib/channels';

export type ChannelLook = {
  name: string;
  tagline: string;
  chips: [string, string, string];
  primary: 'chats' | 'visits'; // what the first tile and the chart count
  primaryLabel: string;
  gradient: string; // tailwind gradient classes for the banner
  logo: ReactNode;
};

const naira = (n: number) => '₦' + Math.round(n).toLocaleString('en-NG');
const card = 'rounded-2xl border border-slate-200 bg-white shadow-sm';

function Delta({ now, before }: { now: number; before: number }) {
  const c = change(now, before);
  if (c === null) return <span className="inline-flex items-center gap-0.5 text-xs font-medium text-emerald-600"><ArrowUp className="h-3 w-3" />New</span>;
  if (c === 0) return <span className="inline-flex items-center gap-0.5 text-xs font-medium text-slate-400"><Minus className="h-3 w-3" />0%</span>;
  const up = c > 0;
  return <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${up ? 'text-emerald-600' : 'text-rose-600'}`}>{up ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}{Math.abs(c)}%</span>;
}

function Chart({ points, second }: { points: { d: string; a: number; b: number }[]; second: string }) {
  const W = 640, H = 180, P = 8;
  const max = Math.max(1, ...points.flatMap((p) => [p.a, p.b]));
  const x = (i: number) => P + (points.length <= 1 ? 0 : (i * (W - 2 * P)) / (points.length - 1));
  const y = (v: number) => H - P - (v / max) * (H - 2 * P - 14);
  const line = (k: 'a' | 'b') => points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(' ');
  const label = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const empty = points.every((p) => p.a === 0 && p.b === 0);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-44 w-full" role="img" aria-label="Activity over time">
        {[0, 1, 2, 3].map((i) => <line key={i} x1={P} x2={W - P} y1={P + 14 + (i * (H - 2 * P - 14)) / 3} y2={P + 14 + (i * (H - 2 * P - 14)) / 3} stroke="#e2e8f0" strokeWidth="1" />)}
        {!empty && <path d={line('b')} fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinejoin="round" />}
        {!empty && <path d={line('a')} fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinejoin="round" />}
        {empty && <text x={W / 2} y={H / 2} textAnchor="middle" fontSize="14" fill="#94a3b8">No activity yet. Share your link to get started.</text>}
      </svg>
      <div className="mt-1 flex justify-between text-xs text-slate-400">
        <span>{points[0] ? label(points[0].d) : ''}</span>
        <span>{points.length ? label(points[points.length - 1].d) : ''}</span>
      </div>
      <div className="mt-2 flex gap-4 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5"><i className="h-2 w-4 rounded bg-blue-600" />{'Main activity'}</span>
        <span className="inline-flex items-center gap-1.5"><i className="h-2 w-4 rounded bg-amber-500" />{second}</span>
      </div>
    </div>
  );
}

/** Shared layout for every sales channel page: banner, Performance Overview, then whatever the channel adds (children), then help. */
export default function ChannelPage({
  businessId, channel, look, connected, onBack, children,
}: {
  businessId: string; channel: ChannelId; look: ChannelLook; connected: boolean; onBack: () => void; children: ReactNode;
}) {
  const [days, setDays] = useState(30);
  const [stats, setStats] = useState<ChannelStats | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    setFailed(false);
    loadStats(createClient(), businessId, channel, days).then((s) => live && setStats(s)).catch(() => live && (setFailed(true), setStats(null)));
    return () => { live = false; };
  }, [businessId, channel, days]);

  const cur = stats?.current, prev = stats?.previous;
  const conv = (t?: { visits: number; orders: number }) => (t && t.visits > 0 ? Math.min(100, (t.orders / t.visits) * 100) : 0);
  const p = look.primary;
  const tiles = useMemo(() => [
    { label: look.primaryLabel, now: cur?.[p] ?? 0, before: prev?.[p] ?? 0, show: (v: number) => String(v) },
    { label: `Orders from ${look.name}`, now: cur?.orders ?? 0, before: prev?.orders ?? 0, show: (v: number) => String(v) },
    { label: 'Revenue', now: cur?.revenue ?? 0, before: prev?.revenue ?? 0, show: naira },
    { label: 'Conversion rate', now: conv(cur), before: conv(prev), show: (v: number) => `${v.toFixed(1)}%` },
  ], [cur, prev, look, p]);
  const points = (stats?.series ?? []).map((s) => ({ d: s.d, a: s[p], b: s.orders }));

  return (
    <div className="space-y-6">
      <button onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" />Sales channels</button>

      <div className={`overflow-hidden rounded-2xl bg-gradient-to-br ${look.gradient} p-5 text-white shadow-sm sm:p-7`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">{look.logo}</span>
            <div>
              <h1 className="font-display text-2xl font-bold sm:text-3xl">{look.name}</h1>
              <p className="text-sm text-white/80">{look.tagline}</p>
            </div>
          </div>
          {connected
            ? <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-4 py-2 text-sm font-semibold"><Check className="h-4 w-4" />Connected</span>
            : <a href="#connect" className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 shadow-sm transition hover:bg-slate-100">Connect {look.name}</a>}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {look.chips.map((c) => <span key={c} className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium"><Check className="h-3.5 w-3.5" />{c}</span>)}
        </div>
      </div>

      <div className={`${card} p-5 sm:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">Performance Overview</h2>
            <p className="text-sm text-slate-500">Last {days} days, compared with the {days} days before</p>
          </div>
          <div className="flex rounded-lg border border-slate-200 p-0.5 text-sm">
            {[7, 30, 90].map((d) => <button key={d} onClick={() => setDays(d)} className={`rounded-md px-3 py-1 font-medium transition ${days === d ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'}`}>{d}d</button>)}
          </div>
        </div>
        {failed ? (
          <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">Stats are not available yet. Run the sales_channels.sql file in Supabase, then refresh.</p>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {tiles.map((t) => (
                <div key={t.label} className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-medium text-slate-500">{t.label}</p>
                  <p className="mt-1 font-display text-2xl font-bold text-slate-900">{stats ? t.show(t.now) : '–'}</p>
                  {stats && <Delta now={t.now} before={t.before} />}
                </div>
              ))}
            </div>
            <div className="mt-5">{stats ? <Chart points={points} second="Orders" /> : <div className="h-44 animate-pulse rounded-xl bg-slate-100" />}</div>
          </>
        )}
      </div>

      {children}

      <div className={`${card} flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6`}>
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><LifeBuoy className="h-5 w-5" /></span>
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">Need help?</h2>
            <p className="text-sm text-slate-500">Questions about setting up {look.name}? Our team replies by email.</p>
          </div>
        </div>
        <a href="mailto:support@xenonofficial.com?subject=Help%20with%20sales%20channels" className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">Email support</a>
      </div>
    </div>
  );
}
