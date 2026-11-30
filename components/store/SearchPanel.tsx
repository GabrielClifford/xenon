'use client';

import Link from 'next/link';
import { Layers } from 'lucide-react';
import type { SiteProduct } from '@/components/SiteProducts';
import { collectionHref, productHref, type StoreCollection } from '@/lib/store/collections';
import { allSoldOut, hasVariants, lowestPrice, pricesDiffer } from '@/lib/store/variants';
import { highlight, searchStore } from '@/lib/store/search';

const Hit = ({ text, q }: { text: string; q: string }) => <>{highlight(text, q).map((x, i) => (x.hit ? <strong key={i}>{x.t}</strong> : <span key={i}>{x.t}</span>))}</>;

// The list under the search box (computer) and inside the search screen (phone)
export default function SearchPanel({ q, products, collections, slug, onGo, compact = false }: { q: string; products: SiteProduct[]; collections: StoreCollection[]; slug: string; onGo: () => void; compact?: boolean }) {
  const cols = collections.filter((c) => c.ids.length > 0 && c.id !== 'all');
  if (!q.trim()) {
    return cols.length === 0 ? <p className="xs-muted py-8 text-center text-xs uppercase tracking-widest">Type to search our products</p> : (
      <div className="py-2">
        <p className="xs-muted mb-2 text-xs font-semibold uppercase tracking-widest">Browse</p>
        <div className="flex flex-wrap gap-2">{cols.slice(0, 8).map((c) => <Link key={c.id} href={collectionHref(slug, c)} onClick={onGo} className="border px-3 py-1.5 text-sm" style={{ borderColor: 'var(--xs-border)' }}>{c.title}</Link>)}</div>
      </div>
    );
  }
  const r = searchStore(q, products, cols, compact ? 5 : 8);
  if (!r.products.length && !r.collections.length) {
    return (
      <div className="py-6 text-center">
        <p className="xs-muted text-sm">Nothing found for &ldquo;{q}&rdquo;. Check the spelling or try a shorter word.</p>
        {cols.length > 0 && <div className="mt-3 flex flex-wrap justify-center gap-2">{cols.slice(0, 5).map((c) => <Link key={c.id} href={collectionHref(slug, c)} onClick={onGo} className="border px-3 py-1.5 text-sm" style={{ borderColor: 'var(--xs-border)' }}>{c.title}</Link>)}</div>}
      </div>
    );
  }
  return (
    <div>
      {r.collections.length > 0 && (
        <div className="mb-2">
          <p className="xs-muted mb-1 text-xs font-semibold uppercase tracking-widest">Collections</p>
          <ul>{r.collections.map((c) => (
            <li key={c.id}><Link href={collectionHref(slug, c)} onClick={onGo} className="flex items-center gap-3 py-2 text-sm"><Layers className="h-4 w-4 shrink-0 opacity-60" /><span className="flex-1"><Hit text={c.title} q={q} /></span><span className="xs-muted text-xs">{c.ids.length} products</span></Link></li>
          ))}</ul>
        </div>
      )}
      {r.products.length > 0 && (
        <div>
          <p className="xs-muted mb-1 text-xs font-semibold uppercase tracking-widest">Products</p>
          <ul className="divide-y" style={{ borderColor: 'var(--xs-border)' }}>{r.products.map((p) => (
            <li key={p.id}>
              <Link href={productHref(slug, p)} onClick={onGo} className={`flex items-center gap-3 ${compact ? 'py-2' : 'py-3'}`}>
                <span className="h-14 w-11 shrink-0 overflow-hidden" style={{ background: 'var(--xs-border)' }}>{p.photo_url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.photo_url} alt="" className="h-full w-full object-cover object-top" />}</span>
                <span className="min-w-0 flex-1 text-sm font-medium"><Hit text={p.name} q={q} />{allSoldOut(p) && <span className="xs-muted ml-2 text-xs font-normal">Sold out</span>}</span>
                <span className="text-sm font-medium">{hasVariants(p) && pricesDiffer(p) ? 'From ' : ''}₦{Number(lowestPrice(p)).toLocaleString()}</span>
              </Link>
            </li>
          ))}</ul>
          {r.total > r.products.length && <p className="xs-muted pt-2 text-center text-xs">{r.total - r.products.length} more match{r.total - r.products.length === 1 ? '' : 'es'}. Keep typing to narrow it down.</p>}
        </div>
      )}
    </div>
  );
}
