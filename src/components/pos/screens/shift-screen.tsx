'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, Clock3, UserRound, WalletCards } from 'lucide-react';
import { query, request } from '@/lib/api';
import { money, safeArray, shortDate } from '@/lib/pos/format';
import type { Shift } from '@/lib/pos/types';
import { usePos } from '@/providers/pos-provider';
import { Modal } from '../ui';

export function ShiftScreen() {
  const { shift, currency, locale, isManager, navigate, setShiftDialog } = usePos();
  const [history, setHistory] = useState<Shift[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const tender = shift?.byTender ?? [];
  const cash = tender.find((row) => row.method === 'CASH')?.amount ?? shift?.cashIn ?? 0;
  const online = tender.filter((row) => row.method === 'CARD' || row.method === 'MOBILE').reduce((sum, row) => sum + Number(row.amount), 0);

  async function toggleHistory() {
    if (!showHistory && history.length === 0) {
      setHistoryLoading(true);
      try {
        const result: unknown = await request<unknown>(`/shifts${query({ limit: 20 })}`);
        setHistory(safeArray<Shift>(result));
      } catch {
        setHistory([]);
      } finally {
        setHistoryLoading(false);
      }
    }
    setShowHistory((current) => !current);
  }

  if (!shift) return <div className="shift-view shift-empty-view">
    <div className="shift-pagebar"><button className="icon-button" onClick={() => navigate('pos')} aria-label="Back to register" type="button"><ArrowLeft size={19} /></button><b>Shift</b>{isManager && <button className="text-button" onClick={() => void toggleHistory()} type="button">History</button>}</div>
    <div className="shift-empty-card"><span className="shift-round-icon"><Clock3 size={22} /></span><span className="eyebrow">CASH DRAWER</span><h1>Start your shift</h1><p>Open a drawer with its starting cash to begin recording cash sales for this shift.</p><button className="checkout-button" onClick={() => setShiftDialog('open')} type="button">Open shift <ArrowRight size={16} /></button></div>
    {showHistory && <ShiftHistory rows={history} loading={historyLoading} currency={currency} locale={locale} />}
  </div>;

  return <div className="shift-view">
    <div className="shift-pagebar"><button className="icon-button" onClick={() => navigate('pos')} aria-label="Back to register" type="button"><ArrowLeft size={19} /></button><b>Shift</b>{isManager && <button className="text-button" onClick={() => void toggleHistory()} type="button">History</button>}</div>
    <div className="shift-open-card">
      <div className="shift-open-detail"><span className="shift-detail-icon"><UserRound size={17} /></span><div><span>Shift opened</span><b>{shift.user?.name ?? shift.openedBy?.name ?? 'Current employee'}</b></div></div>
      <div className="shift-open-detail"><span className="shift-detail-icon"><Clock3 size={18} /></span><div><span>Time</span><b>{shortDate(shift.openedAt, locale)}</b></div></div>
      <span className="shift-live-badge"><i />OPEN</span>
    </div>
    <div className="shift-report-content">
      <section className="shift-report-section"><h2>Cash flow</h2>
        <ShiftAmount label="Starting" amount={shift.openingFloat} currency={currency} locale={locale} />
        <ShiftAmount label="Paid in" amount={shift.payIns ?? 0} currency={currency} locale={locale} tone="blue" />
        <ShiftAmount label="Paid out" amount={shift.payOuts ?? 0} currency={currency} locale={locale} tone="red" />
        <ShiftAmount label="In drawer" amount={shift.expectedCash} currency={currency} locale={locale} emphasis />
      </section>
      <section className="shift-report-section sales-section"><h2>Sales</h2>
        <ShiftAmount label="By cash" amount={cash} currency={currency} locale={locale} />
        <ShiftAmount label="By online" amount={online} currency={currency} locale={locale} />
        <ShiftAmount label="Total sales" amount={shift.gross ?? 0} currency={currency} locale={locale} emphasis />
        <div className="shift-sales-meta"><span>{shift.salesCount ?? 0} completed orders</span><span>Refunds {money(shift.refunds ?? 0, currency, locale)}</span></div>
      </section>
      <div className="shift-actions"><button className="shift-management-button" onClick={() => setShiftDialog('cash')} type="button"><WalletCards size={16} />Cash management</button><button className="checkout-button" onClick={() => setShiftDialog('close')} type="button">Close shift</button></div>
    </div>
    {showHistory && <ShiftHistory rows={history} loading={historyLoading} currency={currency} locale={locale} />}
  </div>;
}

function ShiftAmount({ label, amount, currency, locale, tone, emphasis }: {
  label: string;
  amount?: number | null;
  currency: string;
  locale: string;
  tone?: 'blue' | 'red';
  emphasis?: boolean;
}) {
  return <div className={`shift-amount ${tone ? `tone-${tone}` : ''} ${emphasis ? 'shift-amount-emphasis' : ''}`}><span>{label}</span><b>{amount == null ? '—' : money(amount, currency, locale)}</b></div>;
}

function ShiftHistory({ rows, loading, currency, locale }: { rows: Shift[]; loading: boolean; currency: string; locale: string }) {
  return <section className="shift-history"><div className="shift-history-head"><h2>Shift history</h2><span>Recent drawer sessions</span></div>
    {loading ? <p className="muted">Loading recent shifts…</p> : rows.length ? rows.map((row) => <div className="shift-history-row" key={row.id}>
      <span><b>{shortDate(row.openedAt, locale)}</b><small>{row.user?.name ?? 'Employee'} · {row.store?.name ?? 'Store'}</small></span>
      <span>{row._count?.sales ?? 0} orders</span>
      <span className={`status-pill ${row.closedAt ? '' : 'status-ready'}`}>{row.closedAt ? 'Closed' : 'Open'}</span>
    </div>) : <p className="muted">No shift history yet.</p>}
    <span className="sr-only">Amounts shown in {currency}.</span>
  </section>;
}

export function ShiftDialog() {
  const { shiftDialog, setShiftDialog, shift, currency, busy, openShift, closeShift, submitCashMovement } = usePos();
  const [amount, setAmount] = useState('');
  const [movement, setMovement] = useState<'PAY_IN' | 'PAY_OUT'>('PAY_IN');
  const [reason, setReason] = useState('FLOAT_TOPUP');
  const [note, setNote] = useState('');
  if (!shiftDialog) return null;

  const title = shiftDialog === 'open' ? 'Open your shift' : shiftDialog === 'close' ? 'Close your shift' : 'Cash management';
  const amountNumber = Number(amount);
  const invalidAmount = amount === '' || !Number.isFinite(amountNumber) || (shiftDialog === 'cash' ? amountNumber <= 0 : amountNumber < 0);
  const invalidReason = shiftDialog === 'cash' && reason === 'OTHER' && !note.trim();

  return <Modal title={title} description={shiftDialog === 'open' ? 'Count the cash you are starting with.' : shiftDialog === 'close' ? 'Enter the cash counted in the drawer.' : 'Record money added to or taken out of this drawer.'} onClose={() => setShiftDialog(null)}>
    <div className="shift-dialog-meta">{shift ? <><span>Started {shortDate(shift.openedAt)}</span><b>{money(shift.expectedCash ?? shift.openingFloat, currency)}</b></> : <span>Opening float · {currency}</span>}</div>
    {shiftDialog === 'cash' && <>
      <div className="segmented-control"><button className={movement === 'PAY_IN' ? 'active' : ''} onClick={() => { setMovement('PAY_IN'); setReason('FLOAT_TOPUP'); }} type="button">Paid in</button><button className={movement === 'PAY_OUT' ? 'active' : ''} onClick={() => { setMovement('PAY_OUT'); setReason('EXPENSE'); }} type="button">Paid out</button></div>
      <label className="field-label">Reason<select value={reason} onChange={(event) => setReason(event.target.value)}>{movement === 'PAY_IN' ? <><option value="FLOAT_TOPUP">Add change to drawer</option><option value="OTHER">Other</option></> : <><option value="EXPENSE">Small expense</option><option value="SUPPLIER">Supplier payment</option><option value="SAFE_DROP">Move cash to safe</option><option value="OWNER_DRAW">Owner draw</option><option value="OTHER">Other</option></>}</select></label>
      {reason === 'OTHER' && <label className="field-label">Note<input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Add a short explanation" required /></label>}
    </>}
    <label className="field-label">{shiftDialog === 'open' ? 'Starting amount' : shiftDialog === 'close' ? 'Cash counted' : 'Amount'}<input autoFocus type="number" min={shiftDialog === 'cash' ? '0.01' : '0'} step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" required /></label>
    {shiftDialog === 'close' && <label className="field-label">Closing note (optional)<input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Explain a cash difference" /></label>}
    <button className="checkout-button full-button" disabled={busy || invalidAmount || invalidReason} onClick={() => {
      if (shiftDialog === 'open') void openShift(amountNumber);
      else if (shiftDialog === 'close') void closeShift(amountNumber, note);
      else void submitCashMovement(movement, amountNumber, reason, note);
    }} type="button">{busy ? 'Saving…' : shiftDialog === 'open' ? 'Open shift' : shiftDialog === 'close' ? 'Close shift' : 'Record movement'}</button>
  </Modal>;
}
