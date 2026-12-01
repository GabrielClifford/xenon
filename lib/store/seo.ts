// Search listing helpers: title patterns, Google-style previews, product data for rich results.
import type { SiteProduct } from '@/components/SiteProducts';
import type { SeoSettings } from '@/lib/store/theme';

const DEFAULT_SEO: SeoSettings = { collectionTitle: '{title} - {store}', collectionDesc: 'Shop {title} at {store}.', productTitle: '{title} - {store}', productDesc: '' };

type V = { price: number; stock: number | null };
const hasVariants = (p: { variants?: V[] | null }) => (p.variants?.length ?? 0) > 0;
const inStock = (v: V) => v.stock === null || v.stock > 0;
const lowestPrice = (p: { price: number; variants?: V[] | null }) => (hasVariants(p) ? Math.min(...p.variants!.map((v) => v.price)) : p.price);

export const TITLE_MAX = 60;
export const DESC_MAX = 160;

// "{title} - {store}" with the words filled in; unknown {words} are removed
export function fillPattern(pattern: string, vars: Record<string, string | undefined>): string {
  return pattern.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '').replace(/\s+/g, ' ').replace(/^[\s\-|:·]+|[\s\-|:·]+$/g, '').trim();
}

export const clip = (text: string, n: number) => {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length <= n ? t : `${t.slice(0, n - 1).trimEnd()}…`;
};

const naira = (n: number) => '₦' + Number(n).toLocaleString('en-NG');

export function productListing(p: SiteProduct, store: string, seo: SeoSettings) {
  const vars = { title: p.name, store, price: naira(lowestPrice(p)), type: p.product_type ?? '', vendor: p.vendor ?? '' };
  const title = (p.seo_title ?? '').trim() || fillPattern(seo.productTitle || DEFAULT_SEO.productTitle, vars);
  const own = (p.seo_description ?? '').trim();
  const desc = own || (seo.productDesc ? fillPattern(seo.productDesc, vars) : '') || (p.description ?? '').trim() || `Buy ${p.name} from ${store} for ${vars.price}.`;
  return { title, description: clip(desc, 320) };
}

export function collectionListing(c: { title: string }, store: string, seo: SeoSettings) {
  const vars = { title: c.title, store };
  return { title: fillPattern(seo.collectionTitle || DEFAULT_SEO.collectionTitle, vars), description: clip(fillPattern(seo.collectionDesc || DEFAULT_SEO.collectionDesc, vars), 320) };
}

// schema.org Product data, so Google can show price and availability under the listing
// tells Google the store's name and logo (used for the logo shown next to search results)
export function organizationJsonLd(name: string, url: string, logo: string) {
  return { '@context': 'https://schema.org', '@type': 'Organization', name, url, ...(logo ? { logo } : {}) };
}

// the picture used when the store link is shared: the sharing image, else the store logo, else the store photo
export const shareImageOf = (p: { socialImage: string; logo: string }, photo?: string | null) => p.socialImage || p.logo || photo || undefined;

export function productJsonLd(p: SiteProduct, url: string, store: string, images: string[]) {
  const vs = p.variants ?? [];
  const low = lowestPrice(p);
  const high = hasVariants(p) ? Math.max(...vs.map((v) => v.price)) : p.price;
  const available = hasVariants(p) ? vs.some(inStock) : p.stock === null || p.stock > 0;
  const availability = `https://schema.org/${available ? 'InStock' : 'OutOfStock'}`;
  const offers = hasVariants(p) && vs.length > 1
    ? { '@type': 'AggregateOffer', priceCurrency: 'NGN', lowPrice: low, highPrice: high, offerCount: vs.length, availability, url }
    : { '@type': 'Offer', priceCurrency: 'NGN', price: low, availability, url };
  return {
    '@context': 'https://schema.org', '@type': 'Product', name: p.name, url,
    ...(images.length ? { image: images.slice(0, 6) } : {}),
    ...(p.description ? { description: clip(p.description, 500) } : {}),
    ...(p.vendor ? { brand: { '@type': 'Brand', name: p.vendor } } : {}),
    ...(p.product_type ? { category: p.product_type } : {}),
    offers: { ...offers, seller: { '@type': 'Organization', name: store } },
  };
}

// JSON placed inside a <script> tag must not be able to close it
export const jsonForScript = (o: unknown) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, '');

export function sitemapXml(origin: string, slug: string, items: { path: string; lastmod?: string }[]): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const rows = items.map((i) => `<url><loc>${esc(origin + i.path)}</loc>${i.lastmod ? `<lastmod>${esc(i.lastmod)}</lastmod>` : ''}</url>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${rows}</urlset>`;
}
