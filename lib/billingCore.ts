// Subscription payment rules, written against small interfaces so they can be tested
// without a database or Paystack. The real versions are in lib/billingServer.ts.
import { nextPaidThrough, type SubRow } from './billing';
import { EXPECTED_KOBO, eventKey, isXenonCharge, signatureOk, type Verified } from './paystack';

export type Sub = SubRow & { provider_customer?: string | null; provider_subscription?: string | null; provider_email_token?: string | null };

export type PaymentIn = {
  owner_id: string; provider: string; reference: string; amount_kobo: number; currency: string;
  status: 'success' | 'failed'; channel: string | null; paid_at: string | null; period_end: string | null;
};

export interface BillingStore {
  claimEvent(provider: string, key: string, type: string, payload: unknown): Promise<'new' | 'duplicate' | 'retry'>;
  /** done=true marks the event processed; done=false leaves it open so a re-delivery is processed again */
  finishEvent(provider: string, key: string, done: boolean, note: string | null): Promise<void>;
  getSub(ownerId: string): Promise<Sub | null>;
  ownerExists(ownerId: string): Promise<boolean>;
  findOwner(by: { customer?: string | null; subscription?: string | null }): Promise<string | null>;
  /** inserts the payment once; a repeat of the same reference returns the stored one */
  claimPayment(p: PaymentIn): Promise<{ isNew: boolean; period_end: string | null }>;
  /** updates the owner's row, creating it (with no trial left) if the store never had one */
  saveSub(ownerId: string, patch: Partial<Sub>, now: Date): Promise<void>;
}

export interface PaystackApi {
  verify(reference: string): Promise<Verified | null>;
  subscriptionFor(customerCode: string, planCode: string): Promise<{ code: string; token: string } | null>;
  disable(code: string, token: string): Promise<void>;
}

export type Outcome = { http: 200 | 401 | 500; outcome: string };

const rec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** Confirms a verified (by Paystack, server to server) charge and extends the subscription once. Used by the webhook and by the "check payment" button. */
export async function applyCharge(store: BillingStore, api: PaystackApi, v: Verified, planCode: string, now: Date): Promise<string> {
  if (v.status !== 'success') return 'not_success';
  if (!isXenonCharge(v, planCode)) return 'ignored_not_xenon';
  if (v.currency !== 'NGN' || v.amountKobo !== EXPECTED_KOBO) return 'rejected_amount';

  let owner: string | null = null;
  if (v.ownerId && (await store.ownerExists(v.ownerId))) owner = v.ownerId;
  else if (v.customerCode) owner = await store.findOwner({ customer: v.customerCode });
  if (!owner) return 'unmapped';

  const sub = await store.getSub(owner);
  const candidate = nextPaidThrough(sub ?? { trial_ends_at: now.toISOString(), paid_through: null }, now);
  const claim = await store.claimPayment({
    owner_id: owner, provider: 'paystack', reference: v.reference, amount_kobo: v.amountKobo, currency: v.currency,
    status: 'success', channel: v.channel, paid_at: v.paidAt ?? now.toISOString(), period_end: candidate.toISOString(),
  });
  // a repeat of the same payment reuses the end date stored the first time, so the month is never added twice
  const end = claim.period_end ? new Date(claim.period_end) : candidate;
  const keep = sub?.paid_through && new Date(sub.paid_through).getTime() > end.getTime() ? sub.paid_through : end.toISOString();
  await store.saveSub(owner, {
    paid_through: keep, provider: 'paystack', last_payment_at: v.paidAt ?? now.toISOString(), cancel_at_period_end: false,
    ...(v.customerCode ? { provider_customer: v.customerCode } : {}),
  }, now);

  if (v.customerCode && !sub?.provider_subscription) {
    try {
      const s = await api.subscriptionFor(v.customerCode, planCode);
      if (s) await store.saveSub(owner, { provider_subscription: s.code, provider_email_token: s.token }, now);
    } catch { /* subscription.create will fill this in */ }
  }
  return claim.isNew ? 'activated' : 'already_applied';
}

