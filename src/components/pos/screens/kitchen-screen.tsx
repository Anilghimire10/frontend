'use client';

import { useCallback, useEffect, useState } from 'react';
import { Activity, ChefHat, Pencil, Plus, Trash2 } from 'lucide-react';
import { getMessage, patch, post, request } from '@/lib/api';
import { safeArray, shortDate } from '@/lib/pos/format';
import type { KitchenItem, KitchenTicket, Product, PrinterRow } from '@/lib/pos/types';
import { usePos } from '@/providers/pos-provider';
import { EmptyInline, Modal, PageFrame } from '../ui';
import { ErrorNotice, ResourceStatus, useListResource } from './resource-ui';

type Station = { id: string; name: string; code?: string | null; sortOrder?: number; isActive: boolean; printerId?: string | null; printer?: { name: string } | null; routes?: { productId: string; product: { id: string; name: string } }[]; _count?: { tickets?: number } };
type StationForm = { name: string; code: string; printerId: string };

export function KitchenScreen() {
  const pos = usePos();
  const enabled = pos.capabilities.includes('KITCHEN_DISPLAY');
  const [tickets, setTickets] = useState<KitchenTicket[]>([]);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(false);
  const stationPath = `/kitchen/stations${pos.activeStoreId ? `?storeId=${encodeURIComponent(pos.activeStoreId)}` : ''}`;
  const printerPath = `/printers${pos.activeStoreId ? `?storeId=${encodeURIComponent(pos.activeStoreId)}` : ''}`;
  const stations = useListResource<Station>(stationPath);
  const productRows = useListResource<Product>('/products?limit=300&activeOnly=true');
  const printerRows = useListResource<PrinterRow>(printerPath);
  const [editing, setEditing] = useState<Station | null>(null);
  const [stationDialog, setStationDialog] = useState(false);
  const [stationForm, setStationForm] = useState<StationForm>({ name: '', code: '', printerId: '' });
  const [routeStation, setRouteStation] = useState<Station | null>(null);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [stationError, setStationError] = useState('');
  const [stationBusy, setStationBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try { setTickets(safeArray<KitchenTicket>(await request<unknown>('/kitchen/tickets'))); setLoadError(''); }
    catch (reason) { setLoadError(getMessage(reason)); }
    finally { setLoading(false); }
  }, [enabled]);

  useEffect(() => {
    let alive = true;
    const initialLoad = window.setTimeout(() => { if (alive) void refresh(); }, 0);
    const interval = enabled ? window.setInterval(() => { if (alive) void refresh(); }, 30_000) : undefined;
    return () => { alive = false; window.clearTimeout(initialLoad); if (interval) window.clearInterval(interval); };
  }, [enabled, refresh]);

  async function advance(ticket: KitchenTicket, status: string) {
    try { await patch(`/kitchen/tickets/${ticket.id}/status`, { status }); await refresh(); }
    catch (reason) { setLoadError(getMessage(reason)); }
  }
  function openStation(row?: Station) {
    setEditing(row ?? null); setStationForm({ name: row?.name ?? '', code: row?.code ?? '', printerId: row?.printerId ?? '' }); setStationDialog(true);
  }
  async function saveStation() {
    if (!stationForm.name.trim()) return;
    setStationBusy(true); setStationError('');
    try {
      const body = { name: stationForm.name.trim(), code: stationForm.code.trim() || undefined, printerId: stationForm.printerId || null, ...(pos.activeStoreId ? { storeId: pos.activeStoreId } : {}) };
      await (editing ? patch(`/kitchen/stations/${editing.id}`, body) : post('/kitchen/stations', body));
      await stations.refresh(); setStationDialog(false); pos.flash(editing ? 'Kitchen station updated' : 'Kitchen station added');
    } catch (reason) { setStationError(getMessage(reason)); }
    finally { setStationBusy(false); }
  }
  async function saveRoutes() {
    if (!routeStation) return;
    setStationBusy(true); setStationError('');
    try { await request(`/kitchen/stations/${routeStation.id}/products`, { method: 'PUT', body: JSON.stringify({ productIds: selectedProducts }) }); await stations.refresh(); setRouteStation(null); pos.flash('Station menu routing saved'); }
    catch (reason) { setStationError(getMessage(reason)); }
    finally { setStationBusy(false); }
  }
  async function retireStation(row: Station) {
    if (!window.confirm(`Retire ${row.name}? Open tickets must be cleared first.`)) return;
    try { await request(`/kitchen/stations/${row.id}`, { method: 'DELETE' }); await stations.refresh(); pos.flash('Station retired'); }
    catch (reason) { setStationError(getMessage(reason)); }
  }
  async function toggleStation(row: Station) {
    try { await patch(`/kitchen/stations/${row.id}`, { isActive: !row.isActive }); await stations.refresh(); }
    catch (reason) { setStationError(getMessage(reason)); }
  }

  if (!enabled) return <PageFrame title="Kitchen display" description="Kitchen tickets are not enabled for this restaurant."><EmptyInline title="Kitchen display is turned off" body="Ask an owner to enable Kitchen display in business capabilities." /></PageFrame>;

  return <PageFrame title="Kitchen display" description="Orders by station and status." actions={<><button className="secondary-button" onClick={() => void refresh()} disabled={loading} type="button"><Activity size={15} />{loading ? 'Refreshing…' : 'Refresh'}</button>{pos.isManager && <button className="checkout-button" onClick={() => openStation()} type="button"><Plus size={15} />Add station</button>}</>}>
    {loadError && <div className="form-error" role="alert">{loadError}</div>}
    {tickets.length ? <div className="kitchen-grid">{tickets.map((ticket) => <article className="kitchen-ticket" key={ticket.id}>
      <div className="kitchen-ticket-head"><span className="ticket-mark"><ChefHat size={18} /></span><span className={`status-pill status-${ticket.status.toLowerCase()}`}>{ticket.status}</span></div>
      <h3>{ticket.session?.table?.code ?? ticket.code ?? 'Order'}</h3><p>{shortDate(ticket.createdAt ?? ticket.sentAt)}</p>
      {safeArray<KitchenItem>(ticket.items ?? ticket.lines).map((item, index) => <div className="kitchen-item" key={item.id ?? `${item.productName ?? item.name ?? 'item'}-${index}`}><b>{item.quantity} × {item.productName ?? item.name ?? item.product?.name ?? 'Item'}</b><small>{item.note ?? ''}</small></div>)}
      <div className="kitchen-actions">{ticket.status === 'NEW' && <button className="secondary-button" onClick={() => void advance(ticket, 'ACCEPTED')} type="button">Accept</button>}{ticket.status === 'ACCEPTED' && <button className="secondary-button" onClick={() => void advance(ticket, 'PREPARING')} type="button">Start prep</button>}{ticket.status === 'PREPARING' && <button className="checkout-button" onClick={() => void advance(ticket, 'READY')} type="button">Mark ready</button>}{ticket.status === 'READY' && <button className="secondary-button" onClick={() => void advance(ticket, 'SERVED')} type="button">Mark served</button>}</div>
    </article>)}</div> : loading ? <div className="loading-state" aria-live="polite">Loading kitchen tickets…</div> : <EmptyInline title="No kitchen tickets" body="Orders sent to the kitchen will appear here." />}
    <div className="section-header section-gap"><h2>Kitchen stations <span className="section-count">{stations.rows.length}</span></h2><span className="muted">Route menu items to each prep area</span></div>
    <ErrorNotice error={stationError || stations.error || productRows.error || (pos.isManager ? printerRows.error : '')} />
    {stations.rows.length ? <div className="station-grid">{stations.rows.map((station) => <article className="station-card" key={station.id}><div className="station-card-head"><span className="quick-icon blue-icon"><ChefHat size={17} /></span><span className={`status-pill ${station.isActive ? 'status-ready' : 'status-unavailable'}`}>{station.isActive ? 'Active' : 'Paused'}</span></div><h3>{station.name}</h3><p>{station.code || 'No station code'}{station.printer?.name ? ` · ${station.printer.name}` : ' · Kitchen display only'}</p><div className="station-routes">{(station.routes ?? []).slice(0, 4).map((route) => <span key={route.productId}>{route.product.name}</span>)}{(station.routes?.length ?? 0) > 4 && <span>+{(station.routes?.length ?? 0) - 4} more</span>}{!station.routes?.length && <small>No products routed yet</small>}</div>{pos.isManager && <div className="station-actions"><button className="secondary-button" onClick={() => { setRouteStation(station); setSelectedProducts(station.routes?.map((route) => route.productId) ?? []); }} type="button">Route products</button><button className="text-button" onClick={() => void toggleStation(station)} type="button">{station.isActive ? 'Pause' : 'Resume'}</button><button className="icon-button" onClick={() => openStation(station)} aria-label={`Edit ${station.name}`} type="button"><Pencil size={14} /></button><button className="icon-button danger-icon" onClick={() => void retireStation(station)} aria-label={`Retire ${station.name}`} type="button"><Trash2 size={14} /></button></div>}</article>)}</div> : <ResourceStatus loading={stations.loading} error={stations.error} empty={{ title: 'No kitchen stations', body: pos.isManager ? 'Create prep stations like Grill or Drinks, then route menu products to them.' : 'Kitchen stations will appear after a manager sets them up.' }} onRetry={() => void stations.refresh()} />}
    {stationDialog && <Modal title={editing ? 'Edit kitchen station' : 'Add kitchen station'} description="Choose a prep area and, optionally, a printer for kitchen tickets." onClose={() => setStationDialog(false)}><label className="field-label">Station name<input value={stationForm.name} onChange={(event) => setStationForm({ ...stationForm, name: event.target.value })} maxLength={100} autoFocus required /></label><label className="field-label">Station code<input value={stationForm.code} onChange={(event) => setStationForm({ ...stationForm, code: event.target.value })} maxLength={30} placeholder="GRILL" /></label><label className="field-label">Kitchen printer<select value={stationForm.printerId} onChange={(event) => setStationForm({ ...stationForm, printerId: event.target.value })}><option value="">Kitchen display only</option>{printerRows.rows.filter((printer) => printer.isActive).map((printer) => <option key={printer.id} value={printer.id}>{printer.name}</option>)}</select></label><button className="checkout-button full-button" disabled={stationBusy || !stationForm.name.trim()} onClick={() => void saveStation()} type="button">Save station</button></Modal>}
    {routeStation && <Modal title={`Route products · ${routeStation.name}`} description="Select the menu items that should print or appear at this station." onClose={() => setRouteStation(null)}><div className="station-product-list">{productRows.rows.map((product) => <label className="check-field" key={product.id}><input type="checkbox" checked={selectedProducts.includes(product.id)} onChange={(event) => setSelectedProducts((current) => event.target.checked ? [...current, product.id] : current.filter((id) => id !== product.id))} />{product.name}</label>)}</div><button className="checkout-button full-button" disabled={stationBusy} onClick={() => void saveRoutes()} type="button">Save routing ({selectedProducts.length})</button></Modal>}
  </PageFrame>;
}
