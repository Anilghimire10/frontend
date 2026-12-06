'use client';

import Image from 'next/image';
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { ChevronDown, Coffee, CreditCard, DollarSign, Plus, Search, ShoppingCart, Table2, UserRound, WalletCards, X } from 'lucide-react';
import { money } from '@/lib/pos/format';
import type { CartLine, ModifierGroup, PaymentMethod, Product } from '@/lib/pos/types';
import { usePos } from '@/providers/pos-provider';
import { Modal } from '../ui';
import { OpenTicketsPanel } from './tickets-screen';

export function RegisterScreen() {
  const pos = usePos();
  const visibleProducts = useMemo(() => pos.products.filter((product) => {
    const inCategory = pos.categoryId === 'all' || product.categories?.some((category) => category.id === pos.categoryId);
    const term = pos.search.toLocaleLowerCase().trim();
    const searchable = `${product.name} ${product.description ?? ''} ${product.baseName ?? ''}`.toLocaleLowerCase();
    return inCategory && (!term || searchable.includes(term));
  }), [pos.categoryId, pos.products, pos.search]);

  return <>
    <section className="catalog-area">
      <div className="catalog-toolbar">
        <div className="category-scroller" aria-label="Menu categories">
          <button className={`category-chip search-chip ${pos.search ? 'selected' : ''}`} onClick={() => document.getElementById('product-search')?.focus()} aria-label="Focus menu search" type="button"><Search size={18} /></button>
          <button className={`category-chip ${pos.categoryId === 'all' ? 'selected' : ''}`} onClick={() => pos.setCategoryId('all')} type="button">All items</button>
          {pos.categories.map((category) => <button key={category.id} className={`category-chip ${pos.categoryId === category.id ? 'selected' : ''}`} onClick={() => pos.setCategoryId(category.id)} type="button">{category.name}</button>)}
        </div>
        <label className="search-field"><Search size={16} /><input id="product-search" value={pos.search} onChange={(event) => pos.setSearch(event.target.value)} placeholder="Search menu" aria-label="Search menu items" /><kbd>Ctrl K</kbd></label>
      </div>
      <div className="catalog-heading">
        <h1>Today&apos;s menu</h1>
        <span className="item-total">{visibleProducts.length} items</span>
      </div>
      {pos.products.length === 0 ? <div className="empty-state large-empty">
        <div className="empty-icon"><Coffee size={25} /></div><h3>Your menu will show up here</h3>
        <p>Add products in your catalog and they&apos;ll be ready to ring up here.</p>
        <button className="secondary-button" onClick={() => pos.navigate('products')} type="button">Open product catalog</button>
      </div> : visibleProducts.length === 0 ? <div className="empty-state"><Search size={24} /><b>No items found</b><span>Try another search or category.</span></div> : <div className="product-grid">
        {visibleProducts.map((product, index) => <ProductCard key={product.id} product={product} currency={pos.currency} locale={pos.locale} index={index} onSelect={() => pos.chooseProduct(product)} />)}
      </div>}
      <OpenTicketsPanel />
    </section>
    <CartPanel />
    {pos.cartOpen && <div className="mobile-cart-layer">
      <button className="layer-scrim" aria-label="Close cart" onClick={() => pos.setCartOpen(false)} type="button" />
      <div className="mobile-cart-sheet" role="dialog" aria-modal="true" aria-label="Current order cart">
        <div className="mobile-sheet-grab" />
        <button className="sheet-close" onClick={() => pos.setCartOpen(false)} aria-label="Close cart" type="button"><X size={18} /></button>
        <CartPanel mobile />
      </div>
    </div>}
    {pos.modifierProduct && <ModifierDialog product={pos.modifierProduct} />}
  </>;
}

