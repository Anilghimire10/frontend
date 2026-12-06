'use client';

import { useRef, useState } from 'react';
import { Barcode, Download, ImagePlus, Pencil, Plus, Store, Trash2, Upload } from 'lucide-react';
import { getMessage, patch, post, request } from '@/lib/api';
import { money, safeArray } from '@/lib/pos/format';
import type { Category, Product } from '@/lib/pos/types';
import { usePos } from '@/providers/pos-provider';
import { EmptyInline, Modal, PageFrame } from '../ui';
import { CatalogTabs } from './catalog-tabs';
import { ErrorNotice, useListResource } from './resource-ui';

type ProductRow = Product & { sku?: string | null; barcode?: string | null; brand?: string | null; unit?: string; costPrice?: number | string; reorderLevel?: number | string; isActive?: boolean; stockTracked?: boolean; taxId?: string | null; stockItems?: { storeId: string; quantity?: number | string }[] };
type StoreOption = { id: string; name: string };
type TaxOption = { id: string; name: string; rate: number | string; isActive: boolean };
type ProductForm = { name: string; sku: string; barcode: string; description: string; categoryIds: string[]; sellingPrice: string; costPrice: string; unit: string; taxId: string; taxRate: string; reorderLevel: string; imageUrl: string; stockTracked: boolean; isTaxable: boolean };
const BLANK: ProductForm = { name: '', sku: '', barcode: '', description: '', categoryIds: [], sellingPrice: '', costPrice: '', unit: 'pcs', taxId: '', taxRate: '0', reorderLevel: '0', imageUrl: '', stockTracked: true, isTaxable: true };

function parseCsv(text: string) {
  const records: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"' && quoted && text[i + 1] === '"') { cell += '"'; i += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) { row.push(cell); cell = ''; }
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell); cell = '';
      if (row.some((part) => part.trim())) records.push(row);
      row = [];
    } else cell += char;
  }
  row.push(cell);
  if (row.some((part) => part.trim())) records.push(row);
  if (records.length < 2) return [];
  const headers = records[0].map((header) => header.trim());
  return records.slice(1).map((record) => Object.fromEntries(headers.map((header, index) => [header, record[index]?.trim() ?? ''])));
}

