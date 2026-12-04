import { createClient } from '@supabase/supabase-js';
import { parseErApi, parseFawaz, type FxRate } from '@/lib/fx';

// GET ?from=USD with the signed-in owner's token. Returns the official market rate: how many naira one unit of that currency is worth.
// It is a market rate from a public rates service, not a bank rate. Answers are kept for 30 minutes.
const json = (body: Record<string, unknown>, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const cache = new Map<string, { at: number; v: FxRate }>();
const TTL = 30 * 60 * 1000;

async function get(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error('bad status');
  return res.json();
}

export async function GET(req: Request) {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Please sign in again.' }, 401);
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
  const { data: who } = await supabase.auth.getUser(token);
  if (!who?.user) return json({ error: 'Please sign in again.' }, 401);

  const from = (new URL(req.url).searchParams.get('from') ?? '').toUpperCase();
  if (!/^[A-Z]{3}$/.test(from)) return json({ error: 'Bad currency.' }, 400);
  if (from === 'NGN') return json({ rate: 1, updated: null, precise: false, source: 'Naira' });

  const hit = cache.get(from);
  if (hit && Date.now() - hit.at < TTL) return json({ ...hit.v });

  const lc = from.toLowerCase();
  const sources: (() => Promise<FxRate | null>)[] = [
    async () => parseErApi(await get(`https://open.er-api.com/v6/latest/${from}`)),
    async () => parseFawaz(await get(`https://latest.currency-api.pages.dev/v1/currencies/${lc}.json`), from),
    async () => parseFawaz(await get(`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/${lc}.json`), from),
  ];
  for (const s of sources) {
    try {
      const v = await s();
      if (v) { cache.set(from, { at: Date.now(), v }); return json({ ...v }); }
    } catch { /* try the next source */ }
  }
  return json({ error: 'Could not get today\'s rate.' }, 502);
}
