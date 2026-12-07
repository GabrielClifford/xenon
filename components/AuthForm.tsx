'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { businessCategories } from '@/data/providers';

const field =
  'w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 outline-none transition focus:border-sky-400 focus:bg-white/10';

// Every new account is a business owner. The stored value stays 'artisan'
// so existing accounts and the dashboard (isArtisan) keep working.
const role = 'artisan';

export default function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const isSignup = mode === 'signup';
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [checkEmail, setCheckEmail] = useState(false);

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
      <div className="mx-auto w-full max-w-md rounded-3xl border border-white/10 bg-white/5 p-8 text-center shadow-2xl shadow-blue-950/50 backdrop-blur">
        <p className="font-display text-2xl font-bold text-white">Check your email</p>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          We sent a confirmation link to your email address. Click it to finish creating your account.
          If you don&apos;t see it, check your spam folder.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-3xl border border-white/10 bg-white/5 p-8 shadow-2xl shadow-blue-950/50 backdrop-blur">
      <h1 className="font-display text-2xl font-bold text-white">
        {isSignup ? 'Create your account' : 'Welcome back'}
      </h1>
      <p className="mt-1 text-sm text-slate-300">
        {isSignup ? 'Create your Xenon account and launch your online store in minutes. Try it free for 14 days, no card needed.' : 'Log in to your Xenon account.'}
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-3">
        {isSignup && <input required name="name" placeholder="Full name" className={field} />}
        <input required type="email" name="email" placeholder="Email address" className={field} />
        {isSignup && <input required name="phone" placeholder="Phone number" className={field} />}
        {isSignup && (
          <select required name="trade" defaultValue="" className={field}>
            <option value="" disabled className="text-slate-900">What type of business do you run?</option>
            {businessCategories.map((t) => <option key={t} className="text-slate-900">{t}</option>)}
          </select>
        )}
        <input
          required
          type="password"
          name="password"
          minLength={8}
          placeholder="Password (at least 8 characters)"
          className={field}
        />

        {error && <p className="rounded-lg border border-red-400/30 bg-red-500/15 px-3 py-2 text-sm text-red-200">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-gradient-to-r from-blue-700 to-blue-500 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/30 transition hover:brightness-110 disabled:opacity-60"
        >
          {loading ? 'Please wait...' : isSignup ? 'Create account' : 'Log in'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-300">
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
