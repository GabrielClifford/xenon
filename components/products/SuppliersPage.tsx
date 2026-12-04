'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, MessageCircle, Pencil, Plus, Store, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { PageSkeleton } from '@/components/Skeleton';
import SupplierImport from '@/components/products/SupplierImport';

// Uses the same suppliers table as Purchase orders: address holds the location, lead_time_days the delivery time, active=false means paused.
type Supplier = {
  id: string; name: string; contact: string | null; phone: string | null; email: string | null; location: string | null; country: string | null;
  lead: number | null; delivery_fee: number; min_order: number; notes: string | null; paused: boolean;
};
type SProduct = {
  id: string; supplier_id: string; name: string; sku: string | null; cost: number; min_qty: number; in_stock: boolean;
  category: string | null; description: string | null; photo_url: string | null; link: string | null; notes: string | null; product_id: string | null;
};

const naira = (n: number) => '₦' + Math.round(n).toLocaleString('en-NG');
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const txt = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const input = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600';

function wa(phone: string | null, text = ''): string | null {
  if (!phone) return null;
  let d = phone.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '234' + d.slice(1);
  return d.length >= 10 ? `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ''}` : null;
}
function eta(s: Supplier): string {
  const a = s.lead;
  return a ? `${a} day${a === 1 ? '' : 's'}` : 'Not set';
}
function readSupplier(r: Record<string, unknown>): Supplier {
  return {
    id: String(r.id), name: String(r.name ?? ''), contact: txt(r.contact_name), phone: txt(r.phone), email: txt(r.email), location: txt(r.address), country: txt(r.country),
    lead: r.lead_time_days == null ? null : num(r.lead_time_days) || null,
    delivery_fee: num(r.delivery_fee), min_order: num(r.min_order), notes: txt(r.notes), paused: r.active === false,
  };
}
function readSP(r: Record<string, unknown>): SProduct {
  return {
    id: String(r.id), supplier_id: String(r.supplier_id), name: String(r.name ?? ''), sku: txt(r.sku), cost: num(r.cost), min_qty: Math.max(1, num(r.min_qty) || 1),
    in_stock: r.in_stock !== false, category: txt(r.category), description: txt(r.description), photo_url: txt(r.photo_url), link: txt(r.link), notes: txt(r.notes),
    product_id: r.product_id ? String(r.product_id) : null,
  };
}
const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'product';

