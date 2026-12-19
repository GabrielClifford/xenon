'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

const field = 'w-full rounded-2xl border border-blue-400/25 bg-[#0b1a44]/70 px-4 py-3 text-[15px] text-white placeholder:text-slate-300/80 outline-none transition focus:border-sky-400 disabled:opacity-70';
const card = 'mx-auto w-full max-w-md rounded-[2rem] border border-blue-400/40 p-6 shadow-[0_0_50px_rgba(37,99,235,0.35)] backdrop-blur-md';
const cardBg = { backgroundImage: 'linear-gradient(160deg, rgba(23,52,130,0.55), rgba(5,14,48,0.75))' };
const btn = 'w-full rounded-2xl bg-blue-600 px-6 py-3.5 text-[15px] font-semibold text-white transition hover:bg-blue-500 disabled:opacity-60';

type Preview = { valid: boolean; expired?: boolean; store?: string; role?: string; email?: string };

export default function InviteAccept() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [sessionEmail, setSessionEmail] = useState<string | null | undefined>(undefined); // undefined = still checking
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [checkEmail, setCheckEmail] = useState(false);

  useEffect(() => {
    let live = true;
    supabase.rpc('xenon_invite_preview', { p_token: token }).then(({ data }) => {
      if (live) setPreview((data as Preview) ?? { valid: false });
    });
    (async () => {
      let user = (await supabase.auth.getSession()).data.session?.user ?? null;
      if (!user) {
        // arriving from the confirmation email: give the sign-in a moment to finish
        user = await new Promise((resolve) => {
          let sub: { unsubscribe(): void } | null = null;
          const timer = setTimeout(() => { sub?.unsubscribe(); resolve(null); }, 2500);
          const res = supabase.auth.onAuthStateChange((_e, s) => {
            if (s?.user) { clearTimeout(timer); sub?.unsubscribe(); resolve(s.user); }
          });
          sub = res.data.subscription;
        });
      }
      if (live) setSessionEmail(user?.email ?? null);
    })();
    return () => { live = false; };
  }, [supabase, token]);

  async function accept() {
    setErr(''); setBusy(true);
    const { error } = await supabase.rpc('xenon_accept_invite', { p_token: token });
    setBusy(false);
    if (error) return setErr(error.message);
    router.replace('/dashboard');
    router.refresh();
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!preview?.email) return;
    setErr(''); setBusy(true);
    const f = new FormData(e.currentTarget);
    const password = String(f.get('password') ?? '');
    if (mode === 'login') {
      const { data, error } = await supabase.auth.signInWithPassword({ email: preview.email, password });
      setBusy(false);
      if (error) return setErr(error.message);
      setSessionEmail(data.user?.email ?? preview.email);
      return;
    }
    const { data, error } = await supabase.auth.signUp({
      email: preview.email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/invite/${token}`,
        data: { full_name: String(f.get('name') ?? '').trim(), phone: String(f.get('phone') ?? '').trim(), role: 'staff' },
      },
    });
    setBusy(false);
    if (error) return setErr(error.message);
    if (data.user && data.user.identities?.length === 0) {
      setMode('login');
      return setErr('You already have a Xenon account with this email. Log in to continue.');
    }
    if (data.session) return setSessionEmail(data.user?.email ?? preview.email);
    setCheckEmail(true);
  }

  async function logoutHere() {
    await supabase.auth.signOut();
    setSessionEmail(null);
    setErr('');
  }

  const shell = (children: React.ReactNode) => <div className={card} style={cardBg}>{children}</div>;
  const roleText = preview?.role === 'administrator' ? 'an administrator' : 'a team member';

  if (!preview || sessionEmail === undefined) return <div className="h-72 w-full max-w-md animate-pulse rounded-[2rem] bg-white/5" />;

  if (!preview.valid) {
    return shell(
      <>
        <h1 className="font-display text-2xl font-bold text-white">Invitation not valid</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-200">This link was cancelled, already used, or replaced by a newer invitation. Ask the store owner to send you a new one.</p>
      </>
    );
  }
  if (preview.expired) {
    return shell(
      <>
        <h1 className="font-display text-2xl font-bold text-white">This invitation has expired</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-200">Invitations work for 7 days. Ask the owner of {preview.store} to resend it.</p>
      </>
    );
  }
  if (checkEmail) {
    return shell(
      <>
        <h1 className="font-display text-2xl font-bold text-white">Check your email</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-200">We sent a confirmation link to {preview.email}. Click it and you will come straight back here to join {preview.store}.</p>
      </>
    );
  }

  const header = (
    <>
      <h1 className="font-display text-2xl font-bold leading-tight text-white">Join {preview.store}</h1>
      <p className="mt-2 text-sm leading-snug text-slate-200">You were invited as {roleText} on Xenon, for {preview.email}.</p>
    </>
  );

  if (sessionEmail) {
    const same = sessionEmail.toLowerCase() === (preview.email ?? '').toLowerCase();
    return shell(
      <>
        {header}
        {err && <p className="mt-4 rounded-lg bg-red-500/15 px-3 py-2 text-sm text-red-200">{err}</p>}
        {same ? (
          <button className={`${btn} mt-6`} disabled={busy} onClick={accept}>{busy ? 'Please wait...' : 'Accept invitation'}</button>
        ) : (
          <>
            <p className="mt-4 rounded-lg bg-amber-500/15 px-3 py-2 text-sm text-amber-100">You are signed in as {sessionEmail}, but this invitation is for {preview.email}.</p>
            <button className={`${btn} mt-4`} onClick={logoutHere}>Log out and use {preview.email}</button>
          </>
        )}
      </>
    );
  }

  return shell(
    <>
      {header}
      <form onSubmit={submit} className="mt-6 space-y-3">
        <input className={field} value={preview.email ?? ''} readOnly aria-label="Email" />
        {mode === 'signup' && <input required name="name" placeholder="Full name" className={field} />}
        {mode === 'signup' && <input name="phone" placeholder="Phone number (optional)" className={field} />}
        <input required type="password" name="password" minLength={8} placeholder={mode === 'signup' ? 'Create a password (8+ characters)' : 'Your password'} className={field} />
        {err && <p className="rounded-lg bg-red-500/15 px-3 py-2 text-sm text-red-200">{err}</p>}
        <button type="submit" className={btn} disabled={busy}>{busy ? 'Please wait...' : mode === 'signup' ? 'Create account' : 'Log in'}</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-300">
        {mode === 'signup' ? 'Already have a Xenon account? ' : 'New to Xenon? '}
        <button className="font-semibold text-sky-300 hover:underline" onClick={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setErr(''); }}>
          {mode === 'signup' ? 'Log in' : 'Create account'}
        </button>
      </p>
    </>
  );
}
