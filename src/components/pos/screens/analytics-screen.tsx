'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight, Banknote, BarChart3, Clock3, Percent, ReceiptText, ShoppingBag, TrendingUp, WalletCards } from 'lucide-react';
import { getMessage, query, request } from '@/lib/api';
import { money } from '@/lib/pos/format';
import type { AnalyticsCategory, AnalyticsData, AnalyticsPayment, AnalyticsPoint, AnalyticsProduct } from '@/lib/pos/types';
import { usePos } from '@/providers/pos-provider';
import { PageFrame } from '../ui';
import { ErrorNotice } from './resource-ui';

type RangeKey = 'today' | '7d' | '30d' | 'month' | 'all';
type AnalyticsPayload = AnalyticsData & {
  byStaff?: { userId: string | null; name: string; revenue: number; transactions: number; averageBasket: number }[];
};

const RANGES: { key: RangeKey; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: '7 days' },
  { key: '30d', label: '30 days' },
  { key: 'month', label: 'This month' },
  { key: 'all', label: 'All time' },
];

function rangeBounds(key: RangeKey): { from?: string; to?: string } {
  const now = new Date();
  const end = now.toISOString();
  if (key === 'all') return {};
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (key === '7d') start.setDate(start.getDate() - 6);
  if (key === '30d') start.setDate(start.getDate() - 29);
  if (key === 'month') start.setDate(1);
  return { from: start.toISOString(), to: end };
}

