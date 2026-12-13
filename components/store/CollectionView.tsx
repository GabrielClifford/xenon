'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { StoreCard } from '@/components/store/Blocks';
import type { SiteProduct } from '@/components/SiteProducts';
import {
  EMPTY_FILTERS, activeCount, applyFilters, facetsOf, filtersToParams, paramsToFilters, readCollectionCfg, sortProducts,
  type FilterState, type SortKey,
} from '@/lib/store/collectionCfg';

const naira = (n: number) => '₦' + Number(n).toLocaleString('en-NG');
const LG = { '2': 'lg:grid-cols-2', '3': 'lg:grid-cols-3', '4': 'lg:grid-cols-4', '5': 'lg:grid-cols-5' } as const;
const MD = { '2': 'md:grid-cols-2', '3': 'md:grid-cols-3', '4': 'md:grid-cols-3', '5': 'md:grid-cols-3' } as const;
const PH = { '1': 'grid-cols-1', '2': 'grid-cols-2' } as const;

// The page behind every "Shop now" button: all products of one collection, with filters, sorting, paging and the same cart as the home page.
export default function CollectionView({ title, products, slug, others, current, settings, image, sync = true }: {
  title: string; products: SiteProduct[]; slug: string; others: { title: string; href: string; id: string }[]; current: string;
  settings?: Record<string, unknown>; image?: string; sync?: boolean;
}) {
  const cfg = readCollectionCfg(settings);
  const [f, setF] = useState<FilterState>(EMPTY_FILTERS);
  const [sort, setSort] = useState<SortKey>('featured');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false); // filter panel (top layout) or drawer (phones)
  const [ready, setReady] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const facets = useMemo(() => facetsOf(products), [products]);

  // read filters from the page address once, then keep the address in step
  useEffect(() => {
    if (sync) { const r = paramsToFilters(new URLSearchParams(window.location.search)); setF(r.f); setSort(r.sort); setPage(r.page); }
    setReady(true);
  }, [sync]);
  useEffect(() => {
    if (!sync || !ready) return;
    const u = filtersToParams(f, sort, page).toString();
    const next = `${window.location.pathname}${u ? `?${u}` : ''}${window.location.hash}`;
    if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) window.history.replaceState(null, '', next);
  }, [f, sort, page, sync, ready]);

  const list = useMemo(() => sortProducts(applyFilters(products, f), sort), [products, f, sort]);
  const pages = Math.max(1, Math.ceil(list.length / cfg.pageSize));
  const cur = Math.min(page, pages);
  const shown = cfg.paging === 'pages' ? list.slice((cur - 1) * cfg.pageSize, cur * cfg.pageSize) : list.slice(0, cur * cfg.pageSize);
  const change = (fn: (d: FilterState) => FilterState) => { setF((p) => fn(p)); setPage(1); };
  const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const n = activeCount(f);
  const clear = () => { setF({ ...EMPTY_FILTERS, q: f.q }); setPage(1); };
  const goPage = (p: number) => { setPage(p); top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  const priceOn = cfg.fPrice && facets.maxPrice > facets.minPrice;
  const optGroups = cfg.fOptions ? facets.options : [];
  const hasPanel = cfg.fAvail || (cfg.fSale && facets.hasSale) || priceOn || optGroups.length > 0 || (cfg.fVendor && facets.vendors.length > 1) || (cfg.fType && facets.types.length > 1);

  const group = (name: string, body: React.ReactNode) => (
    <fieldset className="border-b py-4" style={{ borderColor: 'var(--xs-border)' }}>
      <legend className="mb-2 text-xs font-bold uppercase tracking-widest">{name}</legend>{body}
    </fieldset>
  );
  const check = (label: string, checked: boolean, onChange: () => void, count?: number) => (
    <label className="flex cursor-pointer items-center gap-2 py-1 text-sm">
      <input type="checkbox" className="h-4 w-4" checked={checked} onChange={onChange} />
      <span className="flex-1">{label}</span>{count !== undefined && <span className="xs-muted text-xs">{count}</span>}
    </label>
  );
  const panel = (
    <div>
      {cfg.fAvail && group('Availability', check('In stock only', f.stock, () => change((d) => ({ ...d, stock: !d.stock }))))}
      {cfg.fSale && facets.hasSale && group('Offers', check('On sale', f.sale, () => change((d) => ({ ...d, sale: !d.sale }))))}
      {priceOn && group('Price', (
        <div className="flex items-center gap-2">
          <input type="number" inputMode="numeric" min={0} aria-label="Lowest price" placeholder={String(facets.minPrice)} value={f.min ?? ''} onChange={(e) => change((d) => ({ ...d, min: e.target.value === '' ? null : Math.max(0, Number(e.target.value)) }))} className="w-full py-2 px-3 text-sm" />
          <span className="xs-muted">to</span>
          <input type="number" inputMode="numeric" min={0} aria-label="Highest price" placeholder={String(facets.maxPrice)} value={f.max ?? ''} onChange={(e) => change((d) => ({ ...d, max: e.target.value === '' ? null : Math.max(0, Number(e.target.value)) }))} className="w-full py-2 px-3 text-sm" />
        </div>
      ))}
      {optGroups.map((g) => <div key={g.name}>{group(g.name, g.values.map((v) => check(v.value, (f.opts[g.name] ?? []).includes(v.value), () => change((d) => ({ ...d, opts: { ...d.opts, [g.name]: toggle(d.opts[g.name] ?? [], v.value) } })), v.count)))}</div>)}
      {cfg.fType && facets.types.length > 1 && group('Product type', facets.types.map((v) => <div key={v.value}>{check(v.value, f.types.includes(v.value), () => change((d) => ({ ...d, types: toggle(d.types, v.value) })), v.count)}</div>))}
      {cfg.fVendor && facets.vendors.length > 1 && group('Brand', facets.vendors.map((v) => <div key={v.value}>{check(v.value, f.vendors.includes(v.value), () => change((d) => ({ ...d, vendors: toggle(d.vendors, v.value) })), v.count)}</div>))}
    </div>
  );

  const chips: { label: string; off: () => void }[] = [
    ...(f.stock ? [{ label: 'In stock', off: () => change((d) => ({ ...d, stock: false })) }] : []),
    ...(f.sale ? [{ label: 'On sale', off: () => change((d) => ({ ...d, sale: false })) }] : []),
    ...(f.min !== null || f.max !== null ? [{ label: `${f.min !== null ? naira(f.min) : '₦0'} - ${f.max !== null ? naira(f.max) : 'any'}`, off: () => change((d) => ({ ...d, min: null, max: null })) }] : []),
    ...Object.entries(f.opts).flatMap(([name, vals]) => vals.map((v) => ({ label: `${name}: ${v}`, off: () => change((d) => ({ ...d, opts: { ...d.opts, [name]: d.opts[name].filter((x) => x !== v) } })) }))),
    ...f.types.map((v) => ({ label: v, off: () => change((d) => ({ ...d, types: d.types.filter((x) => x !== v) })) })),
    ...f.vendors.map((v) => ({ label: v, off: () => change((d) => ({ ...d, vendors: d.vendors.filter((x) => x !== v) })) })),
  ];
  const sidebar = cfg.layout === 'sidebar' && hasPanel;
  const filterBtn = hasPanel && (
    <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className={`flex items-center gap-2 py-2 text-sm font-semibold ${sidebar ? 'lg:hidden' : ''}`}>
      <SlidersHorizontal className="h-4 w-4" />Filters{n > 0 ? ` (${n})` : ''}
    </button>
  );

  return (
    <div className="xs-wrap py-8" ref={top}>
      <nav className="xs-muted mb-4 text-xs uppercase tracking-widest" aria-label="Breadcrumb">
        <Link href={`/b/${slug}`} className="hover:underline">Home</Link><span className="mx-2">/</span><span>{title}</span>
      </nav>
      {cfg.banner && image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={image} alt="" className="mb-6 h-40 w-full object-cover sm:h-56" />}
      <h1 className="xs-h1" style={{ fontSize: 'clamp(28px,5vw,44px)' }}>{title}</h1>
      {cfg.count && <p className="xs-muted mt-2 text-sm" aria-live="polite">{n > 0 || f.q ? `${list.length} of ${products.length}` : products.length} product{products.length === 1 ? '' : 's'}</p>}

      {others.length > 1 && (
        <div className="xs-hscroll mt-6 pb-1">
          {others.map((o) => (
            <Link key={o.id} href={o.href} className="xs-pill whitespace-nowrap px-4 py-2 text-xs font-semibold uppercase tracking-wider" style={o.id === current ? { background: 'var(--xs-primary)', color: 'var(--xs-primary-text)', borderColor: 'var(--xs-primary)' } : undefined}>{o.title}</Link>
          ))}
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3 border-y py-3 text-sm" style={{ borderColor: 'var(--xs-border)' }}>
        {cfg.search && (
          <label className="relative min-w-[160px] flex-1 sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" />
            <input value={f.q} onChange={(e) => change((d) => ({ ...d, q: e.target.value }))} placeholder="Search in this collection" aria-label="Search in this collection" className="w-full py-2 pl-9 pr-3 text-sm" />
          </label>
        )}
        {filterBtn}
        {cfg.sort && (
          <label className="ml-auto flex items-center gap-2"><span className="xs-muted hidden sm:inline">Sort by</span>
            <select value={sort} onChange={(e) => { setSort(e.target.value as SortKey); setPage(1); }} className="py-2 pl-3 pr-8 text-sm" aria-label="Sort products">
              <option value="featured">Featured</option>
              {products.some((p) => (p as { sold?: number }).sold) && <option value="best">Best selling</option>}
              <option value="newest">Newest</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="az">Name: A to Z</option>
              {facets.hasSale && <option value="discount">Biggest discount</option>}
            </select>
          </label>
        )}
      </div>

      {hasPanel && open && !sidebar && <div className="border-b px-1 pb-2" style={{ borderColor: 'var(--xs-border)' }}><div className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">{panel}</div></div>}
      {hasPanel && open && sidebar && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <button type="button" className="absolute inset-0 bg-black/40" aria-label="Close filters" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[88%] max-w-sm flex-col" style={{ background: 'var(--xs-bg)', color: 'var(--xs-text)' }}>
            <div className="flex items-center justify-between border-b p-4" style={{ borderColor: 'var(--xs-border)' }}><span className="font-semibold">Filters</span><button type="button" onClick={() => setOpen(false)} aria-label="Close"><X className="h-5 w-5" /></button></div>
            <div className="flex-1 overflow-y-auto px-4">{panel}</div>
            <div className="flex gap-2 border-t p-4" style={{ borderColor: 'var(--xs-border)' }}>
              {n > 0 && <button type="button" className="xs-btn-secondary flex-1" onClick={clear}>Clear all</button>}
              <button type="button" className="xs-btn flex-1" onClick={() => setOpen(false)}>Show {list.length} product{list.length === 1 ? '' : 's'}</button>
            </div>
          </div>
        </div>
      )}

      {chips.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {chips.map((c) => <button key={c.label} type="button" onClick={c.off} className="xs-pill flex items-center gap-1 px-3 py-1 text-xs">{c.label}<X className="h-3 w-3" /></button>)}
          <button type="button" onClick={clear} className="text-xs font-semibold underline">Clear all</button>
        </div>
      )}

      <div className={sidebar ? 'mt-6 lg:grid lg:grid-cols-[240px_1fr] lg:gap-10' : ''}>
        {sidebar && <aside className="hidden lg:block" aria-label="Filters">{panel}</aside>}
        <div>
          {list.length === 0 ? (
            <div className="py-20 text-center"><p className="xs-muted">No products match.</p>{(f.q || n > 0) && <button className="xs-btn-secondary mt-4" onClick={() => { setF(EMPTY_FILTERS); setPage(1); }}>Clear filters</button>}</div>
          ) : (
            <>
              <div className={`xs-cgap mt-6 grid gap-x-3 gap-y-9 ${PH[cfg.perRowPhone]} ${MD[cfg.perRow]} ${LG[cfg.perRow]}`}>
                {shown.map((p) => <StoreCard key={p.id} p={p} slug={slug} portrait />)}
              </div>
              {cfg.paging === 'more' && shown.length < list.length && <div className="mt-10 text-center"><button className="xs-btn-secondary" onClick={() => setPage(cur + 1)}>Load more ({list.length - shown.length} left)</button></div>}
              {cfg.paging === 'pages' && pages > 1 && (
                <nav className="mt-10 flex items-center justify-center gap-1" aria-label="Pages">
                  <button type="button" disabled={cur === 1} onClick={() => goPage(cur - 1)} className="p-2 disabled:opacity-30" aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
                  {Array.from({ length: pages }, (_, i) => i + 1).filter((p) => p === 1 || p === pages || Math.abs(p - cur) <= 1).map((p, i, a) => (
                    <span key={p} className="flex items-center">
                      {i > 0 && p - a[i - 1] > 1 && <span className="xs-muted px-1">…</span>}
                      <button type="button" onClick={() => goPage(p)} aria-current={p === cur ? 'page' : undefined} className="min-w-[2.25rem] px-2 py-2 text-sm" style={p === cur ? { background: 'var(--xs-primary)', color: 'var(--xs-primary-text)' } : undefined}>{p}</button>
                    </span>
                  ))}
                  <button type="button" disabled={cur === pages} onClick={() => goPage(cur + 1)} className="p-2 disabled:opacity-30" aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
