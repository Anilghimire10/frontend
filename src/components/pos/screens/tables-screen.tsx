'use client';

import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { getMessage, patch, post, request } from '@/lib/api';
import { money } from '@/lib/pos/format';
import type { Table } from '@/lib/pos/types';
import { usePos } from '@/providers/pos-provider';
import { Modal, PageFrame } from '../ui';
import { ErrorNotice, ResourceStatus, useListResource } from './resource-ui';

type TableRow = Table & { storeId?: string; sortOrder?: number; isActive?: boolean };
type TableForm = { code: string; name: string; seats: string; room: string };
const BLANK: TableForm = { code: '', name: '', seats: '2', room: '' };

export function TablesScreen() {
  const pos = usePos();
  const resource = useListResource<TableRow>('/dining/tables');
  const [editing, setEditing] = useState<TableRow | null>(null);
  const [dialog, setDialog] = useState(false);
  const [form, setForm] = useState<TableForm>(BLANK);
  const [error, setError] = useState('');
  const openSessions = new Map(pos.sessions.filter((session) => session.tableId).map((session) => [session.tableId, session]));
  const canManage = pos.isManager;

  function openForm(row?: TableRow) {
    setEditing(row ?? null);
    setForm(row ? { code: row.code, name: row.name ?? '', seats: String(row.seats), room: row.room ?? '' } : BLANK);
    setDialog(true);
  }
  async function save() {
    if (!form.code.trim() || Number(form.seats) < 1) return;
    setError('');
    try {
      const body = { code: form.code.trim(), name: form.name.trim() || undefined, seats: Number(form.seats), room: form.room.trim() || undefined, ...(pos.activeStoreId ? { storeId: pos.activeStoreId } : {}) };
      const saved = await (editing ? patch<TableRow>(`/dining/tables/${editing.id}`, body) : post<TableRow>('/dining/tables', body));
      if (editing) resource.setRows((rows) => rows.map((row) => row.id === saved.id ? saved : row));
      else resource.setRows((rows) => [...rows, saved].sort((a, b) => a.code.localeCompare(b.code)));
      setDialog(false); pos.flash(editing ? 'Table updated' : 'Table added');
    } catch (reason) { setError(getMessage(reason)); }
  }
  async function remove(row: TableRow) {
    if (!window.confirm(`Remove table ${row.name ?? row.code}?`)) return;
    try { await request(`/dining/tables/${row.id}`, { method: 'DELETE' }); resource.setRows((rows) => rows.filter((item) => item.id !== row.id)); pos.flash('Table removed'); }
    catch (reason) { setError(getMessage(reason)); }
  }
  async function markClean(table: TableRow) {
    await pos.cleanTable(table);
    await resource.refresh();
  }

  return <PageFrame title="Tables & floor" description="Tables, open checks, and floor status." actions={<>{canManage && <button className="checkout-button" onClick={() => openForm()} type="button"><Plus size={16} />Add table</button>}<button className="secondary-button" onClick={() => void resource.refresh()} type="button">Refresh floor</button></>}>
    <ErrorNotice error={error || resource.error} />
    <div className="floor-legend"><span><i className="legend-dot available-dot" />Available</span><span><i className="legend-dot occupied-dot" />Occupied</span><span><i className="legend-dot cleaning-dot" />Needs cleaning</span></div>
    {resource.rows.length ? <div className="floor-grid">{resource.rows.map((table) => {
      const session = openSessions.get(table.id);
      const isAvailable = table.status === 'AVAILABLE';
      const isCleaning = table.status === 'CLEANING';
      const isOutOfService = table.status === 'OUT_OF_SERVICE';
      return <div className={`floor-table-wrap ${isCleaning ? 'cleaning-table' : ''}`} key={table.id}>
        <button className={`floor-table ${session || table.status === 'OCCUPIED' ? 'occupied-table' : ''}`} onClick={() => session ? void pos.openDiningCheck(session) : isAvailable ? void pos.openTable(table) : undefined} disabled={pos.busy || (!session && !isAvailable)} type="button" aria-label={`${table.name ?? `Table ${table.code}`}: ${session ? 'open check' : table.status.toLowerCase()}`}>
          <span className="table-seats">{table.seats} seats{table.room ? ` · ${table.room}` : ''}</span><div className="table-shape"><span>{table.code}</span></div><b>{table.name ?? `Table ${table.code}`}</b>
          <small>{session ? `${session.guestCount ?? 1} guests · ${money(session.totals?.total, pos.currency, pos.locale)}` : table.status === 'OCCUPIED' ? 'Occupied check unavailable' : isCleaning ? 'Needs cleaning' : isOutOfService ? 'Unavailable' : 'Tap to open check'}</small>
        </button>
        <div className="floor-card-actions">{isCleaning && <button className="clean-table-action" onClick={() => void markClean(table)} disabled={pos.busy} type="button">Mark clean</button>}{canManage && <><button className="icon-button" aria-label={`Edit ${table.name ?? table.code}`} onClick={() => openForm(table)} type="button"><Pencil size={14} /></button><button className="icon-button danger-icon" aria-label={`Remove ${table.name ?? table.code}`} onClick={() => void remove(table)} type="button"><Trash2 size={14} /></button></>}</div>
      </div>;
    })}</div> : <ResourceStatus loading={resource.loading} error={resource.error} empty={{ title: 'No tables have been added', body: canManage ? 'Add floor tables here so staff can open dine-in checks.' : 'Tables appear here after they are configured in restaurant setup.' }} onRetry={() => void resource.refresh()} />}
    {dialog && <Modal title={editing ? 'Edit table' : 'Add table'} description="Set the table number, seats, and floor section." onClose={() => setDialog(false)}><label className="field-label">Table code<input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} maxLength={30} autoFocus required /></label><label className="field-label">Display name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} maxLength={100} placeholder="Optional" /></label><div className="field-row"><label className="field-label">Seats<input type="number" min="1" max="100" step="1" value={form.seats} onChange={(event) => setForm({ ...form, seats: event.target.value })} /></label><label className="field-label">Floor / section<input value={form.room} onChange={(event) => setForm({ ...form, room: event.target.value })} maxLength={100} placeholder="Main room" /></label></div><button className="checkout-button full-button" disabled={!form.code.trim() || Number(form.seats) < 1} onClick={() => void save()} type="button">Save table</button></Modal>}
  </PageFrame>;
}
