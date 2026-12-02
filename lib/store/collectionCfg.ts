// Collection page settings (kept on the locked "Collection products" section) and the filtering logic.
// Pure functions only, so they can be tested without a browser.

export type CollectionCfg = {
  search: boolean; sort: boolean; count: boolean; banner: boolean;
  layout: 'top' | 'sidebar';
  fAvail: boolean; fSale: boolean; fPrice: boolean; fOptions: boolean; fVendor: boolean; fType: boolean;
  perRow: '2' | '3' | '4' | '5'; perRowPhone: '1' | '2';
  pageSize: number; paging: 'more' | 'pages';
};

export const CFG_DEFAULTS: Record<string, string | boolean> = {
  search: true, sort: true, count: true, banner: false, layout: 'top',
  fAvail: true, fSale: true, fPrice: true, fOptions: true, fVendor: true, fType: true,
  perRow: '4', perRowPhone: '2', pageSize: '24', paging: 'more',
};
export const PAGE_SIZES = ['12', '24', '36', '48'] as const;

const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const pick = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);

export function readCollectionCfg(s: Record<string, unknown> | undefined | null): CollectionCfg {
  const r = s ?? {};
  const d = CFG_DEFAULTS;
  return {
    search: bool(r.search, d.search as boolean), sort: bool(r.sort, d.sort as boolean), count: bool(r.count, d.count as boolean), banner: bool(r.banner, d.banner as boolean),
    layout: pick(r.layout, ['top', 'sidebar'] as const, 'top'),
    fAvail: bool(r.fAvail, true), fSale: bool(r.fSale, true), fPrice: bool(r.fPrice, true), fOptions: bool(r.fOptions, true), fVendor: bool(r.fVendor, true), fType: bool(r.fType, true),
    perRow: pick(r.perRow, ['2', '3', '4', '5'] as const, '4'), perRowPhone: pick(r.perRowPhone, ['1', '2'] as const, '2'),
    pageSize: Number(pick(r.pageSize, PAGE_SIZES, '24')), paging: pick(r.paging, ['more', 'pages'] as const, 'more'),
  };
}

type V = { price: number; stock: number | null; options: Record<string, string> };
export type FP = {
  id: string; name: string; price: number; stock: number | null; compare_at_price?: number | null;
  sold?: number; vendor?: string | null; product_type?: string | null; tags?: string[] | null; created_at?: string | null; variants?: V[];
};

export type FilterState = { q: string; stock: boolean; sale: boolean; min: number | null; max: number | null; opts: Record<string, string[]>; vendors: string[]; types: string[] };
export const EMPTY_FILTERS: FilterState = { q: '', stock: false, sale: false, min: null, max: null, opts: {}, vendors: [], types: [] };

const vs = (p: FP) => p.variants ?? [];
const low = (p: FP) => (vs(p).length ? Math.min(...vs(p).map((v) => v.price)) : p.price);
const inStock = (p: FP) => (vs(p).length ? vs(p).some((v) => v.stock === null || v.stock > 0) : p.stock === null || p.stock > 0);

export function activeCount(f: FilterState): number {
  return (f.stock ? 1 : 0) + (f.sale ? 1 : 0) + (f.min !== null ? 1 : 0) + (f.max !== null ? 1 : 0) + Object.values(f.opts).reduce((n, a) => n + a.length, 0) + f.vendors.length + f.types.length;
}

export function applyFilters<T extends FP>(products: T[], f: FilterState): T[] {
  const needle = f.q.trim().toLowerCase();
  const optNames = Object.keys(f.opts).filter((k) => f.opts[k].length > 0);
  return products.filter((p) => {
    if (f.stock && !inStock(p)) return false;
    if (f.sale && !((p.compare_at_price ?? 0) > p.price)) return false;
    const pr = low(p);
    if (f.min !== null && pr < f.min) return false;
    if (f.max !== null && pr > f.max) return false;
    if (f.vendors.length && !f.vendors.includes(p.vendor ?? '')) return false;
    if (f.types.length && !f.types.includes(p.product_type ?? '')) return false;
    // one variant must have all the chosen options (Size M and Colour Red means a red M exists), and be in stock if asked
    if (optNames.length && !vs(p).some((v) => optNames.every((n) => f.opts[n].includes(v.options[n] ?? '')) && (!f.stock || v.stock === null || v.stock > 0))) return false;
    if (needle && !`${p.name} ${p.product_type ?? ''} ${p.vendor ?? ''} ${(p.tags ?? []).join(' ')}`.toLowerCase().includes(needle)) return false;
    return true;
  });
}

