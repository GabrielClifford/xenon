// Reading product lists from international suppliers (AliExpress, CJdropshipping, Alibaba, Zendrop, Spocket, DSers exports).
// Pure functions only. The CSV reader is the same one Products import uses.
import { parseCsv } from './products';

export type Platform = { id: string; name: string; country: string; currency: string; lead: number; hosts: string[] };
export const PLATFORMS: Platform[] = [
  { id: 'aliexpress', name: 'AliExpress', country: 'China', currency: 'USD', lead: 20, hosts: ['aliexpress.com', 'aliexpress.us', 'a.aliexpress.com', 's.click.aliexpress.com'] },
  { id: 'cj', name: 'CJdropshipping', country: 'China', currency: 'USD', lead: 10, hosts: ['cjdropshipping.com'] },
  { id: 'alibaba', name: 'Alibaba', country: 'China', currency: 'USD', lead: 25, hosts: ['alibaba.com'] },
  { id: 'zendrop', name: 'Zendrop', country: 'United States', currency: 'USD', lead: 8, hosts: ['zendrop.com'] },
  { id: 'spocket', name: 'Spocket', country: 'United States', currency: 'USD', lead: 7, hosts: ['spocket.co'] },
  { id: 'dsers', name: 'DSers (AliExpress)', country: 'China', currency: 'USD', lead: 20, hosts: ['dsers.com'] },
  { id: 'other', name: '', country: '', currency: 'USD', lead: 0, hosts: [] },
];

export const hostOf = (url: string): string | null => {
  try {
    const u = new URL(url.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.hostname.toLowerCase() : null;
  } catch {
    return null;
  }
};
export const hostMatches = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);
export function platformOf(url: string): Platform | null {
  const h = hostOf(url);
  if (!h) return null;
  return PLATFORMS.find((p) => p.hosts.some((d) => hostMatches(h, d))) ?? null;
}

