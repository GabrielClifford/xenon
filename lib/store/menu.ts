// Header menu: plain links, dropdowns and mega menus.
// A dropdown or mega menu keeps its sub-links as simple text, one per line:
//   # Women              <- starts a new column with this heading
//   Dresses | {store}/collections/dresses
//   Shoes | /b/my-store/collections/shoes

export type MenuLink = { label: string; href: string };
export type MenuGroup = { heading: string; links: MenuLink[] };
export type MenuItem = {
  label: string; href: string; type: 'link' | 'dropdown' | 'mega';
  groups: MenuGroup[]; promo: { image: string; title: string; href: string } | null;
};

const t = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
export const MENU_TYPES = ['link', 'dropdown', 'mega'] as const;
export const MAX_MENU_ITEMS = 10;
const MAX_SUB_LINES = 60;
const MAX_COLUMNS = 5;

export function parseSub(text: unknown): MenuGroup[] {
  const groups: MenuGroup[] = [];
  let cur: MenuGroup | null = null;
  for (const raw of t(text, 6000).split(/\r?\n/).slice(0, MAX_SUB_LINES)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('#')) {
      if (groups.length >= MAX_COLUMNS) break;
      cur = { heading: line.replace(/^#+\s*/, '').slice(0, 40), links: [] };
      groups.push(cur);
      continue;
    }
    const i = line.indexOf('|');
    const label = (i === -1 ? line : line.slice(0, i)).trim().slice(0, 60);
    const href = i === -1 ? '' : line.slice(i + 1).trim().slice(0, 300);
    if (!label || !href) continue; // a line needs both a name and a link
    if (!cur) { cur = { heading: '', links: [] }; groups.push(cur); }
    cur.links.push({ label, href });
  }
  return groups.filter((g) => g.links.length > 0);
}

export function readMenu(raw: unknown): MenuItem[] {
  if (!Array.isArray(raw)) return [];
  const out: MenuItem[] = [];
  for (const r of raw.slice(0, MAX_MENU_ITEMS)) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    if (o._hide === '1') continue;
    const label = t(o.label, 60); if (!label) continue;
    const type = (MENU_TYPES as readonly string[]).includes(o.type as string) ? (o.type as MenuItem['type']) : 'link';
    const groups = type === 'link' ? [] : parseSub(o.sub);
    const image = t(o.promoImg, 500);
    out.push({
      label, href: t(o.href, 300), type: groups.length === 0 ? 'link' : type, groups,
      promo: type === 'mega' && image ? { image, title: t(o.promoTitle, 60), href: t(o.promoHref, 300) } : null,
    });
  }
  return out;
}

// the sub-links text for "add all my collections"
export function collectionLines(cols: { title: string; handle?: string }[]): string {
  return cols.filter((c) => c.handle).slice(0, MAX_SUB_LINES - 1).map((c) => `${c.title.replace(/[|\n]/g, ' ')} | {store}/collections/${c.handle}`).join('\n');
}
