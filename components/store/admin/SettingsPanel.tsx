'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { CORNER_STYLES, SCHEME_LABELS, contrastRatio, readableOn, type FontRole, type HKey, type ThemeSettings } from '@/lib/store/theme';
import SeoPreview from './SeoPreview';
import { fillPattern } from '@/lib/store/seo';
import { BoolF, ColorF, FontF, Field, RangeF, Seg, inp } from './fields';

type Upd = (fn: (s: ThemeSettings) => void) => void;

function Group({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <div className="border-b border-slate-200">
      <button onClick={onToggle} className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-semibold text-slate-900">{title}<ChevronDown className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} /></button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}

const COLOR_LABELS: [keyof ThemeSettings['colors'], string][] = [
  ['background', 'Page background'], ['text', 'Text'], ['muted', 'Soft text'], ['primary', 'Buttons and highlights'], ['primaryText', 'Text on buttons'], ['accent', 'Links and accents'],
  ['card', 'Product card background'], ['border', 'Borders'], ['saleBg', 'Sale badge background'], ['saleText', 'Sale badge text'], ['soldBg', 'Badge background'], ['soldText', 'Badge text'],
  ['inputBg', 'Input background'], ['inputText', 'Input text'], ['inputBorder', 'Input border'], ['drawerBg', 'Cart drawer background'],
];
const TRI: [string, string][] = [['tight', 'Tight'], ['normal', 'Normal'], ['loose', 'Loose']];
const ROLES: [FontRole, string][] = [['body', 'Body'], ['subheading', 'Subheading'], ['heading', 'Heading'], ['accent', 'Accent']];
const HS: HKey[] = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];

export default function SettingsPanel({ s, upd, storeName = 'Your store' }: { s: ThemeSettings; upd: Upd; storeName?: string }) {
  const [open, setOpen] = useState<string>('Colors');
  const g = (t: string, children: React.ReactNode) => <Group title={t} open={open === t} onToggle={() => setOpen(open === t ? '' : t)}>{children}</Group>;
  return (
    <div>
      {g('Colors', <>
        {([['text', 'background', 'Text on page background'], ['primaryText', 'primary', 'Text on buttons']] as const).map(([fg, bg, label]) => {
          const r = contrastRatio(s.colors[fg], s.colors[bg]);
          if (r === null || r >= 4.5) return null;
          return (
            <div key={fg} className="mb-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
              {label} is hard to read (contrast {r.toFixed(1)}, aim for 4.5 or more).
              <button onClick={() => upd((d) => { d.colors[fg] = readableOn(d.colors[bg]); })} className="ml-2 rounded bg-amber-600 px-2 py-1 font-semibold text-white">Fix it</button>
            </div>
          );
        })}
        {COLOR_LABELS.map(([k, l]) => <ColorF key={k} label={l} value={s.colors[k]} onChange={(v) => upd((d) => { d.colors[k] = v; })} />)}
        <ColorF label="Secondary buttons and outlines" allowEmpty value={s.colors.secondary} onChange={(v) => upd((d) => { d.colors.secondary = v; })} />
      </>)}
      {g('Corner style', <>
        <p className="mb-3 text-xs text-slate-500">One tap sets the corners of buttons, input boxes, product cards, badges and pop-ups together. You can still fine-tune each one in its own group below.</p>
        <div className="grid grid-cols-2 gap-2">
          {CORNER_STYLES.map((c) => {
            const on = s.buttons.radius === c.r.btn && s.cards.radius === c.r.card && s.inputs.radius === c.r.input;
            return (
              <button key={c.id} onClick={() => upd((d) => { d.buttons.radius = c.r.btn; d.buttons.sRadius = c.r.sBtn; d.buttons.pill = c.r.pill; d.inputs.radius = c.r.input; d.cards.radius = c.r.card; d.popovers.radius = c.r.pop; d.badges.radius = c.r.badge; })}
                aria-pressed={on} className={`rounded-lg border p-3 text-left text-sm font-semibold ${on ? 'border-blue-600 bg-blue-50' : 'border-slate-300'}`}>
                <span className="mb-2 block h-6 w-full border-2 border-slate-700" style={{ borderRadius: Math.min(c.r.card, 12) }} />{c.label}
              </button>
            );
          })}
        </div>
      </>)}
      {g('Typography', <>
        {ROLES.map(([r, l]) => <FontF key={r} label={`${l} font`} value={s.fonts[r]} onChange={(v) => upd((d) => { d.fonts[r] = v; })} />)}
        <RangeF label="Paragraph size" min={12} max={20} unit="px" value={s.paragraph.size} onChange={(v) => upd((d) => { d.paragraph.size = v; })} />
        <Seg label="Paragraph line height" value={s.paragraph.lh} options={TRI as [typeof s.paragraph.lh, string][]} onChange={(v) => upd((d) => { d.paragraph.lh = v; })} />
        {HS.map((k) => (
          <details key={k} className="mb-2 rounded-lg border border-slate-200 p-3">
            <summary className="cursor-pointer text-sm font-semibold uppercase">{k}</summary>
            <div className="mt-3">
              <Field label="Font"><select className={inp} value={s.h[k].font} onChange={(e) => upd((d) => { d.h[k].font = e.target.value as FontRole; })}>{ROLES.map(([r, l]) => <option key={r} value={r}>{l}</option>)}</select></Field>
              <RangeF label="Size" min={10} max={80} unit="px" value={s.h[k].size} onChange={(v) => upd((d) => { d.h[k].size = v; })} />
              <Seg label="Line height" value={s.h[k].lh} options={TRI as [typeof s.h.h1.lh, string][]} onChange={(v) => upd((d) => { d.h[k].lh = v; })} />
              <Seg label="Letter spacing" value={s.h[k].ls} options={TRI as [typeof s.h.h1.ls, string][]} onChange={(v) => upd((d) => { d.h[k].ls = v; })} />
              <BoolF label="Capital letters" value={s.h[k].upper} onChange={(v) => upd((d) => { d.h[k].upper = v; })} />
            </div>
          </details>
        ))}
      </>)}
      {g('Color schemes', <>
        <p className="mb-3 text-xs text-slate-500">Three ready palettes. In any section, open Section style and pick a Color scheme to re-color that whole section, for example a dark band between two light ones.</p>
        {s.schemes.map((sc, i) => (
          <details key={i} className="mb-2 rounded-lg border border-slate-200 p-3">
            <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold"><span className="inline-block h-4 w-8 rounded border border-slate-300" style={{ background: sc.background }} /> {SCHEME_LABELS[i]}</summary>
            <div className="mt-3">
              <ColorF label="Background" value={sc.background} onChange={(v) => upd((d) => { d.schemes[i].background = v; })} />
              <ColorF label="Text" value={sc.text} onChange={(v) => upd((d) => { d.schemes[i].text = v; })} />
              <ColorF label="Buttons" value={sc.primary} onChange={(v) => upd((d) => { d.schemes[i].primary = v; })} />
              <ColorF label="Text on buttons" value={sc.primaryText} onChange={(v) => upd((d) => { d.schemes[i].primaryText = v; })} />
              <ColorF label="Borders" value={sc.border} onChange={(v) => upd((d) => { d.schemes[i].border = v; })} />
            </div>
          </details>
        ))}</>)}
      {g('Layout', <>
        <Seg label="Page width" value={s.page.width} options={[['narrow', 'Narrow'], ['normal', 'Normal'], ['wide', 'Wide']]} onChange={(v) => upd((d) => { d.page.width = v; })} />
        <RangeF label="Exact content width (0 = use the choice above)" min={0} max={1920} unit="px" value={s.page.px} onChange={(v) => upd((d) => { d.page.px = v > 0 && v < 640 ? 640 : v; })} />
        <Seg label="Space between sections" value={s.page.spacing} options={[['compact', 'Compact'], ['normal', 'Normal'], ['spacious', 'Spacious']]} onChange={(v) => upd((d) => { d.page.spacing = v; })} /></>)}
      {g('Cart', <>
        <Seg label="When a customer opens the cart" value={s.cart.type} options={[['drawer', 'Slide-out drawer'], ['page', 'Cart page']]} onChange={(v) => upd((d) => { d.cart.type = v; })} />
        <p className="text-xs text-slate-500">Drawer: the cart slides in over the page. Cart page: the cart button goes to your cart page, and adding a product shows a short "added to your cart" note with a View cart link. The editor always uses the drawer, so you can test the cart there.</p></>)}
      {g('Animations', <>
        <Seg label="Product card hover" value={s.anim.hover} options={[['none', 'None'], ['lift', 'Lift'], ['scale', 'Scale'], ['zoom', 'Zoom']]} onChange={(v) => upd((d) => { d.anim.hover = v; })} />
        <BoolF label="Cart button bounces when you add an item" value={s.anim.cartBump} onChange={(v) => upd((d) => { d.anim.cartBump = v; })} /></>)}
      {g('Badges', <>
        <Seg label="Position on product" value={s.badges.position} options={[['tl', 'Top left'], ['tr', 'Top right'], ['bl', 'Bottom left']]} onChange={(v) => upd((d) => { d.badges.position = v; })} />
        <RangeF label="Corner radius" min={0} max={100} value={s.badges.radius} onChange={(v) => upd((d) => { d.badges.radius = v; })} />
        <BoolF label="Capital letters" value={s.badges.upper} onChange={(v) => upd((d) => { d.badges.upper = v; })} /></>)}
      {g('Buttons', <>
        <p className="mb-2 text-xs font-bold uppercase text-slate-500">Primary</p>
        <RangeF label="Corner radius" min={0} max={60} unit="px" value={s.buttons.radius} onChange={(v) => upd((d) => { d.buttons.radius = v; })} />
        <RangeF label="Border thickness" min={0} max={6} unit="px" value={s.buttons.border} onChange={(v) => upd((d) => { d.buttons.border = v; })} />
        <BoolF label="Capital letters" value={s.buttons.upper} onChange={(v) => upd((d) => { d.buttons.upper = v; })} />
        <Seg label="Button font" value={s.buttons.font} options={[['body', 'Body'], ['accent', 'Accent']]} onChange={(v) => upd((d) => { d.buttons.font = v; })} />
        <p className="mb-2 mt-4 text-xs font-bold uppercase text-slate-500">Secondary</p>
        <RangeF label="Corner radius" min={0} max={60} unit="px" value={s.buttons.sRadius} onChange={(v) => upd((d) => { d.buttons.sRadius = v; })} />
        <RangeF label="Border thickness" min={1} max={6} unit="px" value={s.buttons.sBorder} onChange={(v) => upd((d) => { d.buttons.sBorder = v; })} />
        <p className="mb-2 mt-4 text-xs font-bold uppercase text-slate-500">Pills</p>
        <RangeF label="Corner radius" min={0} max={60} unit="px" value={s.buttons.pill} onChange={(v) => upd((d) => { d.buttons.pill = v; })} /></>)}
      {g('Icons', <Seg label="Icon stroke" value={s.icons.stroke} options={[['thin', 'Thin'], ['default', 'Default'], ['heavy', 'Heavy']]} onChange={(v) => upd((d) => { d.icons.stroke = v; })} />)}
      {g('Input fields', <>
        <RangeF label="Corner radius" min={0} max={30} unit="px" value={s.inputs.radius} onChange={(v) => upd((d) => { d.inputs.radius = v; })} />
        <RangeF label="Border thickness" min={0} max={4} unit="px" value={s.inputs.border} onChange={(v) => upd((d) => { d.inputs.border = v; })} /></>)}
      {g('Popovers and drawers', <>
        <RangeF label="Corner radius" min={0} max={40} unit="px" value={s.popovers.radius} onChange={(v) => upd((d) => { d.popovers.radius = v; })} />
        <RangeF label="Border thickness" min={0} max={4} unit="px" value={s.popovers.border} onChange={(v) => upd((d) => { d.popovers.border = v; })} />
        <BoolF label="Drop shadow" value={s.popovers.shadow} onChange={(v) => upd((d) => { d.popovers.shadow = v; })} /></>)}
      {g('Product cards', <>
        <Seg label="Card design" value={s.cards.border === 'none' && s.cards.bg === 'transparent' && s.cards.shadow === 'none' ? 'open' : s.cards.border === 'solid' && s.cards.bg === '' ? 'boxed' : 'custom'} options={[['open', 'Open (image, then text)'], ['boxed', 'Enclosed box'], ['custom', 'Custom']]} onChange={(v) => upd((d) => { if (v === 'open') { d.cards.border = 'none'; d.cards.bg = 'transparent'; d.cards.shadow = 'none'; d.cards.radius = 0; d.cards.imageRadius = -1; d.cards.padding = -1; } else if (v === 'boxed') { d.cards.border = 'solid'; d.cards.bg = ''; d.cards.shadow = 'none'; d.cards.radius = 12; d.cards.imageRadius = -1; d.cards.padding = 12; } })} />
        <p className="mb-2 text-xs text-slate-500">Open puts the picture first and the name and price straight on the page, with no box. Enclosed wraps everything in a bordered card. Both can be fine-tuned below.</p>
        <p className="mb-1 mt-3 text-xs font-bold uppercase text-slate-500">Show on cards</p>
        <BoolF label="Product name" value={s.cards.show.name} onChange={(v) => upd((d) => { d.cards.show.name = v; })} />
        <BoolF label="Line under the name (product type)" value={s.cards.show.sub} onChange={(v) => upd((d) => { d.cards.show.sub = v; })} />
        <BoolF label="Price" value={s.cards.show.price} onChange={(v) => upd((d) => { d.cards.show.price = v; })} />
        <BoolF label="Old price and savings" value={s.cards.show.compare} onChange={(v) => upd((d) => { d.cards.show.compare = v; })} />
        <BoolF label="Sale and stock badges" value={s.cards.show.badges} onChange={(v) => upd((d) => { d.cards.show.badges = v; })} />
        <BoolF label="Colour swatches (from a variant option called Color)" value={s.cards.show.swatches} onChange={(v) => upd((d) => { d.cards.show.swatches = v; })} />
        <BoolF label="Quick view button (opens a pop-up with options and Add to cart)" value={s.cards.quickView} onChange={(v) => upd((d) => { d.cards.quickView = v; })} />
        <RangeF label="Card corner radius (0 = sharp)" min={0} max={40} unit="px" value={s.cards.radius} onChange={(v) => upd((d) => { d.cards.radius = v; })} />
        <Seg label="Card border" value={s.cards.border} options={[['solid', 'Show'], ['none', 'Hide']]} onChange={(v) => upd((d) => { d.cards.border = v; })} />
        <Seg label="Space between cards" value={s.cards.gap < 0 ? 'def' : 'own'} options={[['def', 'Default'], ['own', 'Custom']]} onChange={(v) => upd((d) => { d.cards.gap = v === 'def' ? -1 : 16; })} />
        {s.cards.gap >= 0 && <RangeF label="Gap between cards" min={0} max={48} unit="px" value={s.cards.gap} onChange={(v) => upd((d) => { d.cards.gap = v; })} />}
        <Seg label="Padding inside cards" value={s.cards.padding < 0 ? 'def' : 'own'} options={[['def', 'Default'], ['own', 'Custom']]} onChange={(v) => upd((d) => { d.cards.padding = v === 'def' ? -1 : 12; })} />
        {s.cards.padding >= 0 && <RangeF label="Card padding" min={0} max={32} unit="px" value={s.cards.padding} onChange={(v) => upd((d) => { d.cards.padding = v; })} />}
        <Seg label="Card shadow" value={s.cards.shadow} options={[['none', 'None'], ['subtle', 'Subtle'], ['medium', 'Medium']]} onChange={(v) => upd((d) => { d.cards.shadow = v; })} />
        <Seg label="Card background" value={s.cards.bg === 'transparent' ? 'none' : s.cards.bg === '' ? 'theme' : 'own'} options={[['none', 'None'], ['theme', 'Card colour'], ['own', 'Custom']]} onChange={(v) => upd((d) => { d.cards.bg = v === 'none' ? 'transparent' : v === 'theme' ? '' : '#ffffff'; })} />
        {s.cards.bg !== 'transparent' && s.cards.bg !== '' && <ColorF label="Background colour" value={s.cards.bg} onChange={(v) => upd((d) => { d.cards.bg = v || '#ffffff'; })} />}
        <Seg label="Image shape" value={s.cards.ratio} options={[['auto', 'Per section'], ['1:1', 'Square 1:1'], ['3:4', 'Portrait 3:4'], ['4:5', 'Portrait 4:5'], ['4:3', 'Landscape 4:3']]} onChange={(v) => upd((d) => { d.cards.ratio = v; })} />
        <Seg label="Image corners" value={s.cards.imageRadius < 0 ? 'match' : 'own'} options={[['match', 'Match card'], ['own', 'Own radius']]} onChange={(v) => upd((d) => { d.cards.imageRadius = v === 'match' ? -1 : Math.max(0, s.cards.radius); })} />
        {s.cards.imageRadius >= 0 && <RangeF label="Image corner radius" min={0} max={40} unit="px" value={s.cards.imageRadius} onChange={(v) => upd((d) => { d.cards.imageRadius = v; })} />}
        <RangeF label="Products per row (computer)" min={2} max={6} value={s.cards.columns} onChange={(v) => upd((d) => { d.cards.columns = v; })} />
        <RangeF label="Products per row (phone)" min={1} max={3} value={s.cards.mobileColumns} onChange={(v) => upd((d) => { d.cards.mobileColumns = v; })} /></>)}
      {g('Add to cart button', <>
        <Seg label="Placement" value={s.cards.atc.placement} options={[['inside', 'Inside card'], ['below', 'Below card'], ['overlay', 'Over image'], ['hover', 'On hover'], ['hidden', 'Hidden']]} onChange={(v) => upd((d) => { d.cards.atc.placement = v; })} />
        {s.cards.atc.placement === 'hover' && <p className="mb-2 text-xs text-slate-500">On computers the button appears when a customer points at the card. On phones and tablets it is always shown, because they cannot hover.</p>}
        {s.cards.atc.placement !== 'hidden' && <>
          <Field label="Button text (empty = Add to cart)"><input className={inp} maxLength={24} value={s.cards.atc.text} onChange={(e) => upd((d) => { d.cards.atc.text = e.target.value.slice(0, 24); })} placeholder="Add to cart" /></Field>
          <Seg label="Width" value={s.cards.atc.width} options={[['full', 'Full width'], ['auto', 'Fit text']]} onChange={(v) => upd((d) => { d.cards.atc.width = v; })} />
          {s.cards.atc.width === 'auto' && <Seg label="Alignment" value={s.cards.atc.align} options={[['left', 'Left'], ['center', 'Center'], ['right', 'Right']]} onChange={(v) => upd((d) => { d.cards.atc.align = v; })} />}
          <RangeF label="Height" min={28} max={72} unit="px" value={s.cards.atc.height} onChange={(v) => upd((d) => { d.cards.atc.height = v; })} />
          <RangeF label={s.cards.atc.placement === 'overlay' || s.cards.atc.placement === 'hover' ? 'Distance from the image edges' : 'Space above the button'} min={0} max={40} unit="px" value={s.cards.atc.space} onChange={(v) => upd((d) => { d.cards.atc.space = v; })} />
          <BoolF label="Show the cart icon" value={s.cards.atc.icon} onChange={(v) => upd((d) => { d.cards.atc.icon = v; })} />
          <Seg label="Button colours" value={s.cards.atc.style} options={[['outline', 'Outline'], ['solid', 'Solid'], ['custom', 'Custom']]} onChange={(v) => upd((d) => { d.cards.atc.style = v; })} />
          {s.cards.atc.style === 'custom' && <>
            <ColorF label="Button background (empty = see-through)" allowEmpty value={s.cards.atc.bg} onChange={(v) => upd((d) => { d.cards.atc.bg = v; })} />
            <ColorF label="Button text colour" allowEmpty value={s.cards.atc.color} onChange={(v) => upd((d) => { d.cards.atc.color = v; })} />
            <ColorF label="Border colour (empty = text colour)" allowEmpty value={s.cards.atc.borderColor} onChange={(v) => upd((d) => { d.cards.atc.borderColor = v; })} />
            <RangeF label="Border thickness" min={0} max={4} unit="px" value={s.cards.atc.border} onChange={(v) => upd((d) => { d.cards.atc.border = v; })} />
            <RangeF label="Corner radius" min={0} max={40} unit="px" value={s.cards.atc.radius} onChange={(v) => upd((d) => { d.cards.atc.radius = v; })} /></>}
        </>}</>)}
      {g('Prices', <BoolF label="Show currency code (NGN) with prices" value={s.prices.code} onChange={(v) => upd((d) => { d.prices.code = v; })} />)}
      {g('Search engines (SEO)', <>
        <p className="mb-3 text-xs text-slate-500">How your product and collection pages are titled on Google. Words in curly brackets are filled in for each page: {'{title}'}, {'{store}'}, and for products {'{price}'}, {'{type}'}, {'{vendor}'}. A product with its own search title or description (in the product editor) uses that instead. Your home page SEO is in Preferences, and each info page has its own in Pages.</p>
        <p className="mb-1 text-xs font-bold uppercase text-slate-500">Product pages</p>
        <Field label="Title pattern"><input className={inp} value={s.seo.productTitle} onChange={(e) => upd((d) => { d.seo.productTitle = e.target.value.slice(0, 120); })} /></Field>
        <Field label="Description pattern (empty = the product description)"><input className={inp} value={s.seo.productDesc} onChange={(e) => upd((d) => { d.seo.productDesc = e.target.value.slice(0, 240); })} placeholder="Buy {title} for {price} from {store}." /></Field>
        <SeoPreview title={fillPattern(s.seo.productTitle || '{title} - {store}', { title: 'Sample product', store: storeName, price: '₦15,000' })} description={s.seo.productDesc ? fillPattern(s.seo.productDesc, { title: 'Sample product', store: storeName, price: '₦15,000' }) : 'The product description is used here when the description pattern is empty.'} url="yourstore.com/b/shop/products/sample-product" />
        <p className="mb-1 mt-4 text-xs font-bold uppercase text-slate-500">Collection pages</p>
        <Field label="Title pattern"><input className={inp} value={s.seo.collectionTitle} onChange={(e) => upd((d) => { d.seo.collectionTitle = e.target.value.slice(0, 120); })} /></Field>
        <Field label="Description pattern"><input className={inp} value={s.seo.collectionDesc} onChange={(e) => upd((d) => { d.seo.collectionDesc = e.target.value.slice(0, 240); })} /></Field>
        <SeoPreview title={fillPattern(s.seo.collectionTitle || '{title} - {store}', { title: 'Sample collection', store: storeName })} description={fillPattern(s.seo.collectionDesc || 'Shop {title} at {store}.', { title: 'Sample collection', store: storeName })} url="yourstore.com/b/shop/collections/sample" />
        <p className="text-xs text-slate-500">Also added automatically: price and availability data for Google product listings, a sharing picture and text for WhatsApp, and a sitemap at /b/your-store/sitemap.xml that you can submit in Google Search Console.</p>
      </>)}
      {g('Page not found (404)', <>
        <p className="mb-3 text-xs text-slate-500">What customers see when a link is wrong, or a product or page was removed. It appears inside your header and footer. To see it live after saving, open your store address followed by any wrong word, like /b/your-store/oops.</p>
        <Field label="Heading"><input className={inp} value={s.notFound.heading} onChange={(e) => upd((d) => { d.notFound.heading = e.target.value.slice(0, 80); })} /></Field>
        <Field label="Message"><textarea rows={3} className={inp} value={s.notFound.text} onChange={(e) => upd((d) => { d.notFound.text = e.target.value.slice(0, 300); })} /></Field>
        <Field label="Button text (empty = no button)"><input className={inp} value={s.notFound.button} onChange={(e) => upd((d) => { d.notFound.button = e.target.value.slice(0, 40); })} /></Field>
        <Field label="Button goes to" hint="Leave empty for your home page. Or use {store}/collections/all for all products."><input className={inp} value={s.notFound.link} onChange={(e) => upd((d) => { d.notFound.link = e.target.value.slice(0, 300); })} placeholder="{store}/collections/all" /></Field>
        <BoolF label="Show a few collections to browse" value={s.notFound.showCollections} onChange={(v) => upd((d) => { d.notFound.showCollections = v; })} />
        <div className="mt-3 rounded-lg border border-slate-200 p-4 text-center" style={{ background: s.colors.background, color: s.colors.text }}>
          <p className="text-[10px] font-semibold uppercase tracking-[0.3em] opacity-60">404</p>
          <p className="mt-1 text-lg font-bold">{s.notFound.heading || 'Page not found'}</p>
          {s.notFound.text && <p className="mt-1 text-xs opacity-70">{s.notFound.text}</p>}
          {s.notFound.button && <span className="mt-3 inline-block px-4 py-2 text-xs font-semibold" style={{ background: s.colors.primary, color: s.colors.primaryText }}>{s.notFound.button}</span>}
        </div>
      </>)}
      {g('Custom CSS', <Field label="Advanced styling" hint="Only for people who know CSS. Write plain rules such as .xs-card { box-shadow: none }. Imports and scripts are removed for safety.">
        <textarea rows={8} className={`${inp} font-mono text-xs`} value={s.css} onChange={(e) => upd((d) => { d.css = e.target.value; })} placeholder=".xs-btn { letter-spacing: 1px; }" /></Field>)}
    </div>
  );
}
