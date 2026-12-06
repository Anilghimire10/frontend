'use client';

import { useState } from 'react';
import {
  ArrowRight,
  Building2,
  CircleDollarSign,
  Clock3,
  Gift,
  KeyRound,
  Languages,
  Percent,
  Plus,
  Printer,
  Star,
  UserCog,
  UserRoundPlus,
} from 'lucide-react';
import { labelRole } from '@/lib/pos/format';
import type { EmployeeInput, LoyaltySettings, PrinterInput, PrinterRow, SettingTab } from '@/lib/pos/types';
import { usePos } from '@/providers/pos-provider';
import { EmptyInline, Modal, PageFrame } from '../ui';

const TABS: { id: SettingTab; label: string; icon: typeof Building2; managerOnly?: boolean }[] = [
  { id: 'business', label: 'Business', icon: Building2, managerOnly: true },
  { id: 'currency', label: 'Currency', icon: CircleDollarSign, managerOnly: true },
  { id: 'tax', label: 'Tax', icon: Percent, managerOnly: true },
  { id: 'language', label: 'Language', icon: Languages },
  { id: 'loyalty', label: 'Loyalty', icon: Gift, managerOnly: true },
  { id: 'loyaltyPoints', label: 'Loyalty points', icon: Star, managerOnly: true },
  { id: 'shift', label: 'Shift', icon: Clock3 },
  { id: 'employees', label: 'Employees', icon: UserCog, managerOnly: true },
  { id: 'printers', label: 'Printers', icon: Printer, managerOnly: true },
  { id: 'password', label: 'Password & recovery', icon: KeyRound },
];

export function SettingsScreen() {
  const pos = usePos();
  const tabs = TABS.filter((tab) => !tab.managerOnly || pos.isManager);
  const tab = tabs.some((item) => item.id === pos.settingTab) ? pos.settingTab : 'language';
  const profile = pos.businessProfile;
  const profileKey = profile
    ? [profile.id, profile.name, profile.receiptHeader, profile.receiptFooter, profile.taxId, profile.showTaxIdOnBill, profile.taxEnabled, profile.taxInclusive, profile.shiftBlindClose, profile.shiftVarianceNoteOver].join('|')
    : 'loading';

  return <PageFrame title="Settings" description="Business, tax, team, and device settings.">
    <div className="settings-layout">
      <nav className="settings-nav" aria-label="Settings sections">{tabs.map(({ id, label, icon: Icon }) => <button key={id} className={tab === id ? 'selected' : ''} onClick={() => pos.setSettingTab(id)} type="button"><Icon size={17} />{label}<ArrowRight size={14} /></button>)}</nav>
      <div className="settings-content">
        {tab === 'business' && <BusinessSettings key={profileKey} />}
        {tab === 'currency' && <CurrencySettings />}
        {tab === 'tax' && <TaxSettings key={profileKey} />}
        {tab === 'language' && <LanguageSettings />}
        {tab === 'loyalty' && <LoyaltySettingsPanel />}
        {tab === 'loyaltyPoints' && <LoyaltyPointsSettings />}
        {tab === 'shift' && <ShiftSettings key={profileKey} />}
        {tab === 'employees' && <EmployeeSettings />}
        {tab === 'printers' && <PrinterSettings />}
        {tab === 'password' && <PasswordSettings />}
      </div>
    </div>
  </PageFrame>;
}

