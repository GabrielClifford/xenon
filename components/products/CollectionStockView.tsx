'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { matchesRules, naira, readRules, type Product, type Rules } from '@/lib/products';
import { summarize, type Item, type Loc, type Summary } from '@/lib/inventory';
import { Badge, ListSkeleton, SQL_HINT, field, fetchAll, needsSql } from '@/components/products/ui';

type Coll = { id: string; title: string; kind: 'manual' | 'smart'; rules: Rules; published: boolean };
type Row = { id: string; title: string; note: string; ids: Set<string>; sum: Summary; hidden: boolean };
type SortKey = 'name' | 'attention' | 'value' | 'units';

// Stock grouped by collection: how many products, units, low or out of stock, and what the stock is worth.
// A product in two collections counts in both, so the rows are not meant to be added together.
export default function CollectionStockView({ businessId, locs, items, products, onOpen }: { businessId: string; locs: Loc[]; items: Item[]; products: Product[]; onOpen: (label: string, ids: Set<string>) => void }) {
  const sb = useMemo(() => createClient(), []);
  const [loading, setLoading] = useState(true);
  const [fatal, setFatal] = useState('');
  const [colls, setColls] = useState<Coll[]>([]);
  const [members, setMembers] = useState<Record<string, string[]>>({});
  const [loc, setLoc] = useState('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<SortKey>('name');
  const [open, setOpen] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      const [c, m] = await Promise.all([
        sb.from('collections').select('id,title,kind,rules,published').eq('business_id', businessId).order('title'),
        fetchAll<{ collection_id: string; product_id: string }>((a, b) => sb.from('collection_products').select('collection_id,product_id').eq('business_id', businessId).range(a, b)),
      ]);
      if (!alive) return;
      const msg = c.error?.message || m.error;
      if (msg) {
        setFatal(needsSql(msg) ? SQL_HINT : msg);
        setLoading(false);
        return;
      }
      setColls(((c.data ?? []) as Record<string, unknown>[]).map((r) => ({ id: String(r.id), title: String(r.title ?? ''), kind: r.kind === 'smart' ? 'smart' : 'manual', rules: readRules(r.rules), published: r.published !== false })));
      const map: Record<string, string[]> = {};
      for (const r of m.data) (map[r.collection_id] ||= []).push(r.product_id);
      setMembers(map);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [sb, businessId]);

  useEffect(() => {
    if (loc !== 'all' && !locs.some((l) => l.id === loc)) setLoc('all');
  }, [loc, locs]);

  const scope = useMemo(() => (loc === 'all' ? locs.map((l) => l.id) : [loc]), [loc, locs]);

  const rows = useMemo(() => {
    const known = new Set(products.map((p) => p.id));
    const inAny = new Set<string>();
    const list: Row[] = colls.map((c) => {
      const ids = new Set<string>(c.kind === 'smart' ? products.filter((p) => matchesRules(p, c.rules)).map((p) => p.id) : (members[c.id] ?? []).filter((id) => known.has(id)));
      ids.forEach((id) => inAny.add(id));
      return { id: c.id, title: c.title, note: c.kind === 'smart' ? 'Smart' : 'Manual', ids, sum: summarize(items.filter((i) => ids.has(i.productId)), scope), hidden: !c.published };
    });
    const loose = new Set(products.filter((p) => !inAny.has(p.id)).map((p) => p.id));
    if (loose.size > 0) list.push({ id: '__none', title: 'Not in any collection', note: 'Products you have not grouped yet', ids: loose, sum: summarize(items.filter((i) => loose.has(i.productId)), scope), hidden: false });
    return list;
  }, [colls, members, products, items, scope]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    const out = rows.filter((r) => !term || r.title.toLowerCase().includes(term));
    if (sort === 'attention') out.sort((a, b) => b.sum.low + b.sum.out - (a.sum.low + a.sum.out));
    else if (sort === 'value') out.sort((a, b) => b.sum.costValue - a.sum.costValue);
    else if (sort === 'units') out.sort((a, b) => b.sum.units - a.sum.units);
    else out.sort((a, b) => (a.id === '__none' ? 1 : b.id === '__none' ? -1 : a.title.localeCompare(b.title)));
    return out;
  }, [rows, q, sort]);

  if (loading) return <ListSkeleton rows={4} />;
  if (fatal) return <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{fatal}</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {[{ id: 'all', name: 'All locations' }, ...locs].map((l) => (
          <button key={l.id} type="button" onClick={() => setLoc(l.id)} className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${loc === l.id ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'}`}>
            {l.name}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[12rem] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className={`${field} pl-9`} placeholder="Search collections" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className={`${field} w-auto`} value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort">
          <option value="name">Name</option>
          <option value="attention">Most low or out first</option>
          <option value="value">Stock value, highest first</option>
          <option value="units">Units, most first</option>
        </select>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 py-12 text-center text-sm text-slate-500">Create collections in the Collections tab, then see their stock here.</p>
      ) : shown.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">No collection matches your search.</p>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {shown.map((r) => {
            const isOpen = open === r.id;
            const list = isOpen ? items.filter((i) => r.ids.has(i.productId)) : [];
            return (
              <li key={r.id}>
                <button type="button" onClick={() => setOpen(isOpen ? '' : r.id)} aria-expanded={isOpen} className="flex w-full flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-left hover:bg-slate-50">
                  <span className="min-w-[10rem] flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-medium text-slate-900">{r.title}</span>
                      {r.hidden && <Badge tone="grey">Hidden</Badge>}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {r.ids.size} product{r.ids.size === 1 ? '' : 's'} · {r.note}
                    </span>
                  </span>
                  <Cell label="Units" value={r.sum.units.toLocaleString('en-NG')} />
                  <Cell label="Low" value={String(r.sum.low)} warn={r.sum.low > 0} />
                  <Cell label="Out" value={String(r.sum.out)} bad={r.sum.out > 0} />
                  <Cell label="Value (cost)" value={naira(r.sum.costValue)} hint={r.sum.missingCost ? `${r.sum.missingCost} without cost` : undefined} />
                  <ChevronDown className={`h-4 w-4 text-slate-400 transition ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="bg-slate-50 px-4 py-3">
                    {list.length === 0 ? (
                      <p className="text-sm text-slate-500">No products in this collection yet.</p>
                    ) : (
                      <>
                        <ul className="divide-y divide-slate-200 text-sm">
                          {list.slice(0, 8).map((i) => {
                            const qty = scope.reduce((s, id) => s + (i.levels[id] ?? 0), 0);
                            return (
                              <li key={i.key} className="flex items-center gap-3 py-1.5">
                                <span className="min-w-0 flex-1 truncate text-slate-800">
                                  {i.name}
                                  {i.variantTitle && <span className="text-slate-500"> / {i.variantTitle}</span>}
                                </span>
                                <span className={`font-semibold ${i.track && qty <= 0 ? 'text-red-600' : i.track && qty <= i.threshold ? 'text-amber-600' : 'text-slate-900'}`}>{qty}</span>
                              </li>
                            );
                          })}
                        </ul>
                        {list.length > 8 && <p className="mt-1 text-xs text-slate-500">and {list.length - 8} more</p>}
                      </>
                    )}
                    <button type="button" className="mt-3 text-sm font-semibold text-blue-600 hover:underline" onClick={() => onOpen(r.title, r.ids)}>
                      Open in Stock to change quantities
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-slate-400">A product in two collections is counted in both, so these rows are not meant to be added together. Smart collections use the same rules as your website.</p>
    </div>
  );
}

function Cell({ label, value, hint, warn, bad }: { label: string; value: string; hint?: string; warn?: boolean; bad?: boolean }) {
  return (
    <span className="min-w-[4.5rem] text-right">
      <span className="block text-[11px] uppercase tracking-wide text-slate-400">{label}</span>
      <span className={`block text-sm font-semibold ${bad ? 'text-red-600' : warn ? 'text-amber-600' : 'text-slate-900'}`}>{value}</span>
      {hint && <span className="block text-[10px] text-slate-400">{hint}</span>}
    </span>
  );
}
