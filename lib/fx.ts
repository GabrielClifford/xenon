// Exchange rates for importing from international suppliers. Pure helpers (no network), used by the rate route and the import form.
export type FxRate = { rate: number; updated: string | null; precise: boolean; source: string };
export type Override = { rate: number; at: string | null };

const good = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0 && n < 1e7;

// open.er-api.com: { result: 'success', rates: { NGN: 1400.1 }, time_last_update_unix }
export function parseErApi(j: unknown): FxRate | null {
  const o = j as { result?: string; rates?: Record<string, unknown>; time_last_update_unix?: unknown; time_last_update_utc?: unknown } | null;
  if (!o || o.result !== 'success') return null;
  const r = o.rates?.NGN;
  if (!good(r)) return null;
  const ms = typeof o.time_last_update_unix === 'number' ? o.time_last_update_unix * 1000 : Date.parse(String(o.time_last_update_utc ?? ''));
  return { rate: r, updated: Number.isFinite(ms) ? new Date(ms).toISOString() : null, precise: Number.isFinite(ms), source: 'Exchange Rate API' };
}

// currency-api (fawazahmed0): { date: '2026-12-04', usd: { ngn: 1400.1 } }
export function parseFawaz(j: unknown, from: string): FxRate | null {
  const o = j as Record<string, unknown> | null;
  const table = o?.[from.toLowerCase()] as Record<string, unknown> | undefined;
  const r = table?.ngn;
  if (!good(r)) return null;
  const d = typeof o?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.date) ? `${o.date}T00:00:00.000Z` : null;
  return { rate: r, updated: d, precise: false, source: 'Currency API' };
}

// "Dec 4, 2026, 9:02 AM" in Lagos time; date only when the source gives no time
export function fmtUpdated(f: { updated: string | null; precise: boolean } | { at: string | null }): string {
  const iso = 'updated' in f ? f.updated : f.at;
  const precise = 'updated' in f ? f.precise : true;
  if (!iso) return 'a moment ago';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'a moment ago';
  try {
    return d.toLocaleString('en-NG', precise ? { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' } : { dateStyle: 'medium', timeZone: 'UTC' });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

// two rates count as different when they are more than 0.05% apart
export const differs = (a: number, b: number): boolean => Math.abs(a - b) > Math.max(Math.abs(a), Math.abs(b)) * 0.0005;

// the merchant's own rate for a currency, kept in the browser (older versions stored just the number)
export function parseOverride(raw: string | null): Override | null {
  if (!raw) return null;
  try {
    const j = JSON.parse(raw) as unknown;
    if (typeof j === 'number' && good(j)) return { rate: j, at: null };
    const o = j as { rate?: unknown; at?: unknown } | null;
    if (o && good(o.rate)) return { rate: o.rate, at: typeof o.at === 'string' ? o.at : null };
  } catch { /* fall through */ }
  const n = Number(raw);
  return good(n) ? { rate: n, at: null } : null;
}
export const stringifyOverride = (rate: number, now = new Date()): string => JSON.stringify({ rate, at: now.toISOString() } satisfies Override);