function BusinessSettings() {
  const { businessProfile, saveBusinessProfile, busy, businesses, switchBusiness } = usePos();
  const [name, setName] = useState(businessProfile?.name ?? '');
  const [receiptHeader, setReceiptHeader] = useState(businessProfile?.receiptHeader ?? '');
  const [receiptFooter, setReceiptFooter] = useState(businessProfile?.receiptFooter ?? '');
  const [taxId, setTaxId] = useState(businessProfile?.taxId ?? '');
  const [showTaxIdOnBill, setShowTaxIdOnBill] = useState(businessProfile?.showTaxIdOnBill ?? false);

  return <>
    <section className="settings-card"><span className="eyebrow">BUSINESS PROFILE</span><h2>Your restaurant</h2><p>The name and details that appear on receipts and in the workspace.</p>
      <label className="field-label">Business name<input value={name} onChange={(event) => setName(event.target.value)} maxLength={200} /></label>
      <label className="field-label">Tax / VAT number<input value={taxId} onChange={(event) => setTaxId(event.target.value)} maxLength={100} placeholder="Optional" /></label>
      <Toggle label="Print tax number on bills" checked={showTaxIdOnBill} onChange={setShowTaxIdOnBill} />
      <div className="settings-card-footer"><span>Saving updates every till in this business.</span><button className="checkout-button" disabled={busy || !name.trim()} onClick={() => void saveBusinessProfile({ name: name.trim(), taxId: taxId.trim() || null, showTaxIdOnBill })} type="button">Save business</button></div>
    </section>
    <section className="settings-card"><span className="eyebrow">RECEIPT</span><h2>Receipt wording</h2><p>Header and footer printed on customer receipts.</p>
      <label className="field-label">Receipt header<textarea value={receiptHeader} onChange={(event) => setReceiptHeader(event.target.value)} maxLength={500} placeholder="Thank you for dining with us" /></label>
      <label className="field-label">Receipt footer<textarea value={receiptFooter} onChange={(event) => setReceiptFooter(event.target.value)} maxLength={500} placeholder="Please visit again" /></label>
      <div className="settings-card-footer"><span>Leave blank to use the default wording.</span><button className="checkout-button" disabled={busy} onClick={() => void saveBusinessProfile({ receiptHeader: receiptHeader.trim() || null, receiptFooter: receiptFooter.trim() || null })} type="button">Save receipt</button></div>
    </section>
    <section className="settings-card"><span className="eyebrow">ACCOUNT</span><h2>Switch restaurant</h2><p>Change the business you&apos;re currently working in.</p>
      {businesses.length ? businesses.map((business) => <button className="business-switch-row" key={business.businessId} onClick={() => void switchBusiness(business.businessId)} disabled={busy} type="button"><Building2 size={17} /><span><b>{business.business?.name ?? business.name ?? 'Business'}</b><small>{business.business?.currency ?? business.currency ?? ''} · {labelRole(business.role ?? 'CASHIER')}</small></span>{business.isCurrent && <span aria-label="Current business">✓</span>}</button>) : <p className="muted">No other accounts are linked.</p>}
    </section>
  </>;
}

function CurrencySettings() {
  const { currency, currencyDraft, setCurrencyDraft, saveCurrency, busy } = usePos();
  return <section className="settings-card"><span className="eyebrow">MONEY</span><h2>Currency</h2><p>Choose the currency used to show menu prices, bills, and reports.</p>
    <label className="field-label">Business currency<select value={currencyDraft} onChange={(event) => setCurrencyDraft(event.target.value)} disabled={busy}>
      <option value="NPR">NPR · Nepalese rupee</option><option value="JPY">JPY · Japanese yen</option><option value="USD">USD · US dollar</option><option value="INR">INR · Indian rupee</option><option value="EUR">EUR · Euro</option><option value="GBP">GBP · Pound sterling</option><option value="AED">AED · UAE dirham</option><option value="AUD">AUD · Australian dollar</option><option value="CAD">CAD · Canadian dollar</option>
    </select></label>
    <div className="settings-note"><CircleDollarSign size={17} /><span>Changing currency updates the display only. Existing bills keep the currency they were paid in.</span></div>
    <div className="settings-card-footer"><span>Current currency: <b>{currency}</b></span><button className="checkout-button" disabled={busy || currencyDraft === currency} onClick={() => void saveCurrency()} type="button">Save currency</button></div>
  </section>;
}

