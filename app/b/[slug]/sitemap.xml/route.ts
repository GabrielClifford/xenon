import { loadStore } from '@/lib/store/load';
import { collectionHref } from '@/lib/store/collections';
import { sitemapXml } from '@/lib/store/seo';

// /b/your-store/sitemap.xml: a list of every public page, for Google Search Console
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const d = await loadStore(slug, true);
  const origin = new URL(req.url).origin;
  const headers = { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=3600' };
  if (!d) return new Response('Not found', { status: 404 });
  // stores that asked to stay out of search results, or are private, list nothing
  if (d.prefs.noindex || d.prefs.private) return new Response(sitemapXml(origin, slug, []), { headers });
  const items: { path: string }[] = [{ path: `/b/${slug}` }];
  if (d.products.length > 0) items.push({ path: `/b/${slug}/collections/all` });
  for (const c of d.collections) if (c.ids.length > 0 && !c.noindex) items.push({ path: collectionHref(slug, c) });
  for (const p of d.products) items.push({ path: `/b/${slug}/products/${encodeURIComponent(p.handle || p.id)}` });
  for (const pg of d.pages) if (!pg.noindex) items.push({ path: `/b/${slug}/pages/${encodeURIComponent(pg.handle)}` });
  return new Response(sitemapXml(origin, slug, items), { headers });
}
