// Product variants: options like Size or Colour, each combination with its own price and stock.
// Reads the product_variants table defensively, since option_values can be written in a few shapes.
import type { SiteProduct } from '@/components/SiteProducts';

export type Variant = {
  id: string;
  title: string;
  options: Record<string, string>; // { Size: '12', Colour: 'Blue' }
  price: number;
  compare_at_price: number | null;
  stock: number | null; // null = not counted, always available
};

export const VKEY = '~'; // a variant is put in the cart as "<productId>~<variantId>"
export const variantKey = (productId: string, variantId: string) => `${productId}${VKEY}${variantId}`;

const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, 80) : '');

// { Size: "12" } | [{ name: "Size", value: "12" }] | ["12", "Blue"] | '{"Size":"12"}'
export function readOptionValues(raw: unknown): Record<string, string> {
  let v = raw;
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch { return {}; } }
  const out: Record<string, string> = {};
  if (Array.isArray(v)) {
    v.forEach((it, i) => {
      if (it && typeof it === 'object') {
        const o = it as Record<string, unknown>;
        const name = str(o.name ?? o.option ?? o.key ?? o.title); const val = str(o.value ?? o.val ?? o.label);
        if (name && val) out[name] = val;
      } else { const val = str(it); if (val) out[`Option ${i + 1}`] = val; }
    });
  } else if (v && typeof v === 'object') {
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) { const name = str(k); const value = str(val); if (name && value) out[name] = value; }
  }
  return out;
}

export function readVariants(rows: unknown[]): Record<string, Variant[]> {
  const sorted = [...rows].sort((a, b) => Number((a as { position?: number }).position ?? 0) - Number((b as { position?: number }).position ?? 0));
  const out: Record<string, Variant[]> = {};
  for (const r of sorted as Record<string, unknown>[]) {
    if (typeof r.id !== 'string' || typeof r.product_id !== 'string') continue;
    const options = readOptionValues(r.option_values);
    const price = Number(r.price);
    if (!Number.isFinite(price) || price < 0) continue;
    const title = str(r.title) || Object.values(options).join(' / ') || 'Option';
    const cmp = r.compare_at_price == null ? null : Number(r.compare_at_price);
    (out[r.product_id] ??= []).push({ id: r.id, title, options, price, compare_at_price: cmp !== null && Number.isFinite(cmp) ? cmp : null, stock: r.stock == null ? null : Number(r.stock) });
  }
  return out;
}

export const hasVariants = (p: { variants?: Variant[] | null }) => (p.variants?.length ?? 0) > 0;
export const inStock = (v: Variant) => v.stock === null || v.stock > 0;
export const lowestPrice = (p: { price: number; variants?: Variant[] | null }) => (hasVariants(p) ? Math.min(...p.variants!.map((v) => v.price)) : p.price);
export const allSoldOut = (p: { variants?: Variant[] | null }) => hasVariants(p) && p.variants!.every((v) => !inStock(v));
export const pricesDiffer = (p: { variants?: Variant[] | null }) => hasVariants(p) && new Set(p.variants!.map((v) => v.price)).size > 1;

// option names in the order they first appear, and the values of each
export function optionNames(vs: Variant[]): string[] {
  const names: string[] = [];
  for (const v of vs) for (const k of Object.keys(v.options)) if (!names.includes(k)) names.push(k);
  return names;
}
export function optionValues(vs: Variant[], name: string): string[] {
  const out: string[] = [];
  for (const v of vs) { const x = v.options[name]; if (x && !out.includes(x)) out.push(x); }
  return out;
}
// the variant that matches every chosen option
export function pickVariant(vs: Variant[], chosen: Record<string, string>): Variant | undefined {
  const names = optionNames(vs);
  return vs.find((v) => names.every((n) => (v.options[n] ?? '') === (chosen[n] ?? '')));
}
// the first variant that is in stock, so the page opens on something that can be bought
export const firstAvailable = (vs: Variant[]) => vs.find(inStock) ?? vs[0];

// For the cart: every variant becomes its own item, so quantity, stock and totals all work per variant.
export function cartPoolOf(products: SiteProduct[]): SiteProduct[] {
  const extra: SiteProduct[] = [];
  for (const p of products) {
    for (const v of p.variants ?? []) {
      extra.push({ ...p, id: variantKey(p.id, v.id), product_id: p.id, variant_id: v.id, handle: p.handle || p.id, name: `${p.name} - ${v.title}`, price: v.price, compare_at_price: v.compare_at_price, stock: v.stock, variants: undefined });
    }
  }
  return [...products, ...extra];
}
