// Server only. Supabase + Paystack implementations for lib/billingCore.ts.
import type { SupabaseClient } from '@supabase/supabase-js';
import { admin } from '@/lib/notifications/server';
import type { BillingStore, PaystackApi, Sub } from './billingCore';
import { PAYSTACK_API, readVerified } from './paystack';

export function paystackEnv(): { secret: string; plan: string } | null {
  const secret = process.env.XENON_PAYSTACK_SECRET_KEY;
  const plan = process.env.XENON_PAYSTACK_PLAN_CODE;
  return secret && plan ? { secret, plan } : null;
}

export function supabaseStore(db: SupabaseClient = admin()): BillingStore {
  return {
    async claimEvent(provider, key, type, payload) {
      const ins = await db.from('xenon_webhook_events').insert({ provider, event_id: key, event_type: type, payload });
      if (!ins.error) return 'new';
      if (ins.error.code !== '23505') throw new Error(ins.error.message);
      const { data } = await db.from('xenon_webhook_events').select('processed_at').eq('provider', provider).eq('event_id', key).maybeSingle();
      return data?.processed_at ? 'duplicate' : 'retry';
    },
    async finishEvent(provider, key, done, note) {
      await db.from('xenon_webhook_events').update({ processed_at: done ? new Date().toISOString() : null, error: note }).eq('provider', provider).eq('event_id', key);
    },
    async getSub(ownerId) {
      const { data, error } = await db.from('xenon_subscriptions').select('*').eq('owner_id', ownerId).maybeSingle();
      if (error) throw new Error(error.message);
      return (data as Sub | null) ?? null;
    },
    async ownerExists(ownerId) {
      const { data } = await db.from('businesses').select('id').eq('owner_id', ownerId).limit(1);
      return !!data?.length;
    },
    async findOwner(by) {
      if (by.customer) {
        const { data } = await db.from('xenon_subscriptions').select('owner_id').eq('provider_customer', by.customer).maybeSingle();
        if (data) return data.owner_id as string;
      }
      if (by.subscription) {
        const { data } = await db.from('xenon_subscriptions').select('owner_id').eq('provider_subscription', by.subscription).maybeSingle();
        if (data) return data.owner_id as string;
      }
      return null;
    },
    async claimPayment(p) {
      const ins = await db.from('xenon_payments').insert(p);
      if (!ins.error) return { isNew: true, period_end: p.period_end };
      if (ins.error.code !== '23505') throw new Error(ins.error.message);
      const { data } = await db.from('xenon_payments').select('period_end').eq('provider', p.provider).eq('reference', p.reference).maybeSingle();
      return { isNew: false, period_end: (data?.period_end as string | null) ?? null };
    },
    async saveSub(ownerId, patch, now) {
      const upd = await db.from('xenon_subscriptions').update({ ...patch, updated_at: now.toISOString() }).eq('owner_id', ownerId).select('owner_id');
      if (upd.error) throw new Error(upd.error.message);
      if (upd.data && upd.data.length) return;
      // an existing store that subscribes has no row yet: no free trial for it
      const ins = await db.from('xenon_subscriptions').insert({ owner_id: ownerId, trial_ends_at: now.toISOString(), ...patch });
      if (ins.error && ins.error.code !== '23505') throw new Error(ins.error.message);
      if (ins.error) await db.from('xenon_subscriptions').update({ ...patch, updated_at: now.toISOString() }).eq('owner_id', ownerId);
    },
  };
}

async function call(secret: string, path: string, init?: RequestInit) {
  const res = await fetch(`${PAYSTACK_API}${path}`, {
    ...init,
    signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const body = (await res.json().catch(() => ({}))) as { status?: boolean; message?: string; data?: unknown };
  return { ok: res.ok && body.status !== false, status: res.status, body };
}

export function paystackApi(secret: string): PaystackApi {
  return {
    async verify(reference) {
      const r = await call(secret, `/transaction/verify/${encodeURIComponent(reference)}`);
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`Paystack verify failed: ${r.status}`);
      return readVerified(r.body.data);
    },
    async subscriptionFor(customerCode, planCode) {
      const r = await call(secret, `/subscription?customer=${encodeURIComponent(customerCode)}`);
      const list = Array.isArray(r.body.data) ? (r.body.data as Record<string, unknown>[]) : [];
      const hit = list.find((s) => (s.plan as Record<string, unknown> | undefined)?.plan_code === planCode && s.status === 'active') ?? list.find((s) => (s.plan as Record<string, unknown> | undefined)?.plan_code === planCode);
      return hit && typeof hit.subscription_code === 'string' && typeof hit.email_token === 'string' ? { code: hit.subscription_code, token: hit.email_token } : null;
    },
    async disable(code, token) {
      await call(secret, '/subscription/disable', { method: 'POST', body: JSON.stringify({ code, token }) });
    },
  };
}

export async function signedInUser(req: Request): Promise<{ id: string; email: string } | null> {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data } = await admin().auth.getUser(token);
  return data?.user?.email ? { id: data.user.id, email: data.user.email } : null;
}

export const json = (body: Record<string, unknown>, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
