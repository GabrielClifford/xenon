import { billingState } from '@/lib/billing';
import { PLAN_PRICE } from '@/lib/billing';
import { PAYSTACK_API, PURPOSE } from '@/lib/paystack';
import { json, paystackEnv, signedInUser, supabaseStore } from '@/lib/billingServer';
import { siteUrl } from '@/lib/notifications/server';
import { randomUUID } from 'crypto';


// Starts a Paystack payment for the signed-in owner's Xenon subscription. This only creates the payment page:
// the subscription is switched on later, by the signed webhook, once Paystack confirms the money.
async function start(req: Request) {
  const env = paystackEnv();
  if (!env) return json({ error: 'Online payment is not switched on yet.' }, 503);
  const user = await signedInUser(req);
  if (!user) return json({ error: 'Please sign in again.' }, 401);

  const sub = await supabaseStore().getSub(user.id);
  if (sub) {
    const st = billingState(sub);
    if (st.status === 'active' && !st.cancelsAtPeriodEnd) return json({ error: 'Your subscription is already active. Use Manage payment options to change your card.' }, 409);
  }

  const reference = `xn-${randomUUID()}`;
  const res = await fetch(`${PAYSTACK_API}/transaction/initialize`, {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Bearer ${env.secret}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: user.email,
      amount: PLAN_PRICE * 100,
      currency: 'NGN',
      plan: env.plan,
      reference,
      callback_url: `${siteUrl()}/dashboard?billing=return`,
      metadata: { purpose: PURPOSE, owner_id: user.id },
    }),
  }).catch(() => null);
  const body = res ? ((await res.json().catch(() => ({}))) as { status?: boolean; message?: string; data?: { authorization_url?: string } }) : {};
  if (!res || !res.ok || !body.data?.authorization_url) {
    // Paystack's own message (for example "Invalid key" or "Plan not found") is safe to show and tells us what to fix
    const why = res ? (body.message ?? `Paystack answered ${res.status}`) : 'Could not reach Paystack';
    console.error('Paystack initialize failed:', why);
    return json({ error: `We could not open the payment page. (${String(why).slice(0, 160)})` }, 502);
  }
  return json({ url: body.data.authorization_url, reference });
}

export async function POST(req: Request) {
  try {
    return await start(req);
  } catch (e) {
    // anything unexpected (for example a billing table missing in the database) is shown as text instead of a blank failure
    const why = e instanceof Error ? e.message : 'unknown error';
    console.error('Billing checkout failed:', why);
    return json({ error: `We could not open the payment page. (${why.slice(0, 160)})` }, 500);
  }
}
