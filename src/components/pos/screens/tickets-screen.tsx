'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowRight, ChefHat, Clock3, CreditCard, DollarSign, ReceiptText, Table2, Ticket, Trash2, Users, WalletCards } from 'lucide-react';
import { getMessage, request } from '@/lib/api';
import { money, safeArray, shortDate } from '@/lib/pos/format';
import type { DiningItem, PaymentMethod, Sale, Session } from '@/lib/pos/types';
import { usePos } from '@/providers/pos-provider';
import { EmptyInline, Modal, PageFrame } from '../ui';

type TicketDetail = Sale & {
  subtotal?: number | string;
  taxTotal?: number | string;
  discountTotal?: number | string;
  items?: DiningItem[];
};

export function TicketsScreen() {
  return <PageFrame title="Open tickets" description="Saved orders and open table checks.">
    <OpenTicketsPanel heading={false} />
  </PageFrame>;
}

/**
 * The live list of saved tickets and open table checks. Shared by the
 * dedicated tickets route and the Home register, where it sits directly
 * below the product grid.
 */
export function OpenTicketsPanel({ heading = true }: { heading?: boolean }) {
  const pos = usePos();
  const [detail, setDetail] = useState<TicketDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const heldTotal = pos.heldSales.reduce((sum, sale) => sum + Number(sale.total ?? 0), 0);
  const tableTotal = pos.sessions.reduce((sum, session) => sum + Number(session.totals?.total ?? 0), 0);

  async function openHeld(sale: Sale) {
    setDetailLoading(true);
    setDetailError('');
    setDetail(null);
    try {
      setDetail(await request<TicketDetail>(`/sales/${sale.id}`));
    } catch (reason) {
      setDetailError(getMessage(reason));
    } finally {
      setDetailLoading(false);
    }
  }

  async function pay() {
    if (!detail) return;
    const paid = await pos.payHeldSale(detail, method);
    if (paid) setDetail(null);
  }

  async function discard() {
    if (!detail) return;
    if (!window.confirm(`Discard ticket ${detail.receiptNo ?? detail.code ?? ''}?`)) return;
    await pos.discardHeldSale(detail);
    setDetail(null);
  }

  return <section className={`home-tickets ${heading ? '' : 'home-tickets-plain'}`} aria-label="Open tickets">
    {heading && <div className="section-header">
      <h2>Open tickets <span className="section-count">{pos.heldSales.length + pos.sessions.length}</span></h2>
      <button className="text-button" onClick={() => void pos.refreshRegister()} type="button">Refresh</button>
    </div>}

    <div className="tickets-summary">
      <span><span className="ticket-summary-icon"><Ticket size={18} /></span><span><small>Saved tickets</small><b>{pos.heldSales.length}</b></span></span>
      <span><span className="ticket-summary-icon teal"><Table2 size={18} /></span><span><small>Table checks</small><b>{pos.sessions.length}</b></span></span>
      <span><span className="ticket-summary-icon sand"><Clock3 size={18} /></span><span><small>Open value</small><b>{money(heldTotal + tableTotal, pos.currency, pos.locale)}</b></span></span>
    </div>

    {detailError && <div className="resource-error" role="alert">{detailError}</div>}

    {pos.heldSales.length > 0 && <>
      <div className="section-header"><h2>Saved tickets <span className="section-count">{pos.heldSales.length}</span></h2><span className="muted">Tap a ticket to take payment</span></div>
      <div className="ticket-grid">
        {pos.heldSales.map((sale) => <button className="ticket-card" key={sale.id} onClick={() => void openHeld(sale)} disabled={pos.busy} type="button">
          <span className="ticket-card-top"><span className="ticket-mark"><ReceiptText size={17} /></span><span className="status-pill status-new">Saved</span></span>
          <b>{sale.receiptNo ?? sale.code ?? 'Saved ticket'}</b>
          <span>{sale.customer?.name ?? 'Walk-in customer'} · {shortDate(sale.createdAt, pos.locale)}</span>
          <div className="ticket-card-foot"><strong>{money(sale.total, pos.currency, pos.locale)}</strong><em>Take payment <ArrowRight size={14} /></em></div>
        </button>)}
      </div>
    </>}

    {pos.sessions.length > 0 && <>
      <div className={`section-header ${pos.heldSales.length ? 'section-gap' : ''}`}><h2>Table checks <span className="section-count">{pos.sessions.length}</span></h2><span className="muted">Dine in</span></div>
      <div className="ticket-table-list">
        {pos.sessions.map((session) => <button className="ticket-table-row" key={session.id} onClick={() => void pos.openDiningCheck(session)} disabled={pos.busy} type="button">
          <span className="ticket-table-mark"><Table2 size={17} /></span>
          <span className="ticket-table-main"><b>{session.table?.name ?? session.table?.code ?? session.code}</b><small>{session.code} · {session.guestCount ?? 1} guests · {shortDate(session.openedAt, pos.locale)}</small></span>
          <span className="ticket-table-items"><Users size={14} />{sessionItemCount(session)} items</span>
          <strong>{money(session.totals?.total, pos.currency, pos.locale)}</strong>
          <ArrowRight size={16} />
        </button>)}
      </div>
    </>}

    {!pos.heldSales.length && !pos.sessions.length && <EmptyInline title="No open tickets" body="Save a cart or start a table check and it will wait for you here." />}

    {detailLoading && <div className="loading-state">Loading ticket…</div>}
    {detail && <Modal title={detail.receiptNo ?? detail.code ?? 'Saved ticket'} description={`${shortDate(detail.createdAt, pos.locale)} · ${detail.customer?.name ?? 'Walk-in customer'}`} onClose={() => setDetail(null)}>
      <div className="ticket-detail-lines">
        {safeArray<DiningItem>(detail.items).map((item, index) => <div key={item.id ?? `${item.productId ?? 'line'}-${index}`}>
          <span>{Number(item.quantity)} × {item.name ?? item.productName ?? item.product?.name ?? 'Item'}</span>
          <b>{money(item.lineTotal ?? Number(item.unitPrice ?? 0) * Number(item.quantity ?? 1), pos.currency, pos.locale)}</b>
        </div>)}
      </div>
      <div className="ticket-detail-totals">
        {detail.subtotal !== undefined && <div><span>Subtotal</span><b>{money(detail.subtotal, pos.currency, pos.locale)}</b></div>}
        {detail.taxTotal !== undefined && Number(detail.taxTotal) > 0 && <div><span>Tax</span><b>{money(detail.taxTotal, pos.currency, pos.locale)}</b></div>}
        <div className="ticket-detail-total"><span>Total due</span><strong>{money(detail.total, pos.currency, pos.locale)}</strong></div>
      </div>
      <div className="payment-method-label">Payment method</div>
      <div className="payment-choices ticket-payment-choices">
        <TicketPaymentChoice label="Cash" method="CASH" icon={<DollarSign size={15} />} selected={method === 'CASH'} onSelect={setMethod} />
        <TicketPaymentChoice label="Card" method="CARD" icon={<CreditCard size={15} />} selected={method === 'CARD'} onSelect={setMethod} />
        <TicketPaymentChoice label="QR" method="MOBILE" icon={<WalletCards size={15} />} selected={method === 'MOBILE'} onSelect={setMethod} />
      </div>
      <div className="modal-actions ticket-modal-actions">
        <button className="secondary-button danger-text" onClick={() => void discard()} disabled={pos.busy} type="button"><Trash2 size={15} />Discard</button>
        <button className="secondary-button" onClick={() => { setDetail(null); void pos.openTicket(detail); }} disabled={pos.busy} type="button">Edit at register</button>
        <button className="checkout-button" onClick={() => void pay()} disabled={pos.busy || !safeArray(detail.items).length} type="button">{pos.busy ? 'Processing…' : 'Take payment'} <ArrowRight size={15} /></button>
      </div>
    </Modal>}
  </section>;
}