export function ProductsScreen() {
  const pos = usePos();
  const { rows, setRows, loading, error, setError, refresh } = useListResource<ProductRow>('/products?limit=100&activeOnly=false');
  const categoriesResource = useListResource<Category>('/categories');
  const storesResource = useListResource<StoreOption>('/stores');
  const taxesResource = useListResource<TaxOption>('/taxes');
  const importRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<ProductForm>(BLANK);
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [dialog, setDialog] = useState(false);
  const [storeProduct, setStoreProduct] = useState<ProductRow | null>(null);
  const [variantProduct, setVariantProduct] = useState<ProductRow | null>(null);
  const [variantText, setVariantText] = useState('Size=Small|Medium|Large');
  const [barcode, setBarcode] = useState('');
  const [barcodeResult, setBarcodeResult] = useState<ProductRow | null>(null);
  const [busy, setBusy] = useState(false);

  function openForm(row?: ProductRow) {
    setEditing(row ?? null);
    setForm(row ? { name: row.name, sku: row.sku ?? '', barcode: row.barcode ?? '', description: row.description ?? '', categoryIds: row.categories?.map((category) => category.id) ?? [], sellingPrice: String(row.sellingPrice ?? 0), costPrice: String(row.costPrice ?? 0), unit: row.unit ?? 'pcs', taxId: row.taxId ?? '', taxRate: String(row.taxRate ?? 0), reorderLevel: String(row.reorderLevel ?? 0), imageUrl: row.imageUrl ?? '', stockTracked: row.stockTracked !== false, isTaxable: row.isTaxable !== false } : BLANK);
    setDialog(true);
  }
  async function save() {
    if (!form.name.trim() || !Number.isFinite(Number(form.sellingPrice))) return;
    setBusy(true); setError('');
    try {
      const body = { name: form.name.trim(), sku: form.sku.trim() || undefined, barcode: form.barcode.trim() || undefined, description: form.description.trim() || undefined, categoryIds: form.categoryIds, sellingPrice: Number(form.sellingPrice), costPrice: Number(form.costPrice || 0), unit: form.unit, taxId: form.taxId || null, taxRate: Number(form.taxRate || 0), reorderLevel: Number(form.reorderLevel || 0), imageUrl: form.imageUrl.trim() || undefined, stockTracked: form.stockTracked, isTaxable: form.isTaxable };
      const saved = await (editing ? patch<ProductRow>(`/products/${editing.id}`, body) : post<ProductRow>('/products', body));
      setRows((current) => editing ? current.map((row) => row.id === saved.id ? { ...row, ...saved } : row) : [saved, ...current]);
      setDialog(false); pos.flash(editing ? 'Product updated' : 'Product added');
    } catch (reason) { setError(getMessage(reason)); }
    finally { setBusy(false); }
  }
  async function remove(row: ProductRow) {
    if (!window.confirm(`Deactivate ${row.name}? Its sales and stock history will be retained.`)) return;
    try { await request(`/products/${row.id}`, { method: 'DELETE' }); setRows((current) => current.map((item) => item.id === row.id ? { ...item, isActive: false } : item)); pos.flash('Product deactivated'); }
    catch (reason) { setError(getMessage(reason)); }
  }
  async function lookupBarcode() {
    if (!barcode.trim()) return;
    setError(''); setBarcodeResult(null);
    try { setBarcodeResult(await request<ProductRow>(`/products/barcode/${encodeURIComponent(barcode.trim())}`)); }
    catch (reason) { setError(getMessage(reason)); }
  }
  async function uploadImage(file?: File) {
    if (!file) return;
    setBusy(true);
    try {
      const body = new FormData(); body.set('image', file);
      const response = await fetch('/api/products/upload-image', { method: 'POST', body, credentials: 'same-origin' });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok || typeof result !== 'object' || result === null || !('imageUrl' in result) || typeof result.imageUrl !== 'string') throw new Error('The image could not be uploaded.');
      setForm((current) => ({ ...current, imageUrl: result.imageUrl as string }));
    } catch (reason) { setError(getMessage(reason)); }
    finally { setBusy(false); }
  }
  async function importFile(file?: File) {
    if (!file) return;
    setBusy(true); setError('');
    try {
      const items = parseCsv(await file.text());
      if (!items.length) throw new Error('The CSV needs a header row and at least one product row.');
      await post('/products/import', { items }); await refresh(); pos.flash(`${items.length} product rows imported`);
    } catch (reason) { setError(getMessage(reason)); }
    finally { setBusy(false); if (importRef.current) importRef.current.value = ''; }
  }
  async function saveStores(storeIds: string[]) {
    if (!storeProduct) return;
    try { await request(`/products/${storeProduct.id}/stores`, { method: 'PUT', body: JSON.stringify({ storeIds }) }); setStoreProduct(null); pos.flash('Product stores updated'); }
    catch (reason) { setError(getMessage(reason)); }
  }
  async function generateVariants() {
    if (!variantProduct) return;
    const options = variantText.split('\n').map((line) => {
      const [name, values] = line.split('=');
      return { name: name?.trim(), values: (values ?? '').split('|').map((value) => value.trim()).filter(Boolean) };
    }).filter((item) => item.name && item.values.length);
    if (!options.length) return;
    setBusy(true);
    try { const created = safeArray<ProductRow>(await post<unknown>(`/products/${variantProduct.id}/variants`, { options })); setRows((current) => [...created, ...current]); setVariantProduct(null); pos.flash(`${created.length} variants created`); }
    catch (reason) { setError(getMessage(reason)); }
    finally { setBusy(false); }
  }

  return <PageFrame title="Products" description="Items, prices, and availability for the register." actions={<><a className="secondary-button" href="/api/products/export" download><Download size={15} />Export CSV</a><button className="secondary-button" onClick={() => importRef.current?.click()} disabled={busy} type="button"><Upload size={15} />Import CSV</button><button className="checkout-button" onClick={() => openForm()} type="button"><Plus size={16} />Add product</button><input ref={importRef} hidden type="file" accept=".csv,text/csv" onChange={(event) => void importFile(event.target.files?.[0])} /></>}>
    <CatalogTabs />
    <ErrorNotice error={error || categoriesResource.error || storesResource.error || taxesResource.error} />
    <div className="product-tools"><form className="search-field" onSubmit={(event) => { event.preventDefault(); void lookupBarcode(); }}><Barcode size={17} /><input value={barcode} onChange={(event) => setBarcode(event.target.value)} placeholder="Look up a barcode" aria-label="Look up a barcode" /><button type="submit">Find</button></form><span>{rows.length} products</span></div>
    {barcodeResult && <button className="barcode-result" onClick={() => openForm(barcodeResult)} type="button"><b>{barcodeResult.name}</b><span>{barcodeResult.barcode}</span><span>{money(barcodeResult.sellingPrice, pos.currency, pos.locale)}</span><Pencil size={15} /></button>}
    <div className="table-card"><div className="data-header product-admin-header"><span>Product</span><span>SKU / barcode</span><span>Category</span><span>Cost</span><span>Price</span><span>Stock</span><span>Actions</span></div>
      {rows.length ? rows.map((row) => <div className="data-row product-admin-row" key={row.id}><span><b>{row.name}</b>{row.isActive === false && <small className="muted">Inactive</small>}</span><span>{row.sku || row.barcode || '—'}</span><span>{row.categories?.map((category) => category.name).join(', ') || '—'}</span><span>{money(row.costPrice, pos.currency, pos.locale)}</span><b>{money(row.sellingPrice, pos.currency, pos.locale)}</b><span>{row.stockTracked === false ? 'Recipe' : row.stockItems?.reduce((sum, item) => sum + Number(item.quantity ?? 0), 0) ?? '—'} {row.unit}</span><span className="row-actions"><button className="icon-button" aria-label={`Edit ${row.name}`} onClick={() => openForm(row)} type="button"><Pencil size={15} /></button><button className="icon-button" aria-label={`Assign ${row.name} to stores`} onClick={() => setStoreProduct(row)} type="button"><Store size={15} /></button><button className="icon-button" aria-label={`Create variants for ${row.name}`} onClick={() => setVariantProduct(row)} type="button"><Plus size={15} /></button><button className="icon-button danger-icon" aria-label={`Deactivate ${row.name}`} onClick={() => void remove(row)} type="button"><Trash2 size={15} /></button></span></div>) : !loading && !error ? <EmptyInline title="No products yet" body="Add a product to make it available to inventory and the register." /> : <div className="table-placeholder">{loading ? 'Loading products…' : <button className="text-button" onClick={() => void refresh()} type="button">Reload</button>}</div>}
    </div>
    {dialog && <Modal title={editing ? 'Edit product' : 'Add a product'} onClose={() => setDialog(false)}>
      <label className="field-label">Product name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} maxLength={200} autoFocus required /></label>
      <div className="field-row"><label className="field-label">SKU<input value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} maxLength={100} /></label><label className="field-label">Barcode<input value={form.barcode} onChange={(event) => setForm({ ...form, barcode: event.target.value })} maxLength={100} /></label></div>
      <label className="field-label">Description<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} maxLength={2000} /></label>
      <label className="field-label">Categories<select multiple value={form.categoryIds} onChange={(event) => setForm({ ...form, categoryIds: Array.from(event.target.selectedOptions, (option) => option.value) })}>{categoriesResource.rows.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
      <div className="field-row"><label className="field-label">Selling price<input type="number" min="0" step="0.01" value={form.sellingPrice} onChange={(event) => setForm({ ...form, sellingPrice: event.target.value })} required /></label><label className="field-label">Cost price<input type="number" min="0" step="0.01" value={form.costPrice} onChange={(event) => setForm({ ...form, costPrice: event.target.value })} /></label></div>
      <div className="field-row"><label className="field-label">Unit<input value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} maxLength={20} required /></label><label className="field-label">Reorder level<input type="number" min="0" step="1" value={form.reorderLevel} onChange={(event) => setForm({ ...form, reorderLevel: event.target.value })} /></label></div>
      <label className="field-label">Tax rate<select value={form.taxId} onChange={(event) => { const selected = taxesResource.rows.find((tax) => tax.id === event.target.value); setForm({ ...form, taxId: event.target.value, taxRate: String(selected?.rate ?? 0) }); }}><option value="">No linked tax ({form.taxRate}%)</option>{taxesResource.rows.filter((tax) => tax.isActive).map((tax) => <option key={tax.id} value={tax.id}>{tax.name} ({tax.rate}%)</option>)}</select></label>
      <label className="field-label">Image URL<input value={form.imageUrl} onChange={(event) => setForm({ ...form, imageUrl: event.target.value })} maxLength={2048} placeholder="https://…" /></label>
      <label className="secondary-button upload-image-button"><ImagePlus size={15} />Upload image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void uploadImage(event.target.files?.[0])} /></label>
      <label className="check-field"><input type="checkbox" checked={form.stockTracked} onChange={(event) => setForm({ ...form, stockTracked: event.target.checked })} />Track this product&apos;s stock</label>
      <label className="check-field"><input type="checkbox" checked={form.isTaxable} onChange={(event) => setForm({ ...form, isTaxable: event.target.checked })} />Apply tax to sales</label>
      <button className="checkout-button full-button" disabled={busy || !form.name.trim() || !form.sellingPrice} onClick={() => void save()} type="button">{busy ? 'Saving…' : 'Save product'}</button>
    </Modal>}
    {storeProduct && <StoreAssignmentModal product={storeProduct} stores={storesResource.rows} onClose={() => setStoreProduct(null)} onSave={saveStores} />}
    {variantProduct && <Modal title={`Variants for ${variantProduct.name}`} description="Enter one option per line. Values separated by | create a variant for each combination." onClose={() => setVariantProduct(null)}><label className="field-label">Variant options<textarea rows={5} value={variantText} onChange={(event) => setVariantText(event.target.value)} placeholder={'Size=Small|Medium|Large\nColour=Black|Blue'} /></label><button className="checkout-button full-button" disabled={busy} onClick={() => void generateVariants()} type="button">Create variants</button></Modal>}
  </PageFrame>;
}

function StoreAssignmentModal({ product, stores, onClose, onSave }: { product: ProductRow; stores: StoreOption[]; onClose: () => void; onSave: (ids: string[]) => Promise<void> }) {
  const [selected, setSelected] = useState(product.stockItems?.map((row) => row.storeId) ?? []);
  return <Modal title={`Stores for ${product.name}`} onClose={onClose}><p className="muted">Choose the branches that carry this product. Stock history prevents removing a branch that still has stock.</p>{stores.map((store) => <label className="check-field" key={store.id}><input type="checkbox" checked={selected.includes(store.id)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, store.id] : current.filter((id) => id !== store.id))} />{store.name}</label>)}<button className="checkout-button full-button" disabled={!selected.length} onClick={() => void onSave(selected)} type="button">Save store assignment</button></Modal>;
}
