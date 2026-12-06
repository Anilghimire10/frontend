'use client';

import { useMemo, useState } from 'react';
import { ChevronDown, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { getMessage, patch, post, request } from '@/lib/api';
import { money, safeArray } from '@/lib/pos/format';
import type { ModifierGroup, Product } from '@/lib/pos/types';
import { usePos } from '@/providers/pos-provider';
import { EmptyInline, Modal, PageFrame } from '../ui';
import { CatalogTabs } from './catalog-tabs';
import { ErrorNotice, ResourceStatus, useListResource } from './resource-ui';

type AddonProduct = Product & { baseName?: string; modifierGroups?: ModifierGroup[] };

type GroupDraft = {
  name: string;
  minSelect: string;
  maxSelect: string;
  options: { name: string; priceDelta: string }[];
};

const BLANK_GROUP: GroupDraft = {
  name: '',
  minSelect: '0',
  maxSelect: '1',
  options: [{ name: '', priceDelta: '0' }],
};

export function AddonsScreen() {
  const pos = usePos();
  const { rows, loading, error, setError, refresh } = useListResource<AddonProduct>('/menu?limit=100');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [groupProduct, setGroupProduct] = useState<AddonProduct | null>(null);
  const [editingGroup, setEditingGroup] = useState<ModifierGroup | null>(null);
  const [draft, setDraft] = useState<GroupDraft>(BLANK_GROUP);
  const [optionGroup, setOptionGroup] = useState<{ product: AddonProduct; group: ModifierGroup } | null>(null);
  const [optionName, setOptionName] = useState('');
  const [optionPrice, setOptionPrice] = useState('0');

  const visible = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    if (!term) return rows;
    return rows.filter((product) => {
      const haystack = [product.name, product.baseName, ...(product.modifierGroups ?? []).map((group) => group.name)].join(' ').toLocaleLowerCase();
      return haystack.includes(term);
    });
  }, [rows, search]);

  const groupCount = rows.reduce((sum, product) => sum + (product.modifierGroups?.length ?? 0), 0);
  const optionCount = rows.reduce((sum, product) => sum + (product.modifierGroups ?? []).reduce((count, group) => count + group.options.length, 0), 0);
  const withAddons = rows.filter((product) => (product.modifierGroups?.length ?? 0) > 0).length;

  function openCreate(product: AddonProduct) {
    setGroupProduct(product);
    setEditingGroup(null);
    setDraft(BLANK_GROUP);
  }

  function openEdit(product: AddonProduct, group: ModifierGroup) {
    setGroupProduct(product);
    setEditingGroup(group);
    setDraft({ name: group.name, minSelect: String(group.minSelect), maxSelect: String(group.maxSelect), options: [] });
  }

  async function saveGroup() {
    if (!groupProduct || !draft.name.trim()) return;
    if (Number(draft.maxSelect) < Math.max(1, Number(draft.minSelect))) {
      setError('Maximum choices must be at least the minimum.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (editingGroup) {
        await patch(`/menu/modifier-groups/${editingGroup.id}`, {
          name: draft.name.trim(),
          minSelect: Number(draft.minSelect || 0),
          maxSelect: Number(draft.maxSelect || 1),
        });
        pos.flash('Add-on group updated');
      } else {
        const options = draft.options
          .filter((option) => option.name.trim())
          .map((option) => ({ name: option.name.trim(), priceDelta: Number(option.priceDelta || 0) }));
        if (!options.length) throw new Error('Add at least one choice so the group can appear on the menu.');
        await post(`/menu/items/${groupProduct.id}/modifier-groups`, {
          name: draft.name.trim(),
          minSelect: Number(draft.minSelect || 0),
          maxSelect: Number(draft.maxSelect || 1),
          options,
        });
        pos.flash('Add-on group created');
      }
      setGroupProduct(null);
      setEditingGroup(null);
      await refresh();
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  async function removeGroup(product: AddonProduct, group: ModifierGroup) {
    if (!window.confirm(`Delete the “${group.name}” add-on group from ${product.name}?`)) return;
    try {
      await request(`/menu/modifier-groups/${group.id}`, { method: 'DELETE' });
      pos.flash('Add-on group deleted');
      await refresh();
    } catch (reason) {
      setError(getMessage(reason));
    }
  }

  async function saveOption() {
    if (!optionGroup || !optionName.trim()) return;
    setBusy(true);
    setError('');
    try {
      await post(`/menu/modifier-groups/${optionGroup.group.id}/options`, {
        name: optionName.trim(),
        priceDelta: Number(optionPrice || 0),
      });
      setOptionGroup(null);
      setOptionName('');
      setOptionPrice('0');
      pos.flash('Choice added');
      await refresh();
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  async function removeOption(optionId: string, name: string) {
    if (!window.confirm(`Delete the “${name}” choice?`)) return;
    try {
      await request(`/menu/modifier-options/${optionId}`, { method: 'DELETE' });
      pos.flash('Choice deleted');
      await refresh();
    } catch (reason) {
      setError(getMessage(reason));
    }
  }

  return <PageFrame title="Add-ons" description="Modifier groups and extras attached to an item." actions={
    <button className="secondary-button" onClick={() => void refresh()} type="button">Refresh</button>
  }>
    <CatalogTabs />
    <ErrorNotice error={error} />

    <div className="catalog-stats">
      <span><small>Products with add-ons</small><b>{withAddons}</b></span>
      <span><small>Add-on groups</small><b>{groupCount}</b></span>
      <span><small>Total choices</small><b>{optionCount}</b></span>
    </div>

    <div className="catalog-toolbar addons-toolbar">
      <label className="search-field"><Sparkles size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products or add-ons" aria-label="Search add-ons" /></label>
      <span className="muted">{visible.length} products</span>
    </div>

    <ResourceStatus loading={loading} error={error} empty={{ title: 'No menu items yet', body: 'Add products first, then create add-on groups for them.' }} onRetry={() => void refresh()} />

    <div className="addons-list">
      {visible.map((product) => {
        const groups = safeArray<ModifierGroup>(product.modifierGroups);
        const open = expanded[product.id] ?? groups.length > 0;
        return <section className={`addon-product ${groups.length ? '' : 'addon-product-empty'}`} key={product.id}>
          <button className="addon-product-head" onClick={() => setExpanded((current) => ({ ...current, [product.id]: !open }))} type="button" aria-expanded={open}>
            <span className="addon-product-mark"><Sparkles size={16} /></span>
            <span className="addon-product-copy"><b>{product.name}</b><small>{product.categories?.map((category) => category.name).join(', ') || 'Uncategorised'} · {groups.length ? `${groups.length} group${groups.length === 1 ? '' : 's'}` : 'No add-ons yet'}</small></span>
            <span className="addon-product-price">{money(product.sellingPrice, pos.currency, pos.locale)}</span>
            <ChevronDown size={16} className={`addon-chevron ${open ? 'open' : ''}`} />
          </button>
          {open && <div className="addon-groups">
            {groups.map((group) => <div className="addon-group" key={group.id}>
              <div className="addon-group-head">
                <span><b>{group.name}</b><small>{group.minSelect > 0 ? `Choose ${group.minSelect}` : 'Optional'} · up to {group.maxSelect}</small></span>
                <span className="addon-group-actions">
                  <button className="icon-button" aria-label={`Add choice to ${group.name}`} onClick={() => { setOptionGroup({ product, group }); setOptionName(''); setOptionPrice('0'); }} type="button"><Plus size={15} /></button>
                  <button className="icon-button" aria-label={`Edit ${group.name}`} onClick={() => openEdit(product, group)} type="button"><Pencil size={15} /></button>
                  <button className="icon-button danger-icon" aria-label={`Delete ${group.name}`} onClick={() => void removeGroup(product, group)} type="button"><Trash2 size={15} /></button>
                </span>
              </div>
              <div className="addon-options">
                {group.options.map((option) => <span className="addon-option" key={option.id}>
                  <span>{option.name}</span>
                  <b>{Number(option.priceDelta) > 0 ? `+${money(option.priceDelta, pos.currency, pos.locale)}` : 'Free'}</b>
                  <button className="addon-option-remove" aria-label={`Delete ${option.name}`} onClick={() => void removeOption(option.id, option.name)} type="button">×</button>
                </span>)}
                {!group.options.length && <span className="muted">No choices in this group.</span>}
              </div>
            </div>)}
            <button className="addon-new-group" onClick={() => openCreate(product)} type="button"><Plus size={15} />New add-on group for {product.name}</button>
          </div>}
        </section>;
      })}
      {!visible.length && !loading && <EmptyInline title="No matches" body="Try a different product or add-on name." />}
    </div>

    {groupProduct && <Modal title={editingGroup ? `Edit ${editingGroup.name}` : `New add-on group`} description={groupProduct.name} onClose={() => { setGroupProduct(null); setEditingGroup(null); }}>
      <label className="field-label">Group name<input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="e.g. Choose a size" maxLength={200} autoFocus /></label>
      <div className="field-row">
        <label className="field-label">Minimum choices<input type="number" min="0" max="50" value={draft.minSelect} onChange={(event) => setDraft({ ...draft, minSelect: event.target.value })} /></label>
        <label className="field-label">Maximum choices<input type="number" min="1" max="50" value={draft.maxSelect} onChange={(event) => setDraft({ ...draft, maxSelect: event.target.value })} /></label>
      </div>
      {!editingGroup && <div className="addon-draft-options">
        <span className="field-label">Choices</span>
        {draft.options.map((option, index) => <div className="addon-draft-row" key={index}>
          <input value={option.name} onChange={(event) => setDraft({ ...draft, options: draft.options.map((item, i) => i === index ? { ...item, name: event.target.value } : item) })} placeholder="e.g. Large" maxLength={200} />
          <input type="number" min="0" step="0.01" value={option.priceDelta} onChange={(event) => setDraft({ ...draft, options: draft.options.map((item, i) => i === index ? { ...item, priceDelta: event.target.value } : item) })} aria-label="Extra price" />
          <button className="icon-button danger-icon" aria-label="Remove choice" onClick={() => setDraft({ ...draft, options: draft.options.filter((_, i) => i !== index) })} type="button"><Trash2 size={14} /></button>
        </div>)}
        <button className="text-button" onClick={() => setDraft({ ...draft, options: [...draft.options, { name: '', priceDelta: '0' }] })} type="button"><Plus size={14} />Add another choice</button>
      </div>}
      {editingGroup && <p className="muted">Manage the choices from the group card after saving.</p>}
      <button className="checkout-button full-button" disabled={busy || !draft.name.trim()} onClick={() => void saveGroup()} type="button">{busy ? 'Saving…' : editingGroup ? 'Save group' : 'Create group'}</button>
    </Modal>}

    {optionGroup && <Modal title={`Add a choice`} description={optionGroup.group.name} onClose={() => setOptionGroup(null)}>
      <label className="field-label">Choice name<input value={optionName} onChange={(event) => setOptionName(event.target.value)} placeholder="e.g. Extra cheese" maxLength={200} autoFocus /></label>
      <label className="field-label">Extra price<input type="number" min="0" step="0.01" value={optionPrice} onChange={(event) => setOptionPrice(event.target.value)} /></label>
      <button className="checkout-button full-button" disabled={busy || !optionName.trim()} onClick={() => void saveOption()} type="button">{busy ? 'Saving…' : 'Add choice'}</button>
    </Modal>}
  </PageFrame>;
}