function TicketPaymentChoice({ label, method, icon, selected, onSelect }: {
  label: string;
  method: PaymentMethod;
  icon: ReactNode;
  selected: boolean;
  onSelect: (method: PaymentMethod) => void;
}) {
  return <button className={`payment-choice ${selected ? 'selected' : ''}`} type="button" aria-pressed={selected} onClick={() => onSelect(method)}>{icon}{label}</button>;
}

export function SessionDialog() {
  const pos = usePos();
  const { activeSession, currency, locale, capabilities, busy, setActiveSession, sendSessionToKitchen, checkoutSession, paymentMethod, setPaymentMethod } = pos;
  if (!activeSession) return null;
  const items = safeArray<DiningItem>(activeSession.items);
  return <Modal title={activeSession.table?.name ?? activeSession.table?.code ?? 'Takeaway order'} description={`Open check · ${activeSession.code} · ${shortDate(activeSession.openedAt, locale)}`} onClose={() => setActiveSession(null)}>
    <div className="session-lines">{items.length ? items.map((item, index) => <div key={item.id ?? `${item.productId ?? 'line'}-${index}`}><span>{item.quantity} × {item.name ?? item.productName ?? item.product?.name ?? 'Item'}</span><b>{money(item.lineTotal ?? Number(item.unitPrice ?? 0) * Number(item.quantity ?? 1), currency, locale)}</b></div>) : <p className="muted">No items on this check yet.</p>}</div>
    <div className="session-total"><span>Check total</span><b>{money(activeSession.totals?.total, currency, locale)}</b></div>
    <div className="payment-method-label">Payment method</div>
    <div className="payment-choices session-payment-choices">
      <TicketPaymentChoice label="Cash" method="CASH" icon={<DollarSign size={15} />} selected={paymentMethod === 'CASH'} onSelect={setPaymentMethod} />
      <TicketPaymentChoice label="Card" method="CARD" icon={<CreditCard size={15} />} selected={paymentMethod === 'CARD'} onSelect={setPaymentMethod} />
      <TicketPaymentChoice label="QR" method="MOBILE" icon={<WalletCards size={15} />} selected={paymentMethod === 'MOBILE'} onSelect={setPaymentMethod} />
    </div>
    <div className="modal-actions">{capabilities.includes('KITCHEN_DISPLAY') && <button className="secondary-button" onClick={() => void sendSessionToKitchen()} disabled={busy} type="button"><ChefHat size={15} />Send to kitchen</button>}<button className="checkout-button" onClick={() => void checkoutSession()} disabled={busy || items.length === 0} type="button">{busy ? 'Processing…' : 'Pay check'} <ArrowRight size={15} /></button></div>
  </Modal>;
}

export function sessionItemCount(session: Session) {
  return session.totals?.itemCount ?? safeArray<DiningItem>(session.items).reduce((sum, item) => sum + Number(item.quantity ?? 0), 0);
}

export function saleItemCount(sale: Sale) {
  return safeArray<DiningItem>(sale.items).reduce((sum, item) => sum + Number(item.quantity ?? 0), 0);
}
