// Xenon subscription rules. No imports, safe on server and in the browser.
// The status is worked out from dates every time it is read, so the store is
// suspended on time even if the daily job is late.

export const PLAN_NAME = 'Xenon Professional';
export const PLAN_PRICE = 15000; // naira per month
export const TRIAL_DAYS = 14;
export const GRACE_DAYS = 3;

const DAY = 24 * 60 * 60 * 1000;

/** the columns the browser may read (the provider's private token is never sent to it) */
export const SUB_COLS = 'owner_id,trial_ends_at,paid_through,provider,provider_subscription,cancel_at_period_end,last_payment_at,last_failed_at';

export type Status = 'trial' | 'active' | 'past_due' | 'suspended';

export type SubRow = {
  owner_id: string;
  trial_ends_at: string;
  paid_through: string | null;
  provider: string | null;
  provider_subscription?: string | null;
  cancel_at_period_end: boolean;
  last_payment_at?: string | null;
  last_failed_at?: string | null;
};

export type BillingState = {
  status: Status;
  label: string;
  /** trial: the day the trial ends. active: next renewal. past_due/suspended: the day access ended. */
  endsAt: Date;
  /** last day the store stays online without payment (end of grace). Null while trial or active. */
  graceEndsAt: Date | null;
  /** whole days left in the trial, in the grace period, or until renewal. 0 once suspended. */
  daysLeft: number;
  /** false once the grace period is over: storefront and paid dashboard features are locked */
  storeOnline: boolean;
  cancelsAtPeriodEnd: boolean;
};

export const STATUS_LABEL: Record<Status, string> = {
  trial: 'Trial',
  active: 'Active',
  past_due: 'Past due',
  suspended: 'Suspended',
};

export function daysUntil(to: Date, now: Date): number {
  return Math.max(0, Math.ceil((to.getTime() - now.getTime()) / DAY));
}

export function billingState(sub: SubRow, now: Date = new Date()): BillingState {
  const trialEnd = new Date(sub.trial_ends_at);
  const paidEnd = sub.paid_through ? new Date(sub.paid_through) : null;
  const cancels = !!sub.cancel_at_period_end;

  if (paidEnd && paidEnd.getTime() > now.getTime()) {
    return { status: 'active', label: STATUS_LABEL.active, endsAt: paidEnd, graceEndsAt: null, daysLeft: daysUntil(paidEnd, now), storeOnline: true, cancelsAtPeriodEnd: cancels };
  }
  if (!paidEnd && trialEnd.getTime() > now.getTime()) {
    return { status: 'trial', label: STATUS_LABEL.trial, endsAt: trialEnd, graceEndsAt: null, daysLeft: daysUntil(trialEnd, now), storeOnline: true, cancelsAtPeriodEnd: false };
  }

  // nothing is paid for any more: the later of the trial end and the last paid day
  const expiry = paidEnd && paidEnd.getTime() > trialEnd.getTime() ? paidEnd : trialEnd;
  const graceEnd = new Date(expiry.getTime() + GRACE_DAYS * DAY);
  if (now.getTime() < graceEnd.getTime()) {
    return { status: 'past_due', label: STATUS_LABEL.past_due, endsAt: expiry, graceEndsAt: graceEnd, daysLeft: daysUntil(graceEnd, now), storeOnline: true, cancelsAtPeriodEnd: cancels };
  }
  return { status: 'suspended', label: STATUS_LABEL.suspended, endsAt: expiry, graceEndsAt: graceEnd, daysLeft: 0, storeOnline: false, cancelsAtPeriodEnd: cancels };
}

/** Add calendar months, keeping the day when it exists and using the month's last day when it does not (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(d: Date, months: number): Date {
  const out = new Date(d.getTime());
  const day = out.getUTCDate();
  out.setUTCDate(1);
  out.setUTCMonth(out.getUTCMonth() + months);
  const last = new Date(Date.UTC(out.getUTCFullYear(), out.getUTCMonth() + 1, 0)).getUTCDate();
  out.setUTCDate(Math.min(day, last));
  return out;
}

/**
 * The new "paid through" date after a confirmed monthly payment.
 * Paying early never wastes time: the month is added to whichever is later,
 * the current paid-through date, the end of the trial, or now.
 */
export function nextPaidThrough(sub: Pick<SubRow, 'trial_ends_at' | 'paid_through'>, now: Date = new Date()): Date {
  const candidates = [now.getTime(), new Date(sub.trial_ends_at).getTime()];
  if (sub.paid_through) candidates.push(new Date(sub.paid_through).getTime());
  return addMonths(new Date(Math.max(...candidates)), 1);
}

export const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;

export function fmtDate(d: Date | string): string {
  return new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' });
}

export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
