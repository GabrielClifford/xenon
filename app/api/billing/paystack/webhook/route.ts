import { processWebhook } from '@/lib/billingCore';
import { paystackApi, paystackEnv, supabaseStore } from '@/lib/billingServer';


// Paystack calls this for Xenon's own subscription payments. Only a correctly signed request is accepted,
// and a payment is only counted after Paystack itself confirms it. A browser redirect never activates anything.
export async function POST(req: Request) {
  const env = paystackEnv();
  if (!env) return new Response('Billing is not configured', { status: 503 });
  const raw = await req.text();
  const res = await processWebhook(supabaseStore(), paystackApi(env.secret), raw, req.headers.get('x-paystack-signature'), env.secret, env.plan);
  return new Response(res.outcome, { status: res.http });
}
