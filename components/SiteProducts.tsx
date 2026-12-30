'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Swatches from '@/components/store/Swatches';
import { allSoldOut, hasVariants, lowestPrice, pricesDiffer, type Variant } from '@/lib/store/variants';
import { productHref } from '@/lib/store/collections';
import { Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { tagOrderChannel } from '@/lib/channelTrack';
import { clearCheckoutSession, saveCheckout } from '@/lib/shop/saveCheckout';
import { defaultOptions, type CheckoutOptions, type FieldMode } from '@/lib/checkout';
import { defaultAccounts, type AccountsOptions } from '@/lib/accounts';
import { defaultTax, type TaxSettings } from '@/lib/tax';
import { defaultShipping, etaText, splitAreas, type MethodKey, type ShippingSettings } from '@/lib/shipping';
import {
  buildPayOptions,
  makeRef,
  payWithProvider,
  providerName,
  type PayOption,
  type PaymentsConfig,
  type ProviderConn,
} from '@/lib/paymentMethods';

export type SiteProduct = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  category: string | null;
  photo_url: string | null;
  image_url?: string | null;
  images?: string[] | null;
  seo_title?: string | null;
  seo_description?: string | null;
  sold?: number; // units sold in the last 90 days (best-selling sort)
  layout?: string | null; // the saved product-page layout this product uses (see theme editor, Product page)
  variants?: Variant[]; // sizes, colours and so on, each with its own price and stock
  product_id?: string; // set on the cart copy of a variant: the product it belongs to
  variant_id?: string;
  stock: number | null;
  taxable: boolean;
  handle?: string | null;
  compare_at_price?: number | null;
  vendor?: string | null;
  product_type?: string | null;
  tags?: string[] | null;
  created_at?: string | null;
};

export type Bank = { bank_name: string; account_number: string; account_name: string };
export type CheckoutSettings = {
  requireAddress: boolean;
  showNote: boolean;
  accepting: boolean;
  minOrder: number;
  thankYou: string | null;
  options: CheckoutOptions;
};
export type Shop = {
  businessId: string;
  slug: string;
  bank: Bank | null;
  checkout: CheckoutSettings;
  accounts: AccountsOptions;
  tax: TaxSettings;
  policies: { label: string; href: string }[];
  shipping: ShippingSettings;
  payments?: PaymentsConfig;
};

type Tracked = { status: string; total: number; created_at: string; items: { name: string; quantity: number }[] };
type Account = { id: string; full_name: string | null; email: string | null; phone: string | null; credit: number };
type PayResult = {
  kind: PayOption['kind'];
  label: string;
  status: 'none' | 'pending' | 'paid' | 'error';
  ref: string;
  instructions: string;
  link: string;
  provider?: ProviderConn;
  amount: number;
  email: string;
  phone: string;
  name: string;
};
type Result = {
  number: number;
  total: number;
  method: string;
  thankYou: string | null;
  delivery: string;
  pickup: { address: string; instructions: string } | null;
  eta: string | null;
  pay: PayResult;
};

