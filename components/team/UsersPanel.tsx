'use client';

import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Check, Copy, Mail, Plus, RefreshCw, ShieldCheck, Trash2, UserPlus, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { ALL_PERMS, PERMS, fetchMe, type Me, type PermKey } from '@/lib/team';

const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
const field = 'w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-500';
const primary = 'rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50';
const ghost = 'rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50';
const danger = 'rounded-xl border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50';

type Row = {
  id: string;
  email: string;
  name: string | null;
  user_id: string | null;
  role_key: 'administrator' | 'staff';
  status: 'invited' | 'active';
  perms: PermKey[];
  created_at: string;
  invite_expires_at: string | null;
};
type Log = { id: string; actor_email: string; actor_role: string | null; action: string; detail: string; created_at: string };

const permLabel = (k: string) => PERMS.find((p) => p.key === k)?.label ?? k;
const initials = (s: string) => s.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';

function Badge({ children, tone = 'slate' }: { children: React.ReactNode; tone?: 'slate' | 'blue' | 'amber' | 'green' | 'red' }) {
  const t = { slate: 'bg-slate-100 text-slate-600', blue: 'bg-blue-50 text-blue-700', amber: 'bg-amber-50 text-amber-700', green: 'bg-emerald-50 text-emerald-700', red: 'bg-red-50 text-red-700' }[tone];
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${t}`}>{children}</span>;
}

function when(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function PermPicker({ value, onChange, disabled }: { value: PermKey[]; onChange: (v: PermKey[]) => void; disabled?: boolean }) {
  const all = value.length === ALL_PERMS.length;
  const toggle = (k: PermKey) => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k]);
  return (
    <div className="rounded-xl border border-slate-200">
      <label className="flex cursor-pointer items-center gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900">
        <input type="checkbox" className="h-4 w-4" disabled={disabled} checked={all} onChange={() => onChange(all ? [] : [...ALL_PERMS])} />
        Select all
      </label>
      <ul className="divide-y divide-slate-100">
        {PERMS.map((p) => (
          <li key={p.key}>
            <label className="flex cursor-pointer items-start gap-3 px-4 py-3">
              <input type="checkbox" className="mt-1 h-4 w-4" disabled={disabled} checked={value.includes(p.key)} onChange={() => toggle(p.key)} />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-slate-900">{p.label}</span>
                <span className="block text-xs text-slate-500">{p.hint}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function UsersPanel({ user }: { user: User }) {
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [logMore, setLogMore] = useState(false);
  const [tab, setTab] = useState<'team' | 'activity'>('team');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [link, setLink] = useState('');

  // invite / edit form
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'staff' | 'administrator'>('staff');
  const [perms, setPerms] = useState<PermKey[]>([]);

  const isOwner = me?.role === 'owner';
  const bid = me?.business_id ?? null;

  const load = useCallback(async (b: string) => {
    const sb = createClient();
    const { data, error } = await sb
      .from('business_staff')
      .select('id,email,name,user_id,role_key,status,perms,created_at,invite_expires_at')
      .eq('business_id', b)
      .order('created_at', { ascending: true });
    if (error) setErr(/business_staff/.test(error.message) ? 'Run staff-accounts.sql in Supabase first.' : error.message);
    setRows((data ?? []) as Row[]);
  }, []);

  const loadLogs = useCallback(async (b: string, from: number) => {
    const { data } = await createClient()
      .from('store_activity')
      .select('id,actor_email,actor_role,action,detail,created_at')
      .eq('business_id', b)
      .order('created_at', { ascending: false })
      .range(from, from + 49);
    const list = (data ?? []) as Log[];
    setLogs((old) => (from === 0 ? list : [...old, ...list]));
    setLogMore(list.length === 50);
  }, []);

  useEffect(() => {
    let live = true;
    fetchMe(createClient()).then(async (m) => {
      if (!live) return;
      setMe(m);
      if (m) await load(m.business_id);
      setReady(true);
    });
    return () => { live = false; };
  }, [load]);

  useEffect(() => {
    if (tab === 'activity' && bid) loadLogs(bid, 0);
  }, [tab, bid, loadLogs]);

  function reset() {
    setEmail(''); setName(''); setRole('staff'); setPerms([]); setAdding(false); setEditing(null); setErr('');
  }

  async function token() {
    return (await createClient().auth.getSession()).data.session?.access_token ?? '';
  }

  async function send(body: object) {
    const res = await fetch('/api/team/send', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` }, body: JSON.stringify(body) });
    const j = (await res.json().catch(() => ({}))) as { error?: string; ok?: boolean; emailSent?: boolean; link?: string; note?: string };
    if (!res.ok) throw new Error(j.error || 'Something went wrong.');
    return j;
  }

  async function invite() {
    if (!bid) return;
    setErr(''); setNote(''); setLink('');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setErr('Enter a valid email address.');
    if (role === 'staff' && perms.length === 0) return setErr('Choose at least one thing this person can do.');
    setBusy(true);
    try {
      const j = await send({ action: 'invite', businessId: bid, email, name, role, perms: role === 'administrator' ? ALL_PERMS : perms });
      setNote(j.emailSent ? `Invitation sent to ${email.trim().toLowerCase()}. The link works for 7 days.` : j.note || 'Invitation saved.');
      if (!j.emailSent && j.link) setLink(j.link);
      reset();
      await load(bid);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Something went wrong.');
    }
    setBusy(false);
  }

  async function resend(r: Row) {
    if (!bid) return;
    setErr(''); setNote(''); setLink(''); setBusy(true);
    try {
      const j = await send({ action: 'resend', staffId: r.id });
      setNote(j.emailSent ? `A new invitation was sent to ${r.email}. The old link no longer works.` : j.note || 'New link created.');
      if (!j.emailSent && j.link) setLink(j.link);
      await load(bid);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Something went wrong.');
    }
    setBusy(false);
  }

  function startEdit(r: Row) {
    setAdding(false); setErr(''); setNote('');
    setEditing(r.id); setRole(r.role_key); setPerms(r.role_key === 'administrator' ? [...ALL_PERMS] : r.perms); setName(r.name ?? '');
  }

  async function saveEdit(r: Row) {
    if (!bid) return;
    setErr('');
    if (role === 'staff' && perms.length === 0) return setErr('Choose at least one thing this person can do.');
    setBusy(true);
    const { error } = await createClient().rpc('xenon_staff_update', { p_staff: r.id, p_role: role, p_perms: role === 'administrator' ? ALL_PERMS : perms, p_name: name || null });
    setBusy(false);
    if (error) return setErr(error.message);
    setNote(`Access updated for ${r.email}. It applies straight away.`);
    reset();
    await load(bid);
  }

  async function remove(r: Row) {
    if (!bid) return;
    setErr(''); setNote(''); setBusy(true);
    const { error } = await createClient().rpc('xenon_staff_remove', { p_staff: r.id });
    setBusy(false);
    setRemoving(null);
    if (error) return setErr(error.message);
    setNote(r.status === 'invited' ? `Invitation to ${r.email} cancelled.` : `${r.email} was removed and signed out.`);
    await load(bid);
  }

  if (!ready) {
    return (
      <div className="space-y-4">
        <div className="h-7 w-24 animate-pulse rounded-lg bg-slate-200" />
        <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />
      </div>
    );
  }
  if (!me || me.role === 'staff') {
    return <p className="text-sm text-slate-600">{me ? 'Only the owner and administrators can manage users.' : 'Create your store first, then you can invite people to help.'}</p>;
  }

  const meta = (user.user_metadata ?? {}) as { full_name?: string };
  const ownerName = meta.full_name || user.email || 'You';
  const canTouch = (r: Row) => r.user_id !== user.id && (isOwner || r.role_key !== 'administrator');

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Users</h2>
          <p className="text-sm text-slate-500">People who can sign in to this dashboard.</p>
        </div>
        {tab === 'team' && !adding && (
          <button className={primary} onClick={() => { reset(); setAdding(true); setNote(''); setLink(''); }}>
            <Plus size={14} className="mr-1 inline" /> Add user
          </button>
        )}
      </div>

      <div className="flex gap-1">
        {(['team', 'activity'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-full px-4 py-1.5 text-sm font-medium ${tab === t ? 'bg-slate-200 text-slate-900' : 'text-slate-600 hover:bg-slate-100'}`}>
            {t === 'team' ? 'Team' : 'Activity log'}
          </button>
        ))}
      </div>

      {err && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
      {note && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{note}</p>}
      {link && (
        <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <p className="break-all">{link}</p>
          <button className="mt-2 inline-flex items-center gap-1 font-semibold" onClick={() => navigator.clipboard?.writeText(link)}>
            <Copy size={14} /> Copy link
          </button>
        </div>
      )}

      {tab === 'team' && (
        <>
          {adding && (
            <div className={`${card} space-y-4`}>
              <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900"><UserPlus size={16} /> Invite someone</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Email address</label>
                  <input className={field} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Name (optional)</label>
                  <input className={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Role</label>
                <select className={field} value={role} onChange={(e) => setRole(e.target.value as 'staff' | 'administrator')}>
                  <option value="staff">Staff: only what you switch on below</option>
                  {isOwner && <option value="administrator">Administrator: everything except Billing and Domains, and can manage staff</option>}
                </select>
                {!isOwner && <p className="mt-1 text-xs text-slate-500">Only the owner can add an administrator.</p>}
              </div>
              {role === 'staff' && <PermPicker value={perms} onChange={setPerms} />}
              <p className="text-xs text-slate-500">They get an email with a link that works for 7 days. They must sign up or log in with this same email address and verify it.</p>
              <div className="flex gap-2">
                <button className={primary} disabled={busy} onClick={invite}><Mail size={14} className="mr-1 inline" />{busy ? 'Sending...' : 'Send invitation'}</button>
                <button className={ghost} onClick={reset}>Cancel</button>
              </div>
            </div>
          )}

          <ul className={`${card} divide-y divide-slate-100 p-0`}>
            <li className="flex items-center gap-3 px-5 py-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold text-white">{isOwner ? initials(ownerName) : <ShieldCheck size={18} />}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">{isOwner ? ownerName : 'Store owner'}</p>
                {isOwner && <p className="truncate text-xs text-slate-500">{user.email}</p>}
              </div>
              <Badge tone="blue">Owner</Badge>
            </li>
            {rows.map((r) => {
              const expired = r.status === 'invited' && !!r.invite_expires_at && new Date(r.invite_expires_at).getTime() < Date.now();
              const left = r.invite_expires_at ? Math.max(0, Math.ceil((new Date(r.invite_expires_at).getTime() - Date.now()) / 86400000)) : 0;
              const mine = r.user_id === user.id;
              return (
                <li key={r.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-200 text-sm font-semibold text-slate-700">{initials(r.name || r.email)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{r.name || r.email}{mine && ' (you)'}</p>
                      {r.name && <p className="truncate text-xs text-slate-500">{r.email}</p>}
                    </div>
                    <Badge tone={r.role_key === 'administrator' ? 'blue' : 'slate'}>{r.role_key === 'administrator' ? 'Administrator' : 'Staff'}</Badge>
                    {r.status === 'active' ? <Badge tone="green">Active</Badge> : expired ? <Badge tone="red">Invitation expired</Badge> : <Badge tone="amber">Invited · {left} day{left === 1 ? '' : 's'} left</Badge>}
                  </div>
                  {r.role_key === 'staff' && (
                    <div className="mt-2 flex flex-wrap gap-1.5 pl-[3.25rem]">
                      {r.perms.length === 0 ? <span className="text-xs text-slate-400">No access</span> : r.perms.map((p) => <Badge key={p}>{permLabel(p)}</Badge>)}
                    </div>
                  )}
                  {canTouch(r) && editing !== r.id && (
                    <div className="mt-3 flex flex-wrap gap-2 pl-[3.25rem]">
                      <button className={ghost} onClick={() => startEdit(r)}>Edit access</button>
                      {r.status === 'invited' && <button className={ghost} disabled={busy} onClick={() => resend(r)}><RefreshCw size={13} className="mr-1 inline" />Resend</button>}
                      {removing === r.id ? (
                        <span className="flex items-center gap-2 text-sm">
                          {r.status === 'invited' ? 'Cancel this invitation?' : 'Remove and sign them out?'}
                          <button className={danger} disabled={busy} onClick={() => remove(r)}>Yes</button>
                          <button className={ghost} onClick={() => setRemoving(null)}>No</button>
                        </span>
                      ) : (
                        <button className={danger} onClick={() => setRemoving(r.id)}><Trash2 size={13} className="mr-1 inline" />{r.status === 'invited' ? 'Cancel invite' : 'Remove'}</button>
                      )}
                    </div>
                  )}
                  {editing === r.id && (
                    <div className="mt-4 space-y-3 sm:pl-[3.25rem]">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-sm font-medium text-slate-700">Name</label>
                          <input className={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
                        </div>
                        <div>
                          <label className="mb-1 block text-sm font-medium text-slate-700">Role</label>
                          <select className={field} value={role} onChange={(e) => setRole(e.target.value as 'staff' | 'administrator')} disabled={!isOwner}>
                            <option value="staff">Staff</option>
                            <option value="administrator">Administrator</option>
                          </select>
                        </div>
                      </div>
                      {role === 'staff' && <PermPicker value={perms} onChange={setPerms} />}
                      <div className="flex gap-2">
                        <button className={primary} disabled={busy} onClick={() => saveEdit(r)}><Check size={14} className="mr-1 inline" />Save</button>
                        <button className={ghost} onClick={reset}><X size={14} className="mr-1 inline" />Cancel</button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {rows.length === 0 && !adding && (
            <div className={card}>
              <h3 className="text-base font-semibold text-slate-900">Add team members</h3>
              <p className="mt-1 text-sm text-slate-500">Invite staff to help run your store. You choose exactly what each person can see and do. There is no extra charge for team members.</p>
            </div>
          )}
          <p className="text-xs text-slate-500">Billing and Domains can only be opened by the owner. Administrators can manage staff and store settings but cannot remove or replace the owner.</p>
        </>
      )}

      {tab === 'activity' && (
        <div className={`${card} p-0`}>
          {logs.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">Nothing yet. Important actions by the owner, administrators and staff will appear here.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {logs.map((l) => (
                <li key={l.id} className="px-5 py-3">
                  <p className="text-sm text-slate-900"><span className="font-semibold">{l.actor_email || 'System'}</span>{l.actor_role && <span className="ml-2"><Badge>{l.actor_role === 'administrator' ? 'Administrator' : l.actor_role === 'owner' ? 'Owner' : 'Staff'}</Badge></span>}</p>
                  <p className="text-sm text-slate-700">{l.action}{l.detail ? `: ${l.detail}` : ''}</p>
                  <p className="text-xs text-slate-400">{when(l.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
          {logMore && bid && (
            <div className="border-t border-slate-100 p-3 text-center">
              <button className={ghost} onClick={() => loadLogs(bid, logs.length)}>Load more</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
