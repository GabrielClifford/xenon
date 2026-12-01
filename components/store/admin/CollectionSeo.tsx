'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ImageF } from './fields';

type Row = { id: string; title: string; noindex: boolean; social_image: string };

// For each collection: hide it from Google, or give it its own sharing picture. Saved straight away.
export default function CollectionSeo({ businessId, userId }: { businessId: string; userId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [missing, setMissing] = useState(false); // seo_pages.sql not run yet
  const [open, setOpen] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from('collections').select('id, title, noindex, social_image').eq('business_id', businessId).order('title');
      if (error) { setMissing(true); setRows([]); return; }
      setRows(((data ?? []) as { id: string; title: string | null; noindex: boolean | null; social_image: string | null }[]).map((r) => ({ id: r.id, title: r.title ?? '', noindex: r.noindex === true, social_image: r.social_image ?? '' })).filter((r) => r.title));
    })();
  }, [supabase, businessId]);

  async function save(id: string, patch: Partial<Pick<Row, 'noindex' | 'social_image'>>) {
    setErr('');
    setRows((l) => (l ?? []).map((r) => (r.id === id ? { ...r, ...patch } : r)));
    const { error } = await supabase.from('collections').update({ ...(patch.noindex !== undefined ? { noindex: patch.noindex } : {}), ...(patch.social_image !== undefined ? { social_image: patch.social_image || null } : {}) }).eq('id', id).eq('business_id', businessId);
    if (error) setErr('Could not save. Try again.');
  }

  if (rows === null) return <p className="text-sm text-slate-400">Loading collections...</p>;
  if (missing) return <p className="text-sm text-amber-700">Run seo_pages.sql in Supabase to control collections here.</p>;
  if (rows.length === 0) return <p className="text-sm text-slate-500">You have no collections yet.</p>;
  return (
    <div>
      <ul className="divide-y divide-slate-100">
        {rows.map((r) => (
          <li key={r.id} className="py-2">
            <div className="flex items-center gap-3 text-sm">
              <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{r.title}</span>
              <label className="flex shrink-0 items-center gap-1.5 text-xs text-slate-600"><input type="checkbox" checked={r.noindex} onChange={(e) => save(r.id, { noindex: e.target.checked })} />Hide from Google</label>
              <button type="button" onClick={() => setOpen(open === r.id ? '' : r.id)} className="shrink-0 text-xs font-semibold text-blue-600">{r.social_image ? 'Sharing image set' : 'Sharing image'}</button>
            </div>
            {open === r.id && userId && <div className="mt-2"><ImageF label={`Sharing image for ${r.title}`} value={r.social_image} onChange={(v) => save(r.id, { social_image: v })} owner={{ userId, businessId }} /></div>}
          </li>
        ))}
      </ul>
      {err && <p className="mt-2 text-xs text-red-600">{err}</p>}
    </div>
  );
}
