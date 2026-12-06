import { processWebhook } from '@/lib/billingCore';
import { paystackApi, paystackEnv, supabaseStore } from '@/lib/billingServer';
import { sendPaymentEmails } from '@/lib/billingMail';


// Paystack calls this for Xenon's own subscription payments. Only a correctly signed request is accepted,
// and a payment is only counted after Paystack itself confirms it. A browser redirect never activates anything.
export async function POST(req: Request) {
  const env = paystackEnv();
  if (!env) return new Response('Billing is not configured', { status: 503 });
  const raw = await req.text();
  const res = await processWebhook(supabaseStore(), paystackApi(env.secret), raw, req.headers.get('x-paystack-signature'), env.secret, env.plan);
  // receipt or failed-payment email, once per payment (the email log makes repeats harmless)
  if (res.outcome === 'activated' || res.outcome === 'failed_recorded') await sendPaymentEmails().catch(() => 0);
  return new Response(res.outcome, { status: res.http });
}
