import type { ReactNode } from 'react';
import { Activity, ArrowRight, Building2, Check, FileText, LogOut, X } from 'lucide-react';
import { labelRole, shortDate } from '@/lib/pos/format';
import type { BusinessMembership, Notification } from '@/lib/pos/types';

export function PageFrame({ title, description, actions, children }: {
  title: string;
  description: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return <div className="management-page">
    <div className="page-title-row">
      <div><h1>{title}</h1><p>{description}</p></div>
      {actions && <div className="page-title-actions">{actions}</div>}
    </div>
    {children}
  </div>;
}

export function Metric({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return <div className="metric-card">
    <span className="metric-icon">{icon}</span>
    <span className="muted">{label}</span>
    <b>{value}</b>
    <small>Today</small>
  </div>;
}

export function EmptyInline({ title, body }: { title: string; body: string }) {
  return <div className="empty-inline">
    <span className="empty-icon"><FileText size={20} /></span>
    <b>{title}</b>
    <p>{body}</p>
  </div>;
}

export function Modal({ title, description, onClose, children }: {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return <div className="modal-layer">
    <button className="layer-scrim" onClick={onClose} aria-label="Close dialog" type="button" />
    <section className="modal-card" role="dialog" aria-modal="true" aria-label={title}>
      <button className="modal-close" onClick={onClose} aria-label="Close dialog" type="button"><X size={18} /></button>
      <h2>{title}</h2>
      {description && <p className="muted">{description}</p>}
      <div className="modal-form">{children}</div>
    </section>
  </div>;
}

export function AccountMenu({ businesses, loadBusinesses, onSwitch, onSignOut }: {
  businesses: BusinessMembership[];
  loadBusinesses: () => void;
  onSwitch: (id: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}) {
  return <div className="account-menu">
    <div className="account-menu-heading">
      <span className="eyebrow">SWITCH ACCOUNT</span>
      <button onClick={loadBusinesses} aria-label="Refresh accounts" type="button"><Activity size={14} /></button>
    </div>
    {businesses.map((business) => <button key={business.businessId} onClick={() => void onSwitch(business.businessId)} type="button">
      <Building2 size={15} />
      <span>{business.business?.name ?? business.name ?? 'Business'}</span>
      {business.isCurrent && <Check size={15} />}
    </button>)}
    {businesses.length === 0 && <small className="muted account-empty">No linked accounts.</small>}
    <button className="signout-row" onClick={() => void onSignOut()} type="button"><LogOut size={15} />Sign out<ArrowRight size={14} /></button>
  </div>;
}

export function NotificationPanel({ items, onRead, onClose }: {
  items: Notification[];
  onRead: (id?: string) => Promise<void>;
  onClose: () => void;
}) {
  return <div className="notification-panel" role="dialog" aria-label="Notifications">
    <div className="popover-heading">
      <div><b>Notifications</b><small>{items.filter((item) => !item.readAt).length} unread</small></div>
      <button onClick={onClose} aria-label="Close notifications" type="button"><X size={17} /></button>
    </div>
    {items.length ? <>
      <div className="notification-list">{items.slice(0, 8).map((item) => <button key={item.id} className={`notification-row ${item.readAt ? '' : 'unread'}`} onClick={() => void onRead(item.id)} type="button">
        <span className="notification-icon"><Activity size={15} /></span>
        <span><b>{item.title}</b><small>{item.body ?? 'Notification'}</small><small>{shortDate(item.createdAt)}</small></span>
      </button>)}</div>
      <button className="mark-read-button" onClick={() => void onRead()} type="button">Mark all as read</button>
    </> : <div className="popover-empty">You&apos;re all caught up.</div>}
  </div>;
}

export function BootScreen() {
  return <div className="boot-screen" aria-live="polite"><div className="brand-mark">F</div><span>Foodcode POS</span><span className="boot-progress" /></div>;
}

export { labelRole };
