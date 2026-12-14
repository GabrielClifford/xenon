// Online Store themes: settings shape, ready-made templates, safe reading, and the CSS they produce.
// Everything coming from the database goes through readTheme(), so a bad value can never break (or inject into) the store.

export const FONTS = [
  'Inter', 'Poppins', 'Montserrat', 'DM Sans', 'Nunito', 'Raleway', 'Roboto', 'Space Grotesk',
  'Oswald', 'Playfair Display', 'Lora', 'Merriweather',
] as const;

export type Tri = 'tight' | 'normal' | 'loose';
export type FontRole = 'body' | 'subheading' | 'heading' | 'accent';
export type Preset = { font: FontRole; size: number; lh: Tri; ls: Tri; upper: boolean };
export type HKey = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

export type Scheme = { background: string; text: string; primary: string; primaryText: string; border: string };
export const SCHEME_LABELS = ['Scheme 1', 'Scheme 2', 'Scheme 3'] as const;

export type SeoSettings = { collectionTitle: string; collectionDesc: string; productTitle: string; productDesc: string };
export const DEFAULT_SEO: SeoSettings = {
  collectionTitle: '{title} - {store}',
  collectionDesc: 'Shop {title} at {store}.',
  productTitle: '{title} - {store}',
  productDesc: '',
};

// the Add to cart button on product cards (one setting set, used by every card in the store)
export interface AtcSettings {
  placement: 'inside' | 'below' | 'overlay' | 'hover' | 'hidden';
  width: 'full' | 'auto'; height: number; text: string; icon: boolean; align: 'left' | 'center' | 'right'; space: number;
  style: 'outline' | 'solid' | 'custom'; bg: string; color: string; borderColor: string; border: number; radius: number;
}
export const DEFAULT_ATC: AtcSettings = { placement: 'inside', width: 'full', height: 36, text: '', icon: true, align: 'center', space: 12, style: 'outline', bg: '', color: '', borderColor: '', border: 1, radius: 8 };

export type ThemeSettings = {
  colors: {
    text: string; background: string; card: string; border: string; muted: string;
    primary: string; primaryText: string; accent: string; secondary: string; // secondary: '' = same as text
    saleBg: string; saleText: string; soldBg: string; soldText: string;
    inputBg: string; inputText: string; inputBorder: string; drawerBg: string;
  };
  fonts: Record<FontRole, string>;
  paragraph: { size: number; lh: Tri };
  h: Record<HKey, Preset>;
  page: { width: 'narrow' | 'normal' | 'wide'; spacing: 'compact' | 'normal' | 'spacious'; px: number }; // px: exact content width, 0 = use the width choice
  // three named color schemes; any section can use one (Section style > Color scheme)
  schemes: Scheme[];
  cart: { type: 'drawer' | 'page' };
  anim: { hover: 'none' | 'lift' | 'scale' | 'zoom'; cartBump: boolean };
  badges: { position: 'tl' | 'tr' | 'bl'; radius: number; upper: boolean };
  buttons: { radius: number; border: number; upper: boolean; font: 'body' | 'accent'; sRadius: number; sBorder: number; pill: number };
  icons: { stroke: 'thin' | 'default' | 'heavy' };
  inputs: { radius: number; border: number };
  popovers: { radius: number; border: number; shadow: boolean };
  prices: { code: boolean };
  cards: { show: { name: boolean; sub: boolean; price: boolean; compare: boolean; badges: boolean; swatches: boolean }; atc: AtcSettings; gap: number; padding: number; quickView: boolean; radius: number; border: 'none' | 'solid'; columns: number; mobileColumns: number; imageRadius: number; ratio: 'auto' | '1:1' | '3:4' | '4:5' | '4:3'; shadow: 'none' | 'subtle' | 'medium'; bg: string };
  templates: TemplateDef[]; // saved layouts for the info pages and the product pages
  notFound: { heading: string; text: string; button: string; link: string; showCollections: boolean }; // the page shown for a wrong address
  seo: SeoSettings; // how product and collection pages are titled in search results
  css: string;
};

export type SectionType =
  | 'announcement' | 'header' | 'hero' | 'products' | 'richtext' | 'imagetext'
  | 'trust' | 'testimonials' | 'faq' | 'contact' | 'marquee' | 'floatchat' | 'countdown' | 'footer'
  | 'multicolumn' | 'featured' | 'video' | 'slideshow' | 'custom' | 'main' | 'ticker' | 'collection' | 'collectiontabs' | 'collectionlist' | 'infotiles' | 'people' | 'gallery' | 'newsletter';

// Where a section lives. header and footer are groups shared by every page; the others are page templates.
export type PageId = 'header' | 'home' | 'collection' | 'product' | 'cart' | 'page' | 'footer';
export const PAGE_ORDER: PageId[] = ['header', 'home', 'collection', 'product', 'cart', 'page', 'footer'];
export const TEMPLATE_PAGES: { id: PageId; label: string }[] = [
  { id: 'home', label: 'Home page' }, { id: 'collection', label: 'Collection page' }, { id: 'product', label: 'Product page' }, { id: 'cart', label: 'Cart page' }, { id: 'page', label: 'Info pages' },
];
// tpl: the custom layout (template) a section belongs to, for example a saved "Landing page" layout of the info pages. No tpl = the default layout.
export type Section = { id: string; type: SectionType; page: PageId; visible: boolean; s: Record<string, unknown>; tpl?: string; lib?: string };
export type TemplateBase = 'page' | 'product';
export const TEMPLATE_BASES: TemplateBase[] = ['page', 'product'];
export type TemplateDef = { id: string; name: string; base: TemplateBase };
export const MAX_TEMPLATES = 12;
export function cleanTemplates(raw: unknown): TemplateDef[] {
  const out: TemplateDef[] = [];
  if (!Array.isArray(raw)) return out;
  for (const t of raw) {
    if (!t || typeof t !== 'object') continue;
    const o = t as Record<string, unknown>;
    const id = typeof o.id === 'string' && /^[a-z0-9-]{1,24}$/.test(o.id) ? o.id : '';
    const name = typeof o.name === 'string' ? o.name.trim().slice(0, 40) : '';
    if (!id || !name || (o.base !== 'page' && o.base !== 'product') || out.some((x) => x.id === id)) continue;
    out.push({ id, name, base: o.base });
    if (out.length >= MAX_TEMPLATES) break;
  }
  return out;
}
export type ThemeData = { settings: ThemeSettings; sections: Section[] };

