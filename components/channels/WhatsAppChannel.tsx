'use client';

import { useEffect, useState } from 'react';
import { BadgeCheck, ChevronDown, Copy, ExternalLink, MessageCircle, Plus, Send, Share2, Trash2, Zap } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { loadChannel, saveChannel } from '@/lib/channels';
import {
  DAYS, DAY_LABEL, catalogueMessage, normalizeNumber, prettyNumber, productMessage, readWhatsApp, waLink, type WaSettings,
} from '@/lib/whatsapp';
import ChannelPage, { type ChannelLook } from '@/components/channels/ChannelPage';

export type Biz = { id: string; slug: string; published: boolean; name?: string };
type Prod = { id: string; name: string; price: number };

const card = 'rounded-2xl border border-slate-200 bg-white shadow-sm';
const input = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100';
const btn = 'rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50';
const btn2 = 'inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50';

const look: ChannelLook = {
  name: 'WhatsApp',
  tagline: 'Sell to customers where they already chat',
  chips: ['Chat button on your store', 'Quick replies', 'Orders tracked'],
  primary: 'chats',
  primaryLabel: 'Total chats',
  gradient: 'from-emerald-600 to-teal-800',
  logo: <MessageCircle className="h-8 w-8" />,
};

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? 'bg-emerald-500' : 'bg-slate-300'}`}>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  );
}

function Section({ icon, title, text, on, onToggle, children }: { icon: React.ReactNode; title: string; text: string; on: boolean; onToggle: (v: boolean) => void; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-slate-200">
      <div className="flex items-center gap-3 p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">{icon}</span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-900">{title}</p>
          <p className="text-sm text-slate-500">{text}</p>
        </div>
        <Toggle on={on} onChange={onToggle} label={title} />
      </div>
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between border-t border-slate-100 px-4 py-2.5 text-sm font-medium text-blue-600 hover:bg-slate-50">
        Manage <ChevronDown className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="space-y-4 border-t border-slate-100 p-4">{children}</div>}
    </div>
  );
}

export default function WhatsAppChannel({ biz, onBack }: { biz: Biz; onBack: () => void }) {
  const [s, setS] = useState<WaSettings | null>(null);
  const [connected, setConnected] = useState(false);
  const [numberInput, setNumberInput] = useState('');
  const [numberErr, setNumberErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [setupMissing, setSetupMissing] = useState(false);
  const [prods, setProds] = useState<Prod[]>([]);
  const [pick, setPick] = useState('');

  const link = (path = '') => `${window.location.origin}/b/${biz.slug}${path}${path.includes('?') ? '&' : '?'}ref=whatsapp`;

  useEffect(() => {
    const sb = createClient();
    loadChannel(sb, biz.id, 'whatsapp').then((c) => { setS(readWhatsApp(c.settings)); setConnected(c.enabled); }).catch(() => { setS(readWhatsApp({})); setSetupMissing(true); });
    sb.from('products').select('id,name,price').eq('business_id', biz.id).eq('available', true).order('name').limit(200)
      .then(({ data }) => setProds((data ?? []) as Prod[]));
  }, [biz.id]);

  function flash(t: string) { setMsg(t); setTimeout(() => setMsg(''), 2500); }

  async function persist(next: WaSettings, enabled = connected) {
    setS(next);
    try { await saveChannel(createClient(), biz.id, 'whatsapp', enabled, next); flash('Saved'); } catch { flash('Could not save. Run sales_channels.sql in Supabase first.'); }
  }

  async function connect() {
    if (!s) return;
    const n = normalizeNumber(numberInput);
    if (!n) return setNumberErr('Enter a valid WhatsApp number, for example 0805 430 9585.');
    setNumberErr(''); setBusy(true);
    const next = { ...s, number: n };
    try { await saveChannel(createClient(), biz.id, 'whatsapp', true, next); setS(next); setConnected(true); } catch { setNumberErr('Could not save. Run sales_channels.sql in Supabase first.'); }
    setBusy(false);
  }

  async function disconnect() {
    if (!s || !confirm('Disconnect WhatsApp? The chat button will disappear from your store. Your settings are kept.')) return;
    await persist(s, false);
    setConnected(false);
  }

  if (!s) return <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />;

  const product = prods.find((p) => p.id === pick);
  const shareText = product ? productMessage(s.share.intro, product, link(`/products/${product.id}`)) : '';
  const catText = catalogueMessage(s.share.intro, biz.name || 'Our store', prods.slice(0, 8).map((p) => ({ name: p.name, price: p.price, link: link(`/products/${p.id}`) })));
  const upd = (patch: Partial<WaSettings>) => setS({ ...s, ...patch });
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); flash('Copied'); } catch { flash('Could not copy'); } };

  return (
    <ChannelPage businessId={biz.id} channel="whatsapp" look={look} connected={connected} onBack={onBack}>
      {setupMissing && <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">Run the sales_channels.sql file in Supabase (SQL Editor) to turn on saving and stats.</p>}
      {!biz.published && <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">Your Online Store is not published yet, so the chat button will not show to customers. Publish it from Online Store first.</p>}

      <div id="connect" className={`${card} p-5 sm:p-6`}>
        {!connected ? (
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Not connected yet</p>
              <h2 className="mt-1 font-display text-xl font-semibold text-slate-900">Connect your WhatsApp number</h2>
              <p className="mt-1 text-sm text-slate-500">Customers tap the chat button on your store and land in your WhatsApp. No approval needed, it works right away.</p>
              <label className="mt-4 block text-sm font-medium text-slate-700">WhatsApp number
                <input value={numberInput} onChange={(e) => setNumberInput(e.target.value)} inputMode="tel" placeholder="0805 430 9585" className={`${input} mt-1`} />
              </label>
              {numberErr && <p className="mt-1 text-sm text-rose-600">{numberErr}</p>}
              <button onClick={connect} disabled={busy} className={`${btn} mt-3`}>{busy ? 'Connecting…' : 'Connect WhatsApp'}</button>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="font-semibold text-slate-900">What you&apos;ll get</p>
              <ul className="mt-2 space-y-2 text-sm text-slate-600">
                {['A WhatsApp chat button on every page of your store', 'Quick questions customers can tap', 'Send my cart to WhatsApp in one tap', 'Share products and your catalogue with tracked links', 'Chats, orders and revenue counted for you'].map((t) => (
                  <li key={t} className="flex gap-2"><BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{t}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Connected</p>
              <p className="mt-1 font-display text-xl font-semibold text-slate-900">{prettyNumber(s.number)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a href={waLink(s.number, 'Test message from my Xenon store')} target="_blank" rel="noreferrer" className={btn2}><ExternalLink className="h-4 w-4" />Send a test</a>
              <button onClick={() => { setConnected(false); setNumberInput(prettyNumber(s.number)); }} className={btn2}>Change number</button>
              <button onClick={disconnect} className={`${btn2} text-rose-600`}>Disconnect</button>
            </div>
          </div>
        )}
      </div>

      {connected && (
        <div className={`${card} space-y-4 p-5 sm:p-6`}>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-slate-900">Manage your WhatsApp channel</h2>
            <span className="text-sm text-emerald-600" aria-live="polite">{msg}</span>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
            <div><p className="font-semibold text-slate-900">Chat button on your store</p><p className="text-sm text-slate-500">The green WhatsApp button customers see on every page.</p></div>
            <Toggle on={s.floating} onChange={(v) => persist({ ...s, floating: v })} label="Chat button" />
          </div>

          <Section icon={<Zap className="h-5 w-5" />} title="Automated replies" text="Tap-to-send questions in the chat window." on={s.replies.enabled} onToggle={(v) => persist({ ...s, replies: { ...s.replies, enabled: v } })}>
            <label className="block text-sm font-medium text-slate-700">Greeting
              <textarea value={s.greeting} onChange={(e) => upd({ greeting: e.target.value })} rows={2} maxLength={200} className={`${input} mt-1`} />
            </label>
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-700">Quick questions</p>
              {s.replies.items.map((r, i) => (
                <div key={i} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                  <input value={r.label} maxLength={40} placeholder="Button text" onChange={(e) => upd({ replies: { ...s.replies, items: s.replies.items.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) } })} className={input} />
                  <input value={r.message} maxLength={300} placeholder="Message sent to you" onChange={(e) => upd({ replies: { ...s.replies, items: s.replies.items.map((x, j) => (j === i ? { ...x, message: e.target.value } : x)) } })} className={input} />
                  <button aria-label="Remove" onClick={() => upd({ replies: { ...s.replies, items: s.replies.items.filter((_, j) => j !== i) } })} className="rounded-lg border border-slate-300 p-2 text-slate-500 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
              {s.replies.items.length < 8 && <button onClick={() => upd({ replies: { ...s.replies, items: [...s.replies.items, { label: '', message: '' }] } })} className={btn2}><Plus className="h-4 w-4" />Add a question</button>}
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 p-3">
              <div><p className="text-sm font-medium text-slate-800">Send my cart on WhatsApp</p><p className="text-xs text-slate-500">Lets customers send what is in their cart as a ready message.</p></div>
              <Toggle on={s.orderButton} onChange={(v) => upd({ orderButton: v })} label="Send cart" />
            </div>
            <button onClick={() => persist({ ...s, replies: { ...s.replies, items: s.replies.items.filter((r) => r.label.trim() && r.message.trim()) } })} className={btn}>Save changes</button>
          </Section>

          <Section icon={<Share2 className="h-5 w-5" />} title="Share products" text="Ready-to-send messages with tracked links." on={s.share.enabled} onToggle={(v) => persist({ ...s, share: { ...s.share, enabled: v } })}>
            <label className="block text-sm font-medium text-slate-700">Opening line
              <input value={s.share.intro} maxLength={200} onChange={(e) => upd({ share: { ...s.share, intro: e.target.value } })} className={`${input} mt-1`} />
            </label>
            <label className="block text-sm font-medium text-slate-700">Product
              <select value={pick} onChange={(e) => setPick(e.target.value)} className={`${input} mt-1`}>
                <option value="">Choose a product…</option>
                {prods.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            {product && (
              <div className="space-y-2">
                <pre className="whitespace-pre-wrap rounded-lg bg-emerald-50 p-3 text-sm text-slate-800">{shareText}</pre>
                <div className="flex flex-wrap gap-2">
                  <a href={waLink('', shareText)} target="_blank" rel="noreferrer" className={btn2}><Send className="h-4 w-4" />Send on WhatsApp</a>
                  <button onClick={() => copy(shareText)} className={btn2}><Copy className="h-4 w-4" />Copy message</button>
                </div>
              </div>
            )}
            {prods.length > 0 && (
              <div className="space-y-2 border-t border-slate-100 pt-4">
                <p className="text-sm font-medium text-slate-700">Share a mini catalogue (first {Math.min(8, prods.length)} products)</p>
                <div className="flex flex-wrap gap-2">
                  <a href={waLink('', catText)} target="_blank" rel="noreferrer" className={btn2}><Send className="h-4 w-4" />Send catalogue</a>
                  <button onClick={() => copy(catText)} className={btn2}><Copy className="h-4 w-4" />Copy</button>
                  <button onClick={() => copy(link())} className={btn2}><Copy className="h-4 w-4" />Copy store link</button>
                </div>
              </div>
            )}
            <button onClick={() => persist(s)} className={btn}>Save changes</button>
          </Section>

          <Section icon={<BadgeCheck className="h-5 w-5" />} title="Business profile" text="About, opening hours and away message." on={s.profile.enabled} onToggle={(v) => persist({ ...s, profile: { ...s.profile, enabled: v } })}>
            <label className="block text-sm font-medium text-slate-700">About your business
              <textarea value={s.profile.about} maxLength={400} rows={2} onChange={(e) => upd({ profile: { ...s.profile, about: e.target.value } })} className={`${input} mt-1`} />
            </label>
            <label className="block text-sm font-medium text-slate-700">Address
              <input value={s.profile.address} maxLength={200} onChange={(e) => upd({ profile: { ...s.profile, address: e.target.value } })} className={`${input} mt-1`} />
            </label>
            <label className="block text-sm font-medium text-slate-700">Away message
              <textarea value={s.profile.away} maxLength={300} rows={2} onChange={(e) => upd({ profile: { ...s.profile, away: e.target.value } })} className={`${input} mt-1`} />
            </label>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-slate-700">Show opening hours in the chat window</p>
              <Toggle on={s.profile.showHours} onChange={(v) => upd({ profile: { ...s.profile, showHours: v } })} label="Show hours" />
            </div>
            <div className="space-y-2">
              {DAYS.map((d) => {
                const h = s.profile.hours[d];
                const set = (patch: Partial<typeof h>) => upd({ profile: { ...s.profile, hours: { ...s.profile.hours, [d]: { ...h, ...patch } } } });
                return (
                  <div key={d} className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="w-24 text-slate-700">{DAY_LABEL[d]}</span>
                    <Toggle on={h.open} onChange={(v) => set({ open: v })} label={DAY_LABEL[d]} />
                    {h.open ? (<><input type="time" value={h.from} onChange={(e) => set({ from: e.target.value })} className={`${input} !w-auto`} /><span>to</span><input type="time" value={h.to} onChange={(e) => set({ to: e.target.value })} className={`${input} !w-auto`} /></>) : <span className="text-slate-400">Closed</span>}
                  </div>
                );
              })}
            </div>
            <button onClick={() => persist(s)} className={btn}>Save changes</button>
          </Section>
        </div>
      )}
    </ChannelPage>
  );
}
