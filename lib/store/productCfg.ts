// Product page settings, kept on the locked "Product details" section.
export type ProductCfg = { sticky: boolean; stickyOn: 'all' | 'phone'; stickyImage: boolean; addLabel: string };

export function readProductCfg(s: Record<string, unknown> | undefined | null): ProductCfg {
  const r = s ?? {};
  return {
    sticky: r.sticky === true,
    stickyOn: r.stickyOn === 'phone' ? 'phone' : 'all',
    stickyImage: r.stickyImage !== false,
    addLabel: typeof r.addLabel === 'string' ? r.addLabel.trim().slice(0, 30) : '',
  };
}