// "US $3.50", "1,250.00", "1.20-3.50" -> the lowest number found
export function parsePrice(v: unknown): number | null {
  const s = String(v ?? '').replace(/,/g, '');
  const m = s.match(/\d+(?:\.\d+)?/g);
  if (!m) return null;
  const n = Math.min(...m.map(Number));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function stripHtml(s: string): string {
  return s
    .replace(/<(br|\/p|\/li|\/div)\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n').trim().slice(0, 2000);
}

// naira cost of one item: price in the supplier's currency x rate, plus shipping and duty per item
export const toNaira = (price: number, rate: number, extra = 0): number => Math.max(0, Math.round(price * (rate > 0 ? rate : 1) + Math.max(0, extra)));

export type ImportRow = { name: string; sku: string | null; price: number; photo: string | null; description: string | null; category: string | null; link: string | null; inStock?: boolean };
export type CsvResult = { rows: ImportRow[]; errors: string[]; skipped: number };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const FIELDS: Record<'name' | 'price' | 'sku' | 'photo' | 'description' | 'category' | 'link' | 'handle' | 'spec' | 'status', string[]> = {
  name: ['title', 'name', 'productname', 'producttitle', 'product', 'itemname'],
  price: ['productbaseprice', 'baseprice', 'cost', 'supplierprice', 'unitprice', 'costperitem', 'costprice', 'price', 'variantprice', 'saleprice', 'sellingprice'],
  sku: ['sku', 'variantsku', 'productsku', 'suppliersku', 'spu'],
  photo: ['productimage', 'imagesrc', 'image', 'imageurl', 'mainimage', 'photo', 'picture', 'images', 'imageurls'],
  description: ['bodyhtml', 'description', 'details', 'productdescription'],
  category: ['category', 'producttype', 'type', 'categories'],
  link: ['url', 'link', 'producturl', 'sourceurl', 'sourcelink', 'supplierlink'],
  handle: ['handle', 'productid'],
  spec: ['specification', 'variant', 'variantname', 'variantoption', 'option'],
  status: ['productstatus', 'status'],
};
const unsafe = (v: string) => (/^'[=+\-@\t\r]/.test(v) ? v.slice(1) : v);
const firstUrl = (v: string): string | null => {
  const m = v.match(/https?:\/\/[^\s,|;"']+/);
  return m ? m[0] : null;
};

export function parseSupplierCsv(text: string, max = 500): CsvResult {
  const out: CsvResult = { rows: [], errors: [], skipped: 0 };
  let grid = parseCsv(text);
  // some exports (CJdropshipping) put a note line above the column names: use the first of the top rows that has a name column
  const isHead = (row: string[]) => row.some((h) => FIELDS.name.includes(norm(h)));
  const at = grid.slice(0, 8).findIndex(isHead);
  if (at > 0) grid = grid.slice(at);
  if (grid.length < 2) { out.errors.push('The file needs a header row and at least one product.'); return out; }
  const head = grid[0].map(norm);
  const find = (k: keyof typeof FIELDS) => { for (const n of FIELDS[k]) { const i = head.indexOf(n); if (i >= 0) return i; } return -1; };
  const col = { name: find('name'), price: find('price'), sku: find('sku'), photo: find('photo'), description: find('description'), category: find('category'), link: find('link'), handle: find('handle'), spec: find('spec'), status: find('status') };
  if (col.name < 0) { out.errors.push('No product name column found. Add a column called Title or Name.'); return out; }
  if (col.price < 0) { out.errors.push('No price column found. Add a column called Price or Cost.'); return out; }

  const items: ImportRow[] = [];
  const byHandle = new Map<string, ImportRow>();
  const seen = new Set<string>();
  const specOf = new Map<ImportRow, string>();
  for (let r = 1; r < grid.length; r += 1) {
    const c = grid[r];
    const get = (i: number) => (i >= 0 ? unsafe((c[i] ?? '').trim()) : '');
    const name = get(col.name);
    const handle = get(col.handle).toLowerCase();
    const price = parsePrice(get(col.price));
    const photo = firstUrl(get(col.photo));
    // Shopify style files repeat the product on later rows (one per variant) with an empty title
    if (!name) {
      const owner = handle ? byHandle.get(handle) : undefined;
      if (owner) {
        if (price !== null && price < owner.price) owner.price = price;
        if (!owner.photo && photo) owner.photo = photo;
      } else if (c.some((x) => x.trim())) out.skipped += 1;
      continue;
    }
    if (price === null || price <= 0) { out.errors.push(`Row ${r + 1}: "${name.slice(0, 40)}" has no usable price.`); continue; }
    const sku = get(col.sku) || null;
    const key = `${name.toLowerCase()}|${(sku ?? '').toLowerCase()}`;
    if (seen.has(key)) { out.skipped += 1; continue; }
    seen.add(key);
    if (items.length >= max) { out.errors.push(`Only the first ${max} products are imported at a time. Split the file for the rest.`); break; }
    const row: ImportRow = {
      name: name.slice(0, 200), sku: sku ? sku.slice(0, 80) : null, price, photo,
      description: get(col.description) ? stripHtml(get(col.description)) || null : null,
      category: get(col.category).slice(0, 100) || null, link: firstUrl(get(col.link)),
    };
    row.inStock = !/sold|out of stock|unavailable/i.test(get(col.status));
    specOf.set(row, get(col.spec));
    items.push(row);
    if (handle) byHandle.set(handle, row);
  }
  // one product with several options (sizes, packs) comes as several rows with the same title: add the option to the name
  const count = new Map<string, number>();
  for (const it of items) count.set(it.name.toLowerCase(), (count.get(it.name.toLowerCase()) ?? 0) + 1);
  for (const it of items) {
    const sp = specOf.get(it);
    if (sp && (count.get(it.name.toLowerCase()) ?? 0) > 1) it.name = `${it.name} - ${sp}`.slice(0, 200);
  }
  out.rows = items;
  return out;
}

// What a product page tells us in its head tags (used by the link lookup)
const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
export function readMeta(html: string): { title: string | null; image: string | null; description: string | null; price: number | null; currency: string | null } {
  const tags = html.match(/<meta\s[^>]*>/gi) ?? [];
  const m = new Map<string, string>();
  for (const t of tags) {
    const k = /(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(t)?.[1]?.toLowerCase();
    const v = /content\s*=\s*"([^"]*)"|content\s*=\s*'([^']*)'/i.exec(t);
    if (k && v && !m.has(k)) m.set(k, decode(v[1] ?? v[2] ?? ''));
  }
  const titleTag = /<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1];
  const img = m.get('og:image') ?? m.get('twitter:image') ?? null;
  const price = parsePrice(m.get('product:price:amount') ?? m.get('og:price:amount') ?? '');
  const cur = (m.get('product:price:currency') ?? m.get('og:price:currency') ?? '').toUpperCase();
  return {
    title: (m.get('og:title') ?? (titleTag ? decode(titleTag) : null))?.slice(0, 200) || null,
    image: img && /^https:\/\//i.test(img) ? img : img && img.startsWith('//') ? `https:${img}` : null,
    description: (m.get('og:description') ?? m.get('description') ?? '').slice(0, 1000) || null,
    price, currency: /^[A-Z]{3}$/.test(cur) ? cur : null,
  };
}
