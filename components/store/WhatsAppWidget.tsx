'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { MessageCircle, Send, ShoppingBag, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { readWhatsApp, naira, openStatus, waLink, type WaSettings } from '@/lib/whatsapp';
import { rememberChannel, trackChannelEvent } from '@/lib/channelTrack';

type Pub = { business_id: string; name: string; settings: unknown } | null;

const SOURCES: [RegExp, string][] = [[/(^|\.)(wa\.me|whatsapp\.com)$/, 'whatsapp'], [/instagram\.com$/, 'instagram'], [/(facebook\.com|fb\.com|fb\.me)$/, 'facebook'], [/tiktok\.com$/, 'tiktok'], [/(^|\.)google\./, 'google']];

function detect(): string | null {
  try {
    const ref = new URLSearchParams(window.location.search).get('ref')?.toLowerCase();
    if (ref && SOURCES.some(([, s]) => s === ref)) return ref;
    if (document.referrer) {
      const host = new URL(document.referrer).hostname;
      if (host !== window.location.hostname) return SOURCES.find(([re]) => re.test(host))?.[1] ?? null;
    }
  } catch { /* ignore */ }
  return null;
}

/** The customer-facing WhatsApp chat button for a store. Shows only when the owner connected WhatsApp and published the store. */
export default function WhatsAppWidget({ slug }: { slug: string }) {
  const [pub, setPub] = useState<Pub>(null);
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const path = usePathname();

  useEffect(() => {
    createClient().rpc('public_channel', { p_slug: slug, p_channel: 'whatsapp' }).then(({ data }) => {
      if (data && typeof data === 'object' && (data as Pub)?.business_id) setPub(data as Pub);
    });
  }, [slug]);

  useEffect(() => {
    if (!pub) return;
    const src = detect();
    if (src) rememberChannel(pub.business_id, src);
    // The store editor can already have its own "Chat on WhatsApp" button; do not show two.
    const t = setTimeout(() => { if (document.querySelector('a[aria-label="Chat on WhatsApp"]')) setHidden(true); }, 800);
    return () => clearTimeout(t);
  }, [pub]);

  if (!pub || hidden) return null;
  const s: WaSettings = readWhatsApp(pub.settings);
  if (!s.number || !s.floating || path?.includes('/checkout')) return null;

  const status = s.profile.enabled && s.profile.showHours ? openStatus(s.profile) : null;
  const onProduct = /\/products\/[^/]+/.test(path ?? '');
  const here = () => `${window.location.origin}${window.location.pathname}?ref=whatsapp`;

  const go = (text: string, kind: 'chat' | 'order_click' | 'quick_reply') => {
    trackChannelEvent(pub.business_id, 'whatsapp', kind);
    window.open(waLink(s.number, text), '_blank', 'noopener');
  };

  async function sendCart() {
    let lines: string[] = [];
    try {
      const cart = JSON.parse(window.localStorage.getItem(`xenon-cart-${pub!.business_id}`) || '{}') as Record<string, number>;
      const ids = Object.keys(cart);
      if (ids.length) {
        const { data } = await createClient().from('products').select('id,name,price').in('id', ids);
        const byId = new Map(((data ?? []) as { id: string; name: string; price: number }[]).map((p) => [p.id, p]));
        lines = ids.map((id) => { const p = byId.get(id); return p ? `• ${cart[id]} x ${p.name} - ${naira(p.price * cart[id])}` : ''; }).filter(Boolean);
      }
    } catch { /* fall through to the plain message */ }
    const body = lines.length ? `Hi, I would like to order:\n${lines.join('\n')}\n\nMy cart: ${window.location.origin}/b/${slug}/cart?ref=whatsapp` : `Hi, I would like to place an order from ${pub!.name}.`;
    go(body, 'order_click');
  }

  const bottom = 'calc(1rem + env(safe-area-inset-bottom, 0px))';
  return (
    <>
      {open && (
        <div style={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom, 0px))' }} className="fixed right-4 z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl bg-white text-slate-900 shadow-2xl ring-1 ring-black/10">
          <div className="flex items-center justify-between bg-[#075E54] px-4 py-3 text-white">
            <div>
              <p className="font-semibold">{pub.name}</p>
              {status && <p className="flex items-center gap-1.5 text-xs text-white/80"><i className={`h-2 w-2 rounded-full ${status.open ? 'bg-emerald-300' : 'bg-amber-300'}`} />{status.text}</p>}
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close" className="rounded-full p-1 hover:bg-white/10"><X className="h-5 w-5" /></button>
          </div>
          <div className="max-h-[60vh] space-y-3 overflow-y-auto bg-[#ECE5DD] p-4">
            <p className="max-w-[85%] whitespace-pre-wrap rounded-xl rounded-tl-none bg-white px-3 py-2 text-sm shadow-sm">{status && !status.open && s.profile.away ? s.profile.away : s.greeting}</p>
            {s.profile.enabled && s.profile.about && <p className="max-w-[85%] rounded-xl rounded-tl-none bg-white px-3 py-2 text-xs text-slate-600 shadow-sm">{s.profile.about}{s.profile.address ? `\n📍 ${s.profile.address}` : ''}</p>}
            {s.replies.enabled && (
              <div className="flex flex-col items-end gap-2">
                {s.replies.items.map((r) => (
                  <button key={r.label} onClick={() => go(r.message, 'quick_reply')} className="rounded-full border border-emerald-600 bg-white px-3 py-1.5 text-sm text-emerald-700 hover:bg-emerald-50">{r.label}</button>
                ))}
              </div>
            )}
          </div>
          <div className="space-y-2 p-3">
            {onProduct && <button onClick={() => go(`Hi, I am interested in ${document.title.split(/[|–-]/)[0].trim()}\n${here()}`, 'chat')} className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50"><Send className="h-4 w-4" />Ask about this product</button>}
            {s.orderButton && <button onClick={sendCart} className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50"><ShoppingBag className="h-4 w-4" />Send my cart on WhatsApp</button>}
            <button onClick={() => go(s.greeting.startsWith('Hi') ? 'Hi 👋' : 'Hi', 'chat')} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#25D366] px-3 py-2.5 text-sm font-semibold text-white hover:brightness-95"><MessageCircle className="h-4 w-4" />Start chat</button>
          </div>
        </div>
      )}
      <button onClick={() => setOpen(!open)} aria-label="Chat with us on WhatsApp" style={{ bottom }} className="fixed right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition hover:scale-105">
        {open ? <X className="h-7 w-7" /> : <MessageCircle className="h-7 w-7" />}
      </button>
    </>
  );
}