export default function SuppliersPage({ businessId }: { businessId: string }) {
  const sb = useMemo(() => createClient(), []);
  const [suppliers, setSuppliers] = useState<Supplier[] | null>(null);
  const [prods, setProds] = useState<SProduct[]>([]);
  const [err, setErr] = useState('');
  const [view, setView] = useState<'list' | 'compare'>('list');
  const [openId, setOpenId] = useState<string | null>(null);
  const [edit, setEdit] = useState<Partial<Supplier> | null>(null);
  const [importing, setImporting] = useState(false);

  const load = useCallback(async () => {
    const [s, p] = await Promise.all([
      sb.from('suppliers').select('*').eq('business_id', businessId).order('created_at', { ascending: false }),
      sb.from('supplier_catalog').select('*').eq('business_id', businessId).order('created_at', { ascending: false }).limit(2000),
    ]);
    if (s.error) { setErr(/does not exist|schema cache/i.test(s.error.message) ? 'Suppliers needs a one-time database update (run supplier_catalog.sql in Supabase).' : 'Could not load suppliers.'); setSuppliers([]); return; }
    setSuppliers(((s.data ?? []) as Record<string, unknown>[]).map(readSupplier));
    setProds(((p.data ?? []) as Record<string, unknown>[]).map(readSP));
  }, [sb, businessId]);
  useEffect(() => { void load(); }, [load]);

  if (!suppliers) return <PageSkeleton />;
  const open = suppliers.find((s) => s.id === openId) ?? null;

  const saveSupplier = async (d: Partial<Supplier>) => {
    const row = {
      name: String(d.name ?? '').trim(), contact_name: txt(d.contact), phone: txt(d.phone), email: txt(d.email), address: txt(d.location), country: txt(d.country),
      lead_time_days: d.lead ? Math.max(0, Math.round(num(d.lead))) : null, delivery_fee: Math.max(0, num(d.delivery_fee)), min_order: Math.max(0, num(d.min_order)),
      notes: txt(d.notes), active: d.paused !== true,
    };
    if (!row.name) { setErr('Give the supplier a name.'); return; }
    const q = d.id ? sb.from('suppliers').update(row).eq('id', d.id).eq('business_id', businessId) : sb.from('suppliers').insert({ ...row, business_id: businessId, currency: 'NGN' });
    const { error } = await q;
    if (error) { setErr(/duplicate key|suppliers_name_idx/i.test(error.message) ? 'You already have a supplier with that name.' : 'Could not save the supplier.'); return; }
    setErr(''); setEdit(null); await load();
  };
  const removeSupplier = async (s: Supplier) => {
    if (!window.confirm(`Delete ${s.name} and its product list? Products already in your store are kept.`)) return;
    const { error } = await sb.from('suppliers').delete().eq('id', s.id).eq('business_id', businessId);
    if (error) { setErr('Could not delete the supplier.'); return; }
    setOpenId(null); await load();
  };

  if (open) return <SupplierDetail sb={sb} businessId={businessId} supplier={open} products={prods.filter((p) => p.supplier_id === open.id)} onBack={() => setOpenId(null)} onEdit={() => setEdit(open)} onDelete={() => removeSupplier(open)} reload={load} edit={edit} setEdit={setEdit} saveSupplier={saveSupplier} err={err} setErr={setErr} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-full border border-slate-200 bg-white p-0.5 text-sm font-semibold">
          {(['list', 'compare'] as const).map((v) => (
            <button key={v} type="button" onClick={() => setView(v)} className={`rounded-full px-4 py-1.5 ${view === v ? 'bg-blue-600 text-white' : 'text-slate-600'}`}>{v === 'list' ? 'My suppliers' : 'Compare prices'}</button>
          ))}
        </div>
        <button type="button" onClick={() => setImporting(true)} className="ml-auto rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50">Import international</button>
        <button type="button" onClick={() => setEdit({ delivery_fee: 0, min_order: 0, country: 'Nigeria' })} className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"><Plus className="h-4 w-4" />Add supplier</button>
      </div>
      {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}

      {edit && <SupplierForm value={edit} onSave={saveSupplier} onCancel={() => { setEdit(null); setErr(''); }} />}
      {importing && <SupplierImport sb={sb} businessId={businessId} suppliers={suppliers.map((x) => ({ id: x.id, name: x.name }))} onClose={() => setImporting(false)} onDone={() => { void load(); }} />}

      {view === 'compare' ? <Compare suppliers={suppliers} prods={prods} onOpen={(id) => { setOpenId(id); setView('list'); }} /> : suppliers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="font-semibold text-slate-800">No suppliers yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">Add the wholesalers and sellers you buy from, list what they supply with your cost price, then add products to your store with your own markup.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {suppliers.map((s) => {
            const n = prods.filter((p) => p.supplier_id === s.id).length;
            const link = wa(s.phone, `Hello ${s.name}, `);
            return (
              <div key={s.id} className={`rounded-2xl border border-slate-200 bg-white p-4 ${s.paused ? 'opacity-70' : ''}`}>
                <button type="button" onClick={() => setOpenId(s.id)} className="block w-full text-left">
                  <p className="font-semibold text-slate-900">{s.name}{s.paused && <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">Paused</span>}{s.country && !/^nigeria$/i.test(s.country) && <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">{s.country}</span>}</p>
                  <p className="text-sm text-slate-500">{s.location || 'Location not set'}</p>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-xs text-slate-500">
                    <div><dt>Delivery</dt><dd className="text-sm font-semibold text-slate-800">{eta(s)}</dd></div>
                    <div><dt>Shipping</dt><dd className="text-sm font-semibold text-slate-800">{s.delivery_fee ? naira(s.delivery_fee) : 'Free'}</dd></div>
                    <div><dt>Products</dt><dd className="text-sm font-semibold text-slate-800">{n}</dd></div>
                  </dl>
                </button>
                {link && <a href={link} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-green-700"><MessageCircle className="h-4 w-4" />WhatsApp</a>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SupplierForm({ value, onSave, onCancel }: { value: Partial<Supplier>; onSave: (d: Partial<Supplier>) => void; onCancel: () => void }) {
  const [d, setD] = useState<Partial<Supplier>>(value);
  const set = (k: keyof Supplier, v: unknown) => setD((x) => ({ ...x, [k]: v }));
  const lab = 'mb-1 block text-xs font-semibold text-slate-600';
  return (
    <div className="rounded-2xl border border-blue-200 bg-white p-4">
      <p className="mb-3 font-semibold text-slate-900">{d.id ? 'Edit supplier' : 'New supplier'}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label><span className={lab}>Supplier name</span><input className={input} value={d.name ?? ''} onChange={(e) => set('name', e.target.value)} /></label>
        <label><span className={lab}>Contact person</span><input className={input} value={d.contact ?? ''} onChange={(e) => set('contact', e.target.value)} /></label>
        <label><span className={lab}>Phone / WhatsApp</span><input className={input} inputMode="tel" value={d.phone ?? ''} onChange={(e) => set('phone', e.target.value)} /></label>
        <label><span className={lab}>Email</span><input className={input} type="email" value={d.email ?? ''} onChange={(e) => set('email', e.target.value)} /></label>
        <label className="sm:col-span-2"><span className={lab}>Location (city, market)</span><input className={input} value={d.location ?? ''} onChange={(e) => set('location', e.target.value)} placeholder="e.g. Idumota, Lagos" /></label>
        <label><span className={lab}>Country</span><input className={input} value={d.country ?? ''} onChange={(e) => set('country', e.target.value)} placeholder="Nigeria" /></label>
        <label><span className={lab}>Delivery time (days)</span><input className={input} type="number" min={0} value={d.lead ?? ''} onChange={(e) => set('lead', e.target.value === '' ? null : num(e.target.value))} /></label>
        <label><span className={lab}>Shipping fee to you (₦)</span><input className={input} type="number" min={0} value={d.delivery_fee ?? 0} onChange={(e) => set('delivery_fee', num(e.target.value))} /></label>
        <label><span className={lab}>Minimum order (₦)</span><input className={input} type="number" min={0} value={d.min_order ?? 0} onChange={(e) => set('min_order', num(e.target.value))} /></label>
        <label className="sm:col-span-2"><span className={lab}>Notes</span><textarea className={input} rows={2} value={d.notes ?? ''} onChange={(e) => set('notes', e.target.value)} placeholder="Payment terms, how reliable they are, return policy…" /></label>
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={d.paused === true} onChange={(e) => set('paused', e.target.checked)} />Paused (hidden from comparisons)</label>
      </div>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={() => onSave(d)} className="rounded-full bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700">Save</button>
        <button type="button" onClick={onCancel} className="rounded-full border border-slate-200 px-5 py-2 text-sm font-semibold text-slate-700">Cancel</button>
      </div>
    </div>
  );
}

function Compare({ suppliers, prods, onOpen }: { suppliers: Supplier[]; prods: SProduct[]; onOpen: (id: string) => void }) {
  const [q, setQ] = useState('');
  const [by, setBy] = useState<'cost' | 'speed'>('cost');
  const sup = new Map(suppliers.map((s) => [s.id, s]));
  const rows = prods
    .filter((p) => { const s = sup.get(p.supplier_id); return s && !s.paused; })
    .filter((p) => `${p.name} ${p.sku ?? ''} ${p.category ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()))
    .map((p) => { const s = sup.get(p.supplier_id) as Supplier; const days = s.lead || 999; return { p, s, days, landed: p.cost + (p.min_qty > 0 ? s.delivery_fee / p.min_qty : 0) }; })
    .sort((a, b) => (by === 'cost' ? a.landed - b.landed : a.days - b.days));
  const bestCost = Math.min(...rows.filter((r) => r.p.in_stock).map((r) => r.landed), Infinity);
  const bestDays = Math.min(...rows.filter((r) => r.p.in_stock).map((r) => r.days), Infinity);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <input className={`${input} min-w-[12rem] flex-1`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a product to compare, e.g. durag" aria-label="Search products" />
        <select className={`${input} w-auto`} value={by} onChange={(e) => setBy(e.target.value as 'cost' | 'speed')} aria-label="Sort"><option value="cost">Cheapest first</option><option value="speed">Fastest first</option></select>
      </div>
      <p className="text-xs text-slate-500">Cost per item includes the supplier&apos;s shipping fee shared across their minimum quantity.</p>
      {rows.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">Nothing to compare yet. Add products to your suppliers first.</p> : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Product</th><th className="px-3 py-2">Supplier</th><th className="px-3 py-2">Cost</th><th className="px-3 py-2">With shipping</th><th className="px-3 py-2">Delivery</th><th className="px-3 py-2">Min qty</th></tr></thead>
            <tbody>
              {rows.map(({ p, s, landed, days }) => (
                <tr key={p.id} className="border-t border-slate-100">
                  <td className="px-3 py-2 font-medium text-slate-900">{p.name}{!p.in_stock && <span className="ml-2 text-xs text-red-600">Out of stock</span>}</td>
                  <td className="px-3 py-2"><button type="button" onClick={() => onOpen(s.id)} className="text-blue-700 underline">{s.name}</button></td>
                  <td className="px-3 py-2">{naira(p.cost)}</td>
                  <td className="px-3 py-2">{naira(landed)}{p.in_stock && landed === bestCost && <span className="ml-1.5 rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-700">Cheapest</span>}</td>
                  <td className="px-3 py-2">{eta(s)}{p.in_stock && days === bestDays && days !== 999 && <span className="ml-1.5 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">Fastest</span>}</td>
                  <td className="px-3 py-2">{p.min_qty}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

type Sb = ReturnType<typeof createClient>;
function SupplierDetail({ sb, businessId, supplier: s, products, onBack, onEdit, onDelete, reload, edit, setEdit, saveSupplier, err, setErr }: {
  sb: Sb; businessId: string; supplier: Supplier; products: SProduct[]; onBack: () => void; onEdit: () => void; onDelete: () => void; reload: () => Promise<void>;
  edit: Partial<Supplier> | null; setEdit: (v: Partial<Supplier> | null) => void; saveSupplier: (d: Partial<Supplier>) => void; err: string; setErr: (v: string) => void;
}) {
  const [form, setForm] = useState<Partial<SProduct> | null>(null);
  const [adding, setAdding] = useState<SProduct | null>(null);
  const [done, setDone] = useState('');
  // bring the panel the owner just opened (or the message after saving) into view, so there is no scrolling to look for it
  const formRef = useRef<HTMLDivElement>(null);
  const addRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);
  const bringIntoView = (el: HTMLElement | null, block: ScrollLogicalPosition) => { el?.scrollIntoView({ behavior: 'smooth', block }); };
  useEffect(() => { if (adding) window.setTimeout(() => bringIntoView(addRef.current, 'center'), 50); }, [adding]);
  useEffect(() => { if (form) window.setTimeout(() => bringIntoView(formRef.current, 'start'), 50); }, [form]);
  useEffect(() => { if (done) window.setTimeout(() => bringIntoView(doneRef.current, 'center'), 50); }, [done]);

  const saveProduct = async (d: Partial<SProduct>) => {
    const row = {
      name: String(d.name ?? '').trim(), sku: txt(d.sku), cost: Math.max(0, num(d.cost)), min_qty: Math.max(1, Math.round(num(d.min_qty)) || 1), in_stock: d.in_stock !== false,
      category: txt(d.category), description: txt(d.description), photo_url: txt(d.photo_url), link: txt(d.link), notes: txt(d.notes),
    };
    if (!row.name) { setErr('Give the product a name.'); return; }
    const { error } = d.id ? await sb.from('supplier_catalog').update(row).eq('id', d.id).eq('business_id', businessId) : await sb.from('supplier_catalog').insert({ ...row, business_id: businessId, supplier_id: s.id });
    if (error) { setErr('Could not save the product.'); return; }
    setErr(''); setForm(null); await reload();
  };
  const removeProduct = async (p: SProduct) => {
    if (!window.confirm(`Remove ${p.name} from this supplier's list?`)) return;
    await sb.from('supplier_catalog').delete().eq('id', p.id).eq('business_id', businessId);
    await reload();
  };
  // creates the product in the store as hidden (not yet for sale) so the owner can review it, then marks the supplier row as added
  const addToStore = async (p: SProduct, price: number) => {
    const base: Record<string, unknown> = {
      business_id: businessId, name: p.name, description: p.description, price: Math.round(price), cost: p.cost, vendor: s.name, category: p.category,
      photo_url: p.photo_url, images: p.photo_url ? [p.photo_url] : [], sku: p.sku, available: false, stock: 0,
    };
    const handle = `${slug(p.name)}-${Math.random().toString(36).slice(2, 6)}`;
    const tries = [{ ...base, handle, status: 'draft' }, { ...base, handle }, base];
    let id: string | null = null, last = '';
    for (const row of tries) {
      const { data, error } = await sb.from('products').insert(row).select('id').single();
      if (!error && data) { id = String((data as { id: string }).id); break; }
      last = error?.message ?? '';
    }
    if (!id) { setErr(`Could not add to your store. ${last}`.trim()); return; }
    await sb.from('supplier_catalog').update({ product_id: id }).eq('id', p.id).eq('business_id', businessId);
    setAdding(null); setErr(''); setDone(`${p.name} was added to All products as hidden. Open it there to add stock and make it available.`);
    await reload();
  };

  const link = wa(s.phone, `Hello ${s.name}, `);
  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600"><ArrowLeft className="h-4 w-4" />All suppliers</button>
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl font-bold text-slate-900">{s.name}</h2>
            <p className="text-sm text-slate-500">{[s.contact, s.location].filter(Boolean).join(' · ') || 'No details yet'}</p>
          </div>
          <button type="button" onClick={onEdit} aria-label="Edit supplier" className="rounded-full border border-slate-200 p-2 text-slate-600"><Pencil className="h-4 w-4" /></button>
          <button type="button" onClick={onDelete} aria-label="Delete supplier" className="rounded-full border border-slate-200 p-2 text-red-600"><Trash2 className="h-4 w-4" /></button>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-xs text-slate-500 sm:grid-cols-4">
          <div><dt>Delivery</dt><dd className="text-sm font-semibold text-slate-800">{eta(s)}</dd></div>
          <div><dt>Shipping fee</dt><dd className="text-sm font-semibold text-slate-800">{s.delivery_fee ? naira(s.delivery_fee) : 'Free'}</dd></div>
          <div><dt>Minimum order</dt><dd className="text-sm font-semibold text-slate-800">{s.min_order ? naira(s.min_order) : 'None'}</dd></div>
          <div><dt>Contact</dt><dd className="text-sm font-semibold text-slate-800">{link ? <a href={link} target="_blank" rel="noopener noreferrer" className="text-green-700">WhatsApp</a> : s.phone || s.email || 'None'}</dd></div>
        </dl>
        {s.notes && <p className="mt-3 whitespace-pre-line text-sm text-slate-600">{s.notes}</p>}
      </div>
      {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      {done && <div ref={doneRef} className="scroll-mt-24"><p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{done}</p></div>}
      {edit && <SupplierForm value={edit} onSave={saveSupplier} onCancel={() => { setEdit(null); setErr(''); }} />}

      <div className="flex items-center">
        <h3 className="font-semibold text-slate-900">Products from {s.name}</h3>
        <button type="button" onClick={() => setForm({ min_qty: 1, in_stock: true })} className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"><Plus className="h-4 w-4" />Add product</button>
      </div>
      {form && <div ref={formRef} className="scroll-mt-24"><ProductForm value={form} onSave={saveProduct} onCancel={() => { setForm(null); setErr(''); }} /></div>}
      {adding && <div ref={addRef} className="scroll-mt-24"><AddToStore p={adding} onAdd={addToStore} onCancel={() => setAdding(null)} /></div>}

      {products.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">No products listed for this supplier yet.</p> : (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {products.map((p) => {
            const order = wa(s.phone, `Hello ${s.name}, I would like to order ${p.min_qty} x ${p.name}${p.sku ? ` (${p.sku})` : ''}. Is it available?`);
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-3 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.photo_url ? <img src={p.photo_url} alt="" className="h-12 w-12 rounded-lg object-cover" /> : <span className="h-12 w-12 rounded-lg bg-slate-100" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-900">{p.name}{!p.in_stock && <span className="ml-2 text-xs text-red-600">Out of stock</span>}</p>
                  <p className="text-xs text-slate-500">Cost {naira(p.cost)} · min {p.min_qty}{p.sku ? ` · ${p.sku}` : ''}{p.product_id ? ' · In your store' : ''}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  {order && <a href={order} target="_blank" rel="noopener noreferrer" aria-label="Order on WhatsApp" className="rounded-full border border-slate-200 p-2 text-green-700"><MessageCircle className="h-4 w-4" /></a>}
                  {!p.product_id && <button type="button" onClick={() => setAdding(p)} className="inline-flex items-center gap-1 rounded-full border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700"><Store className="h-3.5 w-3.5" />Add to my store</button>}
                  <button type="button" onClick={() => setForm(p)} aria-label="Edit product" className="rounded-full border border-slate-200 p-2 text-slate-600"><Pencil className="h-4 w-4" /></button>
                  <button type="button" onClick={() => removeProduct(p)} aria-label="Remove product" className="rounded-full border border-slate-200 p-2 text-red-600"><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ProductForm({ value, onSave, onCancel }: { value: Partial<SProduct>; onSave: (d: Partial<SProduct>) => void; onCancel: () => void }) {
  const [d, setD] = useState<Partial<SProduct>>(value);
  const set = (k: keyof SProduct, v: unknown) => setD((x) => ({ ...x, [k]: v }));
  const lab = 'mb-1 block text-xs font-semibold text-slate-600';
  return (
    <div className="rounded-2xl border border-blue-200 bg-white p-4">
      <p className="mb-3 font-semibold text-slate-900">{d.id ? 'Edit product' : 'New product'}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="sm:col-span-2"><span className={lab}>Product name</span><input className={input} value={d.name ?? ''} onChange={(e) => set('name', e.target.value)} /></label>
        <label><span className={lab}>Cost price (₦, what you pay)</span><input className={input} type="number" min={0} value={d.cost ?? ''} onChange={(e) => set('cost', e.target.value === '' ? 0 : num(e.target.value))} /></label>
        <label><span className={lab}>Minimum quantity</span><input className={input} type="number" min={1} value={d.min_qty ?? 1} onChange={(e) => set('min_qty', num(e.target.value))} /></label>
        <label><span className={lab}>SKU / supplier code</span><input className={input} value={d.sku ?? ''} onChange={(e) => set('sku', e.target.value)} /></label>
        <label><span className={lab}>Category</span><input className={input} value={d.category ?? ''} onChange={(e) => set('category', e.target.value)} /></label>
        <label className="sm:col-span-2"><span className={lab}>Photo link</span><input className={input} value={d.photo_url ?? ''} onChange={(e) => set('photo_url', e.target.value)} placeholder="https://…" /></label>
        <label className="sm:col-span-2"><span className={lab}>Description</span><textarea className={input} rows={2} value={d.description ?? ''} onChange={(e) => set('description', e.target.value)} /></label>
        <label className="sm:col-span-2"><span className={lab}>Supplier page link (optional)</span><input className={input} value={d.link ?? ''} onChange={(e) => set('link', e.target.value)} /></label>
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={d.in_stock !== false} onChange={(e) => set('in_stock', e.target.checked)} />Supplier has it in stock</label>
      </div>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={() => onSave(d)} className="rounded-full bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700">Save</button>
        <button type="button" onClick={onCancel} className="rounded-full border border-slate-200 px-5 py-2 text-sm font-semibold text-slate-700">Cancel</button>
      </div>
    </div>
  );
}

function AddToStore({ p, onAdd, onCancel }: { p: SProduct; onAdd: (p: SProduct, price: number) => void; onCancel: () => void }) {
  const [markup, setMarkup] = useState(40);
  const [price, setPrice] = useState<number | null>(null);
  const price0 = Math.ceil((p.cost * (1 + markup / 100)) / 50) * 50;
  const final = price ?? price0;
  const profit = final - p.cost;
  const margin = final > 0 ? (profit / final) * 100 : 0;
  return (
    <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4">
      <p className="font-semibold text-slate-900">Add {p.name} to your store</p>
      <p className="text-sm text-slate-500">Your cost is {naira(p.cost)}. Pick a markup or type your own selling price.</p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label><span className="mb-1 block text-xs font-semibold text-slate-600">Markup %</span><input className={`${input} w-28`} type="number" min={0} value={markup} onChange={(e) => { setMarkup(Math.max(0, num(e.target.value))); setPrice(null); }} /></label>
        <label><span className="mb-1 block text-xs font-semibold text-slate-600">Selling price (₦)</span><input className={`${input} w-36`} type="number" min={0} value={final} onChange={(e) => setPrice(Math.max(0, num(e.target.value)))} /></label>
        <p className={`pb-2 text-sm font-semibold ${profit > 0 ? 'text-green-700' : 'text-red-600'}`}>Profit {naira(profit)} per item ({margin.toFixed(0)}% margin)</p>
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" disabled={final <= 0} onClick={() => onAdd(p, final)} className="rounded-full bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">Add to my store</button>
        <button type="button" onClick={onCancel} className="rounded-full border border-slate-200 px-5 py-2 text-sm font-semibold text-slate-700">Cancel</button>
      </div>
    </div>
  );
}
