'use client';

import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { getMessage, post, request } from '@/lib/api';
import { money } from '@/lib/pos/format';
import type { Customer, CustomerInput } from '@/lib/pos/types';
import { usePos } from '@/providers/pos-provider';
import { EmptyInline, Modal, PageFrame } from '../ui';

export function CustomersScreen() {
  const pos = usePos();
  const { customers, currency, locale, busy, createCustomer } = pos;
  const [dialog, setDialog] = useState(false);
  const [search, setSearch] = useState('');
  const [active, setActive] = useState<Customer | null>(null);
  const [statement, setStatement] = useState<CustomerStatement | null>(null);
  const [statementError, setStatementError] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [paymentBusy, setPaymentBusy] = useState(false);
  const filtered = useMemo(() => customers.filter((customer) => `${customer.name} ${customer.email ?? ''} ${customer.phone ?? ''}`.toLocaleLowerCase().includes(search.toLocaleLowerCase())), [customers, search]);

  async function openCustomer(customer: Customer) {
    setActive(customer); setStatement(null); setStatementError(''); setPaymentAmount('');
    try { setStatement(await request<CustomerStatement>(`/customers/${customer.id}/statement`)); }
    catch (reason) { setStatementError(getMessage(reason)); }
  }
  async function collectPayment() {
    if (!active || Number(paymentAmount) <= 0) return;
    setPaymentBusy(true); setStatementError('');
    try {
      await post(`/customers/${active.id}/pay-credit`, { amount: Number(paymentAmount), method: paymentMethod, storeId: pos.activeStoreId });
      await openCustomer(active); pos.flash('Customer payment recorded');
    } catch (reason) { setStatementError(getMessage(reason)); }
    finally { setPaymentBusy(false); }
  }

  return <PageFrame title="Customers" description="Contact details, visit history, and outstanding credit." actions={<button className="checkout-button" onClick={() => setDialog(true)} type="button"><Plus size={16} />Add customer</button>}>
    <div className="list-toolbar"><label className="search-field"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search customers" aria-label="Search customers" /></label><span>{filtered.length} customers</span></div>
    <div className="table-card"><div className="data-header customer-header"><span>Name</span><span>Contact</span><span>Credit balance</span><span /></div>
      {filtered.length ? filtered.map((customer) => <button className="data-row customer-row customer-row-button" key={customer.id} onClick={() => void openCustomer(customer)} type="button">
        <span className="customer-name-cell"><span className="avatar avatar-soft" aria-hidden="true">{customer.name.slice(0, 1).toUpperCase()}</span><b>{customer.name}</b></span>
        <span>{customer.phone ?? customer.email ?? '—'}</span>
        <b>{money(customer.creditBalance, currency, locale)}</b>
        <span className="muted">Customer</span>
      </button>) : <EmptyInline title="No customers found" body="Create a guest profile to keep their contact details handy." />}
    </div>
    {active && <Modal title={active.name} description={[active.phone, active.email].filter(Boolean).join(' · ') || 'Customer account'} onClose={() => setActive(null)}>
      {statementError && <div className="resource-error" role="alert">{statementError}</div>}
      {statement && <>
        <div className="customer-balance-card"><span>Current credit balance</span><strong>{money(statement.totals.closing, currency, locale)}</strong><small>{statement.reconciles ? 'Account reconciles with recorded activity' : 'Includes an opening balance'}</small></div>
        <div className="customer-ledger-summary"><span>Opening<b>{money(statement.totals.openingBalance, currency, locale)}</b></span><span>Credit sales<b>{money(statement.totals.charged, currency, locale)}</b></span><span>Payments<b>{money(statement.totals.paid, currency, locale)}</b></span></div>
        <h3 className="ledger-heading">Recent activity</h3>
        {[...statement.charges.map((row) => ({ id: row.saleId, label: row.receiptNo ?? 'Credit sale', amount: row.amount, createdAt: row.createdAt, kind: 'Charge' })), ...statement.payments.map((row) => ({ id: row.id, label: row.note ?? row.type ?? 'Payment', amount: (row.direction === -1 ? 1 : -1) * Number(row.amount), createdAt: row.createdAt, kind: row.method ?? 'Payment' }))].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 12).map((row) => <div className="ledger-row" key={`${row.kind}-${row.id}`}><span><b>{row.label}</b><small>{row.kind} · {new Date(row.createdAt).toLocaleDateString(locale)}</small></span><strong className={row.amount < 0 ? 'tone-blue' : ''}>{money(row.amount, currency, locale)}</strong></div>)}
        <div className="collect-credit-panel"><h3>Collect a payment</h3><div className="field-row"><label className="field-label">Amount<input type="number" min="0.01" max={Math.max(0, Number(statement.totals.closing))} step="0.01" value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} /></label><label className="field-label">Method<select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}><option value="CASH">Cash</option><option value="CARD">Card</option><option value="MOBILE">QR / mobile</option></select></label></div><button className="checkout-button full-button" disabled={paymentBusy || Number(paymentAmount) <= 0} onClick={() => void collectPayment()} type="button">{paymentBusy ? 'Recording…' : 'Record payment'}</button></div>
      </>}
    </Modal>}
    {dialog && <CustomerDialog busy={busy} onClose={() => setDialog(false)} onCreate={async (customer) => {
      const created = await createCustomer(customer);
      if (created) setDialog(false);
      return created;
    }} />}
  </PageFrame>;
}

type CustomerStatement = {
  openingBalance: number;
  reconciles: boolean;
  charges: { saleId: string; receiptNo?: string | null; createdAt: string; amount: number }[];
  payments: { id: string; type?: string; method?: string; amount: number; direction?: number; note?: string | null; createdAt: string }[];
  totals: { openingBalance: number; charged: number; paid: number; closing: number; stored: number };
};

function CustomerDialog({ busy, onClose, onCreate }: {
  busy: boolean;
  onClose: () => void;
  onCreate: (customer: CustomerInput) => Promise<boolean>;
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (!name.trim()) return;
    setSaving(true);
    const created = await onCreate({ name: name.trim(), ...(phone.trim() ? { phone: phone.trim() } : {}), ...(email.trim() ? { email: email.trim() } : {}) });
    setSaving(false);
    if (created) { setName(''); setPhone(''); setEmail(''); }
  }

  return <Modal title="Add a customer" onClose={onClose}>
    <label className="field-label">Name<input value={name} onChange={(event) => setName(event.target.value)} autoFocus required /></label>
    <label className="field-label">Phone<input value={phone} onChange={(event) => setPhone(event.target.value)} type="tel" autoComplete="tel" /></label>
    <label className="field-label">Email<input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email" /></label>
    <button className="checkout-button full-button" onClick={() => void submit()} disabled={busy || saving || !name.trim()} type="button">{saving ? 'Saving…' : 'Save customer'}</button>
  </Modal>;
}
