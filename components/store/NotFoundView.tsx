import Link from 'next/link';
import { collectionHref, type StoreCollection } from '@/lib/store/collections';
import { safeHref, type ThemeSettings } from '@/lib/store/theme';

// The "page not found" content, set in Theme settings. Shown inside the store's own header and footer.
export default function NotFoundView({ cfg, slug, collections }: { cfg: ThemeSettings['notFound']; slug: string; collections: StoreCollection[] }) {
  const to = safeHref(cfg.link, slug) || `/b/${slug}`;
  const cols = cfg.showCollections ? collections.filter((c) => c.ids.length > 0 && c.id !== 'all').slice(0, 6) : [];
  return (
    <div className="mx-auto max-w-xl py-10 text-center">
      <meta name="robots" content="noindex" />
      <p className="xs-muted text-xs font-semibold uppercase tracking-[0.3em]">404</p>
      <h1 className="xs-h1 mt-3">{cfg.heading}</h1>
      {cfg.text && <p className="xs-muted mt-4 whitespace-pre-line">{cfg.text}</p>}
      {cfg.button && (to.startsWith('/') ? <Link href={to} className="xs-btn mt-8 inline-flex">{cfg.button}</Link> : <a href={to} className="xs-btn mt-8 inline-flex">{cfg.button}</a>)}
      {cols.length > 0 && (
        <div className="mt-10">
          <p className="xs-muted mb-3 text-xs font-semibold uppercase tracking-widest">Or browse</p>
          <div className="flex flex-wrap justify-center gap-2">{cols.map((c) => <Link key={c.id} href={collectionHref(slug, c)} className="xs-pill text-xs font-semibold uppercase tracking-wider">{c.title}</Link>)}</div>
        </div>
      )}
    </div>
  );
}