export const FIXED_TOP: SectionType[] = ['announcement', 'header'];
export const FIXED_BOTTOM: SectionType[] = ['footer'];
export const ADDABLE: SectionType[] = ['hero', 'ticker', 'collection', 'collectiontabs', 'collectionlist', 'infotiles', 'people', 'gallery', 'newsletter', 'countdown', 'slideshow', 'multicolumn', 'featured', 'video', 'custom', 'richtext', 'imagetext', 'trust', 'testimonials', 'marquee', 'faq', 'contact', 'floatchat', 'products'];
export const SINGLE: SectionType[] = ['announcement', 'header', 'footer', 'products', 'floatchat', 'ticker', 'main'];
// what the owner may add to each group (the page body accepts everything in ADDABLE)
export const GROUP_ADDABLE: Record<'header' | 'footer', SectionType[]> = {
  header: ['ticker', 'countdown', 'marquee', 'richtext', 'custom'],
  footer: ['newsletter', 'trust', 'marquee', 'gallery', 'richtext', 'custom', 'floatchat'],
};
export const SECTION_HINTS: Partial<Record<SectionType, string>> = {
  hero: 'Big banner with a picture, text, button and optional countdown', ticker: 'Thin strip of messages that rotate with arrows', collection: 'Products of one collection in a row, with a Shop now button',
  collectiontabs: 'Tabs that switch between collections (Find your deal)', collectionlist: 'Picture tiles that open your collections', infotiles: 'Heading with icon tiles',
  people: 'Photos of people who wear your products', gallery: 'Photo strip, like Instagram', newsletter: 'Email sign-up box', countdown: 'Sale countdown with a button', marquee: 'Scrolling line of text',
  multicolumn: 'A row of 2 to 4 columns, each with a picture, heading, text and link', featured: 'One product shown big, with its photo, price and Add to cart', video: 'A YouTube, Vimeo or video file that plays when tapped', slideshow: 'Banner that moves through several slides, each with a picture, text and button', custom: 'Your own mix of headings, text, buttons and images, in any order', richtext: 'Heading and text', imagetext: 'Picture next to text', trust: 'Icons with short promises (delivery, secure payment...)', testimonials: 'Customer reviews', faq: 'Questions and answers',
  contact: 'Chat with us box', floatchat: 'WhatsApp or Tawk chat button', products: 'All products in a grid',
};
export const sectionLabel = (s: { type: SectionType; page: PageId }) =>
  s.type === 'main' ? (s.page === 'collection' ? 'Collection products' : s.page === 'product' ? 'Product details' : s.page === 'cart' ? 'Cart items' : 'Page content') : SECTION_LABELS[s.type];
export const SECTION_LABELS: Record<SectionType, string> = {
  main: 'Main content',
  announcement: 'Announcement bar', header: 'Header', hero: 'Hero banner', products: 'Products',
  multicolumn: 'Multi-column', featured: 'Featured product', video: 'Video', slideshow: 'Slideshow', custom: 'Custom blocks', richtext: 'Rich text', imagetext: 'Image with text', trust: 'Trust badges', testimonials: 'Customer reviews',
  faq: 'FAQ', contact: 'Contact / WhatsApp', marquee: 'Scrolling text strip', floatchat: 'Chat buttons (WhatsApp / Live chat)', countdown: 'Sale countdown', footer: 'Footer',
  ticker: 'Rotating announcements', collection: 'Collection carousel', collectiontabs: 'Collection tabs (Find your deal)', collectionlist: 'Collection tiles', infotiles: 'Heading with icon tiles', people: 'People carousel (ambassadors)', gallery: 'Photo strip (Instagram style)', newsletter: 'Newsletter sign-up',
};
// icons trust badges can use (rendered with lucide in the storefront)
export const TRUST_ICONS = ['truck', 'shield', 'phone', 'card', 'gift', 'clock', 'heart', 'star', 'sparkles', 'leaf', 'ruler', 'refresh', 'award', 'package', 'layers', 'sun'] as const;

// ---------- defaults ----------
const t = (size: number, lh: Tri, font: FontRole, ls: Tri = 'normal', upper = false): Preset => ({ font, size, lh, ls, upper });

export const defaultSettings: ThemeSettings = {
  colors: {
    text: '#0f172a', background: '#ffffff', card: '#ffffff', border: '#e2e8f0', muted: '#64748b',
    primary: '#0f172a', primaryText: '#ffffff', accent: '#2563eb', secondary: '',
    saleBg: '#fee2e2', saleText: '#991b1b', soldBg: '#eef1ea', soldText: '#0f172a',
    inputBg: '#ffffff', inputText: '#0f172a', inputBorder: '#cbd5e1', drawerBg: '#ffffff',
  },
  fonts: { body: 'Inter', subheading: 'Inter', heading: 'Inter', accent: 'Inter' },
  paragraph: { size: 15, lh: 'loose' },
  h: {
    h1: t(52, 'tight', 'heading'), h2: t(40, 'tight', 'heading'), h3: t(30, 'normal', 'heading'),
    h4: t(22, 'tight', 'heading'), h5: t(14, 'loose', 'subheading'), h6: t(12, 'loose', 'subheading'),
  },
  page: { width: 'normal', spacing: 'normal', px: 0 },
  schemes: [
    { background: '#ffffff', text: '#111111', primary: '#111111', primaryText: '#ffffff', border: '#ededed' },
    { background: '#f5f5f2', text: '#111111', primary: '#111111', primaryText: '#ffffff', border: '#e1e1dc' },
    { background: '#111111', text: '#ffffff', primary: '#ffffff', primaryText: '#111111', border: '#333333' },
  ],
  cart: { type: 'drawer' },
  anim: { hover: 'lift', cartBump: true },
  badges: { position: 'tl', radius: 100, upper: false },
  buttons: { radius: 12, border: 0, upper: false, font: 'body', sRadius: 12, sBorder: 1, pill: 40 },
  icons: { stroke: 'default' },
  inputs: { radius: 8, border: 1 },
  popovers: { radius: 16, border: 1, shadow: true },
  prices: { code: false },
  cards: { show: { name: true, sub: true, price: true, compare: true, badges: true, swatches: false }, atc: DEFAULT_ATC, gap: -1, padding: -1, quickView: true, radius: 0, border: 'none', columns: 4, mobileColumns: 2, imageRadius: -1, ratio: 'auto', shadow: 'none', bg: 'transparent' },
  templates: [],
  notFound: { heading: 'Page not found', text: 'The page you are looking for does not exist or may have moved.', button: 'Continue shopping', link: '', showCollections: true },
  seo: { ...DEFAULT_SEO },
  css: '',
};

