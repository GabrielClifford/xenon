'use client';

import { useEffect, useState } from 'react';
import type { SiteProduct } from '@/components/SiteProducts';
import { optionNames, optionValues } from '@/lib/store/variants';

// small colour dots under a product, built from a variant option called "Color" or "Colour".
// Only values the browser understands as a colour (black, navy, #c0392b ...) are drawn; the theme setting "Colour swatches" shows or hides them.
export default function Swatches({ p }: { p: SiteProduct }) {
  const [dots, setDots] = useState<string[]>([]);
  useEffect(() => {
    const vs = p.variants ?? [];
    const name = optionNames(vs).find((n) => /^colou?rs?$/i.test(n.trim()));
    if (!name) { setDots([]); return; }
    setDots(optionValues(vs, name).filter((v) => typeof CSS !== 'undefined' && CSS.supports('color', v)));
  }, [p]);
  if (dots.length === 0) return null;
  return (
    <div className="xs-sw mt-2 flex items-center gap-1.5" aria-label="Colours">
      {dots.slice(0, 5).map((c) => <span key={c} title={c} className="h-3.5 w-3.5 rounded-full border" style={{ background: c, borderColor: 'var(--xs-border)' }} />)}
      {dots.length > 5 && <span className="xs-muted text-[11px]">+{dots.length - 5}</span>}
    </div>
  );
}
