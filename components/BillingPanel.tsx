'use client';

import { useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { CheckCircle2, Clock, FileText, ShieldCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { GRACE_DAYS, PLAN_NAME, PLAN_PRICE, TRIAL_DAYS, billingState, fmtDate, naira, plural, type Status, type SubRow } from '@/lib/billing';

export type Payment = {
  id: string;
  provider: string;
  reference: string;
  amount_kobo: number;
  currency: string;
  status: string;
  channel: string | null;
  paid_at: string | null;
  created_at: string;
};

const BADGE: Record<Status, string> = {
  trial: 'bg-blue-50 text-blue-700',
  active: 'bg-emerald-50 text-emerald-700',
  past_due: 'bg-amber-50 text-amber-700',
  suspended: 'bg-red-50 text-red-700',
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
const provName = (p: string) => (p === 'paystack' ? 'Paystack' : p === 'flutterwave' ? 'Flutterwave' : p);

function openReceipt(p: Payment, who: string) {
  const w = window.open('', '_blank');
  if (!w) return;
  const when = fmtDate(p.paid_at ?? p.created_at);
  w.document.write(`<!doctype html><title>Receipt ${esc(p.reference)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:520px;margin:40px auto;padding:0 20px;color:#0f172a}
h1{font-size:22px;margin:0}table{width:100%;border-collapse:collapse;margin-top:24px}td{padding:10px 0;border-bottom:1px solid #e2e8f0;font-size:14px}
td:last-child{text-align:right}.big{font-size:28px;font-weight:700;margin-top:16px}small{color:#64748b}button{margin-top:24px;padding:10px 18px;border:0;border-radius:10px;background:#2563eb;color:#fff;font-weight:600;cursor:pointer}
@media print{button{display:none}}</style>
<h1>Xenon</h1><small>Payment receipt</small>
<p class="big">${esc(naira(p.amount_kobo / 100))}</p>
<table>
<tr><td>Plan</td><td>${esc(PLAN_NAME)} (monthly)</td></tr>
<tr><td>Paid by</td><td>${esc(who)}</td></tr>
<tr><td>Date</td><td>${esc(when)}</td></tr>
<tr><td>Payment method</td><td>${esc(provName(p.provider))}${p.channel ? ' · ' + esc(p.channel) : ''}</td></tr>
<tr><td>Reference</td><td>${esc(p.reference)}</td></tr>
<tr><td>Status</td><td>Paid</td></tr></table>
<button onclick="window.print()">Print or save as PDF</button>`);
  w.document.close();
}

export default function BillingPanel({ user }: { user: User }) {
  const supabase = useMemo(() => createClient(), []);
  const [sub, setSub] = useState<SubRow | null | undefined>(undefined);
  const [pays, setPays] = useState<Payment[]>([]);
  const [err, setErr] = useState('');

  useEffect(() => {
    let live = true;
    (async () => {
      const [s, p] = await Promise.all([
        supabase.from('xenon_subscriptions').select('*').eq('owner_id', user.id).maybeSingle(),
        supabase.from('xenon_payments').select('id,provider,reference,amount_kobo,currency,status,channel,paid_at,created_at').eq('owner_id', user.id).order('created_at', { ascending: false }).limit(60),
      ]);
      if (!live) return;
      if (s.error || p.error) setErr('Could not load your billing details. Please refresh and try again.');
      setSub((s.data as SubRow | null) ?? null);
      setPays((p.data as Payment[] | null) ?? []);
    })();
    return () => { live = false; };
  }, [supabase, user.id]);

  const card = 'rounded-2xl border border-slate-200 bg-white p-5';

  if (sub === undefined) return <div><div className="h-8 w-40 rounded-lg bg-slate-100" /><div className="mt-4 h-56 rounded-2xl bg-slate-100" /></div>;

  const st = sub ? billingState(sub) : null;
  const dateLabel = !st ? '' : st.status === 'trial' ? 'Trial ends' : st.status === 'active' ? (st.cancelsAtPeriodEnd ? 'Ends on' : 'Next renewal') : st.status === 'past_due' ? 'Expired on' : 'Suspended since';

  return (
    <div>
      <h1 className="font-display text-2xl font-bold text-slate-900">Billing</h1>
      <p className="mt-1 text-sm text-slate-500">Your Xenon subscription. This is separate from the payments your customers make in your store.</p>
      {err && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{err}</p>}

      {!sub || !st ? (
        <div className={`${card} mt-5 text-sm text-slate-600`}>Your account is not on a paid plan yet. The {TRIAL_DAYS}-day free trial is for new stores, and your store will not be locked. Online subscription opens in the next update.</div>
      ) : (
        <>
          <div className={`${card} mt-5`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Current plan</p>
                <p className="mt-1 text-xl font-bold text-slate-900">{PLAN_NAME}</p>
                <p className="text-sm text-slate-500">{naira(PLAN_PRICE)} per month</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${BADGE[st.status]}`}>{st.label}</span>
            </div>

            <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
              <div><dt className="text-xs text-slate-400">Monthly price</dt><dd className="mt-0.5 text-sm font-semibold">{naira(PLAN_PRICE)}</dd></div>
              <div><dt className="text-xs text-slate-400">{dateLabel}</dt><dd className="mt-0.5 text-sm font-semibold">{fmtDate(st.endsAt)}</dd></div>
              <div>
                <dt className="text-xs text-slate-400">{st.status === 'past_due' ? 'Store stays online until' : st.status === 'suspended' ? 'Store' : 'Time left'}</dt>
                <dd className="mt-0.5 text-sm font-semibold">
                  {st.status === 'past_due' && st.graceEndsAt ? fmtDate(st.graceEndsAt) : st.status === 'suspended' ? 'Offline' : plural(st.daysLeft, 'day')}
                </dd>
              </div>
            </dl>

            <div className={`mt-5 flex items-start gap-3 rounded-xl p-3 text-sm ${st.status === 'suspended' ? 'bg-red-50 text-red-800' : st.status === 'past_due' ? 'bg-amber-50 text-amber-900' : 'bg-slate-50 text-slate-700'}`}>
              {st.status === 'active' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <Clock className="mt-0.5 h-4 w-4 shrink-0" />}
              <p>
                {st.status === 'trial' && `Your free trial has ${plural(st.daysLeft, 'day')} left. No payment is needed until it ends.`}
                {st.status === 'active' && (st.cancelsAtPeriodEnd ? `Your subscription will not renew. Your store stays online until ${fmtDate(st.endsAt)}.` : `Your subscription is active. It renews on ${fmtDate(st.endsAt)}.`)}
                {st.status === 'past_due' && st.graceEndsAt && `Your subscription has expired. Your store is still online until ${fmtDate(st.graceEndsAt)}. Renew before then to avoid a suspension.`}
                {st.status === 'suspended' && 'Your store is suspended and paid dashboard features are locked. Your products, orders, customers and settings are safe. Renew to bring everything back.'}
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button disabled className="rounded-xl bg-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-500">
                {st.status === 'trial' ? 'Subscribe now' : 'Renew subscription'}
              </button>
              <span className="text-xs text-slate-400">Online payment is being switched on. It will appear here in the next update.</span>
            </div>
          </div>

          <div className={`${card} mt-5`}>
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900"><FileText className="h-4 w-4" /> Payment history</h2>
            {pays.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No payments yet. Receipts will appear here after your first payment.</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-sm">
                  <thead className="text-xs text-slate-400">
                    <tr><th className="py-2 font-medium">Date</th><th className="font-medium">Amount</th><th className="font-medium">Status</th><th className="text-right font-medium">Receipt</th></tr>
                  </thead>
                  <tbody>
                    {pays.map((p) => (
                      <tr key={p.id} className="border-t border-slate-100">
                        <td className="py-2.5">{fmtDate(p.paid_at ?? p.created_at)}</td>
                        <td>{naira(p.amount_kobo / 100)}</td>
                        <td>
                          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${p.status === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                            {p.status === 'success' ? 'Paid' : 'Failed'}
                          </span>
                        </td>
                        <td className="text-right">
                          {p.status === 'success' ? (
                            <button onClick={() => openReceipt(p, user.email ?? '')} className="text-xs font-semibold text-blue-600 hover:underline">View receipt</button>
                          ) : <span className="text-xs text-slate-300">-</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className={`${card} mt-5`}>
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900"><ShieldCheck className="h-4 w-4" /> How your subscription works</h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>Every new store gets {TRIAL_DAYS} days free, with no card needed.</li>
              <li>If payment does not go through, your store stays online for {GRACE_DAYS} more days while we remind you to renew.</li>
              <li>After that, your online store is paused and paid dashboard features are locked.</li>
              <li>Nothing is ever deleted. Your products, orders, customers and settings stay safe, and everything returns once payment is confirmed.</li>
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