export const defaultSectionSettings: Record<SectionType, Record<string, unknown>> = {
  // the collection page's own settings live here (see collectionCfg.ts); other pages' main section ignores them
  main: { search: true, sort: true, count: true, banner: false, layout: 'top', fAvail: true, fSale: true, fPrice: true, fOptions: true, fVendor: true, fType: true, perRow: '4', perRowPhone: '2', pageSize: '24', paging: 'more', sticky: false, stickyOn: 'all', stickyImage: true, addLabel: '' },
  announcement: { text: 'Free delivery on orders over ₦50,000', link: '', bg: '', color: '', ends: '' },
  header: { logoText: '', logoImage: '', links: [{ label: 'Shop', href: '#products' }], showSearch: true, showCart: true, showAccount: true, showMenu: false, sticky: true, center: false, wide: false, navBelow: false },
  hero: { image: '', heading: 'Browse our latest products', sub: 'Quality you can trust, delivered to your door.', button: 'Shop all', link: '{store}/collections/all', height: 'medium', overlay: 35, align: 'center', valign: 'center', eyebrow: '', outline: false, textColor: '#ffffff', bg: '', ends: '', endsLabel: 'Ends in' },
  products: { heading: 'Products', showTrack: true, layout: 'grid', portrait: false },
  multicolumn: { heading: '', perRow: '3', phone: 'row', phoneCols: '2', textOn: 'below', tight: false, shape: 'portrait', align: 'center', button: '', cols: [] },
  featured: { product: '', heading: '', button: 'Add to cart', showDesc: true, imageRight: false },
  video: { heading: '', url: '', title: '', ratio: '16:9', poster: '', narrow: false },
  slideshow: { height: 'medium', autoplay: true, seconds: 5, arrows: true, dots: true, align: 'center', overlay: 35, textColor: '#ffffff', bg: '', outline: false, slides: [] },
  custom: { align: 'center', columns: '1', phoneCols: '1', blocks: [] },
  richtext: { heading: 'About our store', text: 'Tell customers who you are and why they can trust you.', align: 'center', button: '', link: '' },
  imagetext: { image: '', heading: 'Our story', text: 'Share what makes your products special.', button: '', link: '', imageSide: 'left' },
  trust: { items: [
    { icon: 'truck', title: 'Fast delivery', text: 'Same-day delivery in your area' },
    { icon: 'shield', title: 'Pay safely', text: 'Pay on delivery or by transfer' },
    { icon: 'phone', title: 'We reply fast', text: 'Chat with us on WhatsApp' },
  ] },
  testimonials: { heading: 'What customers say', subtitle: '', style: 'cards', items: [
    { name: 'Amaka O.', rating: '5', text: 'Fast delivery and exactly as described. Will order again.' },
    { name: 'Tunde B.', rating: '5', text: 'Great service, the seller replied within minutes.' },
  ] },
  faq: { heading: 'Questions we get a lot', items: [
    { q: 'How long does delivery take?', a: 'Orders in your city arrive the same or next day. Other states take 2 to 5 days.' },
    { q: 'Can I pay on delivery?', a: 'Yes, pay on delivery is available for most orders.' },
  ] },
  marquee: { items: [{ text: 'Free delivery' }, { text: 'Pay on delivery' }, { text: 'Genuine products' }], speed: 30, bg: '', color: '' },
  countdown: { heading: 'Sale ends in', ends: '', endedText: 'This sale has ended', button: 'Shop the sale', link: '#products', bg: '', color: '' },
  floatchat: { whatsapp: '', message: 'Hi, I have a question.', showWhatsapp: true, tawkProperty: '', tawkWidget: '' },
  contact: { heading: 'Need help ordering?', text: 'Chat with us and we will help you place your order.', whatsapp: '', phone: '', button: 'Chat on WhatsApp' },
  ticker: { items: [], seconds: 5, bg: '', color: '' },
  collection: { collection: '', heading: '', button: 'Shop now', limit: 8, portrait: true },
  collectiontabs: { heading: 'Find your deal', tabs: [], limit: 8, button: 'Shop now', portrait: true },
  collectionlist: { heading: '', items: [], columns: 4 },
  infotiles: { heading: '', text: '', items: [] },
  people: { heading: 'Worn by icons', subtitle: '', items: [] },
  gallery: { heading: '', handle: '', link: '', items: [] },
  newsletter: { heading: 'Join the community', text: 'Be the first to hear about new drops and offers.', button: 'Subscribe', success: 'Thank you for subscribing!', bg: '', color: '' },
  footer: { layout: 'classic', aboutHeading: 'About', shopHeading: 'Shop', supportHeading: 'Customer support', newsletter: false, newsHeading: 'Join the community', newsText: 'Be the first to hear about new drops and offers.', text: '', showPolicies: true, showPages: true, showStorefronts: true, instagram: '', facebook: '', tiktok: '', x: '', youtube: '', whatsapp: '', phone: '', payments: '', showSupport: false, bg: '', color: '' },
};

let counter = 0;
export function newId(prefix = 's') {
  counter += 1;
  return `${prefix}${Date.now().toString(36)}${counter}${Math.random().toString(36).slice(2, 5)}`;
}
export function defaultPage(type: SectionType): PageId {
  return type === 'announcement' || type === 'header' ? 'header' : type === 'footer' ? 'footer' : 'home';
}
export function newSection(type: SectionType, s: Record<string, unknown> = {}, page?: PageId): Section {
  return { id: newId(), type, page: page ?? defaultPage(type), visible: true, s: { ...JSON.parse(JSON.stringify(defaultSectionSettings[type])), ...s } };
}

// ---------- templates (ready-made starting points) ----------
function deepMerge<T>(base: T, over: unknown): T {
  if (Array.isArray(base) || typeof base !== 'object' || base === null) return (over === undefined ? base : (over as T));
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  const o = (over ?? {}) as Record<string, unknown>;
  for (const k of Object.keys(o)) out[k] = k in (base as object) ? deepMerge((base as Record<string, unknown>)[k], o[k]) : o[k];
  return out as T;
}
const mk = (over: Record<string, unknown>): ThemeSettings => deepMerge(defaultSettings, over);

export const BASE_BLURB = 'Starts empty: header and footer only. You add every section yourself with Add section.';

const BASE_SETTINGS: ThemeSettings = mk({
    colors: { text: '#111111', background: '#ffffff', card: '#ffffff', border: '#ededed', muted: '#6b6b6b', primary: '#111111', primaryText: '#ffffff', accent: '#111111', saleBg: '#991b1b', saleText: '#ffffff', soldBg: '#111111', soldText: '#ffffff', inputBg: '#ffffff', inputText: '#111111', inputBorder: '#d4d4d4', drawerBg: '#ffffff' },
    fonts: { body: 'Inter', subheading: 'Montserrat', heading: 'Montserrat', accent: 'Montserrat' },
    h: { h1: t(60, 'tight', 'heading', 'tight', true), h2: t(26, 'tight', 'heading', 'loose', true), h4: t(20, 'tight', 'heading', 'loose', true), h5: t(12, 'loose', 'subheading', 'loose', true) },
    page: { width: 'wide' },
    buttons: { radius: 0, sRadius: 0, upper: true, border: 1 },
    cards: { quickView: true, radius: 0, border: 'none', columns: 4, mobileColumns: 2 },
    badges: { radius: 0, upper: true }, inputs: { radius: 0 }, popovers: { radius: 0 }, anim: { hover: 'zoom' },
});

// every theme starts with just what a store needs to work; the owner adds everything else
export function freshTheme(_template?: string): ThemeData {
  return {
    settings: JSON.parse(JSON.stringify(BASE_SETTINGS)),
    sections: [
      newSection('announcement', { text: '' }),
      newSection('header', { center: true, wide: true, showMenu: true, sticky: true, links: [] }),
      newSection('footer', { layout: 'classic', showSupport: true, payments: '' }),
    ],
  };
}