const naira = (n: number) => '₦' + Number(n).toLocaleString('en-NG');
const field = 'w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500';
const statusText: Record<string, string> = {
  new: 'Order received',
  preparing: 'Being prepared',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
const ph = (text: string, mode: FieldMode) => (mode === 'required' ? `${text} *` : `${text} (optional)`);
const tipChoices = ['none', '5', '10', '15', 'custom'] as const;
const emptyForm = {
  first: '', last: '', name: '', phone: '', altPhone: '', email: '', company: '', address: '', address2: '', note: '',
};

export default function SiteProducts({ products, shop, heading = 'Products', hideTrack = false, themed = false, layout = 'grid', portrait = false, hideCartPill = false, cartPool, hideGrid = false, flat = false, checkoutPage = false, checkoutHref, cartHref }: { checkoutPage?: boolean; checkoutHref?: string; cartHref?: string; cartPool?: SiteProduct[]; hideGrid?: boolean; flat?: boolean; products: SiteProduct[]; shop?: Shop; heading?: string; hideTrack?: boolean; themed?: boolean; layout?: 'grid' | 'rows'; portrait?: boolean; hideCartPill?: boolean }) {
  const opt = shop?.checkout.options ?? defaultOptions;
  const acc = shop?.accounts ?? defaultAccounts;
  const taxCfg = shop?.tax ?? defaultTax;
  const sh = shop?.shipping ?? defaultShipping;

  const router = useRouter();
  const [toast, setToast] = useState(''); // "Added to cart" note, used when the theme sends the cart button to the cart page
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3500); return () => clearTimeout(t); }, [toast]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const pool = cartPool && cartPool.length > 0 ? cartPool : products;
  const poolRef = useRef(pool);
  poolRef.current = pool;
  const [hydrated, setHydrated] = useState(false);
  const [open, setOpen] = useState(checkoutPage); // the checkout page shows the checkout directly, with no drawer
  const [search, setSearch] = useState('');
  const [bump, setBump] = useState(false);
  const [step, setStep] = useState<'cart' | 'details' | 'done' | 'track'>(checkoutPage ? 'details' : 'cart');
  const [form, setForm] = useState(emptyForm);
  const [payKey, setPayKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [code, setCode] = useState('');
  const [discount, setDiscount] = useState<{ code: string; amount: number } | null>(null);
  const [codeMsg, setCodeMsg] = useState('');
  const [optIn, setOptIn] = useState({
    email: opt.optEmail === 'checked',
    sms: opt.optSms === 'checked',
    whatsapp: opt.optWhatsapp === 'checked',
  });
  const [tipChoice, setTipChoice] = useState<(typeof tipChoices)[number]>('none');
  const [customTip, setCustomTip] = useState('');
  const [ageOk, setAgeOk] = useState(false);
  const [track, setTrack] = useState({ number: '', phone: '' });
  const [tracked, setTracked] = useState<Tracked | null>(null);
  const [trackMsg, setTrackMsg] = useState('');
  const [trackBusy, setTrackBusy] = useState(false);
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const [useCredit, setUseCredit] = useState(false);
  const [deliveryKey, setDeliveryKey] = useState<MethodKey | ''>('');
  const [zone, setZone] = useState('');

  // restore a saved cart (buy again, or coming back from sign-in) and load the signed-in customer
  useEffect(() => {
    if (!shop) return;
    // the cart follows the customer from page to page (home, collections, product pages)
    try {
      const raw = window.localStorage.getItem(`xenon-cart-${shop.businessId}`);
      if (raw) {
        const saved = JSON.parse(raw) as Record<string, number>;
        const next: Record<string, number> = {};
        for (const [id, q] of Object.entries(saved)) {
          const p = poolRef.current.find((x) => x.id === id);
          if (!p || !(q > 0) || (p.stock !== null && p.stock <= 0)) continue;
          next[id] = Math.max(1, Math.min(Math.floor(q), opt.maxQty, p.stock ?? opt.maxQty));
        }
        if (Object.keys(next).length > 0) setCart(next);
      }
    } catch {
      /* storage blocked */
    }
    setHydrated(true);
    try {
      const key = `xenon-again-${shop.businessId}`;
      const raw = window.localStorage.getItem(key);
      if (raw) {
        window.localStorage.removeItem(key);
        const saved = JSON.parse(raw) as { t: number; items: { id: string; qty: number }[] };
        if (Date.now() - saved.t < 3600000) {
          const next: Record<string, number> = {};
          for (const w of saved.items) {
            const p = pool.find((x) => x.id === w.id);
            if (!p || (p.stock !== null && p.stock <= 0)) continue;
            next[p.id] = Math.max(1, Math.min(w.qty, opt.maxQty, p.stock ?? opt.maxQty));
          }
          if (Object.keys(next).length > 0) {
            setCart(next);
            setStep(checkoutPage ? 'details' : 'cart');
            setOpen(true);
          }
        }
      }
    } catch {
      /* ignore bad saved data */
    }

    if (!acc.enabled) {
      setAccount(null);
      return;
    }
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      const u = data.user;
      if (!u || (u.user_metadata as { role?: string } | null)?.role === 'artisan') return setAccount(null);
      const { data: row } = await supabase
        .from('store_customers')
        .select('id,full_name,email,phone,credit')
        .eq('business_id', shop.businessId)
        .eq('user_id', u.id)
        .maybeSingle();
      const r = (row as Account | null) ?? null;
      setAccount(r);
      if (r) {
        const parts = (r.full_name ?? '').trim().split(/\s+/);
        setForm((f) => ({
          ...f,
          name: f.name || r.full_name || '',
          first: f.first || parts[0] || '',
          last: f.last || parts.slice(1).join(' '),
          phone: f.phone || r.phone || '',
          email: f.email || r.email || '',
        }));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shop?.businessId]);

  // lets the cookie banner know when the cart or checkout is open
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('xenon-cart', { detail: { open } }));
  }, [open]);

  const lines = useMemo(
    () => pool.filter((p) => cart[p.id] > 0).map((p) => ({ p, qty: cart[p.id] })),
    [pool, cart]
  );
  useEffect(() => {
    if (!shop || !hydrated) return;
    try {
      const k = `xenon-cart-${shop.businessId}`;
      if (Object.values(cart).some((q) => q > 0)) window.localStorage.setItem(k, JSON.stringify(cart));
      else window.localStorage.removeItem(k);
    } catch {
      /* storage blocked */
    }
  }, [cart, shop, hydrated]);
  // tell the cart page (and anything else listening) what is in the cart now
  useEffect(() => {
    if (hydrated) window.dispatchEvent(new CustomEvent('xenon:cart-changed', { detail: { cart } }));
  }, [cart, hydrated]);
  const payOptions = useMemo(() => buildPayOptions(shop?.payments, !!shop?.bank), [shop?.payments, shop?.bank]);
  const payOpt = payOptions.find((o) => o.key === payKey) ?? payOptions[0];
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const total = lines.reduce((n, l) => n + l.p.price * l.qty, 0);

  // a new cart after an order: leave the old confirmation screen behind
  useEffect(() => {
    if (step === 'done' && count > 0) {
      setResult(null);
      setStep(checkoutPage ? 'details' : 'cart');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, step]);

  // the theme's header talks to the cart through window events
  useEffect(() => {
    const openCart = () => { if (checkoutPage) return; if (cartHref) { router.push(cartHref); return; } setStep('cart'); setOpen(true); };
    const onSearch = (e: Event) => setSearch(String((e as CustomEvent).detail ?? ''));
    // display-only cards (carousels, collection pages) add to the cart with this event
    const onAdd = (e: Event) => {
      const d = (e as CustomEvent).detail as { id?: string; qty?: number; open?: boolean } | undefined;
      const p = poolRef.current.find((x) => x.id === d?.id);
      if (!p || (p.stock !== null && p.stock <= 0)) return;
      const cap = Math.min(opt.maxQty, p.stock === null ? opt.maxQty : p.stock);
      setCart((c) => ({ ...c, [p.id]: Math.max(1, Math.min((c[p.id] ?? 0) + Math.max(1, d?.qty ?? 1), cap)) }));
      setDiscount(null);
      setCodeMsg('');
      if (d?.open !== false && !checkoutPage) {
        if (cartHref) setToast(`${p.name} added to your cart`);
        else { setStep('cart'); setOpen(true); }
      }
    };
    // the cart page changes quantities through this event
    const onSetQty = (e: Event) => {
      const d = (e as CustomEvent).detail as { id?: string; qty?: number } | undefined;
      const p = poolRef.current.find((x) => x.id === d?.id);
      if (!p) return;
      const cap = Math.min(opt.maxQty, p.stock === null ? opt.maxQty : p.stock);
      const q = Math.max(0, Math.min(Math.floor(Number(d?.qty) || 0), cap));
      setCart((c) => { const n = { ...c }; if (q > 0) n[p.id] = q; else delete n[p.id]; return n; });
      setDiscount(null);
      setCodeMsg('');
    };
    window.addEventListener('xenon:setqty', onSetQty);
    window.addEventListener('xenon:open-cart', openCart);
    window.addEventListener('xenon:search', onSearch);
    window.addEventListener('xenon:add', onAdd);
    return () => { window.removeEventListener('xenon:setqty', onSetQty); window.removeEventListener('xenon:open-cart', openCart); window.removeEventListener('xenon:search', onSearch); window.removeEventListener('xenon:add', onAdd); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opt.maxQty]);
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('xenon:cart', { detail: { count, total } }));
    if (count > 0) { setBump(true); const t = setTimeout(() => setBump(false), 450); return () => clearTimeout(t); }
  }, [count, total]);
  const payable = Math.max(0, total - (discount?.amount ?? 0));

  // keep a copy of the cart once we know how to reach the customer, so the owner can follow up if they leave
  const cartSig = lines.map((l) => `${l.p.id}:${l.qty}`).join(',');
  useEffect(() => {
    if (!shop || !open || step !== 'details' || lines.length === 0) return;
    const phone = form.phone.trim();
    const email = form.email.trim();
    if (phone.replace(/\D/g, '').length < 7 && !(opt.email !== 'off' && email.includes('@'))) return;
    const name = opt.nameMode === 'first_last' ? `${form.first.trim()} ${form.last.trim()}`.trim() : form.name.trim();
    saveCheckout(shop.businessId, {
      customer_name: name,
      phone,
      email: opt.email === 'off' ? '' : email,
      items: lines.map((l) => ({ name: l.p.name, price: l.p.price, quantity: l.qty, product_id: l.p.id, image_url: l.p.photo_url ?? undefined })),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shop?.businessId, open, step, cartSig, form.phone, form.email, form.name, form.first, form.last]);

  // ----- delivery: which options the customer can use, and what they cost -----
  const profileOf = (p: SiteProduct) => {
    const cat = (p.category ?? '').trim().toLowerCase();
    if (!cat) return 0;
    const i = sh.profiles.findIndex((pr, idx) => idx > 0 && pr.categories.some((c) => c.trim().toLowerCase() === cat));
    return i > 0 ? i : 0;
  };
  const groupSums = new Map<number, number>();
  for (const l of lines) {
    const g = profileOf(l.p);
    groupSums.set(g, (groupSums.get(g) ?? 0) + l.p.price * l.qty);
  }
  const groups = Array.from(groupSums.entries());

  const offered = sh.methods.filter(
    (m) =>
      !m.hidden &&
      ((m.key === 'shipping' && sh.enabled) || (m.key === 'local' && sh.local.enabled) || (m.key === 'pickup' && sh.pickup.enabled))
  );
  const zoneNames: string[] = (() => {
    if (groups.length === 0) return [];
    const has = (g: number, name: string) =>
      (sh.profiles[g]?.zones ?? []).some((z) => z.name.trim().toLowerCase() === name.trim().toLowerCase());
    return (sh.profiles[groups[0][0]]?.zones ?? [])
      .map((z) => z.name)
      .filter((nm) => groups.every(([g]) => has(g, nm)));
  })();
  const localAreas = splitAreas(sh.local.areas);
  const avail = (k: MethodKey) => (k === 'shipping' ? zoneNames.length > 0 : k === 'local' ? total >= sh.local.minOrder : true);
  const activeKey: MethodKey | '' =
    deliveryKey && offered.some((m) => m.key === deliveryKey && avail(m.key))
      ? deliveryKey
      : (offered.find((m) => avail(m.key))?.key ?? '');
  const zoneIsValid =
    activeKey === 'shipping'
      ? zoneNames.includes(zone)
      : activeKey === 'local'
        ? localAreas.length === 0 || localAreas.some((a) => a.toLowerCase() === zone.trim().toLowerCase())
        : activeKey === 'pickup';

  let shipFee = 0;
  let etaStr = '';
  if (activeKey === 'shipping' && zoneIsValid) {
    let minD = 0;
    let maxD = 0;
    for (const [g, sum] of groups) {
      const z = (sh.profiles[g]?.zones ?? []).find((x) => x.name.trim().toLowerCase() === zone.trim().toLowerCase());
      if (!z) continue;
      shipFee += z.freeOver > 0 && sum >= z.freeOver ? 0 : z.rate;
      minD = Math.max(minD, z.minDays);
      maxD = Math.max(maxD, z.maxDays);
    }
    if (sh.estimates) etaStr = etaText(minD, maxD);
  } else if (activeKey === 'local' && zoneIsValid) {
    shipFee = sh.local.freeOver > 0 && total >= sh.local.freeOver ? 0 : sh.local.fee;
    if (sh.estimates) etaStr = sh.local.eta.trim();
  } else if (activeKey === 'pickup') {
    if (sh.estimates) etaStr = sh.pickup.ready.trim();
  }
  const deliveryReady = !!activeKey && zoneIsValid;
  const shipCharged = deliveryReady && step === 'details' ? shipFee : 0;
  const methodName = (k: MethodKey | '') => offered.find((m) => m.key === k)?.name ?? '';

  // ----- tax: on taxable items after the discount, plus delivery if that setting is on -----
  const taxableBase = lines.reduce((n, l) => (l.p.taxable ? n + l.p.price * l.qty : n), 0);
  const taxableAfter =
    (total > 0 ? taxableBase * (1 - (discount?.amount ?? 0) / total) : 0) + (taxCfg.taxShipping ? shipCharged : 0);
  const taxAmount = !taxCfg.enabled
    ? 0
    : Math.round(
        (taxCfg.inclusive
          ? (taxableAfter * taxCfg.rate) / (100 + taxCfg.rate)
          : (taxableAfter * taxCfg.rate) / 100) * 100
      ) / 100;
  const taxAdded = taxCfg.inclusive ? 0 : taxAmount;

  const tipAmount = !opt.tipping
    ? 0
    : tipChoice === 'none'
      ? 0
      : tipChoice === 'custom'
        ? Math.min(total, Math.max(0, Math.round(Number(customTip) || 0)))
        : Math.round((total * Number(tipChoice)) / 100);
  const creditAvailable = acc.enabled && acc.storeCredit && !!account && account.credit > 0;
  const creditApplied =
    useCredit && creditAvailable && account
      ? Math.min(account.credit, payable + shipCharged + taxAdded + tipAmount)
      : 0;
  const grand = payable + shipCharged + taxAdded + tipAmount - creditApplied;

  if (products.length === 0 && pool.length === 0) return null;

  const canOrder = !!shop && shop.checkout.accepting;
  const minOrder = shop?.checkout.minOrder ?? 0;
  const belowMin = total < minOrder;
  const needSignIn = acc.enabled && acc.requireSignIn && account === null;
  const accountHref = shop ? `/b/${shop.slug}/account` : '#';
  const maxFor = (p: SiteProduct) => Math.min(opt.maxQty, p.stock === null ? opt.maxQty : p.stock);

  function saveCartForReturn() {
    if (!shop || lines.length === 0) return;
    try {
      window.localStorage.setItem(
        `xenon-again-${shop.businessId}`,
        JSON.stringify({ t: Date.now(), items: lines.map((l) => ({ id: l.p.id, qty: l.qty })) })
      );
    } catch {
      /* storage blocked */
    }
  }

  function setQty(p: SiteProduct, qty: number) {
    const q = Math.max(0, Math.min(qty, maxFor(p)));
    setCart((c) => ({ ...c, [p.id]: q }));
    setDiscount(null);
    setCodeMsg('');
  }

  async function applyCode() {
    if (!shop || !code.trim()) return;
    setCodeMsg('');
    const { data, error: err } = await createClient().rpc('check_discount', {
      p_business_id: shop.businessId,
      p_code: code,
      p_subtotal: total,
    });
    if (err) {
      setDiscount(null);
      return setCodeMsg(err.message);
    }
    setDiscount({ code: code.trim().toUpperCase(), amount: data.amount });
    setCodeMsg('Discount applied.');
  }

  // opens the provider's payment window for an order that is already placed
  async function runPayment(p: PayResult) {
    if (!p.provider) return;
    setResult((r) => (r ? { ...r, pay: { ...r.pay, status: 'pending' } } : r));
    const s = await payWithProvider(p.provider, { email: p.email, phone: p.phone, name: p.name, amount: p.amount, ref: p.ref });
    setResult((r) => (r ? { ...r, pay: { ...r.pay, status: s === 'paid' ? 'paid' : s === 'error' ? 'error' : 'pending' } } : r));
  }

  async function placeOrder() {
    if (!shop) return;
    if (needSignIn) return setError('Please sign in to place an order.');
    const split = opt.nameMode === 'first_last';
    const fullName = split ? `${form.first.trim()} ${form.last.trim()}`.trim() : form.name.trim();
    if (split ? !form.first.trim() || !form.last.trim() : !fullName)
      return setError(split ? 'Please enter your first and last name.' : 'Please enter your name.');
    if (!form.phone.trim()) return setError('Please enter your phone number.');
    if (opt.altPhone === 'required' && !form.altPhone.trim()) return setError('Please enter your second phone number.');
    if (opt.email === 'required' && !form.email.trim()) return setError('Please enter your email address.');
    if (opt.email !== 'off' && form.email.trim() && !form.email.includes('@'))
      return setError('Please enter a valid email address.');
    if (opt.company === 'required' && !form.company.trim()) return setError('Please enter your company name.');
    if (shop.checkout.requireAddress && !form.address.trim()) return setError('Please enter your delivery address.');
    if (opt.address2 === 'required' && !form.address2.trim()) return setError('Please enter your apartment or unit.');
    if (opt.ageCheck && !ageOk) return setError('Please confirm that you are 18 or older.');
    if (offered.length > 0) {
      if (!activeKey) return setError('Delivery is not available for the items in your cart.');
      if (activeKey === 'shipping' && !zoneIsValid) return setError('Please choose your delivery area.');
      if (activeKey === 'local' && !zoneIsValid) return setError('Please choose your area.');
    }

    setBusy(true);
    setError('');
    const usedCredit = creditApplied;
    const sendZone = activeKey === 'shipping' || (activeKey === 'local' && localAreas.length > 0) ? zone : null;

    // the chosen way to pay: it decides how the order is recorded and what happens after
    const po = payOpt;
    const ref = po.kind === 'provider' && po.provider ? makeRef(po.provider.id) : '';
    const payLine =
      po.kind === 'provider' && po.provider
        ? `Online payment via ${providerName(po.provider.id)}, ref ${ref}`
        : po.kind === 'custom'
          ? `Payment method: ${po.label}`
          : '';
    const noteText = [form.note.trim(), payLine ? `[${payLine}]` : ''].filter(Boolean).join('\n');

    const { data, error: err } = await createClient().rpc('place_order', {
      p_business_id: shop.businessId,
      p_name: fullName,
      p_phone: form.phone,
      p_address: form.address,
      p_note: noteText,
      p_payment: po.base,
      p_items: lines.map((l) => ({ product_id: l.p.product_id ?? l.p.id, ...(l.p.variant_id ? { variant_id: l.p.variant_id } : {}), quantity: l.qty })),
      p_code: discount?.code ?? null,
      p_email: opt.email === 'off' ? null : form.email,
      p_company: opt.company === 'off' ? null : form.company,
      p_address2: opt.address2 === 'off' ? null : form.address2,
      p_alt_phone: opt.altPhone === 'off' ? null : form.altPhone,
      p_tip: tipAmount,
      p_opt_email: opt.optEmail !== 'off' && opt.email !== 'off' && optIn.email,
      p_opt_sms: opt.optSms !== 'off' && optIn.sms,
      p_opt_whatsapp: opt.optWhatsapp !== 'off' && optIn.whatsapp,
      p_age_ok: opt.ageCheck ? ageOk : false,
      p_use_credit: usedCredit > 0,
      p_delivery: activeKey || null,
      p_zone: sendZone,
    });
    setBusy(false);
    if (err) return setError(err.message);
    clearCheckoutSession(); // the order is placed, so this cart is no longer abandoned
    void tagOrderChannel(shop.businessId, data?.order_number, form.phone); // counts the order for the channel that brought the customer

    const digits = form.phone.replace(/\D/g, '') || 'customer';
    const pay: PayResult = {
      kind: po.kind,
      label: po.label,
      status: po.kind === 'provider' && Number(data.total) > 0 ? 'pending' : 'none',
      ref,
      instructions: po.method?.instructions ?? '',
      link: po.method?.link ?? '',
      provider: po.provider,
      amount: Number(data.total),
      email: form.email.trim() || `${digits}@${window.location.hostname}`,
      phone: form.phone.trim(),
      name: fullName,
    };

    setResult({
      number: data.order_number,
      total: data.total,
      method: po.base,
      thankYou: data.thank_you ?? null,
      delivery: activeKey ? `${methodName(activeKey)}${sendZone ? ` · ${sendZone}` : ''}` : '',
      pickup: activeKey === 'pickup' ? { address: sh.pickup.address, instructions: sh.pickup.instructions } : null,
      eta: data.delivery_eta ?? null,
      pay,
    });
    if (usedCredit > 0) setAccount((a) => (a ? { ...a, credit: Math.max(0, a.credit - usedCredit) } : a));
    setUseCredit(false);
    setCart({});
    setDiscount(null);
    setCode('');
    setCodeMsg('');
    setTipChoice('none');
    setCustomTip('');
    setStep('done');

    if (pay.status === 'pending') void runPayment(pay);
  }

  async function trackOrder() {
    if (!shop) return;
    setTrackMsg('');
    setTracked(null);
    const num = parseInt(track.number.replace(/\D/g, ''), 10);
    if (!num || !track.phone.trim()) return setTrackMsg('Enter your order number and phone number.');
    setTrackBusy(true);
    const { data, error: err } = await createClient().rpc('track_order', {
      p_business_id: shop.businessId,
      p_order_number: num,
      p_phone: track.phone,
    });
    setTrackBusy(false);
    if (err) return setTrackMsg(err.message);
    setTracked(data as Tracked);
  }

  function closeAll() {
    if (checkoutPage) { router.push(step === 'done' || step === 'track' ? `/b/${shop?.slug ?? ''}` : `/b/${shop?.slug ?? ''}/cart`); return; }
    setOpen(false);
    if (step === 'done' || step === 'track') setStep('cart');
  }

  const categoryGroups = new Map<string, SiteProduct[]>();
  for (const pr of products) {
    const key = pr.category?.trim() || 'Products';
    categoryGroups.set(key, [...(categoryGroups.get(key) ?? []), pr]);
  }

  const marketingShown =
    (opt.optEmail !== 'off' && opt.email !== 'off') || opt.optSms !== 'off' || opt.optWhatsapp !== 'off';

  return (
    <>
      {!hideGrid && (
      <section id="products" className={`xs-section ${themed ? '' : 'bg-white'} px-5 py-14`}>
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold text-slate-900">{heading}</h2>
            <div className="flex items-center gap-5">
              {shop && acc.enabled && acc.showSignIn && (
                <Link href={accountHref} className="text-sm font-medium text-blue-600 hover:underline">
                  {account ? 'My account' : 'Sign in'}
                </Link>
              )}
              {shop && opt.trackOrders && !hideTrack && (
                <button
                  onClick={() => {
                    setStep('track');
                    setOpen(true);
                  }}
                  className="text-sm font-medium text-blue-600 hover:underline"
                >
                  Track my order
                </button>
              )}
            </div>
          </div>
          {shop && !shop.checkout.accepting && (
            <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
              We are not taking orders right now. Please check back soon.
            </p>
          )}
          {[...categoryGroups.entries()].map(([category, all]) => { const items = search.trim() ? all.filter((x) => (x.name + ' ' + (x.description ?? '')).toLowerCase().includes(search.trim().toLowerCase())) : all; if (items.length === 0) return null; return (
            <div key={category} className="mt-8">
              {!flat && (categoryGroups.size > 1 || layout === 'rows') && <div className="mb-4 flex items-end justify-between"><h3 className="text-lg font-semibold text-slate-700">{category}</h3>{layout === 'rows' && <span className="text-xs text-slate-500">{items.length} items</span>}</div>}
              <div className={layout === 'rows' ? 'xs-rows flex flex-nowrap gap-3 overflow-x-auto snap-x snap-mandatory pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden' : 'xs-grid grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4'}>
                {items.map((pr) => {
                  const hv = hasVariants(pr);
                  const soldOut = hv ? allSoldOut(pr) : pr.stock !== null && pr.stock <= 0;
                  const qty = cart[pr.id] ?? 0;
                  const was = pr.compare_at_price && pr.compare_at_price > pr.price ? pr.compare_at_price : 0;
                  // drawn in three places; the theme setting "Add to cart placement" shows one of them
                  const atc = (where: 'in' | 'ov' | 'bl') => !canOrder || soldOut ? null : (
                    <div className={`xs-atcw xs-atcw-${where} ${where === 'in' ? 'mt-3' : 'hidden'}`}>
                      {hv ? (shop && <Link href={productHref(shop.slug, pr)} className="xs-atc flex w-full items-center justify-center rounded-lg bg-blue-600 py-2 text-sm font-semibold text-white hover:bg-blue-700"><span className="xs-atc-t">Choose options</span></Link>)
                        : qty === 0 ? (
                          <button type="button" onClick={() => setQty(pr, 1)} className="xs-atc xs-atc-add w-full rounded-lg bg-blue-600 py-2 text-sm font-semibold text-white hover:bg-blue-700"><Plus className="h-3.5 w-3.5" /><span className="xs-atc-t">Add to cart</span></button>
                        ) : (
                          <div className="flex w-full items-center justify-between rounded-lg border border-slate-300 p-1">
                            <button type="button" onClick={() => setQty(pr, qty - 1)} className="rounded-md p-2 hover:bg-slate-100" aria-label="Less"><Minus className="h-4 w-4" /></button>
                            <span className="text-sm font-semibold">{qty}</span>
                            <button type="button" onClick={() => setQty(pr, qty + 1)} className="rounded-md p-2 hover:bg-slate-100" aria-label="More"><Plus className="h-4 w-4" /></button>
                          </div>
                        )}
                    </div>
                  );
                  return (
                    <div key={pr.id} className={`xs-cw ${layout === 'rows' ? 'w-[46%] shrink-0 snap-start sm:w-[30%] lg:w-[22%]' : ''}`}>
                    <div className="xs-card overflow-hidden rounded-xl border border-slate-200 bg-white">
                      <div className={`xs-media relative ${portrait ? 'aspect-[3/4]' : 'aspect-square'} bg-slate-100`}>
                        {pr.photo_url && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={pr.photo_url} alt={pr.name} className={`h-full w-full object-cover ${portrait ? 'object-top' : ''}`} />
                        )}
                        {soldOut && (
                          <span className="xs-badge absolute left-2 top-2 rounded-full bg-slate-900 px-2 py-1 text-xs font-semibold text-white">
                            Sold out
                          </span>
                        )}
                        {!soldOut && was > 0 && (
                          <span className="xs-badge xs-sale absolute left-2 top-2 rounded-sm bg-red-700 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white">Sale</span>
                        )}
                        {!soldOut && was === 0 && pr.stock !== null && pr.stock <= 5 && (
                          <span className="xs-badge absolute left-2 top-2 rounded-full bg-amber-500 px-2 py-1 text-xs font-semibold text-white">Only {pr.stock} left</span>
                        )}
                        {atc('ov')}
                      </div>
                      <div className="xs-body p-3">
                        <p className="xs-c-name font-semibold text-slate-900">{pr.name}</p>
                        {pr.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{pr.description}</p>}
                        {pr.product_type && <p className="xs-c-sub mt-0.5 text-xs text-slate-500">{pr.product_type}</p>}
                        <p className="xs-price xs-c-price mt-2 font-bold text-slate-900">
                          {was > 0 && <span className="xs-c-compare mr-2 text-sm font-normal text-slate-400 line-through">{naira(was)}</span>}
                          <span className={was > 0 ? 'xs-sale-price text-red-700' : ''}>{hv && pricesDiffer(pr) ? 'From ' : ''}{naira(hv ? lowestPrice(pr) : pr.price)}</span>
                        </p>
                        {was > 0 && <div className="xs-sale-price xs-c-save text-[11px] font-semibold uppercase tracking-wide text-red-700">Save {naira(was - pr.price)}</div>}
                        {taxCfg.enabled && taxCfg.inclusive && pr.taxable && (
                          <p className="text-[11px] text-slate-400">incl. {taxCfg.label}</p>
                        )}
                        <Swatches p={pr} />
                        {atc('in')}                      </div>
                    </div>
                    {atc('bl')}
                    </div>
                  );
                })}
              </div>
            </div>
          );})}
        </div>
      </section>
      )}

      {canOrder && count > 0 && !open && !hideCartPill && (
        <button
          onClick={() => {
            if (cartHref) { router.push(cartHref); return; }
            setStep('cart');
            setOpen(true);
          }}
          className={`fixed bottom-5 right-5 z-50 ${bump ? 'xs-bump' : ''} flex items-center gap-2 rounded-full bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-xl hover:bg-blue-700`}
        >
          <ShoppingBag className="h-5 w-5" /> Cart ({count}) · {naira(total)}
        </button>
      )}

      {toast && cartHref && (
        <div role="status" className="fixed bottom-5 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-3 rounded-full bg-slate-900 px-4 py-2.5 text-sm text-white shadow-xl">
          <span>{toast}</span>
          <Link href={cartHref} className="font-semibold underline" onClick={() => setToast('')}>View cart</Link>
        </div>
      )}

      {open && (
        <div className={checkoutPage ? 'mx-auto w-full max-w-xl' : 'xs-modal fixed inset-0 z-[60] flex justify-end bg-black/40'} onClick={checkoutPage ? undefined : closeAll}>
          <div
            className={checkoutPage ? 'flex w-full flex-col rounded-xl border border-slate-200 bg-white text-slate-900' : 'flex h-full w-full max-w-md flex-col bg-white shadow-2xl'}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 p-4">
              <h3 className="text-lg font-bold text-slate-900">
                {step === 'cart' ? 'Your cart' : step === 'details' ? 'Checkout' : step === 'done' ? 'Order placed' : 'Track your order'}
              </h3>
              {checkoutPage
                ? <Link href={`/b/${shop?.slug ?? ''}${step === 'done' || step === 'track' ? '' : '/cart'}`} onClick={() => { if (step === 'done' || step === 'track') { setResult(null); setStep('details'); } }} className="text-sm font-medium underline">{step === 'done' || step === 'track' ? 'Continue shopping' : 'Back to cart'}</Link>
                : <button onClick={closeAll} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Close">
                    <X className="h-5 w-5" />
                  </button>}
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {step === 'cart' && (
                lines.length === 0 ? (
                  <p className="py-10 text-center text-sm text-slate-500">Your cart is empty.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {shop && <div className="pb-3 text-right"><Link href={`/b/${shop.slug}/cart`} onClick={() => setOpen(false)} className="text-sm font-medium underline">View full cart</Link></div>}
                    {lines.map(({ p, qty }) => (
                      <div key={p.id} className="flex items-center gap-3 py-3">
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                          {p.photo_url && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={p.photo_url} alt="" className="h-full w-full object-cover" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{p.name}</p>
                          <p className="text-xs text-slate-500">{naira(p.price)}</p>
                        </div>
                        <div className="flex items-center gap-1 rounded-lg border border-slate-300 p-0.5">
                          <button onClick={() => setQty(p, qty - 1)} className="rounded p-1.5 hover:bg-slate-100" aria-label="Less">
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center text-sm font-semibold">{qty}</span>
                          <button onClick={() => setQty(p, qty + 1)} className="rounded p-1.5 hover:bg-slate-100" aria-label="More">
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              )}

              {checkoutPage && step === 'details' && lines.length === 0 && (
                hydrated
                  ? <div className="py-10 text-center"><p className="text-sm text-slate-500">Your cart is empty.</p><Link href={`/b/${shop?.slug ?? ''}`} className="mt-4 inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white">Continue shopping</Link></div>
                  : <div className="h-40 animate-pulse rounded-xl bg-slate-100" aria-label="Loading your checkout" />
              )}
              {step === 'details' && !(checkoutPage && lines.length === 0) && (
                <div className="space-y-4">
                  {acc.enabled &&
                    (account ? (
                      <p className="rounded-xl bg-blue-50 px-4 py-2.5 text-sm text-blue-900">
                        Signed in as <b>{account.full_name || account.email}</b>
                      </p>
                    ) : acc.showSignIn ? (
                      <p className="text-sm text-slate-600">
                        Have an account?{' '}
                        <Link href={accountHref} onClick={saveCartForReturn} className="font-semibold text-blue-600 underline">
                          Sign in
                        </Link>
                      </p>
                    ) : null)}

                  {opt.nameMode === 'first_last' ? (
                    <div className="grid grid-cols-2 gap-3">
                      <input className={field} placeholder="First name *" value={form.first} onChange={(e) => setForm({ ...form, first: e.target.value })} />
                      <input className={field} placeholder="Last name *" value={form.last} onChange={(e) => setForm({ ...form, last: e.target.value })} />
                    </div>
                  ) : (
                    <input className={field} placeholder="Your name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  )}
                  {opt.company !== 'off' && (
                    <input className={field} placeholder={ph('Company name', opt.company)} value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
                  )}
                  <input className={field} placeholder="Phone number *" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                  {opt.altPhone !== 'off' && (
                    <input className={field} placeholder={ph('Second phone number', opt.altPhone)} inputMode="tel" value={form.altPhone} onChange={(e) => setForm({ ...form, altPhone: e.target.value })} />
                  )}
                  {opt.email !== 'off' && (
                    <input className={field} type="email" placeholder={ph('Email address', opt.email)} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                  )}
                  <textarea
                    className={field}
                    rows={2}
                    placeholder={shop?.checkout.requireAddress ? 'Delivery address *' : 'Delivery address (optional)'}
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                  />
                  {opt.address2 !== 'off' && (
                    <input className={field} placeholder={ph('Apartment, unit, etc.', opt.address2)} value={form.address2} onChange={(e) => setForm({ ...form, address2: e.target.value })} />
                  )}
                  {shop?.checkout.showNote && (
                    <textarea className={field} rows={2} placeholder="Note (optional)" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
                  )}

                  {offered.length > 0 && (
                    <div>
                      <p className="mb-2 text-sm font-medium">How do you want to receive your order?</p>
                      <div className="space-y-2">
                        {offered.map((m) => {
                          const ok = avail(m.key);
                          const on = activeKey === m.key;
                          return (
                            <div
                              key={m.key}
                              className={`rounded-xl border p-3 ${on ? 'border-blue-600 bg-blue-50/40' : 'border-slate-300'} ${ok ? '' : 'opacity-60'}`}
                            >
                              <label className={`flex items-center gap-2 text-sm font-medium ${ok ? 'cursor-pointer' : ''}`}>
                                <input
                                  type="radio"
                                  disabled={!ok}
                                  checked={on}
                                  onChange={() => {
                                    setDeliveryKey(m.key);
                                    setZone('');
                                  }}
                                />
                                {m.name}
                              </label>
                              {!ok && (
                                <p className="mt-1 text-xs text-slate-500">
                                  {m.key === 'local'
                                    ? `Needs an order of at least ${naira(sh.local.minOrder)}.`
                                    : 'Not available for the items in your cart.'}
                                </p>
                              )}
                              {on && m.key === 'shipping' && (
                                <select className={`${field} mt-2`} value={zone} onChange={(e) => setZone(e.target.value)}>
                                  <option value="">Choose your delivery area</option>
                                  {zoneNames.map((z) => (
                                    <option key={z} value={z}>{z}</option>
                                  ))}
                                </select>
                              )}
                              {on && m.key === 'local' && localAreas.length > 0 && (
                                <select className={`${field} mt-2`} value={zone} onChange={(e) => setZone(e.target.value)}>
                                  <option value="">Choose your area</option>
                                  {localAreas.map((a) => (
                                    <option key={a} value={a}>{a}</option>
                                  ))}
                                </select>
                              )}
                              {on && m.key === 'pickup' && (
                                <div className="mt-2 text-xs text-slate-600">
                                  {sh.pickup.address && <p>Pick up at: {sh.pickup.address}</p>}
                                  {sh.pickup.instructions && <p className="mt-1">{sh.pickup.instructions}</p>}
                                </div>
                              )}
                              {on && deliveryReady && (
                                <p className="mt-2 text-xs text-slate-500">
                                  {shipFee > 0 ? naira(shipFee) : 'Free'}
                                  {etaStr ? ` · Estimated: ${etaStr}` : ''}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {marketingShown && (
                    <div className="space-y-2">
                      {opt.optEmail !== 'off' && opt.email !== 'off' && (
                        <label className="flex items-start gap-2 text-sm text-slate-700">
                          <input type="checkbox" className="mt-0.5" checked={optIn.email} onChange={(e) => setOptIn({ ...optIn, email: e.target.checked })} />
                          {opt.optEmailLabel || 'Email me with news and offers'}
                        </label>
                      )}
                      {opt.optSms !== 'off' && (
                        <label className="flex items-start gap-2 text-sm text-slate-700">
                          <input type="checkbox" className="mt-0.5" checked={optIn.sms} onChange={(e) => setOptIn({ ...optIn, sms: e.target.checked })} />
                          Text me with news and offers
                        </label>
                      )}
                      {opt.optWhatsapp !== 'off' && (
                        <label className="flex items-start gap-2 text-sm text-slate-700">
                          <input type="checkbox" className="mt-0.5" checked={optIn.whatsapp} onChange={(e) => setOptIn({ ...optIn, whatsapp: e.target.checked })} />
                          Message me on WhatsApp with news and offers
                        </label>
                      )}
                    </div>
                  )}

                  {opt.tipping && (
                    <div>
                      <p className="mb-2 text-sm font-medium">
                        Add a tip <span className="font-normal text-slate-500">(optional)</span>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {tipChoices.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setTipChoice(c)}
                            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                              tipChoice === c ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {c === 'none' ? 'No tip' : c === 'custom' ? 'Custom' : `${c}%`}
                          </button>
                        ))}
                      </div>
                      {tipChoice === 'custom' && (
                        <input type="number" min="0" className={`${field} mt-2`} placeholder="Tip amount (₦)" value={customTip} onChange={(e) => setCustomTip(e.target.value)} />
                      )}
                      {tipAmount > 0 && <p className="mt-2 text-xs text-slate-500">Tip: {naira(tipAmount)}</p>}
                    </div>
                  )}

                  {opt.ageCheck && (
                    <label className="flex items-start gap-2 text-sm text-slate-700">
                      <input type="checkbox" className="mt-0.5" checked={ageOk} onChange={(e) => setAgeOk(e.target.checked)} />
                      I confirm that I am 18 years or older *
                    </label>
                  )}

                  {creditAvailable && account && (
                    <label className="flex items-start gap-2 text-sm text-slate-700">
                      <input type="checkbox" className="mt-0.5" checked={useCredit} onChange={(e) => setUseCredit(e.target.checked)} />
                      Use my store credit ({naira(account.credit)} available)
                    </label>
                  )}

                  <div>
                    <p className="mb-2 text-sm font-medium">How will you pay?</p>
                    {payOptions.map((o) => {
                      const on = payOpt?.key === o.key;
                      return (
                        <label key={o.key} className="mb-2 flex cursor-pointer items-start gap-2 rounded-xl border border-slate-300 p-3 text-sm">
                          <input type="radio" className="mt-0.5" checked={on} onChange={() => setPayKey(o.key)} />
                          <span>
                            <span className="block">{o.label}</span>
                            {on && o.method?.instructions && <span className="mt-1 block text-xs text-slate-500">{o.method.instructions}</span>}
                            {on && o.kind === 'provider' && (
                              <span className="mt-1 block text-xs text-slate-500">You will pay in a secure window after you place the order.</span>
                            )}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  {error && <p className="text-sm text-red-600">{error}</p>}
                </div>
              )}

              {step === 'done' && result && (
                <div className="space-y-4 text-sm text-slate-700">
                  <p className="text-base font-semibold text-slate-900">Thank you! Your order #{result.number} has been received.</p>
                  {result.thankYou && <p className="whitespace-pre-line">{result.thankYou}</p>}
                  {result.delivery && (
                    <div className="rounded-xl bg-slate-50 p-4">
                      <p className="font-semibold text-slate-900">{result.delivery}</p>
                      {result.eta && <p className="mt-1 text-xs text-slate-500">Estimated: {result.eta}</p>}
                      {result.pickup && (
                        <div className="mt-2 text-xs text-slate-600">
                          {result.pickup.address && <p>Pick up at: {result.pickup.address}</p>}
                          {result.pickup.instructions && <p className="mt-1">{result.pickup.instructions}</p>}
                        </div>
                      )}
                    </div>
                  )}
                  <p>Total: <b>{naira(result.total)}</b></p>

                  {result.pay.kind === 'provider' && result.total > 0 ? (
                    <div className="rounded-xl bg-slate-50 p-4">
                      {result.pay.status === 'paid' ? (
                        <>
                          <p className="font-semibold text-green-700">Payment sent. Thank you!</p>
                          <p className="mt-1 text-xs text-slate-500">Reference: {result.pay.ref}. The business will confirm your payment and contact you.</p>
                        </>
                      ) : (
                        <>
                          <p className="font-semibold text-slate-900">
                            {result.pay.status === 'error' ? 'We could not open the payment window.' : 'Your payment is not complete yet.'}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">Reference: {result.pay.ref}</p>
                          <button
                            onClick={() => runPayment(result.pay)}
                            className="mt-3 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                          >
                            Pay now
                          </button>
                        </>
                      )}
                    </div>
                  ) : result.pay.kind === 'transfer' && shop?.bank && result.total > 0 ? (
                    <div className="rounded-xl bg-slate-50 p-4">
                      <p className="font-semibold text-slate-900">Please transfer to:</p>
                      <p className="mt-2">{shop.bank.bank_name}</p>
                      <p className="text-lg font-bold">{shop.bank.account_number}</p>
                      <p>{shop.bank.account_name}</p>
                      <p className="mt-2 text-xs text-slate-500">Use order #{result.number} as the reference.</p>
                    </div>
                  ) : result.pay.kind === 'custom' && result.total > 0 ? (
                    <div className="rounded-xl bg-slate-50 p-4">
                      <p className="font-semibold text-slate-900">{result.pay.label}</p>
                      {result.pay.instructions && <p className="mt-2 whitespace-pre-line">{result.pay.instructions}</p>}
                      {result.pay.link && (
                        <a
                          href={result.pay.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-3 inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                        >
                          Pay now
                        </a>
                      )}
                      <p className="mt-2 text-xs text-slate-500">Use order #{result.number} as the reference.</p>
                    </div>
                  ) : result.total > 0 ? (
                    <p>You will pay when your order is delivered. The business will contact you shortly.</p>
                  ) : (
                    <p>Your store credit covered this order. The business will contact you shortly.</p>
                  )}
                  {opt.trackOrders && (
                    <p className="text-xs text-slate-500">
                      Keep your order number. You can use it with your phone number to track this order.
                    </p>
                  )}
                </div>
              )}

              {step === 'track' && (
                <div className="space-y-4">
                  <p className="text-sm text-slate-600">Enter your order number and the phone number you used when ordering.</p>
                  <input className={field} inputMode="numeric" placeholder="Order number, e.g. 1001" value={track.number} onChange={(e) => setTrack({ ...track, number: e.target.value })} />
                  <input className={field} inputMode="tel" placeholder="Phone number" value={track.phone} onChange={(e) => setTrack({ ...track, phone: e.target.value })} />
                  {trackMsg && <p className="text-sm text-red-600">{trackMsg}</p>}
                  <button
                    onClick={trackOrder}
                    disabled={trackBusy}
                    className="w-full rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {trackBusy ? 'Checking...' : 'Track order'}
                  </button>
                  {tracked && (
                    <div className="rounded-xl bg-slate-50 p-4 text-sm">
                      <p className="text-base font-semibold text-slate-900">{statusText[tracked.status] ?? tracked.status}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Placed {new Date(tracked.created_at).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}
                      </p>
                      <ul className="mt-3 space-y-1 text-slate-700">
                        {tracked.items.map((i, idx) => (
                          <li key={idx}>{i.quantity} × {i.name}</li>
                        ))}
                      </ul>
                      <p className="mt-3 font-semibold text-slate-900">Total: {naira(tracked.total)}</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {step !== 'done' && step !== 'track' && lines.length > 0 && (
              <div className="border-t border-slate-200 p-4">
                <div className="mb-3 flex gap-2">
                  <input
                    className={field}
                    placeholder="Discount code"
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value);
                      setDiscount(null);
                      setCodeMsg('');
                    }}
                  />
                  <button onClick={applyCode} className="rounded-xl border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50">
                    Apply
                  </button>
                </div>
                {codeMsg && <p className={`mb-3 text-xs ${discount ? 'text-green-700' : 'text-red-600'}`}>{codeMsg}</p>}
                {discount && (
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="text-slate-500">Discount ({discount.code})</span>
                    <span className="text-green-700">−{naira(discount.amount)}</span>
                  </div>
                )}
                {step === 'details' && deliveryReady && (
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="text-slate-500">{methodName(activeKey)}</span>
                    <span>{shipFee > 0 ? naira(shipFee) : 'Free'}</span>
                  </div>
                )}
                {taxAmount > 0 && (
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="text-slate-500">
                      {taxCfg.label}
                      {taxCfg.inclusive ? ' (included)' : ` (${taxCfg.rate}%)`}
                    </span>
                    <span>{naira(taxAmount)}</span>
                  </div>
                )}
                {tipAmount > 0 && (
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="text-slate-500">Tip</span>
                    <span>{naira(tipAmount)}</span>
                  </div>
                )}
                {creditApplied > 0 && (
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="text-slate-500">Store credit</span>
                    <span className="text-green-700">−{naira(creditApplied)}</span>
                  </div>
                )}
                <div className="mb-3 flex justify-between text-sm">
                  <span className="text-slate-500">Total</span>
                  <span className="font-bold">{naira(grand)}</span>
                </div>
                {taxCfg.enabled && taxCfg.vatNumber && (
                  <p className="mb-3 text-[11px] text-slate-400">
                    {taxCfg.label} registration no. {taxCfg.vatNumber}
                  </p>
                )}
                {shop && shop.policies.length > 0 && (
                  <p className="mb-3 text-[11px] text-slate-400">
                    {shop.policies.map((p, i) => (
                      <span key={p.href}>
                        {i > 0 && ' · '}
                        <a href={p.href} target="_blank" rel="noopener noreferrer" className="underline">
                          {p.label}
                        </a>
                      </span>
                    ))}
                  </p>
                )}
                {belowMin && (
                  <p className="mb-3 text-xs text-amber-700">
                    The minimum order is {naira(minOrder)}. Add {naira(minOrder - total)} more to check out.
                  </p>
                )}
                {needSignIn && (
                  <p className="mb-3 text-xs text-amber-700">
                    Please{' '}
                    <Link href={accountHref} onClick={saveCartForReturn} className="font-semibold underline">
                      sign in or create an account
                    </Link>{' '}
                    to check out.
                  </p>
                )}
                {step === 'cart' ? (
                  <button
                    onClick={() => { if (checkoutHref) { setOpen(false); router.push(checkoutHref); } else setStep('details'); }}
                    disabled={belowMin || needSignIn}
                    className="w-full rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500"
                  >
                    Checkout
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setError('');
                        if (checkoutPage) router.push(`/b/${shop?.slug ?? ''}/cart`);
                        else setStep('cart');
                      }}
                      className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-medium"
                    >
                      Back
                    </button>
                    <button
                      onClick={placeOrder}
                      disabled={busy || belowMin || needSignIn}
                      className="flex-1 rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      {busy ? 'Placing order...' : opt.buttonText || 'Place order'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