function ProductCard({ product, currency, locale, index, onSelect }: {
  product: Product;
  currency: string;
  locale: string;
  index: number;
  onSelect: () => void;
}) {
  const soldOut = !product.orderable || Boolean(product.availability?.isSoldOut);
  return <button className={`product-card ${soldOut ? 'product-sold-out' : ''}`} onClick={onSelect} disabled={soldOut} type="button">
    <div className={`product-art art-tone-${index % 6}`}>
      {product.imageUrl ? <Image src={product.imageUrl} alt={product.name} fill sizes="(max-width: 760px) 50vw, 25vw" unoptimized /> : <span className="product-initial" aria-hidden="true">{product.name.trim().slice(0, 1).toUpperCase()}</span>}
      {soldOut && <span className="sold-out-label">Sold out</span>}
      {product.modifierGroups?.length ? <span className="customise-label">Customise</span> : null}
    </div>
    <div className="product-info"><div><b>{product.name}</b><span>{money(product.sellingPrice, currency, locale)}</span></div><span className="add-product"><Plus size={17} /></span></div>
  </button>;
}

function CartPanel({ mobile = false }: { mobile?: boolean }) {
  const pos = usePos();
  return <aside className={`cart-panel ${mobile ? 'cart-mobile' : ''}`} aria-label="Current order">
    <div className="cart-heading"><div><span className="eyebrow">CURRENT ORDER</span><h2>Cart <span>{pos.cartCount}</span></h2></div>{pos.cart.length > 0 && <button className="text-button" onClick={() => pos.cart.forEach((line) => pos.setQuantity(line.key, 0))} type="button">Clear</button>}</div>
    {pos.capabilities.includes('TABLE_SERVICE') && <>
      <div className="order-type-row"><button className={`order-type ${pos.orderType === 'DINE_IN' ? 'active' : ''}`} onClick={() => pos.setOrderType('DINE_IN')} type="button">Dine in</button><button className={`order-type ${pos.orderType === 'TAKEAWAY' ? 'active' : ''}`} onClick={() => { pos.setOrderType('TAKEAWAY'); pos.setSelectedTable(''); }} type="button">Takeaway</button></div>
      {pos.orderType === 'DINE_IN' && <label className="customer-select-wrap cart-table-select"><Table2 size={15} /><select value={pos.selectedTable} onChange={(event) => pos.setSelectedTable(event.target.value)} aria-label="Choose table"><option value="">Choose a table</option>{pos.tables.filter((table) => table.status === 'AVAILABLE' || table.id === pos.selectedTable).map((table) => <option key={table.id} value={table.id}>{table.name ?? `Table ${table.code}`}</option>)}</select><ChevronDown size={15} /></label>}
    </>}
    <label className="customer-select-label" htmlFor={mobile ? 'mobile-customer-select' : 'customer-select'}>Customer</label>
    <label className="customer-select-wrap"><UserRound size={16} /><select id={mobile ? 'mobile-customer-select' : 'customer-select'} value={pos.selectedCustomer} onChange={(event) => pos.setSelectedCustomer(event.target.value)}><option value="">Walk-in customer</option>{pos.customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select><ChevronDown size={15} /></label>
    <div className="cart-items-heading"><b>Order items</b><span>{pos.cart.length} {pos.cart.length === 1 ? 'item' : 'items'}</span></div>
    <div className="cart-lines">{pos.cart.length === 0 ? <div className="cart-empty"><div><ShoppingCart size={22} /></div><b>Your cart is waiting</b><span>Tap a menu item to start an order.</span></div> : pos.cart.map((line) => <CartRow key={line.key} line={line} />)}</div>
    <div className="cart-summary"><div><span>Subtotal</span><b>{money(pos.subtotal, pos.currency, pos.locale)}</b></div><div><span>Tax</span><span className="muted">Calculated at checkout</span></div><div className="cart-total"><span>Subtotal before tax</span><strong>{money(pos.subtotal, pos.currency, pos.locale)}</strong></div></div>
    <div className="cart-payment"><div className="payment-method-label">Payment method</div><div className="payment-choices">
      <PaymentChoice label="Cash" method="CASH" icon={<DollarSign size={15} />} />
      <PaymentChoice label="Card" method="CARD" icon={<CreditCard size={15} />} />
      <PaymentChoice label="QR" method="MOBILE" icon={<WalletCards size={15} />} />
    </div></div>
    <div className="cart-actions"><button className="secondary-button" disabled={!pos.cart.length || pos.busy} onClick={() => void pos.parkSale()} type="button">Save ticket</button><button className="checkout-button" disabled={!pos.cart.length || pos.busy || (pos.capabilities.includes('TABLE_SERVICE') && pos.orderType === 'DINE_IN' && !pos.selectedTable)} onClick={() => void pos.checkout()} type="button">{pos.busy ? 'Processing…' : 'Proceed to payment'}<Plus size={16} /></button></div>
  </aside>;
}

function CartRow({ line }: { line: CartLine }) {
  const { currency, locale, setQuantity } = usePos();
  const linePrice = (line.unitPrice ?? line.product.sellingPrice) + line.modifiers.reduce((total, modifier) => total + modifier.priceDelta, 0);
  return <div className="cart-line"><div className="cart-line-image"><span aria-hidden="true">{line.product.name.trim().slice(0, 1).toUpperCase()}</span></div><div className="cart-line-body"><div className="cart-line-title"><b>{line.product.name}</b><strong>{money(linePrice * line.quantity, currency, locale)}</strong></div>{line.modifiers.map((modifier) => <small key={modifier.optionId}>{modifier.groupName}: {modifier.name}</small>)}<div className="cart-line-footer"><div className="quantity-control"><button onClick={() => setQuantity(line.key, line.quantity - 1)} aria-label={`Remove one ${line.product.name}`} type="button">−</button><span>{line.quantity}</span><button onClick={() => setQuantity(line.key, line.quantity + 1)} aria-label={`Add one ${line.product.name}`} type="button">+</button></div><span>{money(linePrice, currency, locale)} each</span></div></div></div>;
}

function PaymentChoice({ label, method, icon }: { label: string; method: PaymentMethod; icon: ReactNode }) {
  const { paymentMethod, setPaymentMethod } = usePos();
  const selected = paymentMethod === method;
  return <button className={`payment-choice ${selected ? 'selected' : ''}`} type="button" aria-pressed={selected} onClick={() => setPaymentMethod(method)}>{icon}{label}</button>;
}

function ModifierDialog({ product }: { product: Product }) {
  const { currency, modifierChoices, closeModifier, addConfiguredProduct } = usePos();
  const groups = product.modifierGroups ?? [];
  const extra = groups.reduce((sum, group) => sum + (modifierChoices[group.id] ?? []).reduce((groupTotal, id) => groupTotal + (group.options.find((option) => option.id === id)?.priceDelta ?? 0), 0), 0);
  return <Modal title={product.name} description="Choose the options for this item." onClose={closeModifier}>
    {groups.map((group) => <ModifierPicker key={group.id} group={group} />)}
    <button className="checkout-button full-button" onClick={addConfiguredProduct} type="button">Add to order · {money(product.sellingPrice + extra, currency)}</button>
  </Modal>;
}

function ModifierPicker({ group }: { group: ModifierGroup }) {
  const { modifierChoices, setModifierChoices } = usePos();
  const selected = modifierChoices[group.id] ?? [];
  const toggle = (optionId: string) => {
    setModifierChoices((current) => {
      const currentSelection = current[group.id] ?? [];
      const exists = currentSelection.includes(optionId);
      if (exists && currentSelection.length <= group.minSelect) return current;
      if (exists) return { ...current, [group.id]: currentSelection.filter((id) => id !== optionId) };
      if (currentSelection.length >= group.maxSelect) return current;
      return { ...current, [group.id]: [...currentSelection, optionId] };
    });
  };
  return <fieldset className="modifier-group"><legend>{group.name}<small>{group.minSelect > 0 ? `Choose ${group.minSelect}${group.maxSelect > group.minSelect ? `–${group.maxSelect}` : ''}` : 'Optional'}</small></legend>
    {group.options.map((option) => <label className="modifier-option" key={option.id}>
      <span><b>{option.name}</b><small>{option.priceDelta ? `+${money(option.priceDelta)}` : 'No extra charge'}</small></span>
      <input type={group.maxSelect === 1 ? 'radio' : 'checkbox'} name={group.id} checked={selected.includes(option.id)} onChange={() => toggle(option.id)} />
    </label>)}
  </fieldset>;
}