// ---------- reading from the database ----------
// how readable one colour is on another (1 to 21; 4.5 or more is comfortable for text)
export function contrastRatio(a: string, b: string): number | null {
  const lum = (h: string) => {
    const m = /^#([0-9a-f]{6})/i.exec(h.trim()); if (!m) return null;
    const v = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  const x = lum(a), y = lum(b); if (x === null || y === null) return null;
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export const readableOn = (bg: string) => ((contrastRatio('#000000', bg) ?? 0) >= (contrastRatio('#ffffff', bg) ?? 0) ? '#000000' : '#ffffff');

// one-click corner styles: set every radius together
export const CORNER_STYLES: { id: string; label: string; r: { btn: number; sBtn: number; pill: number; input: number; card: number; pop: number; badge: number } }[] = [
  { id: 'square', label: 'Square', r: { btn: 0, sBtn: 0, pill: 0, input: 0, card: 0, pop: 0, badge: 0 } },
  { id: 'soft', label: 'Soft', r: { btn: 6, sBtn: 6, pill: 6, input: 6, card: 8, pop: 12, badge: 4 } },
  { id: 'rounded', label: 'Rounded', r: { btn: 14, sBtn: 14, pill: 14, input: 12, card: 16, pop: 20, badge: 12 } },
  { id: 'pill', label: 'Pill', r: { btn: 60, sBtn: 60, pill: 60, input: 30, card: 24, pop: 28, badge: 100 } },
];

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const cleanAtc = (raw: unknown, legacyQuickAdd?: unknown): AtcSettings => {
  const a = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_ATC;
  return {
    placement: oneOf(a.placement, ['inside', 'below', 'overlay', 'hover', 'hidden'] as const, legacyQuickAdd === 'hover' ? 'hover' : d.placement),
    width: oneOf(a.width, ['full', 'auto'] as const, d.width), height: Math.round(num(a.height, 28, 72, d.height)),
    text: str(a.text, d.text, 24).replace(/[^\p{L}\p{N} !?.,'&+\-]/gu, '').trim(), icon: bool(a.icon, d.icon),
    align: oneOf(a.align, ['left', 'center', 'right'] as const, d.align), space: Math.round(num(a.space, 0, 40, d.space)),
    style: oneOf(a.style, ['outline', 'solid', 'custom'] as const, d.style), bg: safeColor(a.bg, ''), color: safeColor(a.color, ''), borderColor: safeColor(a.borderColor, ''),
    border: Math.round(num(a.border, 0, 4, d.border)), radius: Math.round(num(a.radius, 0, 40, d.radius)),
  };
};
export const safeColor = (v: unknown, fallback = ''): string => (typeof v === 'string' && (HEX.test(v.trim()) || v.trim() === 'transparent') ? v.trim() : fallback);
const num = (v: unknown, min: number, max: number, d: number) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : d;
};
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const font = (v: unknown, d: string) => ((FONTS as readonly string[]).includes(v as string) ? (v as string) : d);
const str = (v: unknown, d = '', max = 2000) => (typeof v === 'string' ? v.slice(0, max) : d);

export function safeUrl(v: unknown): string {
  if (typeof v !== 'string') return '';
  const s = v.trim();
  return /^https:\/\//i.test(s) || /^\/[^/]/.test(s) ? s.slice(0, 1000) : '';
}
// a link a visitor may click: https, mailto, tel, an in-page anchor, or a path inside this store ({store} = /b/slug)
export function safeHref(v: unknown, slug = ''): string {
  if (typeof v !== 'string') return '';
  const s = v.trim().replace(/^\{store\}/, `/b/${slug}`);
  if (/^(https?:\/\/|mailto:|tel:|\/[^/]|#)/i.test(s) || s === '/') return s.slice(0, 1000);
  return '';
}

function readSettings(raw: unknown): ThemeSettings {
  const d = defaultSettings;
  const r = (deepMerge(d, raw && typeof raw === 'object' ? raw : {}) as unknown) as ThemeSettings;
  const rawCards = ((raw && typeof raw === 'object' ? (raw as Record<string, unknown>).cards : undefined) ?? {}) as Record<string, unknown>; // read before merging, so an old store's "show on hover" choice carries over
  const c = r.colors;
  const colors = {} as ThemeSettings['colors'];
  for (const k of Object.keys(d.colors) as (keyof ThemeSettings['colors'])[]) colors[k] = safeColor(c?.[k], d.colors[k]);
  const fonts = {} as ThemeSettings['fonts'];
  for (const k of Object.keys(d.fonts) as FontRole[]) fonts[k] = font(r.fonts?.[k], d.fonts[k]);
  const h = {} as ThemeSettings['h'];
  for (const k of Object.keys(d.h) as HKey[]) {
    const p = r.h?.[k] ?? d.h[k];
    h[k] = { font: oneOf(p.font, ['body', 'subheading', 'heading', 'accent'] as const, d.h[k].font), size: num(p.size, 10, 96, d.h[k].size), lh: oneOf(p.lh, ['tight', 'normal', 'loose'] as const, d.h[k].lh), ls: oneOf(p.ls, ['tight', 'normal', 'loose'] as const, d.h[k].ls), upper: bool(p.upper, d.h[k].upper) };
  }
  return {
    colors, fonts, h,
    paragraph: { size: num(r.paragraph?.size, 10, 20, d.paragraph.size), lh: oneOf(r.paragraph?.lh, ['tight', 'normal', 'loose'] as const, d.paragraph.lh) },
    page: { width: oneOf(r.page?.width, ['narrow', 'normal', 'wide'] as const, d.page.width), spacing: oneOf(r.page?.spacing, ['compact', 'normal', 'spacious'] as const, d.page.spacing), px: (() => { const n = Number(r.page?.px); return Number.isFinite(n) && n >= 640 ? Math.min(1920, Math.round(n)) : 0; })() },
    schemes: d.schemes.map((ds, i) => {
      const sc = (Array.isArray(r.schemes) ? r.schemes[i] : undefined) as Partial<Scheme> | undefined;
      return { background: safeColor(sc?.background, ds.background), text: safeColor(sc?.text, ds.text), primary: safeColor(sc?.primary, ds.primary), primaryText: safeColor(sc?.primaryText, ds.primaryText), border: safeColor(sc?.border, ds.border) };
    }),
    cart: { type: oneOf(r.cart?.type, ['drawer', 'page'] as const, d.cart.type) },
    anim: { hover: oneOf(r.anim?.hover, ['none', 'lift', 'scale', 'zoom'] as const, d.anim.hover), cartBump: bool(r.anim?.cartBump, d.anim.cartBump) },
    badges: { position: oneOf(r.badges?.position, ['tl', 'tr', 'bl'] as const, d.badges.position), radius: num(r.badges?.radius, 0, 100, d.badges.radius), upper: bool(r.badges?.upper, d.badges.upper) },
    buttons: { radius: num(r.buttons?.radius, 0, 60, d.buttons.radius), border: num(r.buttons?.border, 0, 6, d.buttons.border), upper: bool(r.buttons?.upper, d.buttons.upper), font: oneOf(r.buttons?.font, ['body', 'accent'] as const, d.buttons.font), sRadius: num(r.buttons?.sRadius, 0, 60, d.buttons.sRadius), sBorder: num(r.buttons?.sBorder, 0, 6, d.buttons.sBorder), pill: num(r.buttons?.pill, 0, 60, d.buttons.pill) },
    icons: { stroke: oneOf(r.icons?.stroke, ['thin', 'default', 'heavy'] as const, d.icons.stroke) },
    inputs: { radius: num(r.inputs?.radius, 0, 30, d.inputs.radius), border: num(r.inputs?.border, 0, 4, d.inputs.border) },
    popovers: { radius: num(r.popovers?.radius, 0, 40, d.popovers.radius), border: num(r.popovers?.border, 0, 4, d.popovers.border), shadow: bool(r.popovers?.shadow, d.popovers.shadow) },
    prices: { code: bool(r.prices?.code, d.prices.code) },
    cards: { show: { name: bool(rawCards?.show && (rawCards.show as Record<string, unknown>).name, d.cards.show.name), sub: bool(rawCards?.show && (rawCards.show as Record<string, unknown>).sub, d.cards.show.sub), price: bool(rawCards?.show && (rawCards.show as Record<string, unknown>).price, d.cards.show.price), compare: bool(rawCards?.show && (rawCards.show as Record<string, unknown>).compare, d.cards.show.compare), badges: bool(rawCards?.show && (rawCards.show as Record<string, unknown>).badges, d.cards.show.badges), swatches: bool(rawCards?.show && (rawCards.show as Record<string, unknown>).swatches, d.cards.show.swatches) }, atc: cleanAtc(rawCards?.atc, rawCards?.quickAdd), gap: num(r.cards?.gap, -1, 48, d.cards.gap), padding: num(r.cards?.padding, -1, 32, d.cards.padding), quickView: typeof r.cards?.quickView === 'boolean' ? r.cards.quickView : d.cards.quickView, radius: num(r.cards?.radius, 0, 40, d.cards.radius), border: oneOf(r.cards?.border, ['none', 'solid'] as const, d.cards.border), columns: Math.round(num(r.cards?.columns, 2, 6, d.cards.columns)), mobileColumns: Math.round(num(r.cards?.mobileColumns, 1, 3, d.cards.mobileColumns)), imageRadius: num(r.cards?.imageRadius, -1, 40, d.cards.imageRadius), ratio: oneOf(r.cards?.ratio, ['auto', '1:1', '3:4', '4:5', '4:3'] as const, d.cards.ratio), shadow: oneOf(r.cards?.shadow, ['none', 'subtle', 'medium'] as const, d.cards.shadow), bg: r.cards?.bg === '' ? '' : safeColor(r.cards?.bg, d.cards.bg) },
    templates: cleanTemplates(r.templates),
    notFound: { heading: str(r.notFound?.heading, d.notFound.heading, 80), text: str(r.notFound?.text, d.notFound.text, 300), button: str(r.notFound?.button, d.notFound.button, 40), link: typeof r.notFound?.link === 'string' ? r.notFound.link.trim().slice(0, 300) : d.notFound.link, showCollections: typeof r.notFound?.showCollections === 'boolean' ? r.notFound.showCollections : d.notFound.showCollections },
    seo: { collectionTitle: str(r.seo?.collectionTitle, DEFAULT_SEO.collectionTitle, 120), collectionDesc: str(r.seo?.collectionDesc, DEFAULT_SEO.collectionDesc, 240), productTitle: str(r.seo?.productTitle, DEFAULT_SEO.productTitle, 120), productDesc: str(r.seo?.productDesc, DEFAULT_SEO.productDesc, 240) },
    css: sanitizeCss(str(r.css, '', 8000)),
  };
}

const GROUP_PAGES: PageId[] = ['header', 'home', 'collection', 'product', 'cart', 'page', 'footer'];

// header menu items: a link, a dropdown or a mega menu with its sub-links as text
function cleanLinks(v: unknown, fallback: unknown): Record<string, string>[] {
  if (!Array.isArray(v)) return Array.isArray(fallback) ? (fallback as Record<string, string>[]) : [];
  const str = (x: unknown, n: number) => (typeof x === 'string' ? x.slice(0, n) : '');
  return v.slice(0, 10).filter((x) => x && typeof x === 'object').map((x) => {
    const o = x as Record<string, unknown>;
    const out: Record<string, string> = { label: str(o.label, 60), href: str(o.href, 300), type: oneOf(o.type, ['link', 'dropdown', 'mega'] as const, 'link') };
    if (typeof o.sub === 'string' && o.sub) out.sub = o.sub.slice(0, 6000);
    for (const k of ['promoImg', 'promoTitle', 'promoHref']) if (typeof o[k] === 'string' && o[k]) out[k] = str(o[k], 500);
    if (o._hide === '1') out._hide = '1';
    return out;
  });
}

// mixed blocks inside a Custom blocks section: only known block types, text values only
export const BLOCK_TYPES = ['heading', 'text', 'button', 'image', 'divider', 'spacer'] as const;
export const MAX_BLOCKS = 20;
function cleanBlocks(v: unknown): Record<string, string>[] {
  if (!Array.isArray(v)) return [];
  const out: Record<string, string>[] = [];
  for (const b of v.slice(0, MAX_BLOCKS)) {
    if (!b || typeof b !== 'object' || !(BLOCK_TYPES as readonly string[]).includes((b as Record<string, unknown>).type as string)) continue;
    const o: Record<string, string> = {};
    for (const [k, val] of Object.entries(b as Record<string, unknown>)) if (/^[a-z_]{1,20}$/i.test(k) && typeof val === 'string') o[k] = val.slice(0, 3000);
    out.push(o);
  }
  return out;
}

function readSections(raw: unknown, templates: TemplateDef[] = []): Section[] {
  const tplBase = new Map(templates.map((t) => [t.id, t.base] as const));
  const types = Object.keys(defaultSectionSettings) as SectionType[];
  const list: Section[] = [];
  const seen = new Set<string>();
  if (Array.isArray(raw)) {
    for (const x of raw as Record<string, unknown>[]) {
      if (!x || typeof x !== 'object' || !types.includes(x.type as SectionType)) continue;
      const type = x.type as SectionType;
      let page: PageId = GROUP_PAGES.includes(x.page as PageId) ? (x.page as PageId) : defaultPage(type);
      if (type === 'announcement' || type === 'header') page = 'header';
      else if (type === 'footer') page = 'footer';
      else if (type === 'main' && !['collection', 'product', 'cart', 'page'].includes(page)) continue;
      // a section can belong to a saved layout of its own kind of page (info pages or product pages); anywhere else the mark is ignored
      const tpl = typeof x.tpl === 'string' && tplBase.get(x.tpl) === page && type !== 'announcement' && type !== 'header' && type !== 'footer' ? x.tpl : undefined;
      if (SINGLE.includes(type) && list.some((s) => s.type === type && (type !== 'main' || (s.page === page && s.tpl === tpl)))) continue;
      let id = typeof x.id === 'string' && /^[a-z0-9]{1,40}$/i.test(x.id) ? x.id : newId();
      if (seen.has(id)) id = newId();
      seen.add(id);
      const base = defaultSectionSettings[type];
      const given = x.s && typeof x.s === 'object' ? (x.s as Record<string, unknown>) : {};
      const s: Record<string, unknown> = {};
      for (const k of Object.keys(base)) {
        const bv = base[k];
        const gv = given[k];
        if (type === 'custom' && k === 'blocks') s[k] = cleanBlocks(gv);
        else if (type === 'header' && k === 'links') s[k] = cleanLinks(gv, bv);
        else if (Array.isArray(bv)) s[k] = Array.isArray(gv) ? gv.slice(0, 12) : bv;
        else if (typeof bv === 'boolean') s[k] = typeof gv === 'boolean' ? gv : bv;
        else if (typeof bv === 'number') s[k] = num(gv, 0, 100, bv);
        else s[k] = typeof gv === 'string' ? gv.slice(0, 3000) : bv;
      }
      // section style settings shared by every section (Shopify's section padding, colors and width)
      for (const k of ['_pt', '_pb']) s[k] = given[k] === '' || given[k] == null ? '' : String(Math.round(num(given[k], 0, 200, 0)));
      s._bg = safeColor(given._bg, ''); s._color = safeColor(given._color, '');
      s._width = oneOf(given._width, ['', 'narrow', 'full'] as const, '');
      s._scheme = oneOf(given._scheme, ['', '1', '2', '3'] as const, '');
      s._hm = given._hm === true; s._hd = given._hd === true;
      // phone-only overrides
      for (const k of ['_mpt', '_mpb']) s[k] = given[k] === '' || given[k] == null ? '' : String(Math.round(num(given[k], 0, 200, 0)));
      s._mfs = oneOf(given._mfs, ['', 'small', 'large'] as const, '');
      s._malign = oneOf(given._malign, ['', 'left', 'center', 'right'] as const, '');
      for (const k of ['_from', '_until']) s[k] = typeof given[k] === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(given[k] as string) && !Number.isNaN(Date.parse(`${given[k]}:00+01:00`)) ? given[k] : ''; // section schedule, see schedule.ts
      // lib: the saved section (My sections) this one is linked to, so it can be updated together with the others
      const lib = typeof x.lib === 'string' && /^[0-9a-f-]{36}$/i.test(x.lib) ? x.lib : undefined;
      list.push({ id, type, page, visible: type === 'main' ? true : x.visible !== false, s, ...(tpl ? { tpl } : {}), ...(lib ? { lib } : {}) });
    }
  }
  // the parts every store needs always exist
  if (!list.some((s) => s.type === 'announcement')) list.unshift(newSection('announcement'));
  if (!list.some((s) => s.type === 'header')) list.splice(1, 0, newSection('header'));
  if (!list.some((s) => s.type === 'footer')) list.push(newSection('footer'));
  for (const pg of ['collection', 'product', 'cart', 'page'] as PageId[]) {
    if (!list.some((s) => s.type === 'main' && s.page === pg && !s.tpl)) list.push(newSection('main', {}, pg));
  }
  // every saved layout has its own locked page-content part
  for (const t of templates) {
    if (!list.some((s) => s.type === 'main' && s.page === t.base && s.tpl === t.id)) list.push({ ...newSection('main', {}, t.base), tpl: t.id });
  }
  // one list, always in the same order: header group, each page (default layout first, then each saved layout), footer group
  const layouts = ['', ...templates.map((t) => t.id)];
  return PAGE_ORDER.flatMap((pg) => layouts.flatMap((id) => list.filter((s) => s.page === pg && (s.tpl ?? '') === id)));
}

export function readTheme(row: { settings?: unknown; sections?: unknown; template?: string } | null | undefined): ThemeData {
  if (!row) return freshTheme('blank');
  const sectionsRaw = Array.isArray(row.sections) && row.sections.length > 0 ? row.sections : freshTheme(row.template ?? 'blank').sections;
  const settings = readSettings(row.settings);
  return { settings, sections: readSections(sectionsRaw, settings.templates) };
}

// ---------- CSS ----------
export function sanitizeCss(css: string): string {
  return css
    .replace(/</g, '')
    .replace(/@import[^;]*;?/gi, '')
    .replace(/expression\s*\(/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/behaviou?r\s*:/gi, '')
    .replace(/-moz-binding\s*:/gi, '')
    .replace(/url\s*\(\s*(['"]?)\s*(?!https:|\/|data:image\/)[^)]*\)/gi, 'none')
    .slice(0, 8000);
}

const LH: Record<Tri, number> = { tight: 1.15, normal: 1.4, loose: 1.7 };
const LS: Record<Tri, string> = { tight: '-0.02em', normal: '0', loose: '0.06em' };
const WIDTH = { narrow: '960px', normal: '1152px', wide: '1360px' };
const SPACING = { compact: '2rem', normal: '3rem', spacious: '4.5rem' };
const STROKE = { thin: 1.4, default: 2, heavy: 2.6 };
export const strokeWidth = (s: ThemeSettings) => STROKE[s.icons.stroke];

export function fontsHref(s: ThemeSettings): string {
  const names = Array.from(new Set(Object.values(s.fonts)));
  const fam = names.map((n) => `family=${n.replace(/ /g, '+')}:wght@400;500;600;700`).join('&');
  return `https://fonts.googleapis.com/css2?${fam}&display=swap`;
}

const fam = (n: string) => `'${n}', system-ui, sans-serif`;

function atcCss(s: ThemeSettings): string[] {
  const a = s.cards.atc, ov = a.placement === 'overlay' || a.placement === 'hover';
  const jc = a.align === 'left' ? 'flex-start' : a.align === 'right' ? 'flex-end' : 'center';
  const look = a.style === 'solid' ? `background:var(--xs-primary)!important;color:var(--xs-primary-text)!important;border:${s.buttons.border}px solid var(--xs-primary)!important;border-radius:${s.buttons.radius}px!important`
    : a.style === 'custom' ? `background:${a.bg || 'transparent'}!important;color:${a.color || 'var(--xs-text)'}!important;border:${a.border}px solid ${a.borderColor || 'currentColor'}!important;border-radius:${a.radius}px!important`
    : `background:${ov ? 'var(--xs-bg)' : 'transparent'}!important;color:var(--xs-secondary,var(--xs-text))!important;border:${Math.max(1, s.buttons.sBorder)}px solid var(--xs-secondary,var(--xs-text))!important;border-radius:${s.buttons.sRadius}px!important`;
  const on = { inside: '.xs-atcw-in', below: '.xs-atcw-bl', overlay: '.xs-atcw-ov', hover: '.xs-atcw-ov', hidden: '' }[a.placement];
  const label = a.text ? `.xs-store .xs-atc-add .xs-atc-t{font-size:0}.xs-store .xs-atc-add .xs-atc-t::after{content:"${a.text.replace(/["\\]/g, '')}";font-size:12px}` : '';
  return [
    `.xs-store .xs-atcw{display:none!important}`,
    on ? `.xs-store ${on}{display:flex!important;justify-content:${jc}}` : '',
    ov ? `.xs-store .xs-atcw-ov{position:absolute;left:${a.space}px;right:${a.space}px;bottom:${a.space}px;z-index:3;pointer-events:none}.xs-store .xs-atcw-ov>*{pointer-events:auto}.xs-store .xs-qv{bottom:auto!important;top:10px!important}` : `.xs-store .xs-atcw{margin-top:${a.space}px}`,
    a.placement === 'hover' ? `@media(hover:hover){.xs-store .xs-atcw-ov{opacity:0;transition:opacity .2s}.xs-store .xs-cw:hover .xs-atcw-ov,.xs-store .xs-card:hover .xs-atcw-ov,.xs-store .xs-atcw-ov:focus-within{opacity:1}}` : '',
    `.xs-store .xs-atc{display:inline-flex;align-items:center;justify-content:center;gap:6px;width:${a.width === 'full' ? '100%' : 'auto'};height:${a.height}px;padding:0 18px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.08em;text-decoration:none;cursor:pointer;white-space:nowrap;${look}}`,
    `.xs-store .xs-atc:disabled{opacity:.4;cursor:not-allowed}`,
    a.icon ? `.xs-store .xs-atc svg{width:16px;height:16px;flex:none;stroke-width:2.5!important}` : `.xs-store .xs-atc svg{display:none}`,
    label,
    s.cards.gap >= 0 ? `.xs-store .xs-grid,.xs-store .xs-hscroll,.xs-store .xs-rows,.xs-store .xs-cgap{gap:${s.cards.gap}px!important}` : '',
    s.cards.padding >= 0 ? `.xs-store .xs-body{padding:${s.cards.padding}px!important}` : '',
  ].filter(Boolean);
}

export function themeCss(s: ThemeSettings): string {
  const c = s.colors;
  const role = (r: FontRole) => fam(s.fonts[r]);
  const heads = (Object.keys(s.h) as HKey[]).map((k) => {
    const p = s.h[k];
    const mobile = Math.max(14, Math.round(p.size * (p.size > 30 ? 0.6 : 0.85)));
    return `.xs-store .xs-${k}{font-family:${role(p.font)};font-size:calc(clamp(${mobile}px,${(p.size / 14).toFixed(2)}vw + ${Math.round(mobile * 0.55)}px,${p.size}px) * var(--xs-fs,1));line-height:${LH[p.lh]};letter-spacing:${LS[p.ls]};${p.upper ? 'text-transform:uppercase;' : ''}font-weight:600;margin:0}`;
  });
  const shadow = s.popovers.shadow ? '0 20px 50px rgba(0,0,0,.25)' : 'none';
  const hover =
    s.anim.hover === 'lift' ? '.xs-store .xs-card:hover{transform:translateY(-4px);box-shadow:0 10px 24px rgba(0,0,0,.12)}'
    : s.anim.hover === 'scale' ? '.xs-store .xs-card:hover{transform:scale(1.03)}'
    : s.anim.hover === 'zoom' ? '.xs-store .xs-card:hover .xs-media img{transform:scale(1.08)}' : '';
  const badgePos = s.badges.position === 'tr' ? 'top:8px;right:8px;left:auto;bottom:auto' : s.badges.position === 'bl' ? 'bottom:8px;left:8px;top:auto;right:auto' : 'top:8px;left:8px;bottom:auto;right:auto';

  const rules = [
    `.xs-store{--xs-text:${c.text};--xs-bg:${c.background};--xs-card:${c.card};--xs-border:${c.border};--xs-muted:${c.muted};--xs-primary:${c.primary};--xs-primary-text:${c.primaryText};--xs-accent:${c.accent};${c.secondary ? `--xs-secondary:${c.secondary};` : ''}--xs-width:${s.page.px > 0 ? s.page.px + 'px' : WIDTH[s.page.width]};--xs-sec-y:${SPACING[s.page.spacing]};--xs-cols-m:${s.cards.mobileColumns};--xs-cols-d:${s.cards.columns};`
      + `font-family:${role('body')};font-size:${s.paragraph.size}px;line-height:${LH[s.paragraph.lh]};color:var(--xs-text);background:var(--xs-bg);min-height:100vh}`,
    `.xs-store *{box-sizing:border-box}`,
    `.xs-store .xs-wrap{max-width:var(--xs-width);margin:0 auto;padding-left:20px;padding-right:20px}`,
    `.xs-store .xs-sub{font-family:${role('subheading')}}`,
    `.xs-store .xs-accent{font-family:${role('accent')}}`,
    ...heads,
    `.xs-store a{color:inherit}`,
    `.xs-store .xs-muted{color:var(--xs-muted)}`,
    // buttons
    `.xs-store .xs-btn,.xs-store .xs-btn-primary{background:var(--xs-primary)!important;color:var(--xs-primary-text)!important;border:${s.buttons.border}px solid var(--xs-primary)!important;border-radius:${s.buttons.radius}px!important;${s.buttons.upper ? 'text-transform:uppercase;letter-spacing:.06em;' : ''}font-family:${s.buttons.font === 'accent' ? role('accent') : role('body')};display:inline-flex;align-items:center;justify-content:center;gap:8px;font-weight:600;cursor:pointer;text-decoration:none;transition:opacity .15s}`,
    `.xs-store .xs-btn{padding:12px 26px}`,
    `.xs-store .xs-btn:hover,.xs-store .xs-btn-primary:hover{opacity:.88}`,
    `.xs-store .xs-btn-outline{background:transparent!important;color:inherit!important;border:1px solid currentColor!important;border-radius:${s.buttons.radius}px!important;padding:14px 30px;display:inline-flex;align-items:center;gap:12px;font-weight:700;text-transform:uppercase;letter-spacing:.2em;font-size:12px;text-decoration:none;transition:background .2s,color .2s}`,
    `.xs-store .xs-btn-outline:hover{background:var(--xs-bg)!important;color:var(--xs-text)!important}`,
    `.xs-store .xs-btn-secondary{background:transparent!important;color:var(--xs-secondary,var(--xs-text))!important;border:${Math.max(1, s.buttons.sBorder)}px solid var(--xs-secondary,var(--xs-text))!important;border-radius:${s.buttons.sRadius}px!important;padding:12px 26px;display:inline-flex;align-items:center;gap:8px;font-weight:600;text-decoration:none;cursor:pointer}`,
    `.xs-store .xs-pill{border:1px solid var(--xs-border);border-radius:${s.buttons.pill}px;padding:4px 12px;font-size:12px}`,
    // existing shopping UI (SiteProducts) picks these up
    `.xs-store .xs-section{background:transparent!important;padding-top:48px!important;padding-bottom:48px!important}`,
    `.xs-store .xs-section>div{max-width:var(--xs-width)!important}`,
    `.xs-store .xs-section h2{font-family:${role('heading')};font-size:${s.h.h2.size > 34 ? 34 : s.h.h2.size}px;color:var(--xs-text)!important}`,
    `.xs-store .xs-section h3{color:var(--xs-muted)!important}`,
    `.xs-store .xs-grid{grid-template-columns:repeat(var(--xs-cols-m),minmax(0,1fr))!important}`,
    `@media(min-width:768px){.xs-store .xs-grid{grid-template-columns:repeat(${Math.min(3, s.cards.columns)},minmax(0,1fr))!important}}`,
    `@media(min-width:1024px){.xs-store .xs-grid{grid-template-columns:repeat(var(--xs-cols-d),minmax(0,1fr))!important}}`,
    `.xs-store .xs-card{background:${s.cards.bg || 'var(--xs-card)'}!important;box-shadow:${s.cards.shadow === 'subtle' ? '0 1px 3px rgba(0,0,0,.10)' : s.cards.shadow === 'medium' ? '0 6px 18px rgba(0,0,0,.14)' : 'none'};border:${s.cards.border === 'solid' ? '1px solid var(--xs-border)' : '1px solid transparent'}!important;border-radius:${s.cards.radius}px!important;overflow:hidden;transition:transform .2s,box-shadow .2s;color:var(--xs-text)}`,
    `.xs-store .xs-card p{color:inherit!important}`,
    `.xs-store .xs-card .text-slate-500,.xs-store .xs-card .text-slate-400{color:var(--xs-muted)!important}`,
    `.xs-store .xs-media{background:var(--xs-border)!important;overflow:hidden}`,
    s.cards.imageRadius >= 0 ? `.xs-store .xs-card .xs-media{border-radius:${s.cards.imageRadius}px!important}` : '',
    s.cards.ratio !== 'auto' ? `.xs-store .xs-card .xs-media[class*="aspect-"],.xs-store .xs-card .xs-media>[class*="aspect-"]{aspect-ratio:${s.cards.ratio.replace(':', '/')}!important}` : '',
    `.xs-store .xs-media img{transition:transform .35s}`,
    hover,
    `.xs-store .xs-badge{position:absolute!important;${badgePos};border-radius:${s.badges.radius}px!important;background:${c.soldBg}!important;color:${c.soldText}!important;${s.badges.upper ? 'text-transform:uppercase;letter-spacing:.05em;' : ''}font-size:11px!important;padding:4px 10px!important}`,
    ...atcCss(s),
    ...(['name', 'sub', 'price', 'compare', 'badges'] as const).filter((k) => !s.cards.show[k]).map((k) => `.xs-store .${k === 'badges' ? 'xs-badge' : 'xs-c-' + k}${k === 'compare' ? ',.xs-store .xs-c-save' : ''}{display:none!important}`),
    s.cards.show.swatches ? '' : `.xs-store .xs-sw{display:none!important}`,
    s.cards.quickView
      ? `.xs-store .xs-qv{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);display:inline-flex;align-items:center;gap:6px;padding:7px 14px;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap;background:var(--xs-bg);color:var(--xs-text);border:1px solid var(--xs-border);border-radius:${s.buttons.radius}px;z-index:2;cursor:pointer}@media(hover:hover){.xs-store .xs-qv{opacity:0;transition:opacity .2s}.xs-store .xs-card:hover .xs-qv,.xs-store .xs-qv:focus-visible{opacity:1}}`
      : `.xs-store .xs-qv{display:none}`,
    `.xs-store .xs-price{color:var(--xs-text)!important}`,
    `.xs-store .xs-badge.xs-sale{background:${c.saleBg}!important;color:${c.saleText}!important}`,
    `.xs-store .xs-sale-price{color:${c.saleBg}!important}`,
    `.xs-store .xs-pname{text-transform:uppercase;letter-spacing:.04em;font-size:13px;font-weight:600}`,
    `.xs-store .xs-secnarrow .xs-wrap{max-width:48rem}.xs-store .xs-secfull .xs-wrap{max-width:none}`,
    `@media(max-width:767px){.xs-store .xs-mpt{padding-top:var(--xs-mpt)!important}.xs-store .xs-mpb{padding-bottom:var(--xs-mpb)!important}.xs-store .xs-mfs-s{--xs-fs:.85;font-size:calc(${s.paragraph.size}px*.85)}.xs-store .xs-mfs-l{--xs-fs:1.2;font-size:calc(${s.paragraph.size}px*1.2)}.xs-store .xs-ma-left,.xs-store .xs-ma-left *{text-align:left!important}.xs-store .xs-ma-center,.xs-store .xs-ma-center *{text-align:center!important}.xs-store .xs-ma-right,.xs-store .xs-ma-right *{text-align:right!important}}`,
    `@media(max-width:767px){.xs-store .xs-hm{display:none!important}}@media(min-width:768px){.xs-store .xs-hd{display:none!important}}`,
    `.xs-store .xs-hscroll{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}.xs-store .xs-hscroll::-webkit-scrollbar{display:none}.xs-store .xs-hscroll>*{scroll-snap-align:start;flex:0 0 auto}`,
    `.xs-store .bg-blue-600,.xs-store .hover\\:bg-blue-700:hover{background:var(--xs-primary)!important;color:var(--xs-primary-text)!important}`,
    `.xs-store .text-blue-600,.xs-store .text-blue-700,.xs-store .text-blue-900{color:var(--xs-accent)!important}`,
    `.xs-store .bg-blue-50{background:color-mix(in srgb,var(--xs-accent) 12%,transparent)!important}`,
    `.xs-store input,.xs-store select,.xs-store textarea{background:${c.inputBg}!important;color:${c.inputText}!important;border:${s.inputs.border}px solid ${c.inputBorder}!important;border-radius:${s.inputs.radius}px!important}`,
    `.xs-store .xs-modal>div{background:${c.drawerBg}!important;color:var(--xs-text);border-radius:${s.popovers.radius}px 0 0 ${s.popovers.radius}px;box-shadow:${shadow};border-left:${s.popovers.border}px solid var(--xs-border)}`,
    `.xs-store .xs-modal .text-slate-900,.xs-store .xs-modal .text-slate-700{color:var(--xs-text)!important}`,
    `.xs-store .xs-modal .text-slate-500,.xs-store .xs-modal .text-slate-600{color:var(--xs-muted)!important}`,
    `.xs-store .xs-modal .border-slate-200,.xs-store .xs-modal .border-slate-300,.xs-store .xs-modal .divide-slate-100>*{border-color:var(--xs-border)!important}`,
    `.xs-store .xs-bump{animation:xsbump .4s}@keyframes xsbump{40%{transform:scale(1.25)}}`,
    s.css ? `.xs-store{${s.css}}` : '',
  ];
  return rules.filter(Boolean).join('\n');
}

// ---------- sample data for previews ----------
export const sampleProducts = Array.from({ length: 8 }, (_, i) => ({
  id: `sample-${i}`,
  name: ['Classic sneakers', 'Leather bag', 'Wireless earbuds', 'Ankara dress', 'Smart watch', 'Perfume oil', 'Wrist watch', 'Casual shirt'][i],
  description: 'A great product description goes here.',
  price: [18500, 32000, 24000, 15000, 45000, 9500, 28000, 12000][i],
  category: null as string | null,
  photo_url: null as string | null,
  stock: i === 5 ? 0 : null as number | null,
  taxable: false,
  compare_at_price: i % 3 === 0 ? [24000, 0, 0, 20000, 0, 0, 36000, 0][i] : null as number | null,
  product_type: ['Sneakers', 'Bags', 'Audio', 'Dresses', 'Watches', 'Fragrance', 'Watches', 'Shirts'][i] as string | null,
  handle: `sample-${i}` as string | null,
  vendor: null as string | null,
  tags: [] as string[],
  created_at: null as string | null,
}));
