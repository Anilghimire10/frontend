'use client';

import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { patch, post, request } from '@/lib/api';
import type { Category } from '@/lib/pos/types';
import { usePos } from '@/providers/pos-provider';
import { EmptyInline, Modal, PageFrame } from '../ui';
import { CatalogTabs } from './catalog-tabs';
import { ErrorNotice, useListResource } from './resource-ui';

type CategoryRow = Category & { parentId?: string | null; parent?: { name?: string } | null; _count?: { products?: number } };

export function CategoriesScreen() {
  const pos = usePos();
  const { rows, setRows, loading, error, setError, refresh } = useListResource<CategoryRow>('/categories');
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [dialog, setDialog] = useState(false);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');

  function openForm(row?: CategoryRow) {
    setEditing(row ?? null); setName(row?.name ?? ''); setParentId(row?.parentId ?? ''); setDialog(true);
  }

  async function save() {
    if (!name.trim()) return;
    setError('');
    try {
      const body = { name: name.trim(), parentId: parentId || undefined };
      const saved = await (editing ? patch<CategoryRow>(`/categories/${editing.id}`, body) : post<CategoryRow>('/categories', body));
      setRows((current) => editing ? current.map((row) => row.id === saved.id ? { ...row, ...saved } : row) : [...current, saved].sort((a, b) => a.name.localeCompare(b.name)));
      setDialog(false); pos.flash(editing ? 'Category updated' : 'Category added');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save the category.'); }
  }

  async function remove(row: CategoryRow) {
    if (!window.confirm(`Delete “${row.name}”? Products will remain and lose this category.`)) return;
    try { await request(`/categories/${row.id}`, { method: 'DELETE' }); setRows((current) => current.filter((item) => item.id !== row.id)); pos.flash('Category deleted'); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not delete the category.'); }
  }

  return <PageFrame title="Categories" description="Group products into the sections shown on the register." actions={<button className="checkout-button" onClick={() => openForm()} type="button"><Plus size={16} />Add category</button>}>
    <CatalogTabs />
    <ErrorNotice error={error} />
    <div className="table-card"><div className="data-header category-admin-header"><span>Category</span><span>Parent</span><span>Products</span><span>Actions</span></div>
      {rows.length ? rows.map((row) => <div className="data-row category-admin-row" key={row.id}><b>{row.name}</b><span>{row.parent?.name ?? 'Top level'}</span><span>{row._count?.products ?? 0}</span><span className="row-actions"><button className="icon-button" aria-label={`Edit ${row.name}`} onClick={() => openForm(row)} type="button"><Pencil size={15} /></button><button className="icon-button danger-icon" aria-label={`Delete ${row.name}`} onClick={() => void remove(row)} type="button"><Trash2 size={15} /></button></span></div>) : !loading && !error ? <EmptyInline title="No categories yet" body="Add categories to group items on the register." /> : <div className="table-placeholder">{loading ? 'Loading categories…' : <button className="text-button" onClick={() => void refresh()} type="button">Reload</button>}</div>}
    </div>
    {dialog && <Modal title={editing ? 'Edit category' : 'Add a category'} onClose={() => setDialog(false)}>
      <label className="field-label">Category name<input value={name} onChange={(event) => setName(event.target.value)} maxLength={200} autoFocus required /></label>
      <label className="field-label">Parent category<select value={parentId} onChange={(event) => setParentId(event.target.value)}><option value="">No parent</option>{rows.filter((row) => row.id !== editing?.id).map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
      <button className="checkout-button full-button" disabled={pos.busy || !name.trim()} onClick={() => void save()} type="button">Save category</button>
    </Modal>}
  </PageFrame>;
}
