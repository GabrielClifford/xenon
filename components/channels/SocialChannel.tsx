'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { BadgeCheck, ChevronDown, Copy, Download, ExternalLink, Link2, Tag } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { loadChannel, saveChannel, type ChannelId } from '@/lib/channels';
import { captionFor, cleanHandle, productFeedCsv, readSocial, type FeedProduct, type SocialSettings } from '@/lib/socialChannels';
import ChannelPage, { type ChannelLook } from '@/components/channels/ChannelPage';
import type { Biz } from '@/components/channels/WhatsAppChannel';

export type SocialConfig = {
  id: ChannelId;
  look: ChannelLook;
  handleLabel: string;
  rawHandle?: boolean; // keep spaces and capitals (a business name, not a username)
  handlePlaceholder: string;
  profileUrl: (handle: string) => string;
  getList: string[]; // "What you'll get"
  captionTitle: string; captionText: string; defaultTags: string;
  linkTitle: string; linkText: string; // where to paste the tracked link
  feedTitle: string; feedText: string; feedFile: string; feedSteps: string[]; feedUrl: string; feedUrlLabel: string;
  setup: { key: string; label: string }[];
};

const card = 'rounded-2xl border border-slate-200 bg-white shadow-sm';
const input = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100';
const btn = 'rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50';
const btn2 = 'inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50';

function Section({ icon, title, text, badge, children }: { icon: ReactNode; title: string; text: string; badge?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-slate-200">
      <div className="flex items-center gap-3 p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">{icon}</span>
        <div className="min-w-0 flex-1"><p className="font-semibold text-slate-900">{title}</p><p className="text-sm text-slate-500">{text}</p></div>
        {badge && <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">{badge}</span>}
      </div>
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between border-t border-slate-100 px-4 py-2.5 text-sm font-medium text-blue-600 hover:bg-slate-50">
        Manage <ChevronDown className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="space-y-4 border-t border-slate-100 p-4">{children}</div>}
    </div>
  );
}

