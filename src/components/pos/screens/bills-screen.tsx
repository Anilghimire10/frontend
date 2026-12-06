'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Mail, Printer, ReceiptText, RotateCcw, Search, Ticket } from 'lucide-react';
import { getMessage, query, request } from '@/lib/api';
import { money, shortDate } from '@/lib/pos/format';
import type { Sale } from '@/lib/pos/types';
import { usePos } from '@/providers/pos-provider';
import { Modal, PageFrame } from '../ui';
import { ErrorNotice, ResourceStatus } from './resource-ui';

type BillLine = {
  id: string;
  productId?: string;
  name?: string;
  productName?: string;
  product?: { name?: string };
  quantity: number | string;
  unitPrice: number | string;
  lineTotal?: number | string;
  returnedQuantity?: number | string;
  returnedQty?: number | string;
  modifiers?: { optionName?: string; name?: string; priceDelta?: number | string }[];
};
type BillRecord = Omit<Sale, 'items'> & {
  subtotal?: number | string;
  taxTotal?: number | string;
  discountTotal?: number | string;
  refundedTotal?: number | string;
  paymentMethod?: string;
  items?: BillLine[];
  payments?: { method: string; amount: number | string }[];
  store?: { name?: string };
  business?: { name?: string; taxId?: string | null };
};
type BillList = { data?: BillRecord[]; meta?: { total?: number; revenue?: number; todayRevenue?: number; todayCount?: number } };
type ReturnQuote = { refund: number; closesSale: boolean; defaultMethod: string };

const STATUS_LABEL: Record<string, string> = {
  PAID: 'Paid',
  HELD: 'Open ticket',
  DUE: 'Credit',
  PARTIAL: 'Part paid',
  RETURNED: 'Returned',
  PARTIALLY_RETURNED: 'Part returned',
};

