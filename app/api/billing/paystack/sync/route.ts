import { applyCharge } from '@/lib/billingCore';
import { sendPaymentEmails } from '@/lib/billingMail';
import { json, paystackApi, paystackEnv, signedInUser, supabaseStore } from '@/lib/billingServer';


// "Check payment status" button, for when the webhook is slow. It does not trust the browser:
// it asks Paystack directly about the payment and uses the same one-time rules as the webhook.
export async function POST(req: Request) {
  const env = paystackEnv();
  if (!env) return json({ error: 'Online payment is not switched on yet.' }, 503);
  const user = await signedInUser(req);
  if (!user) return json({ error: 'Please sign in again.' }, 401);
  let ref = '';
  try { ref = String(((await req.json()) as { reference?: unknown }).reference ?? '').slice(0, 100); } catch { /* ignore */ }
  if (!/^xn-[0-9a-f-]{36}$/.test(ref)) return json({ error: 'Payment reference not found.' }, 400);

  const api = paystackApi(env.secret);
  const v = await api.verify(ref).catch(() => null);
  if (!v) return json({ status: 'pending' });
  if (v.ownerId !== user.id) return json({ error: 'Payment reference not found.' }, 404);
  const outcome = await applyCharge(supabaseStore(), api, v, env.plan, new Date());
  if (outcome === 'activated') await sendPaymentEmails().catch(() => 0);
  return json({ status: outcome === 'activated' || outcome === 'already_applied' ? 'paid' : v.status === 'success' ? 'problem' : 'pending' });
}