export async function handleEvent(store: BillingStore, api: PaystackApi, ev: { event: string; data: unknown }, planCode: string, now: Date): Promise<Outcome> {
  const d = rec(ev.data);
  const ok = (outcome: string): Outcome => ({ http: 200, outcome });

  switch (ev.event) {
    case 'charge.success': {
      const ref = str(d.reference);
      if (!ref) return ok('ignored_no_reference');
      // never trust the webhook body for money: ask Paystack
      const v = await api.verify(ref);
      if (!v) return { http: 500, outcome: 'verify_unavailable' };
      return ok(await applyCharge(store, api, v, planCode, now));
    }

    case 'subscription.create': {
      const code = str(d.subscription_code);
      const token = str(d.email_token);
      const customer = str(rec(d.customer).customer_code);
      if (!code) return ok('ignored_no_code');
      if (str(rec(d.plan).plan_code) !== planCode) return ok('ignored_not_xenon');
      const owner = (customer && (await store.findOwner({ customer }))) || (await store.findOwner({ subscription: code }));
      // the payment that creates the subscription may not have been processed yet: ask Paystack to send this again
      if (!owner) return { http: 500, outcome: 'owner_pending' };
      const sub = await store.getSub(owner);
      if (sub?.provider_subscription && sub.provider_subscription !== code && sub.provider_email_token) {
        try { await api.disable(sub.provider_subscription, sub.provider_email_token); } catch { /* best effort: avoids charging twice */ }
      }
      await store.saveSub(owner, {
        provider: 'paystack', provider_subscription: code, cancel_at_period_end: false,
        ...(token ? { provider_email_token: token } : {}), ...(customer ? { provider_customer: customer } : {}),
      }, now);
      return ok('subscription_saved');
    }

    case 'invoice.payment_failed': {
      const customer = str(rec(d.customer).customer_code);
      const subCode = str(rec(d.subscription).subscription_code);
      const owner = (subCode && (await store.findOwner({ subscription: subCode }))) || (customer && (await store.findOwner({ customer }))) || null;
      if (!owner) return ok('ignored_unmapped');
      const ref = str(rec(d.transaction).reference) ?? `inv-${eventKey(JSON.stringify(d)).slice(0, 24)}`;
      await store.claimPayment({
        owner_id: owner, provider: 'paystack', reference: `fail-${ref}`, amount_kobo: Number(d.amount) || EXPECTED_KOBO, currency: 'NGN',
        status: 'failed', channel: null, paid_at: null, period_end: null,
      });
      await store.saveSub(owner, { last_failed_at: now.toISOString() }, now);
      return ok('failed_recorded');
    }

    case 'subscription.not_renew':
    case 'subscription.disable': {
      const code = str(d.subscription_code);
      if (!code) return ok('ignored_no_code');
      // only the subscription we currently track: an old one we replaced must not cancel the new one
      const owner = await store.findOwner({ subscription: code });
      if (!owner) return ok('ignored_unmapped');
      await store.saveSub(owner, { cancel_at_period_end: true }, now);
      return ok('cancel_recorded');
    }

    default:
      return ok('ignored_event');
  }
}

/** The whole webhook: signature, one-time processing, result. */
export async function processWebhook(
  store: BillingStore, api: PaystackApi, raw: string, signature: string | null, secret: string, planCode: string, now: Date = new Date(),
): Promise<Outcome> {
  if (!signatureOk(raw, signature, secret)) return { http: 401, outcome: 'bad_signature' };
  let ev: { event?: unknown; data?: unknown };
  try { ev = JSON.parse(raw); } catch { return { http: 200, outcome: 'ignored_bad_json' }; }
  const type = typeof ev.event === 'string' ? ev.event : '';
  if (!type) return { http: 200, outcome: 'ignored_no_event' };

  const key = eventKey(raw);
  const claim = await store.claimEvent('paystack', key, type, ev.data);
  if (claim === 'duplicate') return { http: 200, outcome: 'duplicate' };

  let res: Outcome;
  try {
    res = await handleEvent(store, api, { event: type, data: ev.data }, planCode, now);
  } catch (e) {
    res = { http: 500, outcome: `error: ${e instanceof Error ? e.message : 'unknown'}`.slice(0, 200) };
  }
  // a 500 leaves the event open, so Paystack's re-delivery is processed again
  const note = res.http === 200 && !(res.outcome.startsWith('rejected') || res.outcome === 'unmapped') ? null : res.outcome;
  await store.finishEvent('paystack', key, res.http === 200, note).catch(() => undefined);
  return res;
}
