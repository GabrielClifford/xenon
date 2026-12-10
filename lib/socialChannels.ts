import { naira } from '@/lib/whatsapp';

export type SocialSettings = { handle: string; hashtags: string; intro: string; done: Record<string, boolean> };

export const defaultSocial = (): SocialSettings => ({ handle: '', hashtags: '', intro: '', done: {} });

export function readSocial(raw: unknown): SocialSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const done: Record<string, boolean> = {};
  if (r.done && typeof r.done === 'object') for (const [k, v] of Object.entries(r.done as Record<string, unknown>)) if (v === true) done[k.slice(0, 40)] = true;
  return {
    handle: typeof r.handle === 'string' ? r.handle.slice(0, 100) : '',
    hashtags: typeof r.hashtags === 'string' ? r.hashtags.slice(0, 300) : '',
    intro: typeof r.intro === 'string' ? r.intro.slice(0, 200) : '',
    done,
  };
}

/** @name, a full profile link or a bare name all become just the name. */
export function cleanHandle(input: string): string {
  let h = input.trim();
  h = h.replace(/^https?:\/\/(www\.)?[^/]+\//i, '').replace(/^@/, '').split(/[/?#]/)[0];
  return h.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 60);
}

export type FeedProduct = { id: string; name: string; description: string | null; price: number; photo_url: string | null; stock?: number | null };

const csvCell = (v: string) => `"${v.replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;

/** Product catalogue in the column layout Meta (Instagram, Facebook) and Google Merchant Center both accept. */
export function productFeedCsv(store: string, base: string, ref: string, products: FeedProduct[]): string {
  const head = ['id', 'title', 'description', 'availability', 'condition', 'price', 'link', 'image_link', 'brand'];
  const rows = products.map((p) => [
    p.id,
    p.name.slice(0, 150),
    (p.description || p.name).slice(0, 4900),
    p.stock != null && p.stock <= 0 ? 'out of stock' : 'in stock',
    'new',
    `${Number(p.price).toFixed(2)} NGN`,
    `${base}/products/${encodeURIComponent(p.id)}?ref=${ref}`,
    p.photo_url || '',
    store.slice(0, 70),
  ]);
  return [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
}

/** A ready post caption for one product. */
export function captionFor(o: { intro: string; name: string; price: number; description?: string | null; link: string; hashtags: string; where: 'bio' | 'link' }): string {
  const desc = (o.description || '').trim().split(/\n/)[0].slice(0, 140);
  return [
    o.intro.trim(),
    `${o.name} - ${naira(o.price)}`,
    desc,
    o.where === 'bio' ? '🛒 Order now: link in bio' : `🛒 Order now: ${o.link}`,
    o.hashtags.trim(),
  ].filter(Boolean).join('\n\n');
}
