'use client';

import { useState } from 'react';
import { ArrowRight, Briefcase, ChevronDown, Eye, EyeOff, Lock, Mail, Phone, User } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { businessCategories } from '@/data/providers';

const field =
  'w-full rounded-2xl border border-blue-400/25 bg-[#0b1a44]/70 py-3 pl-12 pr-4 text-[15px] text-white placeholder:text-slate-300/80 outline-none transition focus:border-sky-400 focus:bg-[#0e2258]/80';
const icon = 'pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-sky-200/90';
const card =
  'mx-auto w-full max-w-md rounded-[2rem] border border-blue-400/40 p-5 shadow-[0_0_50px_rgba(37,99,235,0.35)] backdrop-blur-md';
const cardBg = { backgroundImage: 'linear-gradient(160deg, rgba(23,52,130,0.55), rgba(5,14,48,0.75))' };

// Every new account is a business owner. The stored value stays 'artisan'
// so existing accounts and the dashboard (isArtisan) keep working.
const role = 'artisan';

export default function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const isSignup = mode === 'signup';
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [checkEmail, setCheckEmail] = useState(false);
  const [showPw, setShowPw] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setLoading(true);

    const form = new FormData(e.currentTarget);
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    const supabase = createClient();

    if (isSignup) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/welcome`,
          data: {
            full_name: String(form.get('name') ?? '').trim(),
            phone: String(form.get('phone') ?? '').trim(),
            role,
            trade: String(form.get('trade') ?? ''),
          },
        },
      });
      setLoading(false);

      if (error) {
        setError(error.message);
        return;
      }
      // Supabase returns an empty identities list when the email is already registered
      if (data.user && data.user.identities?.length === 0) {
        setError('An account with this email already exists. Try logging in.');
        return;
      }
      if (data.session) {
        router.push('/welcome');
        router.refresh();
        return;
      }
      setCheckEmail(true);
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    router.push('/dashboard');
    router.refresh();
  }

  if (checkEmail) {
    return (
      <div className={`${card} text-center`} style={cardBg}>
        <p className="font-display text-2xl font-bold text-white">Check your email</p>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          We sent a confirmation link to your email address. Click it to finish creating your account.
          If you don&apos;t see it, check your spam folder.
        </p>
      </div>
    );
  }

  return (
    <div className={card} style={cardBg}>
      <h1 className="font-display text-2xl font-bold leading-tight text-white">
        {isSignup ? 'Create your account' : 'Welcome back'}
      </h1>
      <p className="mt-2 text-sm leading-snug text-slate-200">
        {isSignup ? 'Create your Xenon account and launch your online store in minutes. Try it free for 14 days, no card needed.' : 'Log in to your Xenon account.'}
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-3">
        {isSignup && <div className="relative"><User className={icon} /><input required name="name" placeholder="Full name" className={field} /></div>}
        <div className="relative"><Mail className={icon} /><input required type="email" name="email" placeholder="Email address" className={field} /></div>
        {isSignup && <div className="relative"><Phone className={icon} /><input required name="phone" placeholder="Phone number" className={field} /></div>}
        {isSignup && (
          <div className="relative"><Briefcase className={icon} />
          <select required name="trade" defaultValue="" className={`${field} appearance-none pr-12`}>
            <option value="" disabled className="text-slate-900">Type of business</option>
            {businessCategories.map((t) => <option key={t} className="text-slate-900">{t}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-sky-200/90" /></div>
        )}
        <div className="relative">
          <Lock className={icon} />
          <input
            required
            type={showPw ? 'text' : 'password'}
            name="password"
            minLength={8}
            placeholder="Password (8+ characters)"
            className={`${field} pr-12`}
          />
          <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Hide password' : 'Show password'} className="absolute right-4 top-1/2 -translate-y-1/2 text-sky-200/90 hover:text-white">
            {showPw ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>

        {error && <p className="rounded-lg border border-red-400/30 bg-red-500/15 px-3 py-2 text-sm text-red-200">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-700 to-blue-500 px-6 py-3.5 text-base font-semibold text-white shadow-lg shadow-blue-500/30 transition hover:brightness-110 disabled:opacity-60"
        >
          {loading ? 'Please wait...' : <>{isSignup ? 'Create account' : 'Log in'} <ArrowRight className="h-5 w-5" /></>}
        </button>
        {isSignup && (
          <p className="text-center text-xs leading-relaxed text-slate-300">
            By creating an account you agree to our{' '}
            <Link href="/terms" className="font-semibold text-sky-400 hover:underline">Terms</Link> and{' '}
            <Link href="/privacy" className="font-semibold text-sky-400 hover:underline">Privacy Policy</Link>.
          </p>
        )}
      </form>

      <p className="mt-5 text-center text-sm text-slate-100">
        {isSignup ? 'Already have an account? ' : "Don't have an account? "}
        <Link
          href={isSignup ? '/login' : '/signup'}
          className="font-semibold text-sky-400 hover:underline"
        >
          {isSignup ? 'Log in' : 'Sign up'}
        </Link>
      </p>
    </div>
  );
}
