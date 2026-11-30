'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Minus, Plus, ShoppingBag, X } from 'lucide-react';
import type { SiteProduct } from '@/components/SiteProducts';
import { galleryOf } from '@/lib/store/gallery';
import { productHref } from '@/lib/store/collections';
import { firstAvailable, hasVariants, inStock, optionNames, optionValues, pickVariant, variantKey } from '@/lib/store/variants';

const naira = (n: number) => '₦' + Number(n).toLocaleString('en-NG');

// A pop-up with the photos, options and Add to cart, so the customer does not leave the collection page
export default function QuickView({ p, slug, onClose }: { p: SiteProduct; slug: string; onClose: () => void }) {
  const pics = galleryOf(p);
  const [pic, setPic] = useState(0);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const vs = p.variants ?? [];
  const hv = hasVariants(p);
  const names = optionNames(vs);
  const [chosen, setChosen] = useState<Record<string, string>>(() => (hv ? { ...firstAvailable(vs).options } : {}));
  const v = hv ? pickVariant(vs, chosen) : undefined;
  const offered = (name: string, val: string) => vs.some((x) => inStock(x) && x.options[name] === val && names.every((n) => n === name || !chosen[n] || x.options[n] === chosen[n]));
  const choose = (name: string, val: string) => {
    const next = { ...chosen, [name]: val };
    const fit = pickVariant(vs, next) ?? vs.find((x) => x.options[name] === val && inStock(x)) ?? vs.find((x) => x.options[name] === val);
    setChosen(fit ? { ...fit.options } : next); setQty(1);
  };
  const price = v ? v.price : p.price;
  const compare = v ? v.compare_at_price : p.compare_at_price;
  const stock = v ? v.stock : p.stock;
  const soldOut = hv ? (!v || !inStock(v)) : stock !== null && stock <= 0;
  const max = stock === null ? 10 : Math.max(1, Math.min(10, stock));
  const was = compare && compare > price ? compare : 0;

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    const old = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = old; };
  }, [onClose]);

  const add = () => {
    window.dispatchEvent(new CustomEvent('xenon:add', { detail: { id: v ? variantKey(p.id, v.id) : p.id, qty } }));
    setAdded(true); window.setTimeout(() => onClose(), 900);
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={`Quick view: ${p.name}`}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 cursor-default" style={{ background: 'rgba(0,0,0,.55)' }} />
      <div className="relative grid max-h-[92vh] w-full max-w-3xl overflow-y-auto sm:grid-cols-2" style={{ background: 'var(--xs-bg)', color: 'var(--xs-text)', borderRadius: 'var(--xs-pop, 12px)' }}>
        <button type="button" onClick={onClose} aria-label="Close quick view" autoFocus className="absolute right-3 top-3 z-10 rounded-full p-2" style={{ background: 'var(--xs-bg)' }}><X className="h-5 w-5" /></button>
        <div>
          <div className="aspect-[4/5] w-full overflow-hidden sm:aspect-auto sm:h-full sm:min-h-[420px]" style={{ background: 'var(--xs-border)' }}>
            {pics[pic] && /* eslint-disable-next-line @next/next/no-img-element */ <img src={pics[pic]} alt={p.name} className="h-full w-full object-cover object-top" />}
          </div>
          {pics.length > 1 && (
            <div className="flex gap-2 overflow-x-auto p-2">
              {pics.map((u, i) => (
                <button key={u} type="button" onClick={() => setPic(i)} aria-label={`Picture ${i + 1}`} aria-current={i === pic} className="h-14 w-12 shrink-0 overflow-hidden border-2" style={{ borderColor: i === pic ? 'var(--xs-text)' : 'transparent' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="p-5 sm:p-6">
          {p.vendor && <p className="xs-muted text-xs font-semibold uppercase tracking-[0.25em]">{p.vendor}</p>}
          <h2 className="mt-1 pr-8 text-xl font-semibold">{p.name}</h2>
          <p className="mt-3 text-lg">
            {was > 0 && <span className="xs-muted mr-2 line-through">{naira(was)}</span>}
            <span className={`font-semibold ${was > 0 ? 'xs-sale-price' : ''}`}>{naira(price)}</span>
          </p>
          <p className="xs-muted mt-1 text-sm">{soldOut ? 'Out of stock' : stock !== null && stock <= 5 ? `Only ${stock} left` : 'In stock'}</p>
          {hv && names.map((n) => (
            <div key={n} className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-widest">{n}: <span className="xs-muted font-normal normal-case tracking-normal">{chosen[n]}</span></p>
              <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={n}>
                {optionValues(vs, n).map((val) => {
                  const on = chosen[n] === val;
                  return <button key={val} type="button" role="radio" aria-checked={on} onClick={() => choose(n, val)} className={`min-w-[2.5rem] border px-3 py-1.5 text-sm ${offered(n, val) ? '' : 'line-through opacity-40'}`} style={{ borderColor: on ? 'var(--xs-text)' : 'var(--xs-border)', background: on ? 'var(--xs-text)' : 'transparent', color: on ? 'var(--xs-bg)' : 'inherit' }}>{val}</button>;
                })}
              </div>
            </div>
          ))}
          {p.description && <p className="xs-muted mt-4 line-clamp-4 whitespace-pre-line text-sm">{p.description}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {!soldOut && (
              <div className="flex items-center border" style={{ borderColor: 'var(--xs-text)' }}>
                <button type="button" className="p-2.5" onClick={() => setQty((n) => Math.max(1, n - 1))} aria-label="Less"><Minus className="h-4 w-4" /></button>
                <span className="w-8 text-center text-sm font-semibold" aria-live="polite">{qty}</span>
                <button type="button" className="p-2.5" onClick={() => setQty((n) => Math.min(max, n + 1))} aria-label="More"><Plus className="h-4 w-4" /></button>
              </div>
            )}
            <button type="button" disabled={soldOut || added} onClick={add} className="xs-btn flex-1 disabled:opacity-60"><ShoppingBag className="h-4 w-4" />{soldOut ? 'Sold out' : added ? 'Added to cart' : 'Add to cart'}</button>
          </div>
          <Link href={productHref(slug, p)} onClick={onClose} className="mt-4 inline-block text-sm underline">View full details</Link>
        </div>
      </div>
    </div>
  );
}