function trend(current: number, previous?: number) {
  if (previous === undefined || previous === null || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

export function AnalyticsScreen() {
  const pos = usePos();
  const [range, setRange] = useState<RangeKey>('7d');
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const bounds = rangeBounds(range);
      const result = await request<AnalyticsPayload>(`/reports/analytics${query({ ...bounds, storeId: pos.activeStoreId })}`);
      setData(result);
      setError('');
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setLoading(false);
    }
  }, [range, pos.activeStoreId]);

  useEffect(() => {
    let alive = true;
    const timer = window.setTimeout(() => { if (alive) void load(); }, 0);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [load]);

  const totals = data?.totals;
  const comparison = data?.comparison;
  const average = totals && totals.transactions > 0 ? totals.grossSales / totals.transactions : 0;
  const peakDay = useMemo(() => Math.max(1, ...(data?.byDay ?? []).map((point) => point.total)), [data]);
  const peakHour = useMemo(() => Math.max(1, ...(data?.hourly ?? []).map((point) => point.total)), [data]);
  const topProducts = (data?.byProduct ?? []).slice(0, 6);
  const payments = (data?.byPaymentMethod ?? []) as AnalyticsPayment[];
  const categories = (data?.byCategory ?? []) as AnalyticsCategory[];
  const days = (data?.byDay ?? []) as AnalyticsPoint[];

  return <PageFrame title="Analytics" description="Sales, products, and payment performance." actions={
    <button className="secondary-button" onClick={() => void load()} type="button">Refresh</button>
  }>
    <div className="range-chips" role="tablist" aria-label="Date range">
      {RANGES.map((item) => <button key={item.key} role="tab" aria-selected={range === item.key} className={`range-chip ${range === item.key ? 'active' : ''}`} onClick={() => setRange(item.key)} type="button">{item.label}</button>)}
    </div>
    <ErrorNotice error={error} />

    {loading && !data ? <div className="analytics-skeleton"><span /><span /><span /><span /></div> : <>
      <div className="analytics-kpis">
        <Kpi label="Gross sales" value={money(totals?.grossSales, pos.currency, pos.locale)} icon={<Banknote size={18} />} change={trend(totals?.grossSales ?? 0, comparison?.revenue)} />
        <Kpi label="Net revenue" value={money(totals?.netRevenue, pos.currency, pos.locale)} icon={<TrendingUp size={18} />} change={trend(totals?.netRevenue ?? 0, comparison?.netRevenue)} />
        <Kpi label="Orders" value={String(totals?.transactions ?? 0)} icon={<ReceiptText size={18} />} change={trend(totals?.transactions ?? 0, comparison?.orders)} />
        <Kpi label="Average order" value={money(average, pos.currency, pos.locale)} icon={<ShoppingBag size={18} />} />
        <Kpi label="Gross profit" value={money(totals?.profit, pos.currency, pos.locale)} icon={<BarChart3 size={18} />} change={trend(totals?.profit ?? 0, comparison?.profit)} />
        <Kpi label="Margin" value={`${(totals?.margin ?? 0).toFixed(1)}%`} icon={<Percent size={18} />} />
      </div>

      <div className="analytics-grid">
        <section className="analytics-card analytics-trend">
          <div className="analytics-card-head"><div><span className="eyebrow">REVENUE TREND</span><h2>Daily sales</h2></div><span className="muted">{days.length} days</span></div>
          {days.length ? <div className="trend-chart" role="img" aria-label="Daily sales trend">
            {days.map((point) => <div className="trend-column" key={point.date} title={`${point.date}: ${money(point.total, pos.currency, pos.locale)}`}>
              <span className="trend-bar" style={{ height: `${Math.max(4, (point.total / peakDay) * 100)}%` }} />
              <small>{new Date(point.date).toLocaleDateString(pos.locale, { day: 'numeric', month: 'short' })}</small>
            </div>)}
          </div> : <p className="muted">No sales in this period.</p>}
        </section>

        <section className="analytics-card analytics-payments">
          <div className="analytics-card-head"><div><span className="eyebrow">PAYMENT MIX</span><h2>How guests paid</h2></div><WalletCards size={18} /></div>
          {payments.length ? payments.map((payment) => <div className="mix-row" key={payment.method}>
            <span className="mix-label"><b>{payment.method === 'MOBILE' ? 'QR / mobile' : payment.method.charAt(0) + payment.method.slice(1).toLowerCase()}</b><small>{payment.count} bills</small></span>
            <span className="mix-track"><i style={{ width: `${Math.max(2, payment.share)}%` }} /></span>
            <span className="mix-value"><b>{money(payment.total, pos.currency, pos.locale)}</b><small>{payment.share.toFixed(0)}%</small></span>
          </div>) : <p className="muted">No payments recorded yet.</p>}
        </section>

        <section className="analytics-card analytics-products">
          <div className="analytics-card-head"><div><span className="eyebrow">TOP SELLERS</span><h2>Best performing items</h2></div><span className="muted">{totals?.units ?? 0} units sold</span></div>
          {topProducts.length ? <div className="top-product-list">
            {topProducts.map((product: AnalyticsProduct, index) => <div className="top-product-row" key={product.productId}>
              <span className="top-product-rank">{index + 1}</span>
              <span className="top-product-copy"><b>{product.name}</b><small>{product.quantitySold} sold · {product.profit !== undefined ? money(product.profit, pos.currency, pos.locale) + ' profit' : '—'}</small></span>
              <strong>{money(product.revenue, pos.currency, pos.locale)}</strong>
            </div>)}
          </div> : <p className="muted">No product sales in this period.</p>}
        </section>

        <section className="analytics-card analytics-categories">
          <div className="analytics-card-head"><div><span className="eyebrow">CATEGORY MIX</span><h2>Where revenue comes from</h2></div></div>
          {categories.length ? <div className="category-mix">
            {categories.slice(0, 6).map((category) => <div className="category-mix-row" key={category.category}>
              <span><b>{category.category}</b><small>{category.units} units</small></span>
              <span className="category-mix-track"><i style={{ width: `${Math.max(2, category.share)}%` }} /></span>
              <strong>{money(category.revenue, pos.currency, pos.locale)}</strong>
            </div>)}
          </div> : <p className="muted">No category data in this period.</p>}
        </section>

        <section className="analytics-card analytics-hours">
          <div className="analytics-card-head"><div><span className="eyebrow">BUSY HOURS</span><h2>Service rhythm</h2></div><Clock3 size={18} /></div>
          <div className="hour-chart">
            {(data?.hourly ?? []).map((point) => <div className="hour-column" key={point.hour} title={`${point.hour}:00 · ${money(point.total, pos.currency, pos.locale)}`}>
              <span style={{ height: `${Math.max(3, (point.total / peakHour) * 100)}%` }} />
              {point.hour % 3 === 0 && <small>{point.hour}</small>}
            </div>)}
          </div>
        </section>
      </div>
    </>}
  </PageFrame>;
}

function Kpi({ label, value, icon, change }: { label: string; value: string; icon: ReactNode; change?: number | null }) {
  return <div className="analytics-kpi">
    <span className="analytics-kpi-icon">{icon}</span>
    <span className="analytics-kpi-label">{label}</span>
    <b>{value}</b>
    {change !== null && change !== undefined && <span className={`analytics-change ${change >= 0 ? 'up' : 'down'}`}>{change >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{Math.abs(change).toFixed(1)}% vs previous</span>}
  </div>;
}
