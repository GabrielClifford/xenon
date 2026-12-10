import { createClient } from '@/lib/supabase/client';

const KEEP_DAYS = 7;
const key = (businessId: string) => `xenon-src-${businessId}`;

/** Remember which channel brought this visitor (from ?ref= or the page they came from) for a week. */
export function rememberChannel(businessId: string, source: string) {
  try {
    if (!['whatsapp', 'instagram', 'facebook', 'tiktok', 'google'].includes(source)) return;
    window.localStorage.setItem(key(businessId), JSON.stringify({ s: source, t: Date.now() }));
  } catch { /* storage blocked */ }
}

export function rememberedChannel(businessId: string): string | null {
  try {
    const raw = window.localStorage.getItem(key(businessId));
    if (!raw) return null;
    const v = JSON.parse(raw) as { s?: string; t?: number };
    if (!v.s || !v.t || Date.now() - v.t > KEEP_DAYS * 86400000) return null;
    return v.s;
  } catch { return null; }
}

/** Right after an order is placed: give it the channel it came from, so the channel pages count it. Never throws. */
export async function tagOrderChannel(businessId: string, orderNumber: number | string | undefined, phone: string) {
  try {
    const source = rememberedChannel(businessId);
    const n = Number(orderNumber);
    if (!source || !Number.isFinite(n)) return;
    await createClient().rpc('tag_order_source', { p_business: businessId, p_order_number: n, p_phone: phone.trim(), p_source: source });
  } catch { /* the order is already placed; attribution is a bonus */ }
}

/** A visitor tapped something that belongs to a channel (chat button, quick question, send cart). Never throws. */
export async function trackChannelEvent(businessId: string, channel: string, kind: 'chat' | 'order_click' | 'quick_reply' | 'share', meta?: Record<string, unknown>) {
  try {
    let visitor = window.localStorage.getItem('Xenon_vid');
    if (!visitor) { visitor = crypto.randomUUID(); window.localStorage.setItem('Xenon_vid', visitor); }
    await createClient().rpc('track_channel_event', { p_business: businessId, p_channel: channel, p_kind: kind, p_visitor: visitor, p_meta: meta ?? null });
  } catch { /* tracking must never get in the way of a customer */ }
}
