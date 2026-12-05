// Paystack helpers for Xenon's OWN subscription billing. Server only.
// This is separate from the gateways merchants use to collect from their customers.
import { createHash, createHmac, timingSafeEqual } from 'crypto';
import { PLAN_PRICE } from './billing';

export const PAYSTACK_API = 'https://api.paystack.co';
export const EXPECTED_KOBO = PLAN_PRICE * 100;
export const PURPOSE = 'xenon_subscription';

/** Paystack signs the raw body with HMAC-SHA512 using the secret key and sends it in x-paystack-signature. */
export function signatureOk(raw: string, header: string | null | undefined, secret: string): boolean {
  if (!header || !secret) return false;
  const want = createHmac('sha512', secret).update(raw).digest('hex');
  const a = Buffer.from(want);
  const b = Buffer.from(header.trim().toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Paystack events carry no event id, so identical deliveries are recognised by their exact body. */
export const eventKey = (raw: string) => createHash('sha256').update(raw).digest('hex');

export type Verified = {
  reference: string;
  status: string;
  amountKobo: number;
  currency: string;
  channel: string | null;
  paidAt: string | null;
  customerCode: string | null;
  planCode: string | null;
  ownerId: string | null;
  purpose: string | null;
};

const rec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** Turns the "data" of a Paystack transaction (verify response or charge.success) into plain values. */
export function readVerified(d: unknown): Verified | null {
  const o = rec(d);
  const reference = text(o.reference);
  if (!reference) return null;
  let meta = o.metadata;
  if (typeof meta === 'string') { try { meta = JSON.parse(meta); } catch { meta = {}; } }
  const m = rec(meta);
  const plan = rec(o.plan);
  const planObj = rec(o.plan_object);
  return {
    reference,
    status: text(o.status) ?? '',
    amountKobo: Number(o.amount) || 0,
    currency: (text(o.currency) ?? '').toUpperCase(),
    channel: text(o.channel),
    paidAt: text(o.paid_at) ?? text(o.paidAt),
    customerCode: text(rec(o.customer).customer_code),
    planCode: text(plan.plan_code) ?? text(planObj.plan_code),
    ownerId: text(m.owner_id),
    purpose: text(m.purpose),
  };
}

/** A charge belongs to Xenon billing only if it is on the Xenon plan or was started by Xenon's checkout. */
export function isXenonCharge(v: Verified, planCode: string): boolean {
  return (!!planCode && v.planCode === planCode) || v.purpose === PURPOSE;
}
