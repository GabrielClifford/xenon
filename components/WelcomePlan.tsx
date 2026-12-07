'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, BarChart3, Check, Lock, Rocket, ShieldCheck, ShoppingCart, Zap } from 'lucide-react';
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

const POINTS = [
  { icon: Rocket, title: 'Launch in minutes', text: 'No technical skills required' },
  { icon: BarChart3, title: 'Powerful analytics', text: 'Track growth in real-time' },
  { icon: ShieldCheck, title: 'Secure & reliable', text: 'Your business, our priority' },
];

// a glowing shopping bag, drawn in SVG
function Bag() {
  return (
    <div className="pointer-events-none absolute -bottom-3 right-2 hidden h-48 w-48 md:block md:h-56 md:w-56" aria-hidden="true">
      <svg viewBox="0 0 200 200" className="h-full w-full">
        <defs>
          <linearGradient id="bag" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#60a5fa" /><stop offset="1" stopColor="#1d4ed8" /></linearGradient>
          <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#3b82f6" stopOpacity="0.55" /><stop offset="1" stopColor="#3b82f6" stopOpacity="0" /></radialGradient>
        </defs>
        <ellipse cx="100" cy="170" rx="86" ry="18" fill="url(#glow)" />
        <ellipse cx="100" cy="150" rx="92" ry="26" fill="none" stroke="#60a5fa" strokeOpacity="0.7" strokeWidth="2.5" transform="rotate(-14 100 150)" />
        <path d="M70 70 C 70 28, 130 28, 130 70" fill="none" stroke="#3b82f6" strokeWidth="9" strokeLinecap="round" />
        <path d="M52 66 H148 L158 160 Q159 170 149 170 H51 Q41 170 42 160 Z" fill="url(#bag)" />
        <path d="M52 66 H148 L152 92 H48 Z" fill="#fff" fillOpacity="0.12" />
      </svg>
      <ShoppingCart className="absolute left-1/2 top-[58%] h-12 w-12 -translate-x-1/2 -translate-y-1/2 text-white" strokeWidth={2.2} />
    </div>
  );
}

export default function WelcomePlan() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [ready, setReady] = useState(false);
  const [all, setAll] = useState(false); // phones show the 4 main features until opened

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
    <div className="grid overflow-hidden rounded-3xl border border-white/10 shadow-2xl shadow-blue-950/60 md:grid-cols-[1.15fr_1fr]">
      <section className="relative overflow-hidden px-5 pb-6 pt-5 md:p-8" style={{ backgroundImage: 'linear-gradient(160deg, #071a45 0%, #0a2a7a 100%)' }}>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-400/15 px-3 py-1.5 text-sm font-semibold text-sky-300"><Zap className="h-4 w-4" /> Get Started Free</span>
        <h1 className="mt-4 text-[2rem] font-bold leading-[1.12] sm:text-4xl md:text-[2.5rem]">
          Start free for <span className="text-sky-400">{TRIAL_DAYS} days</span>, then {naira(PLAN_PRICE)} a month
        </h1>
        <p className="mt-3 hidden max-w-md text-sm text-slate-300 md:block">Build and launch your online store. No setup fees, no hidden charges.</p>

        <ul className="relative z-10 mt-5 hidden space-y-3 md:block">
          {POINTS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-center gap-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-500/25 text-white"><Icon className="h-5 w-5" /></span>
              <span><span className="block font-semibold">{title}</span><span className="block text-sm text-slate-300">{text}</span></span>
            </li>
          ))}
        </ul>
        <div className="hidden md:block md:h-8" />
        <Bag />
      </section>

      <section className="bg-white px-5 pb-6 pt-5 text-slate-900 md:p-8">
        <span className="inline-block rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-blue-600">Your plan</span>
        <h2 className="mt-2 text-3xl font-bold">{PLAN_NAME}</h2>
        <p className="mt-1 text-lg text-slate-500">{naira(PLAN_PRICE)} per month after your free trial</p>

        <ul className="mt-4 space-y-2.5">
          {FEATURES.map((f, i) => (
            <li key={f} className={`items-center gap-3 ${i < 4 || all ? 'flex' : 'hidden md:flex'}`}>
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-blue-50 text-blue-600"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>
              {f}
            </li>
          ))}
        </ul>

        <button type="button" onClick={() => setAll(true)} className={`mt-3 text-sm font-semibold text-blue-600 md:hidden ${all ? 'hidden' : ''}`}>See all {FEATURES.length} features</button>

        <button
          onClick={() => router.push('/dashboard')}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-blue-700 to-blue-500 px-6 py-3.5 text-base font-semibold text-white shadow-lg shadow-blue-500/30 transition hover:brightness-110"
        >
          Start free trial <ArrowRight className="h-5 w-5" />
        </button>

        <div className="my-3 hidden items-center gap-3 text-sm text-slate-400 md:flex"><span className="h-px flex-1 bg-slate-200" />or<span className="h-px flex-1 bg-slate-200" /></div>
        <p className="flex items-start justify-center gap-2 text-center text-sm text-slate-500">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <span>No payment today. Try out all features for {TRIAL_DAYS} days. Cancel anytime.</span>
        </p>
        <p className="mt-2 hidden text-center text-xs text-slate-400 md:block">Your {TRIAL_DAYS} days start when you create your store.</p>
      </section>
    </div>
  );
}
