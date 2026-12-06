'use client';

import Link from 'next/link';
import { Layers, Package, Sparkles } from 'lucide-react';
import { usePos } from '@/providers/pos-provider';

const TABS = [
  { view: 'products' as const, href: '/products', label: 'All products', icon: Package, hint: 'Items you sell' },
  { view: 'categories' as const, href: '/categories', label: 'Categories', icon: Layers, hint: 'Menu structure' },
  { view: 'addons' as const, href: '/addons', label: 'Add-ons', icon: Sparkles, hint: 'Modifiers & extras' },
];

export function CatalogTabs() {
  const pos = usePos();
  return <div className="catalog-tabs" role="tablist" aria-label="Catalog sections">
    {TABS.map((tab) => {
      const Icon = tab.icon;
      const active = pos.view === tab.view;
      return <Link key={tab.view} href={tab.href} role="tab" aria-selected={active} className={`catalog-tab ${active ? 'active' : ''}`}>
        <span className="catalog-tab-icon"><Icon size={17} /></span>
        <span className="catalog-tab-copy"><b>{tab.label}</b><small>{tab.hint}</small></span>
      </Link>;
    })}
  </div>;
}
