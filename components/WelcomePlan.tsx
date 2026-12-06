'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, Zap } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { PLAN_NAME, PLAN_PRICE, TRIAL_DAYS, naira } from '@/lib/billing';

const FEATURES = [
  'Complete online store',
  'Custom storefront editor',
  'Product and variant management',
  'Inventory and order management',
  'Analytics and profit tracking',
  'Staff accounts',
  'Payment integrations',
  'Supplier features (as they become available)',
];

export default function WelcomePlan() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      // right after an email confirmation the session can take a moment to appear
      let user = (await supabase.auth.getSession()).data.session?.user ?? null;
      if (!user) {
        user = await new Promise((resolve) => {
          let sub: { unsubscribe(): void } | null = null;
          const timer = setTimeout(() => { sub?.unsubscribe(); resolve(null); }, 3000);
          const res = supabase.auth.onAuthStateChange((_e, s) => {
            if (s?.user) { clearTimeout(timer); sub?.unsubscribe(); resolve(s.user); }
          });
          sub = res.data.subscription;
        });
      }
      if (!live) return;
      if (!user) return router.replace('/login');
      // someone who already has a store has been here before
      const { data: biz } = await supabase.from('businesses').select('id').eq('owner_id', user.id).maybeSingle();
      if (!live) return;
      if (biz) return router.replace('/dashboard');
      setReady(true);
    })();
    return () => { live = false; };
  }, [supabase, router]);

  if (!ready) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#050a0b] px-4">
        <div className="h-96 w-full max-w-4xl animate-pulse rounded-3xl bg-white/5" />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#050a0b] px-4 py-6 text-white">
      <div className="mx-auto flex max-w-4xl items-center">
        <span className="flex items-center gap-2 text-xl font-bold">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-600"><Zap className="h-5 w-5" /></span>
          Xe<span className="text-blue-500">Non</span>
        </span>
      </div>

      <div className="mx-auto mt-8 grid max-w-4xl overflow-hidden rounded-3xl border border-white/10 bg-[#0a1315] md:grid-cols-2">
        <section className="flex flex-col p-8 md:p-10">
          <h1 className="text-3xl font-bold leading-tight">Start free for {TRIAL_DAYS} days,<br />then {naira(PLAN_PRICE)} a month</h1>
          <p className="mt-3 text-sm text-slate-400">Build and launch your online store. No card needed to start.</p>

          <dl className="mt-8 divide-y divide-white/10 border-y border-white/10 text-sm">
            <div className="flex items-center justify-between py-4"><dt className="text-slate-400">Today</dt><dd className="font-semibold">{TRIAL_DAYS} days free</dd></div>
            <div className="flex items-center justify-between py-4"><dt className="text-slate-400">After {TRIAL_DAYS} days</dt><dd className="font-semibold">{naira(PLAN_PRICE)}/month</dd></div>
            <div className="flex items-center justify-between py-4"><dt className="text-slate-400">Always</dt><dd className="font-semibold">Cancel anytime</dd></div>
          </dl>

          <p className="mt-auto pt-8 text-xs leading-relaxed text-slate-500">
            Your {TRIAL_DAYS} days start when you create your store. We remind you before the trial ends. If you do not subscribe, your store stays online for 3 more days and is then paused. Nothing you build is ever deleted.
          </p>
        </section>

        <section className="bg-white p-8 text-slate-900 md:p-10">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">Your plan</p>
          <h2 className="mt-1 text-2xl font-bold">{PLAN_NAME}</h2>
          <p className="mt-1 text-sm text-slate-500">{naira(PLAN_PRICE)} per month after your free trial</p>

          <ul className="mt-6 space-y-3 text-sm">
            {FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />{f}</li>
            ))}
          </ul>

          <button
            onClick={() => router.push('/dashboard')}
            className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Start free trial <ArrowRight className="h-4 w-4" />
          </button>
          <p className="mt-3 text-center text-xs text-slate-500">No payment today. Pay only if you decide to keep Xenon after {TRIAL_DAYS} days.</p>
        </section>
      </div>
    </main>
  );
}
