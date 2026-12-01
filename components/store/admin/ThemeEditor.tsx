'use client';

import { slugify } from '@/lib/store/collections';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, ArrowDown, ArrowLeft, ArrowUp, Copy, Eye, EyeOff, GripVertical, History, Lock, Monitor, MousePointerClick, Redo2, Smartphone, Trash2, Undo2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { PageSkeleton } from '@/components/Skeleton';
import { ADDABLE, GROUP_ADDABLE, MAX_TEMPLATES, PAGE_ORDER, TEMPLATE_BASES, SINGLE, TEMPLATE_PAGES, newId, newSection, readTheme, sectionLabel, type PageId, type Section, type SectionType, type ThemeData, type ThemeSettings } from '@/lib/store/theme';
import AddSection from './AddSection';
import { cleanLabel, summarize, trimHistory } from '@/lib/store/versions';
import { MAX_PROMPT } from '@/lib/store/ai';
import { scheduleNote } from '@/lib/store/schedule';
import { copySections, templateId } from '@/lib/store/templates';
import LayoutProducts from './LayoutProducts';
import { applyLibrary, canSave, cleanName, differsFromLibrary, instantiate, linkedItem, readLibrary, toLibraryRow, type LibraryItem } from '@/lib/store/library';
import SectionForm from './SectionForm';
import SettingsPanel from './SettingsPanel';
import { inp } from './fields';

type Snap = { at: string; settings: ThemeSettings; sections: Section[]; note?: string; label?: string; pinned?: boolean };
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