function TaxSettings() {
  const { businessProfile, saveTaxSettings, busy } = usePos();
  const [taxEnabled, setTaxEnabled] = useState(businessProfile?.taxEnabled !== false);
  const [taxInclusive, setTaxInclusive] = useState(businessProfile?.taxInclusive === true);

  return <section className="settings-card"><span className="eyebrow">TAX</span><h2>Tax collection</h2><p>Turn tax on or off for the whole business and choose how prices are displayed.</p>
    <Toggle label="Enable tax on sales" checked={taxEnabled} onChange={setTaxEnabled} />
    <Toggle label="Menu prices include tax" checked={taxInclusive} onChange={setTaxInclusive} />
    <div className="settings-note"><Percent size={17} /><span>{taxEnabled ? (taxInclusive ? 'Tax is backed out of the menu price at checkout.' : 'Tax is added on top of the menu price at checkout.') : 'No tax will be charged on new sales.'}</span></div>
    <div className="settings-card-footer"><span>Tax rates are managed per product in the catalog.</span><button className="checkout-button" disabled={busy} onClick={() => void saveTaxSettings({ taxEnabled, taxInclusive })} type="button">Save tax settings</button></div>
  </section>;
}

function LanguageSettings() {
  const { localeDraft, changeLocale, busy } = usePos();
  return <section className="settings-card"><span className="eyebrow">DISPLAY</span><h2>Language</h2><p>Choose the language used for your own POS interface.</p>
    <label className="field-label">App language<select value={localeDraft} onChange={(event) => void changeLocale(event.target.value)} disabled={busy}><option value="en">English</option><option value="en-NP">English (Nepal)</option><option value="ja-JP">日本語 · Japanese</option><option value="ne">नेपाली · Nepali</option><option value="hi">हिन्दी · Hindi</option></select></label>
    <div className="settings-note"><Languages size={17} /><span>Your language preference is saved to your staff account. Menu names use the selected language when translations are available.</span></div>
  </section>;
}

function LoyaltySettingsPanel() {
  const pos = usePos();
  const [draft, setDraft] = useState<LoyaltySettings>(pos.loyaltySettings);

  return <section className="settings-card"><span className="eyebrow">GUEST REWARDS</span><h2>Loyalty programme</h2><p>Reward returning guests with points on every bill.</p>
    <Toggle label="Enable loyalty programme" checked={draft.enabled} onChange={(enabled) => setDraft({ ...draft, enabled })} />
    <label className="field-label">Programme name<input value={draft.programName} onChange={(event) => setDraft({ ...draft, programName: event.target.value })} maxLength={100} /></label>
    <div className="field-row">
      <label className="field-label">Points earned per 100 spent<input type="number" min="0" step="1" value={draft.earnPerHundred} onChange={(event) => setDraft({ ...draft, earnPerHundred: Number(event.target.value) })} /></label>
      <label className="field-label">Value of 1 point<input type="number" min="0" step="0.01" value={draft.redeemValue} onChange={(event) => setDraft({ ...draft, redeemValue: Number(event.target.value) })} /></label>
    </div>
    <div className="settings-note"><Gift size={17} /><span>Loyalty runs on this device until a points service is connected. Settings are stored locally in this browser.</span></div>
    <div className="settings-card-footer"><span>{draft.enabled ? 'Guests can earn points on new bills.' : 'Loyalty is currently off.'}</span><button className="checkout-button" onClick={() => pos.saveLoyaltySettings(draft)} type="button">Save loyalty</button></div>
  </section>;
}

