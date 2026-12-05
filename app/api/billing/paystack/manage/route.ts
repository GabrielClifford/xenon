import { PAYSTACK_API } from '@/lib/paystack';
import { json, paystackEnv, signedInUser, supabaseStore } from '@/lib/billingServer';


// Returns Paystack's hosted page where the owner can change the card or cancel renewal.
export async function POST(req: Request) {
  const env = paystackEnv();
  if (!env) return json({ error: 'Online payment is not switched on yet.' }, 503);
  const user = await signedInUser(req);
  if (!user) return json({ error: 'Please sign in again.' }, 401);
  const sub = await supabaseStore().getSub(user.id);
  if (!sub?.provider_subscription) return json({ error: 'No automatic renewal is set up yet. Pay once and it appears here.' }, 404);
  const res = await fetch(`${PAYSTACK_API}/subscription/${encodeURIComponent(sub.provider_subscription)}/manage/link`, {
    signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Bearer ${env.secret}` },
  }).catch(() => null);
  const body = res ? ((await res.json().catch(() => ({}))) as { data?: { link?: string } }) : {};
  if (!body.data?.link) return json({ error: 'We could not open the payment options. Please try again.' }, 502);
  return json({ url: body.data.link });
}
