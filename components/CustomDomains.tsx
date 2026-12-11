'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { CheckCircle2, Clock, Copy, Globe, Loader2, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { MAX_DOMAINS, cleanDomain, dnsRecords, type DnsRecord } from '@/lib/domains';

type Row = { id: string; domain: string; status: 'pending' | 'active' };
type Info = { cname: string | null; a: string | null; txt: { host: string; value: string } | null };

const field = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100';
const btn = 'rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50';
const btn2 = 'inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50';

/** The "Custom domain" card on Settings > Domains. */
export default function CustomDomains({ user }: { user: User }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [bizId, setBizId] = useState<string | null | undefined>(undefined);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState<Record<string, Info>>({});
  const [copied, setCopied] = useState('');
  const rowsRef = useRef<Row[]>([]);

  const load = useCallback(async (id: string) => {
    const { data } = await createClient().from('custom_domains').select('id,domain,status').eq('business_id', id).order('created_at');
    const r = (data ?? []) as Row[];
    rowsRef.current = r;
    setRows(r);
    return r;
  }, []);

  const call = useCallback(async (action: 'add' | 'check' | 'remove', domain: string) => {
    const { data } = await createClient().auth.getSession();
    const res = await fetch('/api/store/domains', { method: 'POST', headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ action, domain }) });
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) throw new Error(String(body.error ?? 'Something went wrong. Please try again.'));
    return body;
  }, []);

  const check = useCallback(async (domain: string) => {
    try {
      const b = await call('check', domain);
      setInfo((i) => ({ ...i, [domain]: { cname: (b.cname as string) ?? null, a: (b.a as string) ?? null, txt: (b.txt as Info['txt']) ?? null } }));
      return b.status as string;
    } catch { return null; }
  }, [call]);

  useEffect(() => {
    createClient().from('businesses').select('id').eq('owner_id', user.id).maybeSingle().then(async ({ data }) => {
      setBizId(data?.id ?? null);
      if (data?.id) await load(data.id);
    });
  }, [user.id, load]);

  // While something is waiting for DNS, look again every 20 seconds.
  useEffect(() => {
    if (!bizId) return;
    const t = setInterval(async () => {
      const waiting = rowsRef.current.filter((r) => r.status === 'pending');
      if (!waiting.length) return;
      for (const r of waiting) await check(r.domain);
      await load(bizId);
    }, 20000);
    return () => clearInterval(t);
  }, [bizId, check, load]);

  async function add() {
    const d = cleanDomain(input);
    if (!d) return setError('That does not look like a valid address. Use something like www.myshop.com (not a xenonofficial.com address).');
    setError(''); setBusy('add');
    try {
      const b = await call('add', d);
      setInfo((i) => ({ ...i, [d]: { cname: (b.cname as string) ?? null, a: (b.a as string) ?? null, txt: (b.txt as Info['txt']) ?? null } }));
      setInput('');
      if (bizId) await load(bizId);
    } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.'); }
    setBusy('');
  }

  async function recheck(d: string) {
    setBusy(d); setError('');
    const s = await check(d);
    if (s === null) setError('Could not check right now. Please try again.');
    if (bizId) await load(bizId);
    setBusy('');
  }

  async function remove(d: string) {
    if (!confirm(`Disconnect ${d}? Your store stays available on your Xenon link.`)) return;
    setBusy(d); setError('');
    try { await call('remove', d); if (bizId) await load(bizId); } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.'); }
    setBusy('');
  }

  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); setCopied(t); setTimeout(() => setCopied(''), 1500); } catch { /* blocked */ } };

  const records = (d: string): DnsRecord[] => { const i = info[d]; return dnsRecords(d, { a: i?.a ?? undefined, cname: i?.cname ?? undefined, txt: i?.txt ?? undefined }); };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-2"><Globe className="h-5 w-5 text-blue-600" /><p className="font-medium text-slate-900">Custom domain</p></div>
      <p className="mt-1 text-sm text-slate-500">Use your own address, like www.yourbusiness.com, instead of the Xenon link.</p>

      {bizId === null && <p className="mt-3 text-sm text-slate-600">Create your store first, then you can connect your own address.</p>}

      {bizId && (
        <>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} placeholder="www.yourbusiness.com" className={`${field} min-w-0 flex-1`} aria-label="Your domain" />
            <button onClick={add} disabled={busy === 'add' || !input.trim() || (rows?.length ?? 0) >= MAX_DOMAINS} className={btn}>{busy === 'add' ? 'Adding…' : 'Add domain'}</button>
          </div>
          {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}

          <div className="mt-4 space-y-3">
            {rows?.map((r) => (
              <div key={r.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-slate-900">{r.domain}</p>
                    {r.status === 'active'
                      ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" />Connected</span>
                      : <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700"><Clock className="h-3.5 w-3.5" />Waiting for DNS</span>}
                  </div>
                  <div className="flex gap-2">
                    {r.status === 'active' && <a href={`https://${r.domain}`} target="_blank" rel="noreferrer" className={btn2}>Open</a>}
                    {r.status === 'pending' && <button onClick={() => recheck(r.domain)} disabled={busy === r.domain} className={btn2}>{busy === r.domain ? <Loader2 className="h-4 w-4 animate-spin" /> : null}Check now</button>}
                    <button onClick={() => remove(r.domain)} disabled={busy === r.domain} aria-label={`Remove ${r.domain}`} className={`${btn2} text-rose-600`}><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>

                {r.status === 'pending' && (
                  <div className="mt-3 space-y-3">
                    <p className="text-sm text-slate-600">Log in where you bought <b>{r.domain}</b> (Namecheap, GoDaddy, Qservers, Whogohost…), open its DNS settings and add {records(r.domain).length > 1 ? 'these records' : 'this record'}:</p>
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full min-w-[22rem] text-sm">
                        <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-2">Type</th><th className="px-3 py-2">Name / Host</th><th className="px-3 py-2">Value</th><th /></tr></thead>
                        <tbody className="divide-y divide-slate-100">
                          {records(r.domain).map((x) => (
                            <tr key={x.type + x.host}>
                              <td className="px-3 py-2 font-medium">{x.type}</td><td className="px-3 py-2">{x.host}</td><td className="break-all px-3 py-2">{x.value}</td>
                              <td className="px-3 py-2"><button onClick={() => copy(x.value)} className="text-slate-500 hover:text-blue-600" aria-label="Copy value"><Copy className="h-4 w-4" /></button>{copied === x.value && <span className="ml-1 text-xs text-emerald-600">Copied</span>}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-xs text-slate-500">Remove any old A or CNAME record for the same name first. Changes can take from a few minutes to a few hours to work. This page checks every 20 seconds and turns green by itself. Your store keeps working on your Xenon link in the meantime.</p>
                  </div>
                )}
              </div>
            ))}
            {rows && rows.length === 0 && <p className="text-sm text-slate-500">No custom domain connected yet.</p>}
          </div>
        </>
      )}
    </div>
  );
}