function LoyaltyPointsSettings() {
  const pos = usePos();
  const [draft, setDraft] = useState<LoyaltySettings>(pos.loyaltySettings);

  return <section className="settings-card"><span className="eyebrow">POINTS RULES</span><h2>Redemption &amp; expiry</h2><p>Control how guests spend points and when they expire.</p>
    <div className="field-row">
      <label className="field-label">Welcome points<input type="number" min="0" step="1" value={draft.welcomePoints} onChange={(event) => setDraft({ ...draft, welcomePoints: Number(event.target.value) })} /></label>
      <label className="field-label">Minimum points to redeem<input type="number" min="0" step="1" value={draft.minRedeemPoints} onChange={(event) => setDraft({ ...draft, minRedeemPoints: Number(event.target.value) })} /></label>
    </div>
    <div className="field-row">
      <label className="field-label">Max bill paid with points (%)<input type="number" min="0" max="100" step="1" value={draft.maxRedeemPercent} onChange={(event) => setDraft({ ...draft, maxRedeemPercent: Number(event.target.value) })} /></label>
      <label className="field-label">Points expire after (days)<input type="number" min="0" step="1" value={draft.expiryDays} onChange={(event) => setDraft({ ...draft, expiryDays: Number(event.target.value) })} /></label>
    </div>
    <div className="loyalty-preview">
      <Star size={17} />
      <span><b>{draft.minRedeemPoints} points</b> unlocks a <b>{pos.currency} {(draft.minRedeemPoints * draft.redeemValue).toFixed(2)}</b> reward, capped at {draft.maxRedeemPercent}% of the bill.</span>
    </div>
    <div className="settings-card-footer"><span>Use 0 days for points that never expire.</span><button className="checkout-button" onClick={() => pos.saveLoyaltySettings(draft)} type="button">Save points rules</button></div>
  </section>;
}

function ShiftSettings() {
  const pos = usePos();
  const { shift, businessProfile, saveBusinessProfile, busy, setShiftDialog, navigate } = pos;
  const [blindClose, setBlindClose] = useState(businessProfile?.shiftBlindClose === true);
  const [varianceNote, setVarianceNote] = useState(String(businessProfile?.shiftVarianceNoteOver ?? ''));

  return <>
    <section className="settings-card"><span className="eyebrow">CASH CONTROL</span><h2>Shift rules</h2><p>Decide how closing counts and variances are handled.</p>
      <Toggle label="Blind close (hide expected cash)" checked={blindClose} onChange={setBlindClose} />
      <label className="field-label">Require a note when variance exceeds<input type="number" min="0" step="0.01" value={varianceNote} onChange={(event) => setVarianceNote(event.target.value)} placeholder="e.g. 100" /></label>
      <div className="settings-card-footer"><span>Applies to every till in this business.</span><button className="checkout-button" disabled={busy} onClick={() => void saveBusinessProfile({ shiftBlindClose: blindClose, shiftVarianceNoteOver: varianceNote === '' ? null : Number(varianceNote) })} type="button">Save shift rules</button></div>
    </section>
    <section className="settings-card"><span className="eyebrow">CURRENT SHIFT</span><h2>{shift ? 'Shift open' : 'No open shift'}</h2><p>{shift ? `Opened ${new Date(shift.openedAt).toLocaleString(pos.locale)} · float ${shift.openingFloat}` : 'Open a shift before taking cash payments.'}</p>
      <div className="settings-card-footer"><span>{shift ? 'Close the shift to reconcile the drawer.' : 'Count the opening float when you open.'}</span><button className="checkout-button" onClick={() => { setShiftDialog(shift ? 'close' : 'open'); navigate('shift'); }} type="button">{shift ? 'Close shift' : 'Open shift'}</button></div>
    </section>
  </>;
}

function EmployeeSettings() {
  const { staff, createEmployee, toggleEmployee, profile, busy } = usePos();
  const [dialog, setDialog] = useState(false);
  const allowManager = profile?.role === 'OWNER';
  return <section className="settings-card"><div className="settings-card-header"><div><span className="eyebrow">TEAM</span><h2>Employees</h2><p>Manage the people who keep your restaurant running.</p></div><button className="checkout-button" onClick={() => setDialog(true)} type="button"><UserRoundPlus size={16} />Add employee</button></div>
    <div className="table-card"><div className="data-header staff-header"><span>Employee</span><span>Role</span><span>Store</span><span>Status</span><span /></div>
      {staff.length ? staff.map((person) => <div className="data-row staff-row" key={person.id}><span className="customer-name-cell"><span className="avatar avatar-soft" aria-hidden="true">{person.name.slice(0, 1).toUpperCase()}</span><span><b>{person.name}</b><small>{person.email}</small></span></span><span>{labelRole(person.role)}</span><span>{person.store?.name ?? 'Assigned store'}</span><span className={`status-pill ${person.isActive ? 'status-ready' : 'status-unavailable'}`}>{person.isActive ? 'Active' : 'Inactive'}</span><button className="text-button" disabled={busy || person.role === 'OWNER'} onClick={() => void toggleEmployee(person)} type="button">{person.isActive ? 'Deactivate' : 'Reactivate'}</button></div>) : <EmptyInline title="No employees found" body="Invite your first team member to get started." />}
    </div>
    {dialog && <EmployeeDialog allowManager={allowManager} busy={busy} onClose={() => setDialog(false)} onCreate={createEmployee} />}
  </section>;
}

