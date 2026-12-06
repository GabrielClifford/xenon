// Which reminder email (if any) a subscription needs today. Pure, so it can be tested.
import { billingState, type SubRow } from './billing';

export type NoticeKind = 'trial_3d' | 'trial_1d' | 'expired' | 'grace_last' | 'suspended' | 'ending';
export type Notice = { kind: NoticeKind; key: string };

/** At most one notice. The key makes each one go out once per trial or billing period, however often the daily job runs. */
export function dueNotice(sub: SubRow, now: Date = new Date()): Notice | null {
  const st = billingState(sub, now);
  const at = st.endsAt.toISOString();
  if (st.status === 'trial') {
    if (st.daysLeft <= 1) return { kind: 'trial_1d', key: `trial_1d:${at}` };
    if (st.daysLeft <= 3) return { kind: 'trial_3d', key: `trial_3d:${at}` };
    return null;
  }
  if (st.status === 'past_due') return st.daysLeft <= 1 ? { kind: 'grace_last', key: `grace_last:${at}` } : { kind: 'expired', key: `expired:${at}` };
  if (st.status === 'suspended') return { kind: 'suspended', key: `suspended:${at}` };
  if (st.status === 'active' && st.cancelsAtPeriodEnd && st.daysLeft <= 3) return { kind: 'ending', key: `ending:${at}` };
  return null;
}
