'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import {
  BarChart3,
  Bell,
  ChefHat,
  ChevronDown,
  CircleHelp,
  Clock3,
  Coffee,
  Home,
  Menu as MenuIcon,
  MoreHorizontal,
  Package,
  Receipt,
  Settings,
  ShoppingCart,
  Store,
  Table2,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { labelRole } from '@/lib/pos/format';
import type { View } from '@/lib/pos/types';
import { usePos } from '@/providers/pos-provider';
import { AccountMenu, BootScreen, NotificationPanel } from './ui';
import { SessionDialog } from './screens/tickets-screen';
import { ShiftDialog } from './screens/shift-screen';

const ROUTES: Record<View, string> = {
  pos: '/home',
  tickets: '/tickets',
  products: '/products',
  categories: '/categories',
  addons: '/addons',
  bills: '/bills',
  analytics: '/analytics',
  customers: '/customers',
  floor: '/tables',
  kitchen: '/kitchen',
  shift: '/shift',
  settings: '/settings',
  help: '/help',
};

const LABELS: Record<View, string> = {
  pos: 'Home',
  tickets: 'Open tickets',
  products: 'Products',
  categories: 'Categories',
  addons: 'Add-ons',
  bills: 'Bills',
  analytics: 'Analytics',
  customers: 'Customers',
  floor: 'Tables & floor',
  kitchen: 'Kitchen display',
  shift: 'Shift',
  settings: 'Settings',
  help: 'Support',
};

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pos = usePos();
  const productsActive = pos.view === 'products' || pos.view === 'categories' || pos.view === 'addons';
  const [productsOpen, setProductsOpen] = useState(true);

  useEffect(() => {
    if (pos.authStatus === 'anonymous') router.replace('/login');
  }, [pos.authStatus, router]);

  if (pos.authStatus !== 'authenticated' || !pos.profile) return <BootScreen />;

  function closeMenus() {
    pos.setMobileNav(false);
    pos.setAccountOpen(false);
    pos.setMobileAccount(false);
  }

  function navLink(id: View, icon: typeof Home, label: string, options: { badge?: number; divider?: boolean } = {}) {
    const Icon = icon;
    return <Link key={id} href={ROUTES[id]} onClick={closeMenus} className={`nav-link ${pos.view === id ? 'active' : ''} ${options.divider ? 'nav-divider' : ''}`} aria-current={pos.view === id ? 'page' : undefined}>
      <Icon size={18} strokeWidth={1.9} />
      <span>{label}</span>
      {options.badge ? <span className="nav-count">{options.badge}</span> : null}
    </Link>;
  }

  return <div className="app-shell">
    {pos.mobileNav && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => pos.setMobileNav(false)} type="button" />}
    <aside className={`sidebar ${pos.mobileNav ? 'sidebar-open' : ''}`}>
      <div className="brand-block">
        <div className="brand-mark"><Coffee size={22} strokeWidth={2.2} /></div>
        <div className="brand-copy"><b>foodcode</b><span>POINT OF SALE</span></div>
        <button className="icon-button sidebar-close" onClick={() => pos.setMobileNav(false)} aria-label="Close menu" type="button"><X size={18} /></button>
      </div>

      <div className="store-switcher">
        <span className="eyebrow">CURRENT RESTAURANT</span>
        <div className="store-name"><Store size={15} />{pos.profile.business?.name ?? 'Your restaurant'}<MoreHorizontal size={14} /></div>
        <small>{pos.profile.store?.name ?? 'Main store'}</small>
      </div>

      <nav className="side-nav" aria-label="Main navigation">
        {pos.canRegister && navLink('pos', Home, 'Home')}
        {pos.canRegister && navLink('bills', Receipt, 'Bills')}

        <div className={`nav-group ${productsActive ? 'nav-group-active' : ''}`}>
          <button className={`nav-link nav-parent ${productsActive ? 'active' : ''}`} onClick={() => { pos.navigate('products'); setProductsOpen((value) => !value); }} type="button" aria-expanded={productsOpen}>
            <Package size={18} strokeWidth={1.9} />
            <span>Products</span>
            <ChevronDown size={15} className={`nav-chevron ${productsOpen ? 'open' : ''}`} />
          </button>
          {productsOpen && <div className="nav-sub">
            <Link href="/products" onClick={closeMenus} className={pos.view === 'products' ? 'active' : ''}>All products</Link>
            <Link href="/categories" onClick={closeMenus} className={pos.view === 'categories' ? 'active' : ''}>Categories</Link>
            <Link href="/addons" onClick={closeMenus} className={pos.view === 'addons' ? 'active' : ''}>Add-ons</Link>
          </div>}
        </div>

        {navLink('customers', Users, 'Customers')}
        {pos.isManager && navLink('analytics', BarChart3, 'Analytics')}

        {(pos.canRegister && pos.capabilities.includes('TABLE_SERVICE')) || (pos.canRegister && pos.capabilities.includes('KITCHEN_DISPLAY')) ? <div className="nav-section-label">SERVICE</div> : null}
        {pos.canRegister && pos.capabilities.includes('TABLE_SERVICE') && navLink('floor', Table2, 'Tables & floor')}
        {pos.canRegister && pos.capabilities.includes('KITCHEN_DISPLAY') && navLink('kitchen', ChefHat, 'Kitchen display')}

        <div className="side-nav-gap" />
        <Link href="/settings" onClick={closeMenus} className={`nav-link ${pos.view === 'settings' ? 'active' : ''}`} aria-current={pos.view === 'settings' ? 'page' : undefined}><Settings size={18} /><span>Settings</span></Link>
        <Link href="/help" onClick={closeMenus} className={`nav-link ${pos.view === 'help' ? 'active' : ''}`} aria-current={pos.view === 'help' ? 'page' : undefined}><CircleHelp size={18} /><span>Support</span></Link>
      </nav>

      <div className="sidebar-bottom">
        <button className="profile-switch" onClick={() => { pos.setAccountOpen(!pos.accountOpen); if (!pos.accountOpen) void pos.loadBusinesses(); }} type="button" aria-expanded={pos.accountOpen}>
          <span className="avatar">{pos.profile.name.slice(0, 1).toUpperCase()}</span>
          <span className="profile-meta"><b>{pos.profile.name}</b><small>{labelRole(pos.profile.role)}</small></span>
          <MoreHorizontal size={19} />
        </button>
        {pos.accountOpen && <AccountMenu businesses={pos.businesses} loadBusinesses={() => void pos.loadBusinesses()} onSwitch={pos.switchBusiness} onSignOut={pos.signOut} />}
      </div>
    </aside>

    <main className="workspace">
      <header className="topbar">
        <div className="topbar-left">
          <button className="icon-button mobile-menu-button" onClick={() => pos.setMobileNav(true)} aria-label="Open navigation" type="button"><MenuIcon size={21} /></button>
          <div className="breadcrumb"><span>{LABELS[pos.view]}</span>{pos.view === 'pos' && <><span className="crumb-slash">/</span><b>New order</b></>}</div>
          <span className="mobile-store-pill">{pos.profile.store?.name ?? 'Main store'}<MoreHorizontal size={15} /></span>
        </div>
        <div className="topbar-actions">
          {pos.canRegister && <button className={`shift-pill ${pos.shift ? 'shift-active' : ''}`} onClick={() => { pos.navigate('settings', 'shift'); if (!pos.shift) pos.setShiftDialog('open'); }} type="button"><Clock3 size={16} /><span>{pos.shift ? 'Shift open' : 'Open shift'}</span><i /></button>}
          <button className="icon-button notification-button" aria-label="Notifications" aria-expanded={pos.notificationOpen} onClick={() => { pos.setNotificationOpen(!pos.notificationOpen); pos.setAccountOpen(false); }} type="button"><Bell size={19} />{pos.notifications.some((item) => !item.readAt) && <i className="notification-dot" />}</button>
          <button className="icon-button top-profile" aria-label="Account" onClick={() => { pos.setAccountOpen(!pos.accountOpen); if (!pos.accountOpen) void pos.loadBusinesses(); }} type="button"><UserRound size={19} /></button>
          <button className="icon-button mobile-account-button" aria-label="Switch account" onClick={() => { pos.setMobileAccount(!pos.mobileAccount); if (!pos.mobileAccount) void pos.loadBusinesses(); }} type="button"><UserRound size={19} /></button>
          {pos.view === 'pos' && pos.canRegister && <button className="mobile-cart-trigger" onClick={() => pos.setCartOpen(true)} type="button"><ShoppingCart size={17} /><span>Cart</span><b>{pos.cartCount}</b></button>}
        </div>
        {pos.notificationOpen && <NotificationPanel items={pos.notifications} onRead={pos.markNotification} onClose={() => pos.setNotificationOpen(false)} />}
        {pos.mobileAccount && <AccountPopover />}
      </header>
      {pos.error && <div className="error-banner" role="alert"><span>{pos.error}</span><button onClick={pos.clearError} aria-label="Dismiss error" type="button"><X size={16} /></button></div>}
      <div className={`page-content ${pos.view === 'pos' ? 'pos-page' : ''}`}>{children}</div>
    </main>

    <nav className="mobile-bottom-nav" aria-label="Quick navigation">
      <Link href={pos.canRegister ? '/home' : '/products'} onClick={closeMenus} className={pos.view === 'pos' ? 'active' : ''}><Home size={19} /><span>Home</span></Link>
      {pos.canRegister && <Link href="/bills" onClick={closeMenus} className={pos.view === 'bills' ? 'active' : ''}><Receipt size={19} /><span>Bills</span></Link>}
      {pos.isManager
        ? <Link href="/analytics" onClick={closeMenus} className={pos.view === 'analytics' ? 'active' : ''}><BarChart3 size={19} /><span>Analytics</span></Link>
        : <Link href="/products" onClick={closeMenus} className={pos.view === 'products' || pos.view === 'categories' || pos.view === 'addons' ? 'active' : ''}><Package size={19} /><span>Products</span></Link>}
      <button onClick={() => pos.setMobileNav(true)} type="button"><MoreHorizontal size={19} /><span>More</span></button>
    </nav>

    {pos.activeSession && <SessionDialog />}
    {pos.shiftDialog && <ShiftDialog />}
    {pos.notice && <div className="toast-message" role="status"><span className="toast-check">✓</span>{pos.notice}</div>}
  </div>;
}

function AccountPopover() {
  const pos = usePos();
  return <div className="account-popover" role="dialog" aria-label="Account menu">
    <b>{pos.profile?.name}</b><span>{pos.profile?.email}</span><span className="eyebrow">SWITCH ACCOUNT</span>
    {pos.businesses.map((business) => <button key={business.businessId} onClick={() => void pos.switchBusiness(business.businessId)} type="button">{business.business?.name ?? business.name ?? 'Business'}{business.isCurrent ? ' · Current' : ''}</button>)}
    {pos.businesses.length === 0 && <span className="muted">No linked accounts.</span>}
    <button onClick={() => pos.navigate('settings')} type="button">Settings</button><button onClick={() => void pos.signOut()} type="button">Sign out</button>
  </div>;
}
