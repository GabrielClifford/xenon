'use client';

import { DESC_MAX, TITLE_MAX, clip } from '@/lib/store/seo';

// How a page will look in Google, with a gentle length check (Google cuts long titles and descriptions)
export default function SeoPreview({ title, description, url, image }: { title: string; description: string; url: string; image?: string }) {
  const tl = title.trim().length; const dl = description.trim().length;
  const note = (n: number, max: number, label: string) =>
    n === 0 ? `${label} is empty` : n > max ? `${label} is ${n - max} characters too long and will be cut off` : n < max * 0.5 ? `${label} could be longer to use the space` : '';
  const warns = [note(tl, TITLE_MAX, 'The title'), note(dl, DESC_MAX, 'The description')].filter(Boolean);
  return (
    <div className="mb-3 rounded-xl border border-slate-200 bg-white p-3">
      <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">Google preview</p>
      <div className="flex gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-slate-600">{url}</p>
          <p className="truncate text-[17px] leading-snug text-blue-700">{clip(title || 'Page title', TITLE_MAX + 5)}</p>
          <p className="line-clamp-2 text-xs text-slate-600">{clip(description || 'Your description will show here.', DESC_MAX + 5)}</p>
        </div>
        {image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={image} alt="" className="h-14 w-14 shrink-0 rounded object-cover" />}
      </div>
      <p className="mt-2 text-[11px] text-slate-500">Title {tl}/{TITLE_MAX} · Description {dl}/{DESC_MAX}</p>
      {warns.map((w) => <p key={w} className="mt-1 text-[11px] text-amber-700">{w}.</p>)}
    </div>
  );
}
