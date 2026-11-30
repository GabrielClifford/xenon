'use client';

import { focusOf } from '@/lib/store/focus';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import type { MenuItem } from '@/lib/store/menu';

type Resolve = (href: string) => { href: string; external: boolean };

function Lnk({ href, resolve, className, children, onClick }: { href: string; resolve: Resolve; className?: string; children: React.ReactNode; onClick?: () => void }) {
  const l = resolve(href);
  return l.href.startsWith('/')
    ? <Link href={l.href} className={className} onClick={onClick}>{children}</Link>
    : <a href={l.href} className={className} onClick={onClick} {...(l.external ? { target: '_blank', rel: 'noopener noreferrer nofollow' } : {})}>{children}</a>;
}

// Desktop menu: plain links, dropdowns and full-width mega menus (opens on hover, tap or keyboard; Esc closes)
export default function HeaderNav({ items, resolve, img, className = '' }: { items: MenuItem[]; resolve: Resolve; img: (src: string) => string; className?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); };
    const away = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null); };
    document.addEventListener('keydown', key); document.addEventListener('mousedown', away);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('mousedown', away); };
  }, []);
  if (items.length === 0) return null;
  return (
    <nav ref={ref} aria-label="Main menu" className={`items-center gap-5 text-sm font-medium ${className}`}>
      {items.map((it, i) => {
        if (it.type === 'link') return <Lnk key={i} href={it.href} resolve={resolve}>{it.label}</Lnk>;
        const on = open === i; const mega = it.type === 'mega';
        const cols = it.groups.length + (it.promo ? 1 : 0);
        return (
          <div key={i} className={mega ? '' : 'relative'} onMouseEnter={() => setOpen(i)} onMouseLeave={() => setOpen((c) => (c === i ? null : c))}>
            <button type="button" aria-expanded={on} aria-haspopup="true" onClick={() => setOpen(on ? null : i)} className="flex items-center gap-1 py-2">
              {it.label}<ChevronDown className={`h-3.5 w-3.5 transition ${on ? 'rotate-180' : ''}`} />
            </button>
            {on && (
              <div className={`absolute top-full z-50 border shadow-lg ${mega ? 'inset-x-0' : 'left-0 min-w-[220px]'}`} style={{ background: 'var(--xs-bg)', borderColor: 'var(--xs-border)', color: 'var(--xs-text)' }}>
                <div className={mega ? 'xs-wrap grid gap-8 py-8' : 'p-4'} style={mega ? { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` } : undefined}>
                  {it.groups.map((g, gi) => (
                    <div key={gi}>
                      {g.heading && <p className="xs-muted mb-3 text-xs font-bold uppercase tracking-widest">{g.heading}</p>}
                      <ul className="space-y-2">
                        {g.links.map((l, li) => <li key={li}><Lnk href={l.href} resolve={resolve} onClick={() => setOpen(null)} className="block hover:underline">{l.label}</Lnk></li>)}
                      </ul>
                    </div>
                  ))}
                  {it.href && <div className={mega ? 'col-span-full' : 'mt-3 border-t pt-3'} style={{ borderColor: 'var(--xs-border)' }}><Lnk href={it.href} resolve={resolve} onClick={() => setOpen(null)} className="text-xs font-semibold uppercase tracking-widest underline">View all {it.label}</Lnk></div>}
                  {it.promo && (
                    <Lnk href={it.promo.href || it.href || '#'} resolve={resolve} onClick={() => setOpen(null)} className="relative block overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img(it.promo.image)} alt={it.promo.title} style={{ objectPosition: focusOf(it.promo.image) }} className="aspect-[4/5] w-full object-cover" loading="lazy" />
                      {it.promo.title && <span className="absolute inset-x-0 bottom-0 bg-black/55 p-3 text-sm font-semibold text-white">{it.promo.title}</span>}
                    </Lnk>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
