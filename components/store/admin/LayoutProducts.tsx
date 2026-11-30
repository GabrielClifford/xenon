'use client';

import { useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

type Row = { id: string; title: string; layout: string };

// Choose which products use a saved product-page layout. Saved straight to the products, separately from the theme Save.
export default function LayoutProducts({ businessId, layoutId, layoutName, products, onChanged }: { businessId: string; layoutId: string; layoutName: string; products: Row[]; onChanged: (ids: string[], layout: string) => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const shown = products.filter((p) => p.title.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 80);
  const using = products.filter((p) => p.layout === layoutId).length;

  async function assign(ids: string[], on: boolean) {
    if (!ids.length || busy) return;
    setBusy(true); setErr('');
    const { error } = await supabase.from('products').update({ layout: on ? layoutId : null }).in('id', ids).eq('business_id', businessId);
    setBusy(false);
    if (error) { setErr(/layout/i.test(error.message) ? 'Run product_layouts.sql in Supabase first, then try again.' : error.message); return; }
    onChanged(ids, on ? layoutId : '');
  }

  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Products using &ldquo;{layoutName}&rdquo;</p>
      <p className="mb-2 mt-1 text-xs text-slate-500">{using} product{using === 1 ? '' : 's'} use this layout. Changes here are saved straight away. Press Save at the top so customers see the layout itself.</p>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" aria-label="Search products" className="mb-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
      <div className="mb-2 flex gap-3 text-xs font-semibold text-blue-600">
        <button type="button" disabled={busy} onClick={() => assign(shown.filter((p) => p.layout !== layoutId).map((p) => p.id), true)}>Use for all shown</button>
        <button type="button" disabled={busy} onClick={() => assign(shown.filter((p) => p.layout === layoutId).map((p) => p.id), false)}>Clear all shown</button>
      </div>
      <ul className="max-h-60 space-y-1 overflow-y-auto">
        {shown.map((p) => (
          <li key={p.id}>
            <label className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm hover:bg-white">
              <input type="checkbox" checked={p.layout === layoutId} disabled={busy} onChange={(e) => assign([p.id], e.target.checked)} />
              <span className="min-w-0 flex-1 truncate">{p.title}</span>
              {p.layout && p.layout !== layoutId && <span className="shrink-0 text-[10px] text-slate-400">other layout</span>}
            </label>
          </li>
        ))}
        {shown.length === 0 && <li className="py-3 text-center text-xs text-slate-400">No products found.</li>}
      </ul>
      {err && <p className="mt-2 text-xs text-red-600">{err}</p>}
    </div>
  );
}