function EmployeeDialog({ allowManager, busy, onClose, onCreate }: {
  allowManager: boolean;
  busy: boolean;
  onClose: () => void;
  onCreate: (employee: EmployeeInput) => Promise<boolean>;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('CASHIER');
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    const created = await onCreate({ name: name.trim(), email: email.trim(), password, role });
    setSaving(false);
    if (created) onClose();
  }

  return <Modal title="Add an employee" onClose={onClose}>
    <label className="field-label">Full name<input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required /></label>
    <label className="field-label">Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></label>
    <label className="field-label">Temporary password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={8} required /></label>
    <label className="field-label">Role<select value={role} onChange={(event) => setRole(event.target.value)}><option value="CASHIER">Cashier</option><option value="STOCK_KEEPER">Stock keeper</option>{allowManager && <option value="MANAGER">Manager</option>}</select></label>
    <button className="checkout-button full-button" disabled={busy || saving || !name.trim() || !email.trim() || password.length < 8} onClick={() => void submit()} type="button">{saving ? 'Creating…' : 'Create employee'}</button>
  </Modal>;
}

function PrinterSettings() {
  const { printers, addPrinter, togglePrinter, busy } = usePos();
  const [dialog, setDialog] = useState(false);
  return <section className="settings-card"><div className="settings-card-header"><div><span className="eyebrow">HARDWARE</span><h2>Printers</h2><p>Manage receipt and kitchen printers for this store.</p></div><button className="checkout-button" onClick={() => setDialog(true)} type="button"><Plus size={15} />Add printer</button></div>
    {printers.length ? <div className="printer-list">{printers.map((printer) => <PrinterListRow key={printer.id} printer={printer} busy={busy} onToggle={togglePrinter} />)}</div> : <EmptyInline title="No printers configured" body="Add a receipt, kitchen, or label printer for this store." />}
    {dialog && <PrinterDialog busy={busy} onClose={() => setDialog(false)} onCreate={addPrinter} />}
  </section>;
}

function PrinterListRow({ printer, busy, onToggle }: { printer: PrinterRow; busy: boolean; onToggle: (printer: PrinterRow) => Promise<void> }) {
  const endpoint = printer.host ? ` · ${printer.host}${printer.port ? `:${printer.port}` : ''}` : '';
  return <div className="printer-row"><span className="quick-icon blue-icon"><Printer size={18} /></span><span><b>{printer.name}</b><small>{printer.role} · {printer.connection}{endpoint}</small></span><span className={`status-pill ${printer.isActive ? 'status-ready' : 'status-unavailable'}`}>{printer.isActive ? 'Active' : 'Inactive'}</span><button className="text-button" disabled={busy} onClick={() => void onToggle(printer)} type="button">{printer.isActive ? 'Disable' : 'Enable'}</button></div>;
}

