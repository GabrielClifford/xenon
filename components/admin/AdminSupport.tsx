'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Mail } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { PageSkeleton } from '@/components/Skeleton';

type Status = 'open' | 'answered' | 'closed';

type Row = {
  id: string;
  user_id: string;
  business_id: string | null;
  business_name: string | null;
  city: string | null;
  user_email: string | null;
  subject: string;
  message: string;
  status: Status;
  reply: string | null;
  created_at: string;
};

const tabs: { id: Status; label: string }[] = [
  { id: 'open', label: 'Open' },
  { id: 'answered', label: 'Answered' },
  { id: 'closed', label: 'Closed' },
];

export default function AdminSupport() {
  const supabase = useMemo(() => createClient(), []);
  const [state, setState] = useState<'loading' | 'signedout' | 'denied' | 'ready'>('loading');
  const [rows, setRows] = useState<Row[]>([]);
  const [tab, setTab] = useState<Status>('open');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.rpc('xenon_admin_support_messages');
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

  async function sendReply(r: Row) {
    const text = (drafts[r.id] ?? r.reply ?? '').trim();
    if (text.length < 2) return setError('Write a reply first.');
    setBusy(r.id);
    setError('');
    const { error: err } = await supabase.rpc('xenon_admin_reply_support', { p_id: r.id, p_reply: text });
    setBusy(null);
    if (err) return setError(err.message);
    setRows((l) => l.map((x) => (x.id === r.id ? { ...x, reply: text, status: 'answered' } : x)));
  }

  async function setStatus(r: Row, status: Status) {
    setBusy(r.id);
    setError('');
    const { error: err } = await supabase.rpc('xenon_admin_set_support_status', { p_id: r.id, p_status: status });
    setBusy(null);
    if (err) return setError(err.message);
    setRows((l) => l.map((x) => (x.id === r.id ? { ...x, status } : x)));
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

  const shown = rows.filter((r) => r.status === tab);
  const count = (s: Status) => rows.filter((r) => r.status === s).length;

  return (
    <div className="mx-auto max-w-3xl p-6">
      <h1 className="text-2xl font-bold">Support inbox</h1>
      <p className="mt-1 text-sm text-slate-500">
        Replies appear in the store owner's Support tab. <Link href="/admin/testimonials" className="font-semibold text-blue-600">Testimonials</Link>
      </p>

      <div className="mt-5 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
              tab === t.id ? 'bg-blue-600 text-white' : 'border border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label} ({count(t.id)})
          </button>
        ))}
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {shown.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          {tab === 'open' ? 'No messages waiting for a reply.' : `No ${tab} messages.`}
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {shown.map((r) => (
            <div key={r.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-bold">{r.subject}</p>
                <span className="text-xs text-slate-400">
                  {new Date(r.created_at).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {[r.business_name || 'No store', r.city, r.user_email].filter(Boolean).join(' · ')}
              </p>

              <p className="mt-3 whitespace-pre-line break-words text-sm leading-6 text-slate-700">{r.message}</p>

              {r.status !== 'closed' && (
                <div className="mt-4">
                  <textarea
                    rows={4}
                    maxLength={2000}
                    placeholder="Write your reply..."
                    value={drafts[r.id] ?? r.reply ?? ''}
                    onChange={(e) => setDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500"
                  />
                </div>
              )}

              {r.status === 'closed' && r.reply && (
                <div className="mt-3 rounded-lg bg-blue-50 p-3">
                  <p className="text-xs font-semibold text-blue-800">Your reply</p>
                  <p className="mt-1 whitespace-pre-line break-words text-sm text-slate-700">{r.reply}</p>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {r.user_email && (
                  <a
                    href={`mailto:${r.user_email}?subject=${encodeURIComponent('Re: ' + r.subject)}`}
                    className="mr-auto flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
                  >
                    <Mail className="h-4 w-4" /> Email owner
                  </a>
                )}
                {r.status !== 'closed' && (
                  <>
                    <button
                      onClick={() => sendReply(r)}
                      disabled={busy === r.id}
                      className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      {r.status === 'answered' ? 'Update reply' : 'Send reply'}
                    </button>
                    <button
                      onClick={() => setStatus(r, 'closed')}
                      disabled={busy === r.id}
                      className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Close
                    </button>
                  </>
                )}
                {r.status === 'closed' && (
                  <button
                    onClick={() => setStatus(r, r.reply ? 'answered' : 'open')}
                    disabled={busy === r.id}
                    className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Reopen
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}