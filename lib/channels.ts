import type { ElementType } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { Camera, Globe, MessageCircle, Music, Search, Users } from 'lucide-react';

export type ChannelId = 'website' | 'whatsapp' | 'instagram' | 'facebook' | 'tiktok' | 'google';

export const channels: { id: ChannelId; label: string; icon: ElementType; tip: string }[] = [
  { id: 'website', label: 'Online Store', icon: Globe, tip: 'Your main link. Put it on business cards, flyers and your shop sign.' },
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle, tip: 'Add this link to your WhatsApp Business profile and send it to customers in chats.' },
  { id: 'instagram', label: 'Instagram', icon: Camera, tip: 'Put this link in your Instagram bio.' },
  { id: 'facebook', label: 'Facebook', icon: Users, tip: 'Add this link to your Facebook page and posts.' },
  { id: 'tiktok', label: 'TikTok', icon: Music, tip: 'Add this link to your TikTok bio.' },
  { id: 'google', label: 'Google', icon: Search, tip: 'Add this link as the website on your Google Business Profile.' },
];

export const sourceOrder = ['direct', 'whatsapp', 'instagram', 'facebook', 'tiktok', 'google', 'other'] as const;

export const sourceLabels: Record<string, string> = {
  direct: 'Direct link',
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  google: 'Google',
  other: 'Other',
};

export type SourceCount = { source: string; visits: number };

export async function loadSources(supabase: SupabaseClient, businessId: string): Promise<SourceCount[]> {
  const { data, error } = await supabase.rpc('visit_sources', { p_business: businessId, p_days: 7 });
  if (error) throw error;

  const counts = new Map<string, number>();
  for (const r of (data ?? []) as { source: string; visits: number | string }[]) {
    const key = (sourceOrder as readonly string[]).includes(r.source) ? r.source : 'other';
    counts.set(key, (counts.get(key) ?? 0) + Number(r.visits));
  }
  return sourceOrder.map((s) => ({ source: s, visits: counts.get(s) ?? 0 }));
}

// ---------- Sales channel pages (stats, saved settings) ----------

export type Totals = { visits: number; chats: number; orders: number; revenue: number };
export type DayPoint = Totals & { d: string };
export type ChannelStats = { days: number; current: Totals; previous: Totals; series: DayPoint[] };

const zero: Totals = { visits: 0, chats: 0, orders: 0, revenue: 0 };
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const totals = (t: unknown): Totals => {
  const o = (t && typeof t === 'object' ? t : {}) as Record<string, unknown>;
  return { visits: num(o.visits), chats: num(o.chats), orders: num(o.orders), revenue: num(o.revenue) };
};

export async function loadStats(supabase: SupabaseClient, businessId: string, channel: ChannelId, days: number): Promise<ChannelStats> {
  const { data, error } = await supabase.rpc('channel_stats', { p_business: businessId, p_channel: channel, p_days: days });
  if (error) throw error;
  const o = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  const series = Array.isArray(o.series) ? (o.series as Record<string, unknown>[]).map((p) => ({ d: String(p.d), ...totals(p) })) : [];
  return { days, current: totals(o.current ?? zero), previous: totals(o.previous ?? zero), series };
}

/** Percent change against the previous period. null when there was nothing before (shown as a dash). */
export function change(now: number, before: number): number | null {
  if (before === 0) return now === 0 ? 0 : null;
  return Math.round(((now - before) / before) * 100);
}

export type SavedChannel = { enabled: boolean; settings: unknown };

export async function loadChannel(supabase: SupabaseClient, businessId: string, channel: ChannelId): Promise<SavedChannel> {
  const { data, error } = await supabase.from('sales_channels').select('enabled,settings').eq('business_id', businessId).eq('channel', channel).maybeSingle();
  if (error) throw error;
  return { enabled: !!data?.enabled, settings: data?.settings ?? {} };
}

export async function saveChannel(supabase: SupabaseClient, businessId: string, channel: ChannelId, enabled: boolean, settings: unknown) {
  const { error } = await supabase.from('sales_channels').upsert(
    { business_id: businessId, channel, enabled, settings, updated_at: new Date().toISOString() },
    { onConflict: 'business_id,channel' },
  );
  if (error) throw error;
}

// ---------- Full Performance report (channel_report.sql) ----------

export type DayRow = Totals & { d: string; profit: number };
export type ReportProduct = { name: string; units: number; revenue: number; profit: number | null };
export type ReportCustomer = { phone: string; orders: number; spent: number; last: string; returning: boolean };
export type CustStat = { customers: number; returning: number };
export type ChannelReport = { days: number; series: DayRow[]; prev: DayRow[]; products: ReportProduct[]; customers: ReportCustomer[]; cust: CustStat; prevCust: CustStat };

const rows = (v: unknown): DayRow[] =>
  Array.isArray(v) ? (v as Record<string, unknown>[]).map((p) => ({ d: String(p.d), ...totals(p), profit: num(p.profit) })) : [];
const cs = (v: unknown): CustStat => {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return { customers: num(o.customers), returning: num(o.returning) };
};

export async function loadReport(supabase: SupabaseClient, businessId: string, channel: ChannelId, days: number): Promise<ChannelReport> {
  const { data, error } = await supabase.rpc('channel_report', { p_business: businessId, p_channel: channel, p_days: days });
  if (error) throw error;
  const o = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  const products = Array.isArray(o.products)
    ? (o.products as Record<string, unknown>[]).map((p) => ({ name: String(p.name ?? 'Product'), units: num(p.units), revenue: num(p.revenue), profit: p.profit == null ? null : num(p.profit) }))
    : [];
  const customers = Array.isArray(o.customers)
    ? (o.customers as Record<string, unknown>[]).map((c) => ({ phone: String(c.phone ?? ''), orders: num(c.orders), spent: num(c.spent), last: String(c.last ?? ''), returning: c.returning === true }))
    : [];
  return { days, series: rows(o.series), prev: rows(o.prev_series), products, customers, cust: cs(o.cust), prevCust: cs(o.prev_cust) };
}
