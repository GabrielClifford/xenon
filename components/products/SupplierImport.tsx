'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { currencies } from '@/lib/purchaseOrders';
import { differs, fmtUpdated, parseOverride, stringifyOverride, type FxRate, type Override } from '@/lib/fx';
import { PLATFORMS, parseSupplierCsv, platformOf, toNaira, type CsvResult, type ImportRow } from '@/lib/supplierImport';

type Sb = ReturnType<typeof createClient>;
const input = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600';
const lab = 'mb-1 block text-xs font-semibold text-slate-600';
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const naira = (n: number) => '₦' + Math.round(n).toLocaleString('en-NG');

// the merchant's own rate per currency (their bank or card rate), kept in this browser
const rateKey = (c: string) => `xenon.rate.${c}`;
const readOverride = (c: string): Override | null => { try { return parseOverride(window.localStorage.getItem(rateKey(c))); } catch { return null; } };
const saveOverride = (c: string, v: number) => { try { window.localStorage.setItem(rateKey(c), stringifyOverride(v)); } catch { /* optional */ } };
const clearOverride = (c: string) => { try { window.localStorage.removeItem(rateKey(c)); } catch { /* optional */ } };
const rateText = (n: number) => String(Number(n.toFixed(4)));
const money2 = (n: number) => '₦' + n.toLocaleString('en-NG', { maximumFractionDigits: 2 });

