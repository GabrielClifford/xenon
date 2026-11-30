// Store search: ranks products and collections as the customer types. Pure functions, no imports needed at run time.
type P = { id: string; name: string; category?: string | null; product_type?: string | null; vendor?: string | null; tags?: string[] | null };
type C = { id: string; title: string };

export const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export const tokensOf = (q: string) => norm(q).split(' ').filter(Boolean).slice(0, 6);

// true when a and b differ by at most one letter added, removed or changed (catches "sneker" for "sneaker")
export function withinOne(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

function tokenScore(t: string, name: string, words: string[], other: string): number {
  if (words.some((w) => w.startsWith(t))) return name.startsWith(t) ? 4 : 3;
  if (name.includes(t)) return 2;
  if (other.includes(t)) return 1;
  if (t.length >= 4 && words.some((w) => w.length >= 4 && withinOne(t, w))) return 1;
  return 0;
}

export function scoreProduct(p: P, tokens: string[]): number {
  if (!tokens.length) return 0;
  const name = norm(p.name), words = name.split(' ');
  const other = norm(`${p.category ?? ''} ${p.product_type ?? ''} ${p.vendor ?? ''} ${(p.tags ?? []).filter((t) => !/^badge\s*:/i.test(t)).join(' ')}`);
  let total = 0;
  for (const t of tokens) { const s = tokenScore(t, name, words, other); if (!s) return 0; total += s; }
  return total + (name.startsWith(tokens.join(' ')) ? 5 : 0);
}

export function searchStore<T extends P, K extends C>(q: string, products: T[], collections: K[], limit = 6): { products: T[]; collections: K[]; total: number } {
  const tokens = tokensOf(q);
  if (!tokens.length) return { products: [], collections: [], total: 0 };
  const ranked = products.map((p) => ({ p, s: scoreProduct(p, tokens) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.p.name.localeCompare(b.p.name));
  const cols = collections
    .map((c) => { const n = norm(c.title); const words = n.split(' '); let s = 0; for (const t of tokens) { const k = tokenScore(t, n, words, ''); if (!k) return { c, s: 0 }; s += k; } return { c, s }; })
    .filter((x) => x.s > 0 && x.c.id !== 'all').sort((a, b) => b.s - a.s);
  return { products: ranked.slice(0, limit).map((x) => x.p), collections: cols.slice(0, 3).map((x) => x.c), total: ranked.length };
}

// splits text into pieces so the matching letters can be shown in bold
export function highlight(text: string, q: string): { t: string; hit: boolean }[] {
  const parts = q.toLowerCase().split(/\s+/).filter((x) => x.length > 0).slice(0, 6).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!parts.length) return [{ t: text, hit: false }];
  const re = new RegExp(`(${parts.join('|')})`, 'gi');
  return text.split(re).map((t, i) => ({ t, hit: i % 2 === 1 })).filter((x) => x.t !== '');
}
