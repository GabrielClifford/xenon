'use client';

import { useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { AlertTriangle, Clock } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { SUB_COLS, billingState, fmtDate, plural, type BillingState, type Status, type SubRow } from '@/lib/billing';

/** Opens Settings > Billing from anywhere in the dashboard. */
export const BILLING_EVENT = 'xenon:open-billing';
/** Sent by the Billing page when the subscription changes (for example right after a payment is confirmed). */
export const BILLING_CHANGED = 'xenon:billing-changed';
/** Asks the Billing page (when it is already on screen) to open the payment page. */
export const BILLING_RENEW = 'xenon:billing-renew';

// Shows trial days left, or a warning when the subscription is past due or suspended.
// Shows nothing for an active subscription.
export default function BillingBanner({ user, refreshKey, onOpen, onStatus }: { user: User; refreshKey: string; onOpen: () => void; onStatus?: (s: Status | null) => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [st, setSt] = useState<BillingState | null>(null);

  const [tick, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((n) => n + 1);
    window.addEventListener(BILLING_CHANGED, bump);
    return () => window.removeEventListener(BILLING_CHANGED, bump);
  }, []);

  useEffect(() => {
    let live = true;
    supabase.from('xenon_subscriptions').select(SUB_COLS).eq('owner_id', user.id).maybeSingle().then(({ data }) => {
      if (!live) return;
      const next = data ? billingState(data as SubRow) : null;
      setSt(next);
      onStatus?.(next ? next.status : null);
    });
    return () => { live = false; };
  }, [supabase, user.id, refreshKey, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!st || st.status === 'active') return null;

  const urgent = st.status === 'suspended' || st.status === 'past_due' || st.daysLeft <= 3;
  const tone = st.status === 'suspended' ? 'border-red-200 bg-red-50 text-red-900' : urgent ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-blue-200 bg-blue-50 text-blue-900';
  const text =
    st.status === 'trial' ? `${plural(st.daysLeft, 'day')} left in your free trial (ends ${fmtDate(st.endsAt)}).`
    : st.status === 'past_due' && st.graceEndsAt ? `Your subscription has expired. Your store stays online until ${fmtDate(st.graceEndsAt)}. Renew to avoid a suspension.`
    : 'Your store is suspended. Your data is safe. Renew to bring it back online.';

  return (
    <div className={`mb-5 flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3 text-sm ${tone}`} role="status">
      {st.status === 'trial' ? <Clock className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
      <p className="min-w-0 flex-1">{text}</p>
      <button onClick={onOpen} className="shrink-0 rounded-lg bg-white/80 px-3 py-1.5 text-xs font-semibold hover:bg-white">
        {st.status === 'trial' ? 'View billing' : 'Renew now'}
      </button>
    </div>
  );
}
