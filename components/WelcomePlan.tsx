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

  const rows = [
    ['Today', `${TRIAL_DAYS} days free`],
    [`After ${TRIAL_DAYS} days`, `${naira(PLAN_PRICE)}/month`],
    ['Always', 'Cancel anytime'],
  ];

  return (
    <div className="mx-auto grid w-full max-w-4xl overflow-hidden rounded-[1.75rem] border border-blue-400/30 p-2 shadow-[0_0_50px_rgba(37,99,235,0.3)] backdrop-blur-md md:grid-cols-2" style={{ backgroundImage: 'linear-gradient(160deg, rgba(14,40,110,0.7), rgba(3,10,35,0.85))' }}>
      <section className="px-4 pb-4 pt-4 md:flex md:flex-col md:px-8 md:py-8">
        <span className="hidden w-fit items-center gap-2 rounded-full border border-blue-400/40 bg-blue-500/10 px-3.5 py-1.5 text-sm font-semibold text-sky-300 md:inline-flex"><Zap className="h-4 w-4" /> Get Started Free</span>
        <h1 className="text-[1.65rem] font-bold leading-tight sm:text-3xl md:mt-5 md:text-[2.4rem]">
          Start free for <span className="text-sky-400">{TRIAL_DAYS} days</span>, then {naira(PLAN_PRICE)} a month
        </h1>
        <p className="mt-3 hidden text-sm text-slate-300 md:block">Powerful tools to build and manage your online store with ease.</p>
        <dl className="mt-8 hidden md:block">
          {rows.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between border-t border-white/10 py-3.5 text-sm first:border-t-0">
              <dt className="text-slate-300">{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="rounded-3xl bg-white p-5 text-slate-900 sm:p-7">
        <span className="hidden rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-blue-600 md:inline-block">Your plan</span>
        <h2 className="text-2xl font-bold md:mt-3 md:text-3xl">{PLAN_NAME}</h2>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <span className="text-2xl font-bold">{naira(PLAN_PRICE)}</span>
          <span className="text-sm text-slate-500">per month after your free trial</span>
        </p>

        <ul className="mt-3 space-y-2 border-t border-slate-200 pt-3 md:mt-4 md:space-y-2.5 md:pt-4">
          {FEATURES.map((f) => (
            <li key={f} className="flex items-center gap-3 text-[15px]">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-blue-50 text-blue-600"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>
              {f}
            </li>
          ))}
        </ul>

        <button
          onClick={() => router.push('/dashboard')}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-blue-700 to-blue-500 px-6 py-3.5 text-base font-semibold text-white shadow-lg shadow-blue-500/30 transition hover:brightness-110 md:mt-5"
        >
          Start free trial <ArrowRight className="h-5 w-5" />
        </button>
        <p className="mt-3 flex items-start justify-center gap-2 text-center text-xs text-slate-500 sm:text-sm">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <span>No payment today. Try out all features for {TRIAL_DAYS} days. Cancel anytime.</span>
        </p>
      </section>
    </div>
  );
}