/** One page layout for Instagram, Facebook, TikTok and Google: tracked links, post captions, a product feed and a setup checklist. */
export default function SocialChannel({ biz, cfg, onBack }: { biz: Biz; cfg: SocialConfig; onBack: () => void }) {
  const [s, setS] = useState<SocialSettings | null>(null);
  const [connected, setConnected] = useState(false);
  const [handleInput, setHandleInput] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [missing, setMissing] = useState(false);
  const [prods, setProds] = useState<FeedProduct[]>([]);
  const [pick, setPick] = useState('');
  const [where, setWhere] = useState<'bio' | 'link'>('bio');

  const base = () => `${window.location.origin}/b/${biz.slug}`;
  const tracked = (path = '') => `${base()}${path}?ref=${cfg.id}`;

  useEffect(() => {
    const sb = createClient();
    loadChannel(sb, biz.id, cfg.id).then((c) => {
      const v = readSocial(c.settings);
      setS({ ...v, hashtags: v.hashtags || cfg.defaultTags });
      setConnected(c.enabled);
    }).catch(() => { setS({ ...readSocial({}), hashtags: cfg.defaultTags }); setMissing(true); });
    sb.from('products').select('id,name,description,price,photo_url,stock').eq('business_id', biz.id).eq('available', true).order('name').limit(500)
      .then(({ data }) => setProds((data ?? []) as FeedProduct[]));
  }, [biz.id, cfg.id, cfg.defaultTags]);

  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 2500); };
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); flash('Copied'); } catch { flash('Could not copy'); } };

  async function persist(next: SocialSettings, enabled = connected) {
    setS(next);
    try { await saveChannel(createClient(), biz.id, cfg.id, enabled, next); flash('Saved'); } catch { flash('Could not save. Run sales_channels.sql in Supabase first.'); }
  }

  async function connect() {
    if (!s) return;
    const h = cfg.rawHandle ? handleInput.trim().slice(0, 80) : cleanHandle(handleInput);
    if (!h) return setErr(`Enter your ${cfg.look.name} ${cfg.handleLabel.toLowerCase()}.`);
    setErr(''); setBusy(true);
    const next = { ...s, handle: h };
    try { await saveChannel(createClient(), biz.id, cfg.id, true, next); setS(next); setConnected(true); } catch { setErr('Could not save. Run sales_channels.sql in Supabase first.'); }
    setBusy(false);
  }

  function downloadFeed() {
    const csv = productFeedCsv(biz.name || 'Store', base(), cfg.id, prods);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = cfg.feedFile;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  if (!s) return <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />;

  const product = prods.find((p) => p.id === pick);
  const caption = product ? captionFor({ intro: s.intro, name: product.name, price: product.price, description: product.description, link: tracked(`/products/${encodeURIComponent(product.id)}`), hashtags: s.hashtags, where }) : '';
  const doneCount = cfg.setup.filter((x) => s.done[x.key]).length;
  const profile = cfg.profileUrl(s.handle);

  return (
    <ChannelPage businessId={biz.id} channel={cfg.id} look={cfg.look} connected={connected} onBack={onBack}>
      {missing && <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">Run the sales_channels.sql file in Supabase (SQL Editor) to turn on saving and stats.</p>}
      {!biz.published && <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">Your Online Store is not published yet, so these links will not work. Publish it from Online Store first.</p>}

      <div id="connect" className={`${card} p-5 sm:p-6`}>
        {!connected ? (
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Not connected yet</p>
              <h2 className="mt-1 font-display text-xl font-semibold text-slate-900">Connect {cfg.look.name}</h2>
              <p className="mt-1 text-sm text-slate-500">Add your {cfg.handleLabel.toLowerCase()} and get tracked links, ready captions and a product catalogue file. No approval needed.</p>
              <label className="mt-4 block text-sm font-medium text-slate-700">{cfg.handleLabel}
                <input value={handleInput} onChange={(e) => setHandleInput(e.target.value)} placeholder={cfg.handlePlaceholder} className={`${input} mt-1`} />
              </label>
              {err && <p className="mt-1 text-sm text-rose-600">{err}</p>}
              <button onClick={connect} disabled={busy} className={`${btn} mt-3`}>{busy ? 'Connecting…' : `Connect ${cfg.look.name}`}</button>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="font-semibold text-slate-900">What you&apos;ll get</p>
              <ul className="mt-2 space-y-2 text-sm text-slate-600">
                {cfg.getList.map((t) => <li key={t} className="flex gap-2"><BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />{t}</li>)}
              </ul>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Connected</p>
              <p className="mt-1 font-display text-xl font-semibold text-slate-900">{cfg.id === 'google' ? s.handle : `@${s.handle}`}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {profile && <a href={profile} target="_blank" rel="noreferrer" className={btn2}><ExternalLink className="h-4 w-4" />Open profile</a>}
              <button onClick={() => { setConnected(false); setHandleInput(s.handle); }} className={btn2}>Change</button>
              <button onClick={() => { if (confirm(`Disconnect ${cfg.look.name}? Your settings are kept.`)) { persist(s, false); setConnected(false); } }} className={`${btn2} text-rose-600`}>Disconnect</button>
            </div>
          </div>
        )}
      </div>

      {connected && (
        <div className={`${card} space-y-4 p-5 sm:p-6`}>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-slate-900">Manage your {cfg.look.name} channel</h2>
            <span className="text-sm text-emerald-600" aria-live="polite">{msg}</span>
          </div>

          <Section icon={<Link2 className="h-5 w-5" />} title={cfg.linkTitle} text={cfg.linkText}>
            {[['Store link', tracked()], ...(prods[0] ? [['Link to a product', tracked(`/products/${encodeURIComponent(prods[0].id)}`)]] : [])].map(([label, url]) => (
              <div key={label}>
                <p className="text-sm font-medium text-slate-700">{label}</p>
                <div className="mt-1 flex gap-2"><p className="min-w-0 flex-1 break-all rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">{url}</p><button onClick={() => copy(url)} className={btn2}><Copy className="h-4 w-4" />Copy</button></div>
              </div>
            ))}
            <p className="text-xs text-slate-500">Every visit and order through these links is counted under {cfg.look.name} in your Performance Overview. Open any product in Share products or Captions below for its own link.</p>
          </Section>

          <Section icon={<Tag className="h-5 w-5" />} title={cfg.captionTitle} text={cfg.captionText}>
            <label className="block text-sm font-medium text-slate-700">Opening line (optional)
              <input value={s.intro} maxLength={200} onChange={(e) => setS({ ...s, intro: e.target.value })} placeholder="New in stock 🔥" className={`${input} mt-1`} />
            </label>
            <label className="block text-sm font-medium text-slate-700">Hashtags
              <input value={s.hashtags} maxLength={300} onChange={(e) => setS({ ...s, hashtags: e.target.value })} className={`${input} mt-1`} />
            </label>
            <label className="block text-sm font-medium text-slate-700">Product
              <select value={pick} onChange={(e) => setPick(e.target.value)} className={`${input} mt-1`}>
                <option value="">Choose a product…</option>
                {prods.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <div className="flex gap-2 text-sm">
              {(['bio', 'link'] as const).map((w) => <button key={w} onClick={() => setWhere(w)} className={`rounded-full border px-3 py-1 font-medium ${where === w ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 text-slate-600'}`}>{w === 'bio' ? 'Link in bio' : 'Link in caption'}</button>)}
            </div>
            {product && (
              <div className="space-y-2">
                <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-800">{caption}</pre>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => copy(caption)} className={btn2}><Copy className="h-4 w-4" />Copy caption</button>
                  <button onClick={() => copy(tracked(`/products/${encodeURIComponent(product.id)}`))} className={btn2}><Copy className="h-4 w-4" />Copy product link</button>
                </div>
              </div>
            )}
            <button onClick={() => persist(s)} className={btn}>Save changes</button>
          </Section>

          <Section icon={<Download className="h-5 w-5" />} title={cfg.feedTitle} text={cfg.feedText} badge={`${doneCount}/${cfg.setup.length} done`}>
            <div className="space-y-2">
              {cfg.setup.map((x) => (
                <label key={x.key} className="flex items-start gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={!!s.done[x.key]} onChange={(e) => persist({ ...s, done: { ...s.done, [x.key]: e.target.checked } })} className="mt-0.5 h-4 w-4 rounded border-slate-300" />
                  {x.label}
                </label>
              ))}
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-sm font-medium text-slate-800">Product catalogue file ({prods.length} product{prods.length === 1 ? '' : 's'})</p>
              <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-slate-600">{cfg.feedSteps.map((t) => <li key={t}>{t}</li>)}</ol>
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={downloadFeed} disabled={!prods.length} className={btn}><span className="inline-flex items-center gap-1.5"><Download className="h-4 w-4" />Download catalogue (.csv)</span></button>
                <a href={cfg.feedUrl} target="_blank" rel="noreferrer" className={btn2}><ExternalLink className="h-4 w-4" />{cfg.feedUrlLabel}</a>
              </div>
            </div>
          </Section>
        </div>
      )}
    </ChannelPage>
  );
}
