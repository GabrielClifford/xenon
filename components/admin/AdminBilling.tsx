'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { PageSkeleton } from '@/components/Skeleton';

type Store = {
  business_id: string;
  business_name: string | null;
  city: string | null;
  published: boolean;
  owner_email: string | null;
  store_created_at: string;
  trial_ends_at: string | null;
  paid_through: string | null;
  cancel_at_period_end: boolean | null;
  last_payment_at: string | null;
  last_failed_at: string | null;
  plan_status: string;
};

type Payment = {
  id: string;
  owner_email: string | null;
  business_name: string | null;
  reference: string;
  amount_kobo: number;
  currency: string | null;
  status: string;
  channel: string | null;
  paid_at: string | null;
  created_at: string;
};

type Hook = {
  id: string;
  event_type: string;
  event_id: string | null;
  received_at: string;
  processed_at: string | null;
  error: string | null;
};

const statusStyle: Record<string, { label: string; cls: string }> = {
  active: { label: 'Active', cls: 'bg-green-100 text-green-800' },
  trial: { label: 'Trial', cls: 'bg-blue-100 text-blue-800' },
  grace: { label: 'Grace period', cls: 'bg-amber-100 text-amber-800' },
  cancelling: { label: 'Cancelling', cls: 'bg-orange-100 text-orange-800' },
  suspended: { label: 'Suspended', cls: 'bg-red-100 text-red-800' },
  no_plan: { label: 'No plan', cls: 'bg-slate-200 text-slate-600' },
};

const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const fmtTime = (d: string) =>
  new Date(d).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' });
const naira = (kobo: number) => '₦' + (Number(kobo) / 100).toLocaleString('en-NG');
const hookFailed = (h: Hook) => !!h.error || !h.processed_at;

