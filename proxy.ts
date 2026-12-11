import { NextResponse, type NextRequest } from 'next/server';

// Custom domains. A visitor on www.someshop.com is shown that store; xenonofficial.com and the Vercel address work as before.
// If the lookup fails for any reason the request simply continues, so the main site is never affected.
const OWN = (process.env.XENON_HOSTS ?? 'xenonofficial.com,www.xenonofficial.com').split(',').map((h) => h.trim().toLowerCase());
const cache = new Map<string, { slug: string | null; at: number }>();
const TTL = 60_000;

async function slugFor(host: string): Promise<string | null> {
  const hit = cache.get(host);
  if (hit && Date.now() - hit.at < TTL) return hit.slug;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/store_for_domain`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_domain: host }),
      signal: AbortSignal.timeout(4000),
    });
    const slug = res.ok ? ((await res.json()) as string | null) : null;
    if (cache.size > 500) cache.clear();
    cache.set(host, { slug: slug || null, at: Date.now() });
    return slug || null;
  } catch {
    return null;
  }
}

export async function proxy(req: NextRequest) {
  const host = (req.headers.get('host') ?? '').toLowerCase().replace(/:\d+$/, '');
  if (!host || OWN.includes(host) || host.endsWith('.vercel.app') || host === 'localhost') return NextResponse.next();

  const slug = await slugFor(host);
  if (!slug) return NextResponse.next();

  const url = req.nextUrl.clone();
  const path = url.pathname;
  // Links inside the store look like /b/<slug>/products/x. On a custom domain show the clean address /products/x instead.
  if (path === `/b/${slug}` || path.startsWith(`/b/${slug}/`)) {
    url.pathname = path.slice(`/b/${slug}`.length) || '/';
    return NextResponse.redirect(url, 307);
  }
  url.pathname = `/b/${slug}${path === '/' ? '' : path}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Everything except Next.js internals, API routes and files such as images and icons.
  matcher: ['/((?!_next/|api/|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|css|js|map|txt|woff2?)$).*)'],
};
