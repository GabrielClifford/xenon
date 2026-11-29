// Theme version history: what changed between two versions, and which old versions to keep.

type Sec = { id: string; type: string; page: string; visible: boolean; s: unknown };
type Snapshot = { settings: unknown; sections: Sec[] };

export type Version = { at: string; settings: unknown; sections: Sec[]; note?: string; label?: string; pinned?: boolean };

export const MAX_RECENT = 20;
export const MAX_PINNED = 10;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// "2 sections added, Hero edited, theme settings changed"
export function summarize(prev: Snapshot, next: Snapshot, labelOf: (s: Sec) => string): string {
  const before = new Map(prev.sections.map((s) => [s.id, s]));
  const after = new Map(next.sections.map((s) => [s.id, s]));
  const added = next.sections.filter((s) => !before.has(s.id));
  const removed = prev.sections.filter((s) => !after.has(s.id));
  const edited = next.sections.filter((s) => { const o = before.get(s.id); return !!o && (!same(o.s, s.s) || o.visible !== s.visible || o.page !== s.page); });
  const kept = (list: Sec[], other: Map<string, Sec>) => list.filter((s) => other.has(s.id)).map((s) => s.id);
  const reordered = added.length === 0 && removed.length === 0 && !same(kept(prev.sections, after), kept(next.sections, before));
  const parts: string[] = [];
  const names = (l: Sec[]) => (l.length <= 2 ? l.map(labelOf).join(' and ') : `${l.length} sections`);
  if (added.length) parts.push(`${names(added)} added`);
  if (removed.length) parts.push(`${names(removed)} removed`);
  if (edited.length) parts.push(`${names(edited)} edited`);
  if (reordered) parts.push('sections reordered');
  if (!same(prev.settings, next.settings)) parts.push('theme settings changed');
  return parts.length ? parts.join(', ') : 'no visible changes';
}

// pinned (named) versions are never pushed out by newer saves; the rest keep the newest MAX_RECENT
export function trimHistory(list: Version[]): Version[] {
  const sorted = [...list].filter((v) => v && typeof v.at === 'string').sort((a, b) => b.at.localeCompare(a.at));
  const pinned = new Set(sorted.filter((v) => v.pinned).slice(0, MAX_PINNED));
  const recent = new Set(sorted.filter((v) => !v.pinned).slice(0, MAX_RECENT));
  return sorted.filter((v) => pinned.has(v) || recent.has(v));
}

export const cleanLabel = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 60) : '');
