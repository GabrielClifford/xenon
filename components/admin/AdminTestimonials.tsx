'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, EyeOff, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { PageSkeleton } from '@/components/Skeleton';

type Row = {
  id: string;
  business_id: string;
  business_name: string | null;
  city: string | null;
  owner_email: string | null;
  rating: number;
  quote: string;
  approved: boolean;
  created_at: string;
};

export default function AdminTestimonials() {
  const supabase = useMemo(() => createClient(), []);
  const [state, setState] = useState<'loading' | 'signedout' | 'denied' | 'ready'>('loading');
  const [rows, setRows] = useState<Row[]>([]);
  const [tab, setTab] = useState<'pending' | 'approved'>('pending');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.rpc('xenon_admin_testimonials');
    if (err) {
      setError(err.message);
      return;
    }
    setRows((data as Row[]) ?? []);
  }, [supabase]);

  useEffect(() => {
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return setState('signedout');
      const { data: ok } = await supabase.rpc('xenon_is_platform_admin');
      if (!ok) return setState('denied');
      await load();
      setState('ready');
    })();
  }, [supabase, load]);

  async function setApproved(r: Row, approved: boolean) {
    setBusy(r.id);
    setError('');
    const { error: err } = await supabase.rpc('xenon_admin_set_testimonial', {
      p_id: r.id,
      p_approved: approved,
    });
    setBusy(null);
    if (err) return setError(err.message);
    setRows((l) => l.map((x) => (x.id === r.id ? { ...x, approved } : x)));
  }

  async function remove(r: Row) {
    if (!confirm('Delete this review permanently?')) return;
    setBusy(r.id);
    setError('');
    const { error: err } = await supabase.rpc('xenon_admin_delete_testimonial', { p_id: r.id });
    setBusy(null);
    if (err) return setError(err.message);
    setRows((l) => l.filter((x) => x.id !== r.id));
  }

  if (state === 'loading') return <div className="mx-auto max-w-3xl p-6"><PageSkeleton /></div>;

  if (state === 'signedout') {
    return (
      <div className="mx-auto max-w-3xl p-6 text-sm text-slate-600">
        Please <Link href="/login" className="font-semibold text-blue-600">sign in</Link> first.
      </div>
    );
  }

  if (state === 'denied') {
    return <div className="mx-auto max-w-3xl p-6 text-sm text-slate-600">You don't have access to this page.</div>;
  }

  const pending = rows.filter((r) => !r.approved);
  const approved = rows.filter((r) => r.approved);
  const shown = tab === 'pending' ? pending : approved;

  return (
    <div className="mx-auto max-w-3xl p-6">
      <h1 className="text-2xl font-bold">Testimonials</h1>
      <p className="mt-1 text-sm text-slate-500">Approved reviews appear on the Xenon homepage.</p>

      <div className="mt-5 flex gap-2">
        {([
          ['pending', `Pending (${pending.length})`],
          ['approved', `Approved (${approved.length})`],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
              tab === id ? 'bg-blue-600 text-white' : 'border border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {shown.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          {tab === 'pending' ? 'No reviews waiting for approval.' : 'No approved reviews yet.'}
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {shown.map((r) => (
            <div key={r.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-bold">{r.business_name || 'Unnamed store'}</p>
                  <p className="truncate text-xs text-slate-500">
                    {[r.city, r.owner_email].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <div className="shrink-0 text-sm" aria-label={`${r.rating} out of 5`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <span key={n} className={n <= r.rating ? 'text-amber-400' : 'text-slate-300'}>★</span>
                  ))}
                </div>
              </div>

              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">&ldquo;{r.quote}&rdquo;</p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="mr-auto text-xs text-slate-400">
                  {new Date(r.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
                {r.approved ? (
                  <button
                    onClick={() => setApproved(r, false)}
                    disabled={busy === r.id}
                    className="flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <EyeOff className="h-4 w-4" /> Unpublish
                  </button>
                ) : (
                  <button
                    onClick={() => setApproved(r, true)}
                    disabled={busy === r.id}
                    className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    <Check className="h-4 w-4" /> Approve
                  </button>
                )}
                <button
                  onClick={() => remove(r)}
                  disabled={busy === r.id}
                  className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                  aria-label="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}