// Imports international supplier products (from a link or a CSV file) into the supplier's product list, with the cost converted to naira.
export default function SupplierImport({ sb, businessId, suppliers, onClose, onDone }: {
  sb: Sb; businessId: string; suppliers: { id: string; name: string }[]; onClose: () => void; onDone: (supplierId: string | null) => void;
}) {
  const [tab, setTab] = useState<'link' | 'csv'>('link');
  const [platformId, setPlatformId] = useState('aliexpress');
  const [otherName, setOtherName] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [rate, setRate] = useState('');
  const [official, setOfficial] = useState<FxRate | null>(null);
  const [override, setOverride] = useState<Override | null>(null);
  const [fxBusy, setFxBusy] = useState(false);
  const [fxErr, setFxErr] = useState('');
  const currencyRef = useRef('USD');
  const [extra, setExtra] = useState('0');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');

  // link form
  const [url, setUrl] = useState('');
  const [one, setOne] = useState<{ name: string; price: string; photo: string; sku: string; category: string; description: string; minQty: string }>({ name: '', price: '', photo: '', sku: '', category: '', description: '', minQty: '1' });
  const [looked, setLooked] = useState('');
  // csv
  const [csv, setCsv] = useState<CsvResult | null>(null);
  const [fileName, setFileName] = useState('');

  const platform = PLATFORMS.find((p) => p.id === platformId) ?? PLATFORMS[0];
  const supplierName = (platform.id === 'other' ? otherName : platform.name).trim();
  const rateNum = currency === 'NGN' ? 1 : num(rate);
  const extraNum = Math.max(0, num(extra));
  const sorted = useMemo(() => currencies, []);

  // today's official market rate; the merchant's own saved rate, if any, is used first
  async function loadRate(c: string, forceOfficial = false) {
    currencyRef.current = c;
    setFxErr(''); setOfficial(null);
    const ov = readOverride(c);
    setOverride(ov);
    if (c === 'NGN') { setRate('1'); return; }
    if (!forceOfficial) setRate(ov ? rateText(ov.rate) : '');
    setFxBusy(true);
    try {
      const { data } = await sb.auth.getSession();
      const res = await fetch(`/api/store/fx-rate?from=${encodeURIComponent(c)}`, { headers: { authorization: `Bearer ${data.session?.access_token ?? ''}` } });
      const j = (await res.json()) as Partial<FxRate> & { error?: string };
      if (currencyRef.current !== c) return;
      if (!res.ok || typeof j.rate !== 'number') throw new Error(j.error ?? 'failed');
      setOfficial({ rate: j.rate, updated: j.updated ?? null, precise: j.precise === true, source: j.source ?? '' });
      if (forceOfficial || !ov) setRate(rateText(j.rate));
    } catch {
      if (currencyRef.current === c) setFxErr(ov ? 'Could not get today\'s market rate, so your saved rate is being used.' : 'Could not get today\'s market rate. Enter the rate you pay.');
    } finally {
      if (currencyRef.current === c) setFxBusy(false);
    }
  }
  useEffect(() => { void loadRate('USD'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pickCurrency = (c: string) => { setCurrency(c); void loadRate(c); };
  const pickPlatform = (id: string) => { setPlatformId(id); const p = PLATFORMS.find((x) => x.id === id); if (p) pickCurrency(p.currency); };

  async function lookup() {
    setErr(''); setLooked('');
    const p = platformOf(url);
    if (!p) { setErr('Paste a product link from AliExpress, CJdropshipping, Alibaba, Zendrop or Spocket.'); return; }
    pickPlatform(p.id);
    setBusy(true);
    try {
      const { data } = await sb.auth.getSession();
      const res = await fetch('/api/store/link-preview', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token ?? ''}` }, body: JSON.stringify({ url }) });
      const j = (await res.json()) as { error?: string; title?: string | null; image?: string | null; description?: string | null; price?: number | null; currency?: string | null };
      if (!res.ok) { setLooked(j.error ?? 'We could not read that page. Fill in the details yourself.'); return; }
      setOne((o) => ({ ...o, name: j.title ?? o.name, photo: j.image ?? o.photo, description: j.description ?? o.description, price: j.price != null ? String(j.price) : o.price }));
      if (j.currency && currencies.some((c) => c.code === j.currency)) pickCurrency(j.currency);
      setLooked('Details filled in. Check them, and add the price if it is missing.');
    } catch {
      setLooked('We could not reach that page. Fill in the details yourself.');
    } finally { setBusy(false); }
  }

  async function onFile(f: File | undefined) {
    setErr(''); setCsv(null); setDone('');
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { setErr('That file is over 5 MB. Split it into smaller files.'); return; }
    setFileName(f.name);
    setCsv(parseSupplierCsv(await f.text()));
  }

  async function ensureSupplier(): Promise<string | null> {
    const found = suppliers.find((s) => s.name.trim().toLowerCase() === supplierName.toLowerCase());
    if (found) return found.id;
    const { data, error } = await sb.from('suppliers').insert({ business_id: businessId, name: supplierName, country: platform.country || null, currency, lead_time_days: platform.lead || null, active: true }).select('id').single();
    if (error || !data) { setErr(/duplicate key|suppliers_name_idx/i.test(error?.message ?? '') ? 'A supplier with that name already exists. Reload this page and try again.' : 'Could not create the supplier.'); return null; }
    return String((data as { id: string }).id);
  }

  async function save(rows: (ImportRow & { minQty?: number })[]) {
    setErr(''); setDone('');
    if (!supplierName) { setErr('Enter the supplier name.'); return; }
    if (currency !== 'NGN' && rateNum <= 0) { setErr(`Enter how many naira one ${currency} is worth.`); return; }
    if (rows.length === 0) return;
    setBusy(true);
    try {
      const sid = await ensureSupplier();
      if (!sid) return;
      if (currency !== 'NGN') {
        // keep the merchant's own rate only when it differs from the market rate
        if (official && !differs(rateNum, official.rate)) clearOverride(currency);
        else if (!override || differs(rateNum, override.rate)) saveOverride(currency, rateNum);
      }
      const full = rows.map((r) => ({
        business_id: businessId, supplier_id: sid, name: r.name, sku: r.sku, cost: toNaira(r.price, rateNum, extraNum), min_qty: Math.max(1, r.minQty ?? 1), in_stock: r.inStock !== false,
        category: r.category, description: r.description, photo_url: r.photo, link: r.link, src_price: r.price, src_currency: currency, src_rate: rateNum,
      }));
      let failed = '';
      for (let i = 0; i < full.length; i += 100) {
        const chunk = full.slice(i, i + 100);
        let { error } = await sb.from('supplier_catalog').insert(chunk);
        // older database without the extra columns: save without them
        if (error && /src_(price|currency|rate)|schema cache/i.test(error.message)) {
          ({ error } = await sb.from('supplier_catalog').insert(chunk.map(({ src_price: _a, src_currency: _b, src_rate: _c, ...rest }) => { void _a; void _b; void _c; return rest; })));
        }
        if (error) { failed = /does not exist/i.test(error.message) ? 'Run supplier_catalog.sql first (see the Suppliers setup).' : 'Some products could not be saved.'; break; }
      }
      if (failed) { setErr(failed); return; }
      setDone(`${rows.length} product${rows.length === 1 ? '' : 's'} added to ${supplierName}.`);
      setCsv(null); setFileName('');
      if (tab === 'link') { setUrl(''); setLooked(''); setOne({ name: '', price: '', photo: '', sku: '', category: '', description: '', minQty: '1' }); }
      onDone(sid);
    } finally { setBusy(false); }
  }

  const onePrice = num(one.price);
  const oneNaira = onePrice > 0 ? toNaira(onePrice, rateNum, extraNum) : 0;

  return (
    <div className="rounded-2xl border border-blue-200 bg-white p-4">
      <div className="mb-3 flex items-center">
        <p className="font-semibold text-slate-900">Import from an international supplier</p>
        <button type="button" onClick={onClose} aria-label="Close" className="ml-auto rounded-full border border-slate-200 p-1.5 text-slate-600"><X className="h-4 w-4" /></button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label><span className={lab}>Platform</span>
          <select className={input} value={platformId} onChange={(e) => pickPlatform(e.target.value)}>
            {PLATFORMS.map((p) => <option key={p.id} value={p.id}>{p.name || 'Other supplier'}</option>)}
          </select>
        </label>
        {platform.id === 'other' && <label><span className={lab}>Supplier name</span><input className={input} value={otherName} onChange={(e) => setOtherName(e.target.value)} /></label>}
        <label><span className={lab}>Their prices are in</span>
          <select className={input} value={currency} onChange={(e) => pickCurrency(e.target.value)}>{sorted.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select>
        </label>
        {currency !== 'NGN' && <label><span className={lab}>Naira for 1 {currency} (you can change it)</span><input className={input} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value.replace(/[^\d.]/g, ''))} placeholder={fxBusy ? 'Getting today\'s rate…' : 'e.g. the rate you pay'} /></label>}
        <label><span className={lab}>Shipping and duty per item (₦)</span><input className={input} inputMode="numeric" value={extra} onChange={(e) => setExtra(e.target.value.replace(/\D/g, ''))} /></label>
        {currency !== 'NGN' && (
          <div className="space-y-1.5 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 sm:col-span-2" aria-live="polite">
            {fxBusy ? <p>Getting today&apos;s market rate…</p> : official ? (
              <p><b className="text-slate-800">Official market rate:</b> 1 {currency} = {money2(official.rate)} · updated {fmtUpdated(official)} · source: {official.source}. This is not a bank rate. Your bank or card may charge more, so change the rate above to what you really pay.</p>
            ) : fxErr ? <p className="text-amber-700">{fxErr}</p> : null}
            {override && (!official || differs(override.rate, official.rate)) && <p>Your saved rate: <b className="text-slate-800">{money2(override.rate)}</b>{override.at ? ` (saved ${fmtUpdated({ at: override.at })})` : ''}.{!differs(rateNum, override.rate) ? ' It is being used.' : ''}</p>}
            <div className="flex flex-wrap gap-3">
              {official && differs(rateNum, official.rate) && <button type="button" className="font-semibold text-blue-700 underline" onClick={() => setRate(rateText(official.rate))}>Use market rate ({money2(official.rate)})</button>}
              {override && differs(rateNum, override.rate) && <button type="button" className="font-semibold text-blue-700 underline" onClick={() => setRate(rateText(override.rate))}>Use my saved rate ({money2(override.rate)})</button>}
              <button type="button" disabled={fxBusy} className="font-semibold text-slate-700 underline disabled:opacity-50" onClick={() => void loadRate(currency, true)}>Refresh market rate</button>
            </div>
          </div>
        )}
      </div>
      <p className="mt-2 text-xs text-slate-500">Your cost = price × rate + shipping and duty per item. You set the selling price later with &quot;Add to my store&quot;. {platform.id === 'dsers' && 'DSers is a tool that connects to AliExpress: export your product list from DSers as a CSV and import it here.'}</p>

      <div className="mt-4 flex gap-1 border-b border-slate-200">
        {(['link', 'csv'] as const).map((t) => (
          <button key={t} type="button" onClick={() => { setTab(t); setErr(''); setDone(''); }} className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${tab === t ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'}`}>{t === 'link' ? 'From a link' : 'From a CSV file'}</button>
        ))}
      </div>

      {tab === 'link' ? (
        <div className="mt-3 space-y-3">
          <div className="flex gap-2">
            <input className={input} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.aliexpress.com/item/…" aria-label="Product link" />
            <button type="button" disabled={busy || !url.trim()} onClick={lookup} className="shrink-0 rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Reading…' : 'Look up'}</button>
          </div>
          {looked && <p className="text-xs text-slate-600">{looked}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="sm:col-span-2"><span className={lab}>Product name</span><input className={input} value={one.name} onChange={(e) => setOne({ ...one, name: e.target.value })} /></label>
            <label><span className={lab}>Their price ({currency})</span><input className={input} inputMode="decimal" value={one.price} onChange={(e) => setOne({ ...one, price: e.target.value.replace(/[^\d.]/g, '') })} /></label>
            <label><span className={lab}>Minimum quantity</span><input className={input} inputMode="numeric" value={one.minQty} onChange={(e) => setOne({ ...one, minQty: e.target.value.replace(/\D/g, '') })} /></label>
            <label><span className={lab}>SKU / supplier code</span><input className={input} value={one.sku} onChange={(e) => setOne({ ...one, sku: e.target.value })} /></label>
            <label><span className={lab}>Category</span><input className={input} value={one.category} onChange={(e) => setOne({ ...one, category: e.target.value })} /></label>
            <label className="sm:col-span-2"><span className={lab}>Photo link</span><input className={input} value={one.photo} onChange={(e) => setOne({ ...one, photo: e.target.value })} placeholder="https://…" /></label>
            <label className="sm:col-span-2"><span className={lab}>Description</span><textarea className={input} rows={2} value={one.description} onChange={(e) => setOne({ ...one, description: e.target.value })} /></label>
          </div>
          {oneNaira > 0 && <p className="text-sm font-semibold text-slate-800">Your cost: {naira(oneNaira)} per item</p>}
          <button type="button" disabled={busy || !one.name.trim() || onePrice <= 0} onClick={() => save([{ name: one.name.trim().slice(0, 200), sku: one.sku.trim() || null, price: onePrice, photo: one.photo.trim() || null, description: one.description.trim() || null, category: one.category.trim() || null, link: url.trim() || null, minQty: Math.max(1, Math.round(num(one.minQty)) || 1) }])} className="rounded-full bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{busy ? 'Saving…' : 'Save to supplier'}</button>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <p className="text-sm text-slate-600">Works with product exports from CJdropshipping, Zendrop, Spocket, DSers and Shopify-style files. It looks for columns like Title, Price or Cost, SKU, Image, Description, Category and Link.</p>
          <label className="inline-block cursor-pointer rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800">
            Choose CSV file<input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          {fileName && <span className="ml-3 text-xs text-slate-500">{fileName}</span>}
          {csv && (
            <div className="space-y-2 rounded-xl border border-slate-200 p-3 text-sm">
              {csv.rows.length > 0 ? <p className="font-semibold text-slate-900">{csv.rows.length} product{csv.rows.length === 1 ? '' : 's'} ready{csv.skipped ? `, ${csv.skipped} duplicate row${csv.skipped === 1 ? '' : 's'} skipped` : ''}.</p> : <p className="font-semibold text-red-700">Nothing can be imported from this file.</p>}
              {csv.rows.slice(0, 3).map((r, i) => <p key={i} className="truncate text-xs text-slate-600">{r.name}: {r.price} {currency} → {rateNum > 0 ? naira(toNaira(r.price, rateNum, extraNum)) : 'enter the rate'}</p>)}
              {csv.errors.length > 0 && <ul className="max-h-28 list-disc overflow-y-auto pl-5 text-xs text-red-700">{csv.errors.slice(0, 30).map((e, i) => <li key={i}>{e}</li>)}</ul>}
            </div>
          )}
          <button type="button" disabled={busy || !csv || csv.rows.length === 0} onClick={() => csv && save(csv.rows)} className="rounded-full bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{busy ? 'Importing…' : csv && csv.rows.length ? `Import ${csv.rows.length}` : 'Import'}</button>
        </div>
      )}

      {err && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      {done && <p className="mt-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{done}</p>}
    </div>
  );
}
