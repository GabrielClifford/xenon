'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, Lock, Zap } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { PLAN_NAME, PLAN_PRICE, TRIAL_DAYS, naira } from '@/lib/billing';

const FEATURES = [
  'Complete online store',
  'Custom storefront editor',
  'Product and variant management',
  'Inventory and order management',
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

  if (!ready) return <div className="h-[34rem] w-full animate-pulse rounded-3xl bg-white/5" />;

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-blue-400/40 bg-blue-500/10 px-4 py-2 text-sm font-semibold text-sky-300"><Zap className="h-4 w-4" /> Get Started Free</span>
        <h1 className="mt-5 text-[2rem] font-bold leading-tight sm:text-4xl">
          Start free for <span className="text-sky-400">{TRIAL_DAYS} days</span>, then {naira(PLAN_PRICE)} a month
        </h1>
        <p className="mx-auto mt-3 max-w-xs text-base text-slate-300">Powerful tools to build and manage your online store with ease.</p>
      </div>

      <section className="mt-7 rounded-3xl bg-white p-6 text-slate-900 shadow-2xl shadow-blue-950/60 sm:p-8">
        <span className="inline-block rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-blue-600">Your plan</span>
        <h2 className="mt-3 text-3xl font-bold sm:text-4xl">{PLAN_NAME}</h2>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
          <span className="text-3xl font-bold">{naira(PLAN_PRICE)}</span>
          <span className="text-slate-500">per month after your free trial</span>
        </p>

        <ul className="mt-5 space-y-3 border-t border-slate-200 pt-5">
          {FEATURES.map((f) => (
            <li key={f} className="flex items-center gap-3 text-base">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-blue-50 text-blue-600"><Check className="h-4 w-4" strokeWidth={3} /></span>
              {f}
            </li>
          ))}
        </ul>

        <button
          onClick={() => router.push('/dashboard')}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-blue-700 to-blue-500 px-6 py-4 text-base font-semibold text-white shadow-lg shadow-blue-500/30 transition hover:brightness-110"
        >
          Start free trial <ArrowRight className="h-5 w-5" />
        </button>
        <p className="mt-4 flex items-start justify-center gap-2 text-center text-sm text-slate-500">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <span>No payment today. Try out all features for {TRIAL_DAYS} days. Cancel anytime.</span>
        </p>
      </section>
    </div>
  );
}
