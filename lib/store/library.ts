// "My sections": a customised section saved once and reused on any page or theme of the store.
import { ADDABLE, SINGLE, newId, readTheme, type PageId, type Section, type SectionType } from '@/lib/store/theme';

export type LibraryItem = { id: string; name: string; type: SectionType; settings: Record<string, unknown> };

// only ordinary sections can be saved (not header, footer, the locked main parts, or single-use ones)
export const canSave = (type: SectionType) => ADDABLE.includes(type) && !SINGLE.includes(type);

export const cleanName = (v: unknown, fallback: string) => {
  const t = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 60) : '';
  return t || fallback;
};

export function toLibraryRow(sec: Section, name: string, businessId: string) {
  return { business_id: businessId, name: cleanName(name, 'Saved section'), type: sec.type, settings: JSON.parse(JSON.stringify(sec.s)) as Record<string, unknown> };
}

export function readLibrary(rows: unknown[]): LibraryItem[] {
  const out: LibraryItem[] = [];
  for (const r of rows) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    if (typeof o.id !== 'string' || typeof o.type !== 'string' || !canSave(o.type as SectionType)) continue;
    out.push({ id: o.id, name: cleanName(o.name, 'Saved section'), type: o.type as SectionType, settings: o.settings && typeof o.settings === 'object' && !Array.isArray(o.settings) ? (o.settings as Record<string, unknown>) : {} });
  }
  return out;
}

// a fresh copy for a page; it goes through the same safe reader as everything else, so a damaged saved section cannot break the store
export function instantiate(item: LibraryItem, page: PageId): Section | null {
  const id = newId();
  const t = readTheme({ settings: {}, sections: [{ id, type: item.type, page, visible: true, s: item.settings }] });
  return t.sections.find((s) => s.id === id) ?? null;
}
