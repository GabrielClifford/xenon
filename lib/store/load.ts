import { anon, readPrefs } from '@/lib/store/access';
import { readTheme } from '@/lib/store/theme';
import { readPolicies, isPublished } from '@/lib/policies';
import { buildShop } from '@/lib/store/shop';
import type { SiteProduct } from '@/components/SiteProducts';
import { allCollection, buildCollections, type StoreCollection } from '@/lib/store/collections';
import { readVariants } from '@/lib/store/variants';

export const PRODUCT_COLS = 'id, name, description, price, category, photo_url, image_url, images, stock, taxable, handle, compare_at_price, vendor, product_type, tags, seo_title, seo_description, created_at';
const BASE_COLS = 'id, name, description, price, category, photo_url, stock, taxable';

// products with the extra columns (sale price, type, tags); falls back to the basics if the table is older
export async function loadProducts(supabase: ReturnType<typeof anon>, businessId: string): Promise<SiteProduct[]> {
  const q = (cols: string) => supabase.from('products').select(cols).eq('business_id', businessId).eq('available', true).order('created_at', { ascending: true });
  const full = await q(PRODUCT_COLS);
  const rows = full.error ? (await q(BASE_COLS)).data : full.data;
  // sizes, colours and so on; if the table cannot be read, products simply show without options
  const { data: vrows } = await supabase.from('product_variants').select('id, product_id, title, option_values, price, compare_at_price, stock, position').eq('business_id', businessId);
  const variants = readVariants(vrows ?? []);
  // which saved product layout each product uses; read on its own so older databases keep working
  const { data: lrows, error: lerr } = await supabase.from('products').select('id, layout').eq('business_id', businessId);
  const layoutOf = new Map<string, string>(lerr ? [] : ((lrows ?? []) as { id: string; layout: string | null }[]).filter((r) => r.layout).map((r) => [r.id, r.layout as string]));
  // units sold per product (last 90 days, cancelled orders ignored); if the function is not installed yet, nothing is ranked
  const { data: srows, error: serr } = await supabase.rpc('xenon_best_sellers', { p_business: businessId });
  const soldOf = new Map<string, number>(serr ? [] : ((srows ?? []) as { product_id: string; units: number }[]).map((r) => [r.product_id, Number(r.units)]));
  return ((rows ?? []) as unknown as SiteProduct[]).map((p) => ({ ...p, sold: soldOf.get(p.id) ?? 0, layout: layoutOf.get(p.id) ?? null, price: Number(p.price), compare_at_price: p.compare_at_price == null ? null : Number(p.compare_at_price), tags: Array.isArray(p.tags) ? p.tags : [], variants: variants[p.id] })); 
}

export async function loadCollections(supabase: ReturnType<typeof anon>, businessId: string, products: SiteProduct[]): Promise<StoreCollection[]> {
  const [{ data: rows, error }, { data: mem }] = await Promise.all([
    supabase.from('collections').select('*').eq('business_id', businessId),
    supabase.from('collection_products').select('collection_id, product_id, position').eq('business_id', businessId),
  ]);
  if (error || !rows) return [];
  return buildCollections(rows as Record<string, unknown>[], (mem ?? []) as { collection_id: string; product_id: string; position?: number | null }[], products);
}

// the info pages for links and the sitemap; pages marked "hide from Google" are flagged (needs seo_pages.sql, otherwise none are)
async function loadPageList(supabase: ReturnType<typeof anon>, businessId: string) {
  const full = await supabase.from('store_pages').select('title, handle, noindex').eq('business_id', businessId).order('title');
  if (!full.error) return { data: full.data as { title: string; handle: string; noindex?: boolean | null }[] };
  return supabase.from('store_pages').select('title, handle').eq('business_id', businessId).order('title');
}

// everything a public store page needs, in one place
export async function loadStore(slug: string, withProducts: boolean) {
  const supabase = anon();
  const { data: b } = await supabase.from('businesses').select('*').eq('slug', slug).eq('published', true).maybeSingle();
  if (!b) return null;

  await supabase.rpc('xenon_store_apply_scheduled', { p_business: b.id });
  const [{ data: row }, { data: pageRows }, products] = await Promise.all([
    supabase.from('store_themes').select('settings, sections, template').eq('business_id', b.id).eq('status', 'live').maybeSingle(),
    loadPageList(supabase, b.id),
    withProducts ? loadProducts(supabase, b.id) : Promise.resolve([] as SiteProduct[]),
  ]);
  const collections = withProducts ? await loadCollections(supabase, b.id, products) : [];

  const theme = readTheme(row);
  const { shop, policies, storefronts, privacy } = buildShop(b);
  const privacyHref = isPublished(readPolicies(b.policies), 'privacy') ? `/b/${b.slug}/policies/privacy` : undefined;

  return {
    b, theme, shop, privacy, privacyHref, policies, storefronts,
    prefs: readPrefs(b.store_prefs),
    products, collections, allCollection: allCollection(products),
    pages: (pageRows ?? []) as { title: string; handle: string; noindex?: boolean | null }[],
    info: { name: b.name as string, slug: b.slug as string, phone: (b.phone ?? undefined) as string | undefined, about: (b.about ?? '') as string, photoUrl: (b.photo_url ?? undefined) as string | undefined, logo: readPrefs(b.store_prefs).logo || undefined },
  };
}