export default function AdminBilling() {
  const supabase = useMemo(() => createClient(), []);
  const [state, setState] = useState<'loading' | 'signedout' | 'denied' | 'ready'>('loading');
  const [stores, setStores] = useState<Store[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [hooks, setHooks] = useState<Hook[]>([]);
  const [tab, setTab] = useState<'stores' | 'payments' | 'webhooks'>('stores');
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return setState('signedout');
      const { data: ok } = await supabase.rpc('xenon_is_platform_admin');
      if (!ok) return setState('denied');

      const [s, p, w] = await Promise.all([
        supabase.rpc('xenon_admin_billing_overview'),
        supabase.rpc('xenon_admin_payments', { p_limit: 100 }),
        supabase.rpc('xenon_admin_webhook_events', { p_limit: 100 }),
      ]);
      const firstErr = s.error || p.error || w.error;
      if (firstErr) setError(firstErr.message);
      setStores((s.data as Store[]) ?? []);
      setPayments((p.data as Payment[]) ?? []);
      setHooks((w.data as Hook[]) ?? []);
      setState('ready');
    })();
  }, [supabase]);

  if (state === 'loading') return <div className="mx-auto max-w-4xl p-6"><PageSkeleton /></div>;

  if (state === 'signedout') {
    return (
      <div className="mx-auto max-w-4xl p-6 text-sm text-slate-600">
        Please <Link href="/login" className="font-semibold text-blue-600">sign in</Link> first.
      </div>
    );
  }

  if (state === 'denied') {
    return <div className="mx-auto max-w-4xl p-6 text-sm text-slate-600">You don't have access to this page.</div>;
  }

  const countStatus = (s: string) => stores.filter((x) => x.plan_status === s).length;
  const needsAttention = hooks.filter(hookFailed).length;

  const needle = q.trim().toLowerCase();
  const shownStores = stores.filter((x) => {
    if (filter !== 'all' && x.plan_status !== filter) return false;
    if (!needle) return true;
    return (
      (x.business_name ?? '').toLowerCase().includes(needle) ||
      (x.owner_email ?? '').toLowerCase().includes(needle)
    );
  });

  const tabBtn = (id: typeof tab, label: string) => (
    <button
      key={id}
      onClick={() => setTab(id)}
      className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
        tab === id ? 'bg-blue-600 text-white' : 'border border-slate-300 text-slate-700 hover:bg-slate-50'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="mx-auto max-w-4xl p-6">
      <h1 className="text-2xl font-bold">Stores and billing</h1>
      <p className="mt-1 text-sm text-slate-500">
        Read-only. Status is worked out from the dates (3-day grace after a plan ends).{' '}
        <Link href="/admin/support" className="font-semibold text-blue-600">Support</Link>{' · '}
        <Link href="/admin/testimonials" className="font-semibold text-blue-600">Testimonials</Link>
      </p>

      <div className="mt-5 flex flex-wrap gap-2">
        {tabBtn('stores', `Stores (${stores.length})`)}
        {tabBtn('payments', `Payments (${payments.length})`)}
        {tabBtn('webhooks', `Webhooks${needsAttention ? ` · ${needsAttention} need attention` : ''}`)}
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {tab === 'stores' && (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {['active', 'trial', 'grace', 'cancelling', 'suspended'].map((s) => (
              <button
                key={s}
                onClick={() => setFilter(filter === s ? 'all' : s)}
                className={`rounded-xl border p-3 text-left ${
                  filter === s ? 'border-blue-500 bg-blue-50' : 'border-slate-200 bg-white'
                }`}
              >
                <p className="text-xl font-bold">{countStatus(s)}</p>
                <p className="text-xs text-slate-500">{statusStyle[s].label}</p>
              </button>
            ))}
          </div>

          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search store name or owner email"
            className="mt-4 w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500"
          />

          {shownStores.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              No stores match.
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
              {shownStores.map((x) => {
                const st = statusStyle[x.plan_status] ?? statusStyle.no_plan;
                return (
                  <div key={x.business_id} className="flex flex-wrap items-start gap-3 p-4">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">
                        {x.business_name || 'Unnamed store'}
                        {!x.published && <span className="ml-2 text-xs font-normal text-slate-400">not published</span>}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {[x.city, x.owner_email].filter(Boolean).join(' · ')}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {x.paid_through
                          ? `Paid through ${fmtDate(x.paid_through)}`
                          : x.trial_ends_at
                          ? `Trial ends ${fmtDate(x.trial_ends_at)}`
                          : 'No trial or payment on record'}
                        {x.last_payment_at && ` · last payment ${fmtDate(x.last_payment_at)}`}
                        {` · created ${fmtDate(x.store_created_at)}`}
                      </p>
                      {x.last_failed_at && (
                        <p className="mt-1 text-xs font-medium text-red-600">Last failed payment {fmtDate(x.last_failed_at)}</p>
                      )}
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${st.cls}`}>{st.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'payments' && (
        <div className="mt-6 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {payments.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">No payments yet.</p>
          ) : (
            payments.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{naira(p.amount_kobo)}</p>
                  <p className="truncate text-xs text-slate-500">
                    {[p.business_name, p.owner_email].filter(Boolean).join(' · ')}
                  </p>
                  <p className="truncate text-xs text-slate-400">
                    {p.reference}
                    {p.channel && ` · ${p.channel}`}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold text-slate-700">{p.status}</p>
                  <p className="text-xs text-slate-400">{fmtTime(p.paid_at ?? p.created_at)}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'webhooks' && (
        <div className="mt-6 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {hooks.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">No webhook events yet.</p>
          ) : (
            hooks.map((h) => {
              const bad = hookFailed(h);
              return (
                <div key={h.id} className="flex flex-wrap items-start gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{h.event_type}</p>
                    <p className="text-xs text-slate-400">Received {fmtTime(h.received_at)}</p>
                    {h.error && <p className="mt-1 break-words text-xs text-red-600">{h.error}</p>}
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      bad ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                    }`}
                  >
                    {h.error ? 'Failed' : h.processed_at ? 'Processed' : 'Not processed'}
                  </span>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}