export type Facets = {
  options: { name: string; values: { value: string; count: number }[] }[];
  vendors: { value: string; count: number }[]; types: { value: string; count: number }[];
  minPrice: number; maxPrice: number; hasSale: boolean;
};

export function facetsOf(products: FP[]): Facets {
  const opt = new Map<string, Map<string, number>>();
  const vend = new Map<string, number>(); const typ = new Map<string, number>();
  let minP = Infinity, maxP = 0, hasSale = false;
  for (const p of products) {
    minP = Math.min(minP, low(p)); maxP = Math.max(maxP, vs(p).length ? Math.max(...vs(p).map((v) => v.price)) : p.price);
    if ((p.compare_at_price ?? 0) > p.price) hasSale = true;
    if (p.vendor) vend.set(p.vendor, (vend.get(p.vendor) ?? 0) + 1);
    if (p.product_type) typ.set(p.product_type, (typ.get(p.product_type) ?? 0) + 1);
    const seen = new Set<string>();
    for (const v of vs(p)) for (const [n, val] of Object.entries(v.options)) {
      if (!val || seen.has(`${n}\u0000${val}`)) continue; seen.add(`${n}\u0000${val}`);
      const m = opt.get(n) ?? new Map<string, number>(); m.set(val, (m.get(val) ?? 0) + 1); opt.set(n, m);
    }
  }
  const list = (m: Map<string, number>) => [...m.entries()].map(([value, count]) => ({ value, count }));
  return {
    options: [...opt.entries()].slice(0, 6).map(([name, m]) => ({ name, values: list(m).slice(0, 30) })),
    vendors: list(vend).slice(0, 30), types: list(typ).slice(0, 30),
    minPrice: Number.isFinite(minP) ? minP : 0, maxPrice: maxP, hasSale,
  };
}

export type SortKey = 'featured' | 'discount' | 'price-asc' | 'price-desc' | 'newest' | 'az' | 'best';
export const SORTS: SortKey[] = ['featured', 'newest', 'price-asc', 'price-desc', 'az', 'discount', 'best'];
export function sortProducts<T extends FP>(list: T[], sort: SortKey): T[] {
  const off = (p: T) => ((p.compare_at_price ?? 0) > p.price ? ((p.compare_at_price as number) - p.price) / (p.compare_at_price as number) : 0);
  if (sort === 'price-asc') return [...list].sort((a, b) => low(a) - low(b));
  if (sort === 'price-desc') return [...list].sort((a, b) => low(b) - low(a));
  if (sort === 'az') return [...list].sort((a, b) => a.name.localeCompare(b.name));
  if (sort === 'newest') return [...list].sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')));
  if (sort === 'best') return [...list].sort((a, b) => (b.sold ?? 0) - (a.sold ?? 0));
  if (sort === 'discount') return [...list].sort((a, b) => off(b) - off(a));
  return list;
}

// filters in the page address, so a filtered page can be shared and the Back button works
export function filtersToParams(f: FilterState, sort: SortKey, page: number): URLSearchParams {
  const u = new URLSearchParams();
  if (f.q) u.set('q', f.q);
  if (sort !== 'featured') u.set('sort', sort);
  if (f.stock) u.set('stock', '1');
  if (f.sale) u.set('sale', '1');
  if (f.min !== null) u.set('min', String(f.min));
  if (f.max !== null) u.set('max', String(f.max));
  for (const v of f.vendors) u.append('vendor', v);
  for (const v of f.types) u.append('type', v);
  for (const [n, a] of Object.entries(f.opts)) for (const v of a) u.append(`o_${n}`, v);
  if (page > 1) u.set('page', String(page));
  return u;
}
export function paramsToFilters(u: URLSearchParams): { f: FilterState; sort: SortKey; page: number } {
  const n = (k: string) => { const x = u.get(k); if (x === null || x === '') return null; const v = Number(x); return Number.isFinite(v) && v >= 0 ? v : null; };
  const opts: Record<string, string[]> = {};
  for (const k of new Set([...u.keys()].filter((k) => k.startsWith('o_')))) opts[k.slice(2)] = u.getAll(k).slice(0, 30);
  const s = u.get('sort') as SortKey;
  const pg = Number(u.get('page'));
  return {
    f: { q: (u.get('q') ?? '').slice(0, 80), stock: u.get('stock') === '1', sale: u.get('sale') === '1', min: n('min'), max: n('max'), opts, vendors: u.getAll('vendor').slice(0, 30), types: u.getAll('type').slice(0, 30) },
    sort: SORTS.includes(s) ? s : 'featured',
    page: Number.isInteger(pg) && pg >= 1 && pg <= 500 ? pg : 1,
  };
}
