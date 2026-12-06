'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { CheckCircle2, Clock, FileText, ShieldCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { BILLING_CHANGED, BILLING_RENEW } from '@/components/BillingBanner';
import { GRACE_DAYS, SUB_COLS, PLAN_NAME, PLAN_PRICE, TRIAL_DAYS, billingState, fmtDate, naira, plural, type Status, type SubRow } from '@/lib/billing';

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

  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [waiting, setWaiting] = useState(false); // returned from the payment page; waiting for Paystack to confirm
  const [tries, setTries] = useState(0);
  const live = useRef(true);

  const load = useCallback(async () => {
    const [s, p] = await Promise.all([
      supabase.from('xenon_subscriptions').select(SUB_COLS).eq('owner_id', user.id).maybeSingle(),
      supabase.from('xenon_payments').select('id,provider,reference,amount_kobo,currency,status,channel,paid_at,created_at').eq('owner_id', user.id).order('created_at', { ascending: false }).limit(60),
    ]);
    if (!live.current) return null;
    if (s.error || p.error) setErr('Could not load your billing details. Please refresh and try again.');
    const row = (s.data as SubRow | null) ?? null;
    setSub(row);
    setPays((p.data as Payment[] | null) ?? []);
    return row;
  }, [supabase, user.id]);

  useEffect(() => {
    live.current = true;
    load();
    try { if (window.sessionStorage.getItem('xenon.billing.ref')) setWaiting(true); } catch { /* ignore */ }
    return () => { live.current = false; };
  }, [load]);

  // after paying, the subscription turns on only when Paystack's signed confirmation reaches our server. Here we just watch for it.
  useEffect(() => {
    if (!waiting) return;
    if (sub && billingState(sub).status === 'active') {
      try { window.sessionStorage.removeItem('xenon.billing.ref'); } catch { /* ignore */ }
      setWaiting(false); setNote('Payment confirmed. Your subscription is active.');
      return;
    }
    if (tries >= 20) return;
    const t = setTimeout(() => { setTries((n) => n + 1); load(); }, 3000);
    return () => clearTimeout(t);
  }, [waiting, tries, sub, load]);

  // let the dashboard banner and lock know the subscription may have changed
  useEffect(() => {
    if (sub !== undefined) window.dispatchEvent(new Event(BILLING_CHANGED));
  }, [sub?.paid_through, sub?.cancel_at_period_end]); // eslint-disable-line react-hooks/exhaustive-deps

  async function token() {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? '';
  }

  async function post(path: string, body?: object) {
    const res = await fetch(path, { method: 'POST', headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) });
    const data = (await res.json().catch(() => ({}))) as { url?: string; reference?: string; error?: string; status?: string };
    if (!res.ok && !data.error) data.error = `Something went wrong on our side (error ${res.status}). Please try again.`;
    return { ok: res.ok, data };
  }

  async function pay() {
    setBusy('pay'); setNote(''); setErr('');
    const r = await post('/api/billing/paystack/checkout');
    if (!r.ok || !r.data.url) { setBusy(''); return setErr(r.data.error ?? 'We could not open the payment page.'); }
    try { if (r.data.reference) window.sessionStorage.setItem('xenon.billing.pending', r.data.reference); } catch { /* ignore */ }
    window.location.href = r.data.url;
  }

  // the "Renew now" button in the banner starts the payment when this page is already showing
  const payRef = useRef(pay);
  payRef.current = pay;
  useEffect(() => {
    const go = () => { payRef.current?.(); };
    window.addEventListener(BILLING_RENEW, go);
    return () => window.removeEventListener(BILLING_RENEW, go);
  }, []);

  async function manage() {
    setBusy('manage'); setErr('');
    const r = await post('/api/billing/paystack/manage');
    setBusy('');
    if (!r.ok || !r.data.url) return setErr(r.data.error ?? 'We could not open the payment options.');
    window.open(r.data.url, '_blank', 'noopener');
  }

  async function check() {
    let ref = '';
    try { ref = window.sessionStorage.getItem('xenon.billing.ref') ?? ''; } catch { /* ignore */ }
    if (!ref) return;
    setBusy('check'); setErr('');
    const r = await post('/api/billing/paystack/sync', { reference: ref });
    setBusy('');
    if (r.data.status === 'paid') { await load(); return; }
    setNote(r.data.status === 'problem' ? 'Your payment went through but we could not match it to your account. Please contact support.' : 'Your payment is not confirmed yet. Please check again in a minute.');
  }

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
        <div className={`${card} mt-5 text-sm text-slate-600`}>
          <p>Your account is not on a paid plan yet. The {TRIAL_DAYS}-day free trial is for new stores, and your store will not be locked.</p>
          {waiting && (
            <div className="mt-3 rounded-xl bg-blue-50 p-3 text-blue-900">
              <p>Confirming your payment with Paystack. This usually takes a few seconds.</p>
              {tries >= 3 && (
                <button onClick={check} disabled={busy === 'check'} className="mt-2 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60">
                  {busy === 'check' ? 'Checking...' : 'Check payment status'}
                </button>
              )}
            </div>
          )}
          {note && <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-emerald-800" role="status">{note}</p>}
          <button onClick={pay} disabled={busy === 'pay'} className="mt-4 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:bg-slate-300">
            {busy === 'pay' ? 'Opening payment...' : `Subscribe, ${naira(PLAN_PRICE)}/month`}
          </button>
        </div>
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

            {waiting && (
              <div className="mt-5 rounded-xl bg-blue-50 p-3 text-sm text-blue-900">
                <p>Confirming your payment with Paystack. This usually takes a few seconds.</p>
                {tries >= 3 && (
                  <button onClick={check} disabled={busy === 'check'} className="mt-2 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60">
                    {busy === 'check' ? 'Checking...' : 'Check payment status'}
                  </button>
                )}
              </div>
            )}
            {note && <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{note}</p>}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              {(st.status !== 'active' || st.cancelsAtPeriodEnd) && (
                <button onClick={pay} disabled={busy === 'pay'} className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:bg-slate-300">
                  {busy === 'pay' ? 'Opening payment...' : st.status === 'trial' ? `Subscribe now, ${naira(PLAN_PRICE)}/month` : `Renew subscription, ${naira(PLAN_PRICE)}`}
                </button>
              )}
              {sub.provider_subscription && (
                <button onClick={manage} disabled={busy === 'manage'} className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
                  {busy === 'manage' ? 'Opening...' : 'Manage payment options'}
                </button>
              )}
              <span className="text-xs text-slate-400">Secure payment by Paystack. Cards renew automatically each month.</span>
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
