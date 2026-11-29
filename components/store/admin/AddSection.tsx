'use client';

import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { SECTION_HINTS, SECTION_LABELS, type SectionType } from '@/lib/store/theme';

// Shopify-style "Add section": a searchable list of the section types this group accepts
export default function AddSection({ types, onPick, label = 'Add section', saved = [], onPickSaved, onDeleteSaved }: { types: SectionType[]; onPick: (t: SectionType) => void; label?: string; saved?: { id: string; name: string; type: SectionType }[]; onPickSaved?: (id: string) => void; onDeleteSaved?: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  if (types.length === 0) return null;
  const mine = saved.filter((m) => types.includes(m.type) && `${m.name} ${SECTION_LABELS[m.type]}`.toLowerCase().includes(q.trim().toLowerCase()));
  const list = types.filter((t) => `${SECTION_LABELS[t]} ${SECTION_HINTS[t] ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="mt-1">
      <button onClick={() => { setOpen((o) => !o); setQ(''); }} aria-expanded={open} className="flex w-full items-center gap-2 rounded-lg border border-dashed border-slate-300 px-3 py-2.5 text-sm font-semibold text-blue-600 hover:bg-blue-50"><Plus className="h-4 w-4" />{label}</button>
      {open && (
        <div className="mt-2 rounded-lg border border-slate-200 bg-white shadow-sm">
          <label className="flex items-center gap-2 border-b border-slate-200 px-3 py-2"><Search className="h-4 w-4 text-slate-400" /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search sections" className="w-full text-sm outline-none" aria-label="Search sections" /></label>
          <ul className="max-h-72 overflow-y-auto py-1">
            {mine.length > 0 && <li className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">My saved sections</li>}
            {mine.map((m) => (
              <li key={m.id} className="flex items-center hover:bg-slate-50">
                <button onClick={() => { onPickSaved?.(m.id); setOpen(false); setQ(''); }} className="block min-w-0 flex-1 px-3 py-2 text-left"><span className="block truncate text-sm font-medium text-slate-900">{m.name}</span><span className="block text-xs text-slate-500">{SECTION_LABELS[m.type]}</span></button>
                {onDeleteSaved && <button onClick={() => onDeleteSaved(m.id)} className="p-2 text-xs text-red-500" aria-label={`Delete saved section ${m.name}`}>Delete</button>}
              </li>
            ))}
            {mine.length > 0 && list.length > 0 && <li className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">New section</li>}
            {list.length === 0 && mine.length === 0 && <li className="px-3 py-3 text-sm text-slate-500">No section matches.</li>}
            {list.map((t) => (
              <li key={t}><button onClick={() => { onPick(t); setOpen(false); setQ(''); }} className="block w-full px-3 py-2 text-left hover:bg-slate-50"><span className="block text-sm font-medium text-slate-900">{SECTION_LABELS[t]}</span>{SECTION_HINTS[t] && <span className="block text-xs text-slate-500">{SECTION_HINTS[t]}</span>}</button></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
