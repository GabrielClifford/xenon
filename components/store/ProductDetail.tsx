'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Minus, Plus, ShoppingBag } from 'lucide-react';
import { Rail, StoreCard, badgeOf } from '@/components/store/Blocks';
import ProductGallery from '@/components/store/ProductGallery';
import { galleryOf } from '@/lib/store/gallery';
import type { SiteProduct } from '@/components/SiteProducts';
import { readProductCfg } from '@/lib/store/productCfg';
import { firstAvailable, hasVariants, inStock, optionNames, optionValues, pickVariant, variantKey } from '@/lib/store/variants';

const naira = (n: number) => '₦' + Number(n).toLocaleString('en-NG');

export default function ProductDetail({ p, slug, collections, related, canOrder, settings }: { p: SiteProduct; slug: string; collections: { title: string; href: string }[]; related: SiteProduct[]; canOrder: boolean; settings?: Record<string, unknown> }) {
  const cfg = readProductCfg(settings);
  const [qty, setQty] = useState(1);
  const rowRef = useRef<HTMLDivElement>(null);
  const [past, setPast] = useState(false); // the Add to cart row has been scrolled out of sight (upwards)
  useEffect(() => {
    const el = rowRef.current;
    if (!cfg.sticky || !el || typeof IntersectionObserver === 'undefined') { setPast(false); return; }
    const io = new IntersectionObserver(([e]) => setPast(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, [cfg.sticky, p.id]);
  const vs = p.variants ?? [];
  const hv = hasVariants(p);
  const names = optionNames(vs);
  const [chosen, setChosen] = useState<Record<string, string>>(() => (hv ? { ...firstAvailable(vs).options } : {}));
  const v = hv ? pickVariant(vs, chosen) : undefined;
  // a value is offered only if some in-stock variant has it together with the other choices
  const offered = (name: string, val: string) => vs.some((x) => inStock(x) && x.options[name] === val && names.every((n) => n === name || !chosen[n] || x.options[n] === chosen[n]));
  const pick = (name: string, val: string) => {
    const next = { ...chosen, [name]: val };
    // if the new combination does not exist, move to the closest one that does
    const fit = pickVariant(vs, next) ?? vs.find((x) => x.options[name] === val && inStock(x)) ?? vs.find((x) => x.options[name] === val);
    setChosen(fit ? { ...fit.options } : next); setQty(1);
  };
  const price = v ? v.price : p.price;
  const compare = v ? v.compare_at_price : p.compare_at_price;
  const stock = v ? v.stock : p.stock;
  const soldOut = hv ? (!v || !inStock(v)) : stock !== null && stock <= 0;
  const max = stock === null ? 10 : Math.max(1, Math.min(10, stock));
  const was = compare && compare > price ? compare : 0;
  const badge = badgeOf(p);
  return (
    <div className="xs-wrap py-8">
      <nav className="xs-muted mb-5 text-xs uppercase tracking-widest" aria-label="Breadcrumb">
        <Link href={`/b/${slug}`} className="hover:underline">Home</Link>
        {collections[0] && <><span className="mx-2">/</span><Link href={collections[0].href} className="hover:underline">{collections[0].title}</Link></>}
        <span className="mx-2">/</span><span>{p.name}</span>
      </nav>
      <div className="grid gap-8 md:grid-cols-2 lg:gap-14">
        <ProductGallery key={p.id} pics={galleryOf(p)} name={p.name} badge={soldOut ? <span className="xs-badge">Sold out</span> : was > 0 ? <span className="xs-badge xs-sale">Sale</span> : badge ? <span className="xs-badge">{badge}</span> : null} />
        <div>
          {p.vendor && <p className="xs-muted text-xs font-semibold uppercase tracking-[0.25em]">{p.vendor}</p>}
          <h1 className="xs-h2 mt-2">{p.name}</h1>
          {p.product_type && <p className="xs-muted mt-1 text-sm">{p.product_type}</p>}
          <p className="mt-4 text-xl">
            {was > 0 && <span className="xs-muted mr-3 line-through">{naira(was)}</span>}
            <span className={`font-semibold ${was > 0 ? 'xs-sale-price' : ''}`}>{naira(price)}</span>
          </p>
          {was > 0 && <p className="xs-sale-price mt-1 text-xs font-bold uppercase tracking-wide">You save {naira(was - price)}</p>}
          <p className="xs-muted mt-2 text-sm">{soldOut ? 'Out of stock' : stock !== null && stock <= 5 ? `Only ${stock} left` : 'In stock'}</p>

          {hv && names.map((n) => (
            <div key={n} className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-widest">{n}: <span className="xs-muted font-normal normal-case tracking-normal">{chosen[n]}</span></p>
              <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={n}>
                {optionValues(vs, n).map((val) => {
                  const on = chosen[n] === val; const ok = offered(n, val);
                  return <button key={val} type="button" role="radio" aria-checked={on} onClick={() => pick(n, val)} className={`min-w-[2.75rem] border px-4 py-2 text-sm ${ok ? '' : 'line-through opacity-40'}`} style={{ borderColor: on ? 'var(--xs-text)' : 'var(--xs-border)', background: on ? 'var(--xs-text)' : 'transparent', color: on ? 'var(--xs-bg)' : 'inherit' }}>{val}</button>;
                })}
              </div>
            </div>
          ))}

          {canOrder && !soldOut && (
            <div ref={rowRef} className="mt-6 flex flex-wrap items-center gap-3">
              <div className="flex items-center border" style={{ borderColor: 'var(--xs-text)' }}>
                <button className="p-3" onClick={() => setQty((n) => Math.max(1, n - 1))} aria-label="Less"><Minus className="h-4 w-4" /></button>
                <span className="w-10 text-center text-sm font-semibold" aria-live="polite">{qty}</span>
                <button className="p-3" onClick={() => setQty((n) => Math.min(max, n + 1))} aria-label="More"><Plus className="h-4 w-4" /></button>
              </div>
              <button className="xs-btn flex-1" onClick={() => window.dispatchEvent(new CustomEvent('xenon:add', { detail: { id: v ? variantKey(p.id, v.id) : p.id, qty } }))}><ShoppingBag className="h-4 w-4" />{cfg.addLabel || 'Add to cart'}</button>
            </div>
          )}
          {!canOrder && <p className="mt-6 rounded bg-amber-50 px-4 py-3 text-sm text-amber-800">We are not taking orders right now. Please check back soon.</p>}

          {p.description && <div className="mt-8 border-t pt-6 text-sm leading-relaxed" style={{ borderColor: 'var(--xs-border)' }}><p className="whitespace-pre-line">{p.description}</p></div>}
          {collections.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">{collections.map((c) => <Link key={c.href} href={c.href} className="xs-pill text-[11px] font-semibold uppercase tracking-wider">{c.title}</Link>)}</div>
          )}
        </div>
      </div>
      {cfg.sticky && canOrder && !soldOut && (
        <>
          <div className={cfg.stickyOn === 'phone' ? 'h-20 md:hidden' : 'h-20'} aria-hidden="true" />
          <div role="region" aria-label="Buy this product" aria-hidden={!past}
            className={`fixed inset-x-0 bottom-0 z-40 border-t shadow-[0_-4px_16px_rgba(0,0,0,.08)] transition-transform duration-200 ${past ? 'translate-y-0' : 'translate-y-full'} ${cfg.stickyOn === 'phone' ? 'md:hidden' : ''}`}
            style={{ background: 'var(--xs-bg)', borderColor: 'var(--xs-border)', color: 'var(--xs-text)' }}>
            <div className="xs-wrap flex items-center gap-3 py-2.5">
              {cfg.stickyImage && galleryOf(p)[0] && /* eslint-disable-next-line @next/next/no-img-element */ <img src={galleryOf(p)[0]} alt="" className="hidden h-11 w-11 shrink-0 object-cover sm:block" />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{p.name}</p>
                <p className="text-sm">
                  {was > 0 && <span className="xs-muted mr-2 line-through">{naira(was)}</span>}
                  <span className={was > 0 ? 'xs-sale-price font-semibold' : 'font-semibold'}>{naira(price)}</span>
                </p>
              </div>
              {hv && (
                <select aria-label="Choose an option" value={v?.id ?? ''} tabIndex={past ? 0 : -1} onChange={(e) => { const x = vs.find((y) => y.id === e.target.value); if (x) { setChosen({ ...x.options }); setQty(1); } }} className="max-w-[40%] py-2 pl-2 pr-6 text-sm">
                  {vs.map((x) => <option key={x.id} value={x.id} disabled={!inStock(x)}>{x.title}{inStock(x) ? '' : ' (sold out)'}</option>)}
                </select>
              )}
              <button type="button" tabIndex={past ? 0 : -1} className="xs-btn shrink-0 !px-5" onClick={() => window.dispatchEvent(new CustomEvent('xenon:add', { detail: { id: v ? variantKey(p.id, v.id) : p.id, qty } }))}><ShoppingBag className="h-4 w-4" />{cfg.addLabel || 'Add to cart'}</button>
            </div>
          </div>
        </>
      )}
      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="xs-h2 mb-6">You may also like</h2>
          <Rail label="Related products">{related.map((r) => <StoreCard key={r.id} p={r} slug={slug} width="w-[62%] sm:w-[34%] md:w-[26%] lg:w-[21.5%]" />)}</Rail>
        </section>
      )}
    </div>
  );
}