function PrinterDialog({ busy, onClose, onCreate }: {
  busy: boolean;
  onClose: () => void;
  onCreate: (printer: PrinterInput) => Promise<boolean>;
}) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('RECEIPT');
  const [connection, setConnection] = useState('NETWORK');
  const [host, setHost] = useState('');
  const [port, setPort] = useState('9100');
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    const created = await onCreate({ name: name.trim(), role, connection, host: host.trim(), ...(connection === 'NETWORK' ? { port: Number(port) } : {}) });
    setSaving(false);
    if (created) onClose();
  }

  return <Modal title="Add a printer" onClose={onClose}>
    <label className="field-label">Printer name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="Front counter printer" required /></label>
    <label className="field-label">Printer role<select value={role} onChange={(event) => setRole(event.target.value)}><option value="RECEIPT">Receipt</option><option value="KOT">Kitchen ticket (KOT)</option><option value="BOT">Bar ticket (BOT)</option><option value="LABEL">Label</option></select></label>
    <label className="field-label">Connection<select value={connection} onChange={(event) => { setConnection(event.target.value); setHost(''); }}><option value="NETWORK">Network</option><option value="BLUETOOTH">Bluetooth</option><option value="USB">USB</option></select></label>
    {connection === 'NETWORK' ? <div className="field-row"><label className="field-label">Host or IP<input value={host} onChange={(event) => setHost(event.target.value)} placeholder="192.168.1.40" required /></label><label className="field-label">Port<input type="number" min="1" max="65535" value={port} onChange={(event) => setPort(event.target.value)} required /></label></div> : <label className="field-label">Device identifier<input value={host} onChange={(event) => setHost(event.target.value)} placeholder="Enter the paired device ID" required /></label>}
    <button className="checkout-button full-button" disabled={busy || saving || !name.trim() || !host.trim() || (connection === 'NETWORK' && (!Number(port) || Number(port) > 65535))} onClick={() => void submit()} type="button">{saving ? 'Saving…' : 'Save printer'}</button>
  </Modal>;
}

function PasswordSettings() {
  const { changePassword, forgotPassword, profile, busy } = usePos();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [resetEmail, setResetEmail] = useState(profile?.email ?? '');
  const [resetSending, setResetSending] = useState(false);
  const mismatch = confirm.length > 0 && next !== confirm;

  async function submit() {
    if (!current || next.length < 8 || next !== confirm) return;
    setSaving(true);
    const changed = await changePassword(current, next);
    setSaving(false);
    if (changed) { setCurrent(''); setNext(''); setConfirm(''); }
  }

  async function sendReset() {
    if (!resetEmail.trim()) return;
    setResetSending(true);
    await forgotPassword(resetEmail.trim());
    setResetSending(false);
  }

  return <>
    <section className="settings-card"><span className="eyebrow">SECURITY</span><h2>Change password</h2><p>Use a password with at least 8 characters.</p>
      <label className="field-label">Current password<input type="password" value={current} onChange={(event) => setCurrent(event.target.value)} autoComplete="current-password" required /></label>
      <label className="field-label">New password<input type="password" value={next} onChange={(event) => setNext(event.target.value)} autoComplete="new-password" minLength={8} required /></label>
      <label className="field-label">Confirm new password<input type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" required /></label>
      {mismatch && <span className="inline-error" role="alert">Passwords do not match.</span>}
      <button className="checkout-button" disabled={busy || saving || !current || next.length < 8 || next !== confirm} onClick={() => void submit()} type="button">{saving ? 'Updating…' : 'Update password'}</button>
    </section>
    <section className="settings-card"><span className="eyebrow">RECOVERY</span><h2>Forgot password</h2><p>Send a reset code to a staff email address. Ask the account owner to reset yours if you can&apos;t sign in.</p>
      <label className="field-label">Staff email<input type="email" value={resetEmail} onChange={(event) => setResetEmail(event.target.value)} placeholder="name@restaurant.com" autoComplete="email" /></label>
      <div className="settings-card-footer"><span>Reset codes expire after a short time.</span><button className="secondary-button" disabled={busy || resetSending || !resetEmail.trim()} onClick={() => void sendReset()} type="button">{resetSending ? 'Sending…' : 'Send reset code'}</button></div>
    </section>
  </>;
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <label className="toggle-field">
    <span>{label}</span>
    <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    <i aria-hidden="true" />
  </label>;
}
