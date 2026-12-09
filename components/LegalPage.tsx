import Link from 'next/link';
import type { ReactNode } from 'react';
import { LEGAL, type LegalSection } from '@/lib/legal';
import { XenonMark } from '@/components/AuthShell';

const LINKS = [
  ['/terms', 'Terms of Service'],
  ['/privacy', 'Privacy Policy'],
  ['/refund', 'Refund Policy'],
] as const;

// Shared layout for the Terms, Privacy and Refund pages.
export default function LegalPage({ title, intro, sections, current }: { title: string; intro: ReactNode; sections: LegalSection[]; current: string }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <Link href="/" className="flex items-center gap-2.5 text-lg font-semibold text-slate-900"><XenonMark className="h-8 w-8" /> Xenon</Link>
          <Link href="/login" className="text-sm font-semibold text-blue-600 hover:underline">Log in</Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-slate-500">Last updated: {LEGAL.updated}</p>
        <div className="mt-5 text-base leading-relaxed text-slate-700">{intro}</div>

        <nav className="mt-6 flex flex-wrap gap-2" aria-label="Legal pages">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} className={`rounded-full border px-3.5 py-1.5 text-sm ${href === current ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-blue-400'}`}>{label}</Link>
          ))}
        </nav>

        <div className="mt-8 space-y-8">
          {sections.map((s, i) => (
            <section key={s.title}>
              <h2 className="text-xl font-semibold text-slate-900">{i + 1}. {s.title}</h2>
              <div className="mt-2 space-y-3 leading-relaxed">
                {s.body.map((b, j) => Array.isArray(b)
                  ? <ul key={j} className="list-disc space-y-1.5 pl-6">{b.map((li) => <li key={li}>{li}</li>)}</ul>
                  : <p key={j}>{b}</p>)}
              </div>
            </section>
          ))}
        </div>

        <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-slate-900">Contact us</h2>
          <p className="mt-1 text-slate-700">Questions about this page? Email <a className="font-semibold text-blue-600 hover:underline" href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>{LEGAL.phone ? <> or call / WhatsApp {LEGAL.phone}</> : null}.</p>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-sm text-slate-500">
          <span>&copy; Xenon. All rights reserved.</span>
          <span className="flex gap-4">{LINKS.map(([href, label]) => <Link key={href} href={href} className="hover:text-slate-800 hover:underline">{label}</Link>)}</span>
        </div>
      </footer>
    </div>
  );
}