export function BillsScreen() {
  const pos = usePos();
  const [rows, setRows] = useState<BillRecord[]>([]);
  const [meta, setMeta] = useState<BillList['meta']>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [active, setActive] = useState<BillRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [quote, setQuote] = useState<ReturnQuote | null>(null);
  const [returnLines, setReturnLines] = useState<Record<string, string>>({});
  const [returnReason, setReturnReason] = useState('');
  const [email, setEmail] = useState('');
  const [emailOpen, setEmailOpen] = useState(false);
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const result = await request<BillList | BillRecord[]>(`/sales${query({ page: 1, limit: 60, search: search.trim(), status })}`);
      setRows(Array.isArray(result) ? result : result.data ?? []);
      setMeta(Array.isArray(result) ? undefined : result.meta);
      setError('');
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    let alive = true;
    const timer = window.setTimeout(() => { if (alive) void refresh(); }, 0);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [refresh]);

  async function openBill(bill: BillRecord) {
    setDetailLoading(true);
    setQuote(null);
    try {
      setActive(await request<BillRecord>(`/sales/${bill.id}`));
      setReturnLines({});
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setDetailLoading(false);
    }
  }

  async function previewReturn() {
    if (!active) return;
    const lines = Object.entries(returnLines).filter(([, amount]) => Number(amount) > 0).map(([id, amount]) => `${id}:${Number(amount)}`).join(',');
    if (!lines) return;
    try {
      const params = new URLSearchParams({ lines });
      setQuote(await request<ReturnQuote>(`/sales/${active.id}/return-quote?${params.toString()}`));
    } catch (reason) {
      setError(getMessage(reason));
    }
  }

  async function completeReturn() {
    if (!active || !quote) return;
    const items = Object.entries(returnLines).filter(([, amount]) => Number(amount) > 0).map(([saleItemId, amount]) => ({ saleItemId, quantity: Number(amount), restock: true }));
    try {
      await request(`/sales/${active.id}/return`, { method: 'POST', body: JSON.stringify({ items, reason: returnReason.trim() || undefined, refundMethod: quote.defaultMethod }) });
      setQuote(null);
      setReturnReason('');
      await refresh();
      await openBill(active);
      setNotice('Return recorded');
      window.setTimeout(() => setNotice(''), 2600);
    } catch (reason) {
      setError(getMessage(reason));
    }
  }

  async function reprint() {
    if (!active) return;
    try {
      setActive(await request<BillRecord>(`/sales/${active.id}/reprint`, { method: 'POST' }));
      setNotice('Receipt ready to print');
      window.setTimeout(() => setNotice(''), 2600);
    } catch (reason) {
      setError(getMessage(reason));
    }
  }

  async function sendReceipt() {
    if (!active) return;
    try {
      await request(`/sales/${active.id}/email-receipt`, { method: 'POST', body: JSON.stringify(email ? { email } : {}) });
      setEmailOpen(false);
      setNotice('Receipt email sent');
      window.setTimeout(() => setNotice(''), 2600);
    } catch (reason) {
      setError(getMessage(reason));
    }
  }

  return <PageFrame title="Bills" description="Receipts, open tickets, and returns." actions={
    <button className="secondary-button" onClick={() => void refresh()} type="button">Refresh</button>
  }>
    <ErrorNotice error={error} />
    {notice && <div className="resource-notice" role="status">{notice}</div>}
    {pos.isManager && <div className="sales-summary-strip">
      <span><small>Bills found</small><b>{meta?.total ?? rows.length}</b></span>
      <span><small>Net revenue</small><b>{money(meta?.revenue, pos.currency, pos.locale)}</b></span>
      <span><small>Today</small><b>{money(meta?.todayRevenue, pos.currency, pos.locale)}</b></span>
    </div>}
    <div className="sales-toolbar">
      <label className="search-field"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search bill number" aria-label="Search bills" /></label>
      <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter bills">
        <option value="">All bills</option>
        <option value="paid">Paid</option>
        <option value="held">Open tickets</option>
        <option value="due">Credit due</option>
        <option value="partial">Part paid</option>
        <option value="return">Returns</option>
      </select>
    </div>
    <div className="sales-list bills-list">
      {rows.map((bill) => {
        const isHeld = bill.status === 'HELD';
        const label = STATUS_LABEL[bill.status ?? ''] ?? (bill.paymentMethod ?? 'Paid');
        return <button className={`sale-history-row ${isHeld ? 'bill-held' : ''}`} key={bill.id} onClick={() => void openBill(bill)} type="button">
          <span className={`bill-mark ${isHeld ? 'held' : ''}`}>{isHeld ? <Ticket size={17} /> : <ReceiptText size={17} />}</span>
          <span className="bill-main"><b>{bill.receiptNo ?? bill.code ?? 'Bill'}</b><small>{bill.customer?.name ?? 'Walk-in customer'} · {shortDate(bill.createdAt, pos.locale)}</small></span>
          <span className={`status-pill ${isHeld ? 'status-new' : bill.status === 'RETURNED' ? 'status-unavailable' : 'status-ready'}`}>{label}</span>
          <strong>{money(bill.total, pos.currency, pos.locale)}</strong>
          <ArrowRight size={16} />
        </button>;
      })}
      {!rows.length && <ResourceStatus loading={loading} error={error} empty={{ title: 'No bills found', body: 'Completed bills and saved tickets will appear here.' }} onRetry={() => void refresh()} />}
      {rows.length > 0 && meta?.total && rows.length < meta.total && <button className="secondary-button full-button" onClick={() => setError('Showing the latest 60 bills. Search a bill number to narrow the list.')} type="button">Showing {rows.length} of {meta.total}</button>}
    </div>

    {detailLoading && <div className="loading-state">Loading bill…</div>}
    {active && <Modal title={active.receiptNo ?? active.code ?? 'Bill detail'} description={`${shortDate(active.createdAt, pos.locale)} · ${active.customer?.name ?? 'Walk-in customer'} · ${active.store?.name ?? 'Store'}`} onClose={() => { setActive(null); setQuote(null); }}>
      {active.status === 'HELD' && <div className="held-bill-note">
        <span><Ticket size={16} /><span><b>This is still an open ticket</b><small>It has not been paid yet. Take payment from the Open tickets list on Home.</small></span></span>
        <button className="checkout-button" onClick={() => { setActive(null); pos.navigate('pos'); }} type="button">Go to Home <ArrowRight size={15} /></button>
      </div>}
      <div className="receipt-lines">{(active.items ?? []).map((item) => <div key={item.id}>
        <span>{item.quantity} × {item.name ?? item.productName ?? item.product?.name ?? 'Item'}</span>
        <b>{money(item.lineTotal ?? Number(item.unitPrice) * Number(item.quantity), pos.currency, pos.locale)}</b>
        {item.modifiers?.length ? <small>{item.modifiers.map((modifier) => modifier.optionName ?? modifier.name).filter(Boolean).join(', ')}</small> : null}
        {Number(item.returnedQty ?? item.returnedQuantity) > 0 && <small>Returned {item.returnedQty ?? item.returnedQuantity}</small>}
      </div>)}</div>
      <div className="bill-totals">
        {active.subtotal !== undefined && <div><span>Subtotal</span><b>{money(active.subtotal, pos.currency, pos.locale)}</b></div>}
        {Number(active.discountTotal ?? 0) > 0 && <div><span>Discount</span><b>−{money(active.discountTotal, pos.currency, pos.locale)}</b></div>}
        {Number(active.taxTotal ?? 0) > 0 && <div><span>Tax</span><b>{money(active.taxTotal, pos.currency, pos.locale)}</b></div>}
        {Number(active.refundedTotal ?? 0) > 0 && <div><span>Refunded</span><b>−{money(active.refundedTotal, pos.currency, pos.locale)}</b></div>}
      </div>
      <div className="receipt-total"><span>Total {active.status === 'HELD' ? 'due' : 'paid'} · {active.paymentMethod ?? 'Payment'}</span><strong>{money(active.total, pos.currency, pos.locale)}</strong></div>
      <div className="modal-actions">
        <button className="secondary-button" onClick={() => void reprint()} type="button"><Printer size={15} />Reprint</button>
        <button className="secondary-button" onClick={() => { setEmail(active.customer?.name ? '' : ''); setEmailOpen(true); }} type="button"><Mail size={15} />Email</button>
      </div>
      {active.status !== 'RETURNED' && active.status !== 'HELD' && (active.items ?? []).length > 0 && <div className="return-panel">
        <h3><RotateCcw size={15} />Return items</h3>
        {active.items?.map((item) => <label className="return-line" key={item.id}>
          <span>{item.name ?? item.productName ?? item.product?.name ?? 'Item'}<small>Sold {item.quantity}{Number(item.returnedQty ?? item.returnedQuantity) ? ` · returned ${item.returnedQty ?? item.returnedQuantity}` : ''}</small></span>
          <input aria-label={`Quantity to return: ${item.name ?? item.productName ?? item.product?.name ?? 'item'}`} type="number" min="0" max={Math.max(0, Number(item.quantity) - Number(item.returnedQty ?? item.returnedQuantity ?? 0))} step="0.001" value={returnLines[item.id] ?? ''} onChange={(event) => { setReturnLines((current) => ({ ...current, [item.id]: event.target.value })); setQuote(null); }} />
        </label>)}
        <label className="field-label">Reason<input value={returnReason} onChange={(event) => setReturnReason(event.target.value)} maxLength={200} placeholder="Optional" /></label>
        <button className="secondary-button full-button" onClick={() => void previewReturn()} disabled={!Object.values(returnLines).some((value) => Number(value) > 0)} type="button">Preview refund</button>
        {quote && <div className="return-quote"><span>Refund to {quote.defaultMethod}<b>{money(quote.refund, pos.currency, pos.locale)}</b></span><button className="checkout-button" onClick={() => void completeReturn()} type="button">Confirm return</button></div>}
      </div>}
    </Modal>}
    {emailOpen && active && <Modal title="Email receipt" description="Send this receipt to the customer." onClose={() => setEmailOpen(false)}>
      <label className="field-label">Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="customer@example.com" /></label>
      <button className="checkout-button full-button" onClick={() => void sendReceipt()} type="button">Send receipt</button>
    </Modal>}
  </PageFrame>;
}
