import { createClient } from '@supabase/supabase-js';
import { PLATFORMS, hostMatches, hostOf, readMeta } from '@/lib/supplierImport';

// POST { url } with the signed-in owner's token. Reads the title, picture and price a supplier product page shows publicly.
// Only the supplier sites Xenon knows are allowed (so this cannot be used to reach other servers), and some sites block it; the editor then lets the owner type the details.
const json = (body: Record<string, unknown>, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const ALLOWED = PLATFORMS.flatMap((p) => p.hosts);
const allowed = (host: string | null) => !!host && ALLOWED.some((d) => hostMatches(host, d));

export async function POST(req: Request) {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Please sign in again.' }, 401);
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
  const { data: who } = await supabase.auth.getUser(token);
  if (!who?.user) return json({ error: 'Please sign in again.' }, 401);

  let body: { url?: unknown };
  try { body = await req.json(); } catch { return json({ error: 'Bad request.' }, 400); }
  let url = typeof body.url === 'string' ? body.url.trim().slice(0, 2000) : '';
  if (!allowed(hostOf(url))) return json({ error: 'Paste a product link from AliExpress, CJdropshipping, Alibaba, Zendrop or Spocket.' }, 400);

  try {
    let res: Response | null = null;
    for (let hop = 0; hop < 4; hop += 1) {
      res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(8000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; XenonLinkPreview/1.0)', accept: 'text/html' } });
      const next = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
      if (!next) break;
      url = new URL(next, url).toString();
      if (!allowed(hostOf(url)) || !url.startsWith('https://')) return json({ error: 'That site sent us somewhere we cannot read. Fill in the details yourself.' }, 422);
    }
    if (!res || !res.ok) return json({ error: 'The site did not let us read that page. Fill in the details yourself.' }, 422);
    const html = (await res.text()).slice(0, 400_000);
    const meta = readMeta(html);
    if (!meta.title && !meta.image) return json({ error: 'We could not read that page. Fill in the details yourself.' }, 422);
    return json({ ...meta });
  } catch {
    return json({ error: 'We could not reach that page. Fill in the details yourself.' }, 504);
  }
}
