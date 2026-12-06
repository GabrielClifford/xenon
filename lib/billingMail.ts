// Server only. Sends the billing emails once each, using the same email setup and log as order notifications.
import type { SupabaseClient } from '@supabase/supabase-js';
import { admin, logged, sendEmail, siteUrl } from '@/lib/notifications/server';
import { billingState, type SubRow } from './billing';
import { dueNotice } from './billingNotices';
import { noticeMail, paymentMail } from './billingEmails';

type Target = { business_id: string; store: string; email: string };

async function targetFor(db: SupabaseClient, ownerId: string): Promise<Target | null> {
  const { data: b } = await db.from('businesses').select('id,name').eq('owner_id', ownerId).limit(1).maybeSingle();
  if (!b) return null;
  const u = await db.auth.admin.getUserById(ownerId);
  const email = u.data.user?.email;
  return email ? { business_id: b.id as string, store: b.name as string, email } : null;
}

async function send(db: SupabaseClient, t: Target, event: string, dedupe: string, m: { subject: string; html: string; text: string }) {
  const from = process.env.NOTIFY_FROM_EMAIL;
  if (!from) return false;
  const r = await logged(db, { business_id: t.business_id, event, channel: 'email', target: t.email, dedupe }, () =>
    sendEmail({ from: `Xenon <${from}>`, to: [t.email], subject: m.subject, html: m.html, text: m.text }),
  );
  return r.ok && !r.skipped;
}

const billingUrl = () => `${siteUrl()}/dashboard?billing=open`;

/** Receipts and failed-payment notices for recent payments that have not been emailed yet. Safe to call as often as you like. */
export async function sendPaymentEmails(db: SupabaseClient = admin(), now: Date = new Date()): Promise<number> {
  const since = new Date(now.getTime() - 3 * 24 * 3600 * 1000).toISOString();
  const { data: pays } = await db.from('xenon_payments').select('owner_id,provider,reference,amount_kobo,status,paid_at,created_at,period_end').gte('created_at', since);
  let sent = 0;
  for (const p of pays ?? []) {
    try {
      const t = await targetFor(db, p.owner_id as string);
      if (!t) continue;
      const ok = p.status === 'success';
      const m = paymentMail(ok, {
        store: t.store, amountKobo: Number(p.amount_kobo), reference: String(p.reference).replace(/^fail-/, ''),
        date: new Date((p.paid_at ?? p.created_at) as string), paidThrough: p.period_end ? new Date(p.period_end as string) : null, url: billingUrl(),
      });
      if (await send(db, t, ok ? 'billing_paid' : 'billing_failed', `billing:pay:${p.provider}:${p.reference}`, m)) sent++;
    } catch (e) { console.error('billing payment email failed', e); }
  }
  return sent;
}

/** Trial, expiry, grace and suspension reminders. Run once a day. */
export async function sendReminders(db: SupabaseClient = admin(), now: Date = new Date()): Promise<number> {
  const { data: subs } = await db.from('xenon_subscriptions').select('*');
  let sent = 0;
  for (const s of (subs ?? []) as SubRow[]) {
    try {
      const n = dueNotice(s, now);
      if (!n) continue;
      const t = await targetFor(db, s.owner_id);
      if (!t) continue;
      const st = billingState(s, now);
      const m = noticeMail(n.kind, { store: t.store, endsAt: st.endsAt, graceEndsAt: st.graceEndsAt, daysLeft: st.daysLeft, url: billingUrl() });
      if (await send(db, t, `billing_${n.kind}`, `billing:${s.owner_id}:${n.key}`, m)) sent++;
    } catch (e) { console.error('billing reminder failed', e); }
  }
  return sent;
}