export default function ThemeEditor({ themeId, businessId, onBack }: { themeId: string; businessId: string; onBack: () => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [name, setName] = useState('');
  const [data, setData] = useState<ThemeData | null>(null);
  const [saved, setSaved] = useState('');
  const [history, setHistory] = useState<Snap[]>([]);
  const [viewing, setViewing] = useState<Snap | null>(null); // an older version shown in the preview, not yet restored
  const [verName, setVerName] = useState('');
  const [userId, setUserId] = useState('');
  const [past, setPast] = useState<ThemeData[]>([]);
  const [future, setFuture] = useState<ThemeData[]>([]);
  const [tab, setTab] = useState<'sections' | 'settings' | 'versions'>('sections');
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [interact, setInteract] = useState(false);
  const interactRef = useRef(false);
  interactRef.current = interact;
  const [sel, setSel] = useState<string | null>(null);
  const [tpl, setTpl] = useState<PageId>('home');
  const [tplId, setTplId] = useState(''); // which saved layout of the info pages is open ('' = the default layout)
  const [drag, setDrag] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [cols, setCols] = useState<{ id: string; title: string; handle?: string }[]>([]);
  const [storeName, setStoreName] = useState('Your store');
  const [lib, setLib] = useState<LibraryItem[]>([]);
  const [libErr, setLibErr] = useState(''); // set when the saved-sections table is missing
  const [libName, setLibName] = useState('');
  const [aiText, setAiText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState('');
  const [libBusy, setLibBusy] = useState(false);
  const [prods, setProds] = useState<{ id: string; title: string; layout: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [savedName, setSavedName] = useState('');
  const [draftAt, setDraftAt] = useState(''); // a draft found on this device from an earlier session
  const draftRef = useRef<{ name: string; theme: ThemeData } | null>(null);
  const draftKey = `xenon-theme-draft-${themeId}`;
  const frame = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const lastPush = useRef(0);

  useEffect(() => {
    (async () => {
      const [{ data: row }, { data: u }] = await Promise.all([
        supabase.from('store_themes').select('name, settings, sections, template, history').eq('id', themeId).single(),
        supabase.auth.getUser(),
      ]);
      setUserId(u.user?.id ?? '');
      { const { data: bz } = await supabase.from('businesses').select('name').eq('id', businessId).maybeSingle(); if (bz?.name) setStoreName(String(bz.name)); }
      const { data: cr } = await supabase.from('collections').select('*').eq('business_id', businessId).order('title');
      setCols(((cr ?? []) as { id: string; title: string; handle?: string | null }[]).filter((c) => c.title).map((c) => ({ id: c.id, title: c.title, handle: slugify(c.handle && c.handle.trim() ? c.handle : c.title) })));
      const { data: pr } = await supabase.from('products').select('id, name').eq('business_id', businessId).order('name').limit(500);
      const { data: lr, error: le } = await supabase.from('products').select('id, layout').eq('business_id', businessId).limit(500); // product layouts; skipped until product_layouts.sql is run
      const lay = new Map(le ? [] : ((lr ?? []) as { id: string; layout: string | null }[]).map((r) => [r.id, r.layout ?? ''] as const));
      setProds(((pr ?? []) as { id: string; name: string }[]).filter((p) => p.name).map((p) => ({ id: p.id, title: p.name, layout: lay.get(p.id) ?? '' })));
      if (!row) return setMsg('Theme not found.');
      const t = readTheme(row);
      setName(row.name); setSavedName(row.name); setData(t); setSaved(JSON.stringify(t));
      // changes that were never saved (closed tab, crash, lost signal) are kept on this device
      try {
        const raw = window.localStorage.getItem(`xenon-theme-draft-${themeId}`);
        if (raw) {
          const d = JSON.parse(raw) as { at?: string; name?: string; theme?: { settings?: unknown; sections?: unknown } };
          if (d?.theme) {
            const dt = readTheme({ settings: d.theme.settings, sections: d.theme.sections });
            if (JSON.stringify(dt) !== JSON.stringify(t)) { draftRef.current = { name: typeof d.name === 'string' && d.name.trim() ? d.name : row.name, theme: dt }; setDraftAt(d.at ?? ' '); }
            else window.localStorage.removeItem(`xenon-theme-draft-${themeId}`);
          }
        }
      } catch { /* a private window can refuse storage; the editor still works */ }
      setHistory(Array.isArray(row.history) ? (row.history as Snap[]) : []);
    })();
  }, [supabase, themeId, businessId]);

  const post = useCallback((t: ThemeData) => { frame.current?.contentWindow?.postMessage({ xenon: 'theme', theme: t, template: tpl, templateId: (TEMPLATE_BASES as string[]).includes(tpl) ? tplId : '' }, window.location.origin); }, [tpl, tplId]);
  useEffect(() => { frame.current?.contentWindow?.postMessage({ xenon: 'mode', interact }, window.location.origin); }, [interact]);
  useEffect(() => { if (data && ready.current) post(viewing ? readTheme({ settings: viewing.settings, sections: viewing.sections }) : data); }, [data, post, viewing]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if (e.data?.xenon === 'ready') { ready.current = true; if (data) post(data); frame.current?.contentWindow?.postMessage({ xenon: 'mode', interact: interactRef.current }, window.location.origin); }
      if (e.data?.xenon === 'page' && ['home', 'collection', 'product', 'cart', 'page'].includes(e.data.template)) { setTpl(e.data.template as PageId); setTplId(''); setSel(null); }
      if (e.data?.xenon === 'select' && typeof e.data.id === 'string') { setSel(e.data.id); setTab('sections'); setView('edit'); }
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, [data, post]);

  const dirty = !!data && (JSON.stringify(data) !== saved || name !== savedName);
  // autosave a draft on this device (never to the live store, so customers only see what you press Save on)
  useEffect(() => {
    if (!data || draftAt) return; // while an old draft waits for your answer, it is not overwritten
    const t = setTimeout(() => {
      try {
        if (dirty) window.localStorage.setItem(draftKey, JSON.stringify({ at: new Date().toISOString(), name, theme: data }));
        else window.localStorage.removeItem(draftKey);
      } catch { /* storage full or blocked */ }
    }, 800);
    return () => clearTimeout(t);
  }, [data, name, dirty, draftKey, draftAt]);
  useEffect(() => {
    const f = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener('beforeunload', f);
    return () => window.removeEventListener('beforeunload', f);
  }, [dirty]);

  // every change goes through here so undo/redo works (quick typing is grouped into one step)
  function change(fn: (d: ThemeData) => void) {
    setViewing(null); // editing leaves any version preview
    setData((cur) => {
      if (!cur) return cur;
      const next = clone(cur); fn(next);
      const now = Date.now();
      if (now - lastPush.current > 700) setPast((p) => [...p.slice(-49), cur]);
      lastPush.current = now;
      setFuture([]);
      return next;
    });
  }
  const undo = () => { if (!past.length || !data) return; setFuture((f) => [data, ...f]); setData(past[past.length - 1]); setPast(past.slice(0, -1)); lastPush.current = 0; };
  const redo = () => { if (!future.length || !data) return; setPast((p) => [...p, data]); setData(future[0]); setFuture(future.slice(1)); lastPush.current = 0; };

  async function save() {
    if (!data || saving) return;
    setSaving(true); setMsg(''); setFailed(false);
    const prev = JSON.parse(saved) as ThemeData;
    const hist = trimHistory([{ at: new Date().toISOString(), settings: prev.settings, sections: prev.sections, note: summarize(prev, data, (x) => sectionLabel(x as Section)) } as Snap, ...history]) as Snap[];
    const { error } = await supabase.from('store_themes').update({ name: name.trim() || 'Theme', settings: data.settings, sections: data.sections, history: hist }).eq('id', themeId);
    setSaving(false);
    if (error) { setFailed(true); return setMsg(`Could not save: ${error.message}. Your changes are still here, and a copy is kept on this device. Try again.`); }
    try { window.localStorage.removeItem(draftKey); } catch { /* ignore */ }
    setDraftAt(''); draftRef.current = null; setSavedName(name);
    setSaved(JSON.stringify(data)); setHistory(hist); setMsg('Saved. If this is your current theme, customers see it now.');
  }
  // version history helpers (history lives in the theme row, so only the list is written)
  async function persistHistory(next: Snap[], ok?: string) {
    const trimmed = trimHistory(next) as Snap[];
    const { error } = await supabase.from('store_themes').update({ history: trimmed }).eq('id', themeId);
    if (error) { setMsg(`Could not update the history: ${error.message}`); return false; }
    setHistory(trimmed); if (ok) setMsg(ok); return true;
  }
  const nameVersion = async () => {
    if (!data) return;
    const label = cleanLabel(verName) || `Version of ${new Date().toLocaleDateString('en-NG', { dateStyle: 'medium' })}`;
    if (await persistHistory([{ at: new Date().toISOString(), settings: clone(data.settings), sections: clone(data.sections), label, pinned: true }, ...history], `Kept as "${label}". It stays in your history until you delete it.`)) setVerName('');
  };
  const restoreVersion = (h: Snap) => {
    if (dirty && !window.confirm('Restore this version? Your current unsaved changes will be replaced (you can still press Undo).')) return;
    change((d) => { const t = readTheme({ settings: h.settings, sections: h.sections }); d.settings = t.settings; d.sections = t.sections; });
    setMsg('Version restored in the editor. Press Save to publish it.');
  };
  const acts = useRef({ undo, redo, save });
  acts.current = { undo, redo, save };
  // Ctrl/Cmd + Z undo, Ctrl/Cmd + Y or Shift+Z redo, Ctrl/Cmd + S save (typing boxes keep their own undo)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      const el = e.target as HTMLElement | null;
      const typing = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
      if (key === 's') { e.preventDefault(); void acts.current?.save(); return; }
      if (typing) return;
      if (key === 'z' && !e.shiftKey) { e.preventDefault(); acts.current?.undo(); }
      else if (key === 'y' || (key === 'z' && e.shiftKey)) { e.preventDefault(); acts.current?.redo(); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  function restoreDraft() {
    const d = draftRef.current; if (!d || !data) return;
    setPast((p) => [...p.slice(-49), data]); setFuture([]);
    setData(d.theme); setName(d.name); draftRef.current = null; setDraftAt(''); setMsg('Your unsaved changes are back. Press Save to publish them.');
  }
  function discardDraft() { try { window.localStorage.removeItem(draftKey); } catch { /* ignore */ } draftRef.current = null; setDraftAt(''); }
  useEffect(() => {
    let live = true;
    (async () => {
      const { data, error } = await supabase.from('store_saved_sections').select('id, name, type, settings').eq('business_id', businessId).order('created_at', { ascending: false });
      if (!live) return;
      if (error) setLibErr('Saved sections need a one-time database update (run store_saved_sections.sql in the Supabase SQL Editor).'); else { setLibErr(''); setLib(readLibrary(data ?? [])); }
    })();
    return () => { live = false; };
  }, [supabase, businessId]);
  function back() { if (dirty && !window.confirm('You have changes that are not saved. Leave anyway?')) return; onBack(); }

  if (!data) return <PageSkeleton />;
  const secs = data.sections;
  const idx = (id: string) => secs.findIndex((s) => s.id === id);
  const current = secs.find((s) => s.id === sel) ?? null;
  // the sections shown for a page: for the info pages only those of the open layout
  const hasLayouts = (pg: PageId) => (TEMPLATE_BASES as string[]).includes(pg);
  const shown = (x: Section, pg: PageId) => x.page === pg && (!hasLayouts(pg) || (x.tpl ?? '') === tplId);
  const rebuild = (d: ThemeData, pg: PageId, list: Section[]) => { d.sections = PAGE_ORDER.flatMap((p) => (p === pg ? [...d.sections.filter((x) => x.page === p && !shown(x, p)), ...list] : d.sections.filter((x) => x.page === p))); };
  const inGroup = (d: ThemeData, pg: PageId) => d.sections.filter((x) => shown(x, pg));
  const stamp = (x: Section, pg: PageId) => { if (hasLayouts(pg) && tplId) x.tpl = tplId; return x; };

  const move = (id: string, dir: -1 | 1) => change((d) => {
    const s = d.sections.find((x) => x.id === id); if (!s) return;
    const g = inGroup(d, s.page); const i = g.findIndex((x) => x.id === id); const j = i + dir;
    if (j < 0 || j >= g.length) return;
    [g[i], g[j]] = [g[j], g[i]]; rebuild(d, s.page, g);
  });
  const moveTo = (dragId: string, targetId: string) => change((d) => {
    const a = d.sections.find((x) => x.id === dragId); const b = d.sections.find((x) => x.id === targetId);
    if (!a || !b || a.page !== b.page || a.id === b.id) return;
    const g = inGroup(d, a.page).filter((x) => x.id !== a.id);
    g.splice(g.findIndex((x) => x.id === b.id), 0, a); rebuild(d, a.page, g);
  });
  const toggle = (id: string) => change((d) => { const s = d.sections[idx(id)]; if (s && s.type !== 'main') s.visible = !s.visible; });
  const remove = (id: string) => { change((d) => { d.sections = d.sections.filter((s) => s.id !== id); }); if (sel === id) setSel(null); };
  const duplicate = (id: string) => {
    const copyId = newId();
    change((d) => {
      const i = d.sections.findIndex((x) => x.id === id); const src = d.sections[i];
      if (!src || SINGLE.includes(src.type)) return;
      d.sections.splice(i + 1, 0, { ...clone(src), id: copyId });
    });
    setSel(copyId);
  };
  const add = (type: SectionType, pg: PageId) => {
    const s = stamp(newSection(type, {}, pg), pg);
    change((d) => {
      const g = inGroup(d, pg);
      const at = pg === 'footer' ? g.findIndex((x) => x.type === 'footer') : g.length;
      g.splice(at < 0 ? g.length : at, 0, s); rebuild(d, pg, g);
    });
    setSel(s.id);
    setTimeout(() => frame.current?.contentWindow?.postMessage({ xenon: 'focus', focus: s.id }, window.location.origin), 300);
  };
  const saveToLib = async (sec: Section) => {
    if (libBusy) return; setLibBusy(true);
    const { data, error } = await supabase.from('store_saved_sections').insert(toLibraryRow(sec, cleanName(libName, sectionLabel(sec)), businessId)).select('id, name, type, settings').single();
    setLibBusy(false);
    if (error || !data) { setMsg(error ? `Could not save to your library: ${error.message}` : 'Could not save to your library.'); return; }
    setLib((l) => [...readLibrary([data]), ...l]); setLibName('');
    change((d) => { const s = d.sections.find((x) => x.id === sec.id); if (s) s.lib = (data as { id: string }).id; }); // this section is now linked to the saved one
    setMsg('Saved to your library. This section is now linked to it. Find it under Add section, My saved sections.');
  };
  // send this section's settings to the saved version and to every other linked section in this theme
  const updateEverywhere = async (sec: Section) => {
    const item = linkedItem(sec, lib); if (!item || libBusy) return;
    setLibBusy(true);
    const settings = toLibraryRow(sec, item.name, businessId).settings;
    const { error } = await supabase.from('store_saved_sections').update({ settings }).eq('id', item.id);
    setLibBusy(false);
    if (error) { setMsg(`Could not update the saved section: ${error.message}`); return; }
    const next: LibraryItem = { ...item, settings };
    setLib((l) => l.map((x) => (x.id === item.id ? next : x)));
    let n = 0;
    change((d) => { for (const x of d.sections) if (x.lib === item.id && x.id !== sec.id && x.type === item.type) { x.s = applyLibrary(x, next); n++; } });
    setMsg(n > 0 ? `Updated the saved section and ${n} other section${n === 1 ? '' : 's'} in this theme. Press Save to publish. Other themes show an update banner when you open them.` : 'Updated the saved section. Other themes show an update banner when you open them.');
  };
  const useSaved = (sec: Section) => { const item = linkedItem(sec, lib); if (item) change((d) => { const x = d.sections.find((y) => y.id === sec.id); if (x) x.s = applyLibrary(x, item); }); };
  const unlink = (sec: Section) => change((d) => { const x = d.sections.find((y) => y.id === sec.id); if (x) delete x.lib; });
  const stale = data ? data.sections.filter((x) => differsFromLibrary(x, linkedItem(x, lib))) : [];
  const syncAll = () => {
    if (!window.confirm(`Replace the settings of ${stale.length} linked section${stale.length === 1 ? '' : 's'} with the saved version${stale.length === 1 ? '' : 's'}? Your changes to those sections here are lost (you can undo).`)) return;
    change((d) => { for (const x of d.sections) { const it = linkedItem(x, lib); if (it && differsFromLibrary(x, it)) x.s = applyLibrary(x, it); } });
  };
  const deleteFromLib = async (id: string) => {
    const it = lib.find((x) => x.id === id); if (!it) return;
    if (!window.confirm(`Delete "${it.name}" from your library? Sections already on your pages stay as they are.`)) return;
    const { error } = await supabase.from('store_saved_sections').delete().eq('id', id);
    if (error) { setMsg(`Could not delete: ${error.message}`); return; }
    setLib((l) => l.filter((x) => x.id !== id));
  };
  const insertSection = (s: Section, pg: PageId) => {
    stamp(s, pg);
    change((d) => {
      const g = inGroup(d, pg);
      const at = pg === 'footer' ? g.findIndex((x) => x.type === 'footer') : g.length;
      g.splice(at < 0 ? g.length : at, 0, s); rebuild(d, pg, g);
    });
    setSel(s.id);
    setTimeout(() => frame.current?.contentWindow?.postMessage({ xenon: 'focus', focus: s.id }, window.location.origin), 300);
  };
  const addFromLib = (id: string, pg: PageId) => {
    const it = lib.find((x) => x.id === id); if (!it) return;
    const s = instantiate(it, pg); if (!s) { setMsg('That saved section could not be added.'); return; }
    s.lib = it.id; // stays linked to the saved section
    insertSection(s, pg);
  };
  const generateAi = async () => {
    if (aiBusy) return;
    setAiBusy(true); setAiErr('');
    try {
      const { data: ses } = await supabase.auth.getSession();
      const token = ses.session?.access_token;
      if (!token) throw new Error('Please sign in again.');
      const res = await fetch('/api/store/ai-section', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ businessId, prompt: aiText, page: tpl, storeName }) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof out.error === 'string' ? out.error : 'The AI request failed.');
      const s = instantiate({ id: 'ai', name: out.name ?? '', type: out.type, settings: out.settings ?? {} }, tpl);
      if (!s) throw new Error('The AI answer could not be used. Try again.');
      insertSection(s, tpl); setAiText(''); setMsg('Section added. Add your pictures and check the wording, then press Save.');
    } catch (e) { setAiErr(e instanceof Error ? e.message : 'The AI request failed.'); }
    setAiBusy(false);
  };
  const addableFor = (pg: PageId): SectionType[] => (pg === 'header' ? GROUP_ADDABLE.header : pg === 'footer' ? GROUP_ADDABLE.footer : ADDABLE).filter((t) => (hasLayouts(pg) && tplId ? !SINGLE.includes(t) : !SINGLE.includes(t) || !secs.some((s) => s.type === t)));
  const pick = (id: string) => { setSel(id); frame.current?.contentWindow?.postMessage({ xenon: 'focus', focus: id }, window.location.origin); };

  const row = (s: Section) => {
    const locked = ['announcement', 'header', 'footer', 'main'].includes(s.type);
    return (
      <div key={s.id} draggable onDragStart={() => setDrag(s.id)} onDragEnd={() => setDrag(null)} onDragOver={(e) => { if (drag) e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); if (drag) moveTo(drag, s.id); setDrag(null); }}
        className={`flex items-center gap-0.5 rounded-lg border px-1 py-1 ${sel === s.id ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-white'} ${drag === s.id ? 'opacity-40' : ''}`}>
        <GripVertical className="hidden h-4 w-4 shrink-0 cursor-grab text-slate-300 sm:block" aria-hidden />
        <button className="flex-1 truncate px-1 py-1.5 text-left text-sm font-medium text-slate-800" onClick={() => pick(s.id)}>
          <span className={s.visible ? '' : 'text-slate-400 line-through'}>{sectionLabel(s)}</span>
          {differsFromLibrary(s, linkedItem(s, lib)) && <span className="block text-[11px] font-normal text-amber-600">Differs from saved section</span>}
          {scheduleNote(s.s, Date.now()) && <span className="block text-[11px] font-normal text-violet-600">{scheduleNote(s.s, Date.now())}</span>}
        </button>
        <button onClick={() => move(s.id, -1)} className="p-1.5 text-slate-500" aria-label="Move up"><ArrowUp className="h-4 w-4" /></button>
        <button onClick={() => move(s.id, 1)} className="p-1.5 text-slate-500" aria-label="Move down"><ArrowDown className="h-4 w-4" /></button>
        {!SINGLE.includes(s.type) && <button onClick={() => duplicate(s.id)} className="p-1.5 text-slate-500" aria-label="Duplicate section"><Copy className="h-4 w-4" /></button>}
        {s.type !== 'main' && <button onClick={() => toggle(s.id)} className="p-1.5 text-slate-500" aria-label={s.visible ? 'Hide section' : 'Show section'}>{s.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}</button>}
        {locked ? <span className="p-1.5 text-slate-300" title="Needed by your store, it can be hidden or moved but not deleted"><Lock className="h-4 w-4" /></span>
          : <button onClick={() => remove(s.id)} className="p-1.5 text-red-500" aria-label="Delete section"><Trash2 className="h-4 w-4" /></button>}
      </div>
    );
  };
  const group = (pg: PageId, title: string, hint?: string) => (
    <div key={pg} className="space-y-1.5">
      <p className="pt-3 text-xs font-bold uppercase tracking-wide text-slate-500">{title}</p>
      {hint && <p className="text-[11px] text-slate-400">{hint}</p>}
      {secs.filter((s) => shown(s, pg)).map(row)}
      <AddSection key={`${pg}-add`} types={addableFor(pg)} onPick={(t) => add(t, pg)} saved={lib} onPickSaved={(id) => addFromLib(id, pg)} onDeleteSaved={deleteFromLib} />
    </div>
  );
  const changeTpl = (v: string) => { const [pg, id = ''] = v.split('|'); setTpl(pg as PageId); setTplId(id); setSel(null); };
  const allLayouts = data.settings.templates;
  const layouts = allLayouts.filter((t) => t.base === tpl); // the layouts of the kind of page being edited
  const openLayout = layouts.find((t) => t.id === tplId);
  const kindName = tpl === 'product' ? 'product page' : 'info page';
  const newLayout = () => {
    if (layouts.length >= MAX_TEMPLATES) { setMsg(`You can keep up to ${MAX_TEMPLATES} layouts.`); return; }
    const nm = window.prompt(tpl === 'product' ? 'Name this layout, for example Shoes or Digital download' : 'Name this layout, for example Landing page or Size guide')?.trim().slice(0, 40);
    if (!nm) return;
    const copy = window.confirm('Start with a copy of the sections of the layout you are looking at?\n\nOK = copy them. Cancel = start empty.');
    const id = templateId(nm, allLayouts.map((t) => t.id));
    const kind = tpl as 'page' | 'product';
    change((d) => {
      const extra = copy ? copySections(d.sections, tplId, id, newId, kind) : [];
      d.settings.templates = [...d.settings.templates, { id, name: nm, base: kind }];
      const main = { ...newSection('main', {}, kind), tpl: id };
      d.sections = PAGE_ORDER.flatMap((p) => (p === kind ? [...d.sections.filter((x) => x.page === kind), main, ...extra] : d.sections.filter((x) => x.page === p)));
    });
    setTplId(id); setSel(null);
    setMsg(tpl === 'product' ? `Layout "${nm}" created. Choose which products use it in the list below the sections.` : `Layout "${nm}" created. In Pages, choose it for any page.`);
  };
  const renameLayout = () => {
    if (!openLayout) return;
    const nm = window.prompt('Layout name', openLayout.name)?.trim().slice(0, 40);
    if (nm) change((d) => { const t = d.settings.templates.find((x) => x.id === openLayout.id); if (t) t.name = nm; });
  };
  const deleteLayout = () => {
    if (!openLayout) return;
    if (!window.confirm(`Delete the layout "${openLayout.name}" and its sections? Pages or products that use it will show the default layout instead.`)) return;
    const gone = openLayout.id;
    change((d) => { d.settings.templates = d.settings.templates.filter((t) => t.id !== gone); d.sections = d.sections.filter((x) => x.tpl !== gone); });
    setTplId(''); setSel(null);
  };

  return (
    <div className="-mx-1 flex h-[calc(100vh-7rem)] min-h-[560px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3">
        <button onClick={back} className="rounded-lg border border-slate-300 p-2" aria-label="Back"><ArrowLeft className="h-4 w-4" /></button>
        <input value={name} onChange={(e) => setName(e.target.value)} className={`${inp} max-w-[180px] font-semibold`} aria-label="Theme name" />
        <div className="ml-auto flex items-center gap-1">
          <button onClick={undo} disabled={!past.length} className="rounded-lg p-2 disabled:opacity-30" aria-label="Undo"><Undo2 className="h-4 w-4" /></button>
          <button onClick={redo} disabled={!future.length} className="rounded-lg p-2 disabled:opacity-30" aria-label="Redo"><Redo2 className="h-4 w-4" /></button>
          <button onClick={() => setDevice('desktop')} className={`hidden rounded-lg p-2 sm:block ${device === 'desktop' ? 'bg-slate-200' : ''}`} aria-label="Computer view"><Monitor className="h-4 w-4" /></button>
          <button onClick={() => setInteract((v) => !v)} aria-pressed={interact} title="Try the store: buttons and the cart work, and clicking no longer selects sections" className={`flex items-center gap-1 rounded-lg px-2 py-2 text-xs font-semibold ${interact ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}><MousePointerClick className="h-4 w-4" /><span className="hidden sm:inline">{interact ? 'Interact: on' : 'Interact'}</span></button>
          <button onClick={() => setDevice('mobile')} className={`hidden rounded-lg p-2 sm:block ${device === 'mobile' ? 'bg-slate-200' : ''}`} aria-label="Phone view"><Smartphone className="h-4 w-4" /></button>
          <span className={`hidden text-xs md:inline ${failed ? 'text-red-600' : 'text-slate-500'}`} aria-live="polite">{saving ? 'Saving...' : failed ? 'Save failed' : dirty ? 'Unsaved changes (draft kept here)' : 'All changes saved'}</span>
          <button onClick={save} disabled={saving} className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500">{saving ? 'Saving...' : failed ? 'Try again' : dirty ? 'Save' : 'Saved'}</button>
        </div>
      </div>
      {draftAt && (
        <div className="flex flex-wrap items-center gap-2 bg-amber-50 px-4 py-2 text-sm text-amber-900">
          <span>We found changes from {draftAt.trim() ? new Date(draftAt).toLocaleString() : 'an earlier visit'} that were never saved.</span>
          <button onClick={restoreDraft} className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-semibold text-white">Restore them</button>
          <button onClick={discardDraft} className="rounded-lg border border-amber-400 px-3 py-1 text-xs font-semibold">Discard</button>
        </div>
      )}
      {viewing && (
        <div className="flex flex-wrap items-center gap-2 bg-violet-50 px-4 py-2 text-sm text-violet-900">
          <span>Previewing {viewing.label || new Date(viewing.at).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}. Nothing has changed yet.</span>
          <button onClick={() => restoreVersion(viewing)} className="rounded-lg bg-violet-700 px-3 py-1 text-xs font-semibold text-white">Restore this version</button>
          <button onClick={() => setViewing(null)} className="rounded-lg border border-violet-400 px-3 py-1 text-xs font-semibold">Back to my editing</button>
        </div>
      )}
      {msg && <p className={`px-4 py-2 text-sm ${failed ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-800'}`}>{msg}</p>}

      <div className="flex border-b border-slate-200 sm:hidden">
        {(['edit', 'preview'] as const).map((v) => <button key={v} onClick={() => setView(v)} className={`flex-1 py-2.5 text-sm font-semibold ${view === v ? 'border-b-2 border-blue-600 text-blue-600' : 'text-slate-500'}`}>{v === 'edit' ? 'Edit' : 'Preview'}</button>)}
      </div>

      <div className="flex min-h-0 flex-1">
        <aside className={`${view === 'edit' ? 'flex' : 'hidden'} w-full flex-col border-r border-slate-200 sm:flex sm:w-[340px] sm:shrink-0`}>
          <div className="flex border-b border-slate-200 text-sm font-semibold">
            {([['sections', 'Sections'], ['settings', 'Theme settings'], ['versions', 'History']] as const).map(([k, l]) => (
              <button key={k} onClick={() => { setTab(k); if (k !== 'sections') setSel(null); }} className={`flex-1 px-2 py-3 ${tab === k ? 'border-b-2 border-blue-600 text-blue-600' : 'text-slate-500'}`}>{l}</button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {tab === 'settings' && <SettingsPanel storeName={storeName} s={data.settings} upd={(fn) => change((d) => fn(d.settings))} />}
            {tab === 'versions' && (
              <div className="p-4">
                <p className="mb-3 flex items-center gap-2 text-sm text-slate-600"><History className="h-4 w-4" />Every save keeps the earlier version (the latest {20}). Named versions are kept until you delete them.</p>
                <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Keep this version</p>
                  <p className="mb-2 mt-1 text-xs text-slate-500">Name what you see in the editor right now, for example before a big sale, so you can always come back to it.</p>
                  <div className="flex gap-2">
                    <input value={verName} onChange={(e) => setVerName(e.target.value.slice(0, 60))} placeholder="Before Black Friday" aria-label="Name for this version" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                    <button onClick={nameVersion} className="shrink-0 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white">Keep</button>
                  </div>
                </div>
                {history.length === 0 && <p className="text-sm text-slate-500">No earlier versions yet. They appear here each time you save.</p>}
                {history.map((h) => (
                  <div key={h.at} className={`mb-2 rounded-lg border p-3 text-sm ${viewing?.at === h.at ? 'border-violet-500 bg-violet-50' : 'border-slate-200'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">{h.label || new Date(h.at).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}{h.pinned && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">Kept</span>}</p>
                        {h.label && <p className="text-xs text-slate-500">{new Date(h.at).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}</p>}
                        {h.note && <p className="mt-1 text-xs text-slate-500">After this: {h.note}</p>}
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-3 text-sm font-semibold">
                      <button className="text-violet-700" onClick={() => setViewing(viewing?.at === h.at ? null : h)}>{viewing?.at === h.at ? 'Stop previewing' : 'Preview'}</button>
                      <button className="text-blue-600" onClick={() => restoreVersion(h)}>Restore</button>
                      <button className="text-slate-600" onClick={() => persistHistory(history.map((x) => (x.at === h.at ? { ...x, pinned: !x.pinned } : x)))}>{h.pinned ? 'Unkeep' : 'Keep'}</button>
                      <button className="text-red-600" onClick={() => { if (window.confirm('Delete this version for good?')) { if (viewing?.at === h.at) setViewing(null); void persistHistory(history.filter((x) => x.at !== h.at)); } }}>Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {tab === 'sections' && !current && (
              <div className="p-4">
                {stale.length > 0 && (
                  <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    <p>{stale.length} linked section{stale.length === 1 ? '' : 's'} in this theme differ{stale.length === 1 ? 's' : ''} from the saved version{stale.length === 1 ? '' : 's'} in your library.</p>
                    <button onClick={syncAll} className="mt-2 rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white">Update them to the saved version</button>
                  </div>
                )}
                <div className="mb-4 rounded-xl border border-violet-200 bg-violet-50 p-3">
                  <p className="flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-violet-700"><Sparkles className="h-3.5 w-3.5" />Create with AI</p>
                  <textarea value={aiText} onChange={(e) => setAiText(e.target.value.slice(0, MAX_PROMPT))} rows={3} placeholder="Describe a section, e.g. a premium hero for my watch store, dark background, gold heading" aria-label="Describe the section you want" className="mt-2 w-full rounded-lg border border-violet-200 bg-white p-2 text-sm" />
                  <button onClick={generateAi} disabled={aiBusy || aiText.trim().length < 8} className="mt-2 w-full rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{aiBusy ? 'Writing your section...' : `Add to ${TEMPLATE_PAGES.find((p) => p.id === tpl)?.label ?? 'page'}`}</button>
                  {aiErr && <p className="mt-2 text-xs text-red-700">{aiErr}</p>}
                  <p className="mt-2 text-[11px] text-slate-500">Free up to 10 a day. You can undo it.</p>
                </div>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">Page you are editing</span>
                  <select className={inp} value={hasLayouts(tpl) && tplId ? `${tpl}|${tplId}` : tpl} onChange={(e) => changeTpl(e.target.value)}>{TEMPLATE_PAGES.flatMap((p) => [<option key={p.id} value={p.id}>{p.label}</option>, ...allLayouts.filter((t) => t.base === p.id).map((t) => <option key={t.id} value={`${p.id}|${t.id}`}>{`   ${t.name} (layout)`}</option>)])}</select>
                </label>
                {hasLayouts(tpl) && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <button type="button" onClick={newLayout} className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-semibold text-slate-700">New layout</button>
                    {openLayout && <>
                      <button type="button" onClick={renameLayout} className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-semibold text-slate-700">Rename</button>
                      <button type="button" onClick={deleteLayout} className="rounded-lg border border-red-200 px-2.5 py-1.5 font-semibold text-red-600">Delete</button>
                    </>}
                    <span className="text-slate-400">{openLayout ? (tpl === 'product' ? 'Choose which products use it below.' : 'In Pages, choose this layout for any page.') : `Layouts let different ${kindName}s look different.`}</span>
                  </div>
                )}
                {group('header', 'Header', 'Shown at the top of every page')}
                {group(tpl, openLayout ? `Layout: ${openLayout.name}` : TEMPLATE_PAGES.find((p) => p.id === tpl)?.label ?? 'Page', tpl === 'home' ? 'Add the sections of your home page. It starts empty.' : 'The locked part fills itself in. Add sections above or below it, drag to reorder.')}
                {tpl === 'product' && openLayout && (
                  <LayoutProducts businessId={businessId} layoutId={openLayout.id} layoutName={openLayout.name} products={prods}
                    onChanged={(ids, layout) => setProds((l) => l.map((p) => (ids.includes(p.id) ? { ...p, layout } : p)))} />
                )}
                {group('footer', 'Footer', 'Shown at the bottom of every page')}
              </div>
            )}
            {tab === 'sections' && current && (
              <div className="p-4">
                <button onClick={() => setSel(null)} className="mb-3 flex items-center gap-1 text-sm font-semibold text-blue-600"><ArrowLeft className="h-4 w-4" />All sections</button>
                <p className="mb-3 text-base font-bold text-slate-900">{sectionLabel(current)}</p>
                <SectionForm sec={current} collections={cols} productOpts={prods} owner={{ userId, businessId }} set={(k, v) => change((d) => { const s = d.sections.find((x) => x.id === current.id); if (s) s.s[k] = v; })} />
                {linkedItem(current, lib) && (() => {
                  const it = linkedItem(current, lib)!; const diff = differsFromLibrary(current, it);
                  const others = data.sections.filter((x) => x.lib === it.id && x.id !== current.id).length;
                  return (
                    <div className="mt-6 rounded-xl border border-violet-200 bg-violet-50 p-3">
                      <p className="text-xs font-bold uppercase tracking-wide text-violet-700">Linked to &ldquo;{it.name}&rdquo;</p>
                      <p className="mb-2 mt-1 text-xs text-slate-600">{diff ? 'You changed this section. Send the change to the saved version and every other copy, or go back to the saved version.' : 'Same as the saved version.'} {others > 0 ? `${others} other linked section${others === 1 ? '' : 's'} in this theme.` : ''}</p>
                      <div className="flex flex-wrap gap-2">
                        {diff && <button onClick={() => updateEverywhere(current)} disabled={libBusy} className="rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{libBusy ? 'Updating...' : 'Update everywhere'}</button>}
                        {diff && <button onClick={() => useSaved(current)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700">Use saved version</button>}
                        <button onClick={() => unlink(current)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700">Unlink</button>
                      </div>
                    </div>
                  );
                })()}
                {canSave(current.type) && !linkedItem(current, lib) && (
                  <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">My sections</p>
                    {libErr ? <p className="mt-1 text-xs text-amber-700">{libErr}</p> : <>
                      <p className="mb-2 mt-1 text-xs text-slate-500">Save this section with all its settings, then add it to any page or theme from Add section.</p>
                      <div className="flex gap-2">
                        <input value={libName} onChange={(e) => setLibName(e.target.value.slice(0, 60))} placeholder={sectionLabel(current)} aria-label="Name for the saved section" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                        <button onClick={() => saveToLib(current)} disabled={libBusy} className="shrink-0 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{libBusy ? 'Saving...' : 'Save'}</button>
                      </div>
                    </>}
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>

        <div className={`${view === 'preview' ? 'flex' : 'hidden'} min-w-0 flex-1 justify-center overflow-auto bg-slate-100 p-0 sm:flex sm:p-4`}>
          <iframe ref={frame} src="/store-preview" title="Store preview" className="h-full border-0 bg-white shadow-sm" style={{ width: device === 'mobile' ? 390 : '100%', maxWidth: '100%' }} />
        </div>
      </div>
    </div>
  );
}
