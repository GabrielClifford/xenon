import Link from 'next/link';
import { ArrowRight, BarChart3, Check, Crown, Headphones, ShieldCheck, Zap } from 'lucide-react';

// Xenon has one plan. Keep the price here so the home page, billing and checks all read the same number.
export const PLAN_NAME = 'Xenon Professional';
export const PLAN_PRICE = 15000;

const features = [
  'Complete online store',
  'Custom storefront editor',
  'Product and variant management',
  'Inventory and order management',
  'Analytics and profit tracking',
  'Staff accounts',
  'Payment integrations',
  'Supplier features (as they become available)',
];

const trust = [
  { icon: Zap, title: 'Launch in Minutes', text: 'Get started fast' },
  { icon: ShieldCheck, title: 'Bank-Grade Security', text: 'Your business is safe' },
  { icon: Headphones, title: '24/7 Support', text: "We're always here" },
  { icon: BarChart3, title: 'Built to Scale', text: 'Grow without limits' },
];

const money = (n: number) => '₦' + n.toLocaleString('en-NG');

// The pricing section of the home page: one plan, one price.
export default function PricingPlans(props: Record<string, unknown>) {
  void props;
  return (
    <div className="mx-auto max-w-3xl text-center">
      <span className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-4 py-1.5 text-sm font-medium text-slate-100">
        <Zap className="h-4 w-4 text-blue-500" /> Simple &amp; Transparent Pricing
      </span>
      <h2 className="font-display mt-5 text-3xl font-extrabold leading-tight text-white sm:text-5xl">
        Everything you need to grow your business, <span className="text-blue-500">in one plan.</span>
      </h2>
      <p className="mt-4 text-base text-slate-400 sm:text-lg">Powerful tools. No hidden fees. Just {money(PLAN_PRICE)} per month.</p>

      <div className="relative mx-auto mt-10 max-w-xl text-left">
        <div className="pointer-events-none absolute -inset-4 rounded-[2rem] bg-blue-600/20 blur-2xl" aria-hidden />
        <div className="relative overflow-hidden rounded-3xl border border-blue-500/60 bg-gradient-to-br from-[#0b1f63] via-[#07123a] to-[#050b24] p-6 shadow-[0_0_60px_-10px_rgba(37,99,235,0.6)] sm:p-8">
          <span className="absolute right-0 top-0 rounded-bl-2xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white">Most Popular</span>

          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white"><Crown className="h-6 w-6" /></span>
            <h3 className="font-display text-xl font-bold text-white sm:text-2xl">{PLAN_NAME}</h3>
          </div>

          <p className="mt-6 flex items-baseline gap-2">
            <span className="font-display text-5xl font-extrabold text-white sm:text-6xl">{money(PLAN_PRICE)}</span>
            <span className="text-lg text-slate-400">/ month</span>
          </p>
          <p className="mt-3 text-slate-400">The complete solution for serious merchants.</p>

          <ul className="mt-6 space-y-3">
            {features.map((f) => (
              <li key={f} className="flex items-center gap-3 text-slate-100">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600"><Check className="h-4 w-4 text-white" /></span>
                {f}
              </li>
            ))}
          </ul>

          <Link href="/signup" className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 px-6 py-4 text-base font-semibold text-white shadow-lg shadow-blue-600/30 hover:from-blue-500 hover:to-blue-400">
            Get Started <ArrowRight className="h-5 w-5" />
          </Link>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-sm text-slate-400"><ShieldCheck className="h-4 w-4" /> Secure and reliable</p>
        </div>
      </div>

      <ul className="mx-auto mt-12 grid max-w-4xl grid-cols-1 gap-6 text-left sm:grid-cols-2 lg:grid-cols-4">
        {trust.map((t) => (
          <li key={t.title} className="flex items-center gap-3">
            <t.icon className="h-8 w-8 shrink-0 text-blue-500" />
            <span className="leading-tight">
              <span className="block text-sm font-semibold text-white">{t.title}</span>
              <span className="block text-xs text-slate-400">{t.text}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
