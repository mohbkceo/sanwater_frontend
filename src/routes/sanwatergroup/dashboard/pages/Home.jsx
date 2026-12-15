import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight, Boxes, ChevronRight, Lightbulb, Package, Plus, ShoppingBag, Truck } from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/configs/permissions';
import { SANWATERGROUPROUTES as routes, commerceRoutes } from '@/configs/routes/routesConfig';
import { useAnalyticsRange } from '@/components/dashboard/intelligence/useReport';
import { DateRange } from '@/components/dashboard/intelligence/ui';
import { DistributionChart } from '@/components/dashboard/intelligence/Charts';
import { analyticsDomainPermissions, rangeForDays } from '@/components/dashboard/intelligence/routing';
import { useRemote } from '@/components/ecommerce/shared';
import { Banner, Card, EmptyState, Page, StatTile, useFormat, useOps } from '@/components/admin/ui';
import { statusKey } from '@/components/admin/orderMeta';
import { Delta } from '@/components/admin/opsUi';
import { ActionList } from '../../ecommerce/ActionCenter';
import Analytics from './Analytics';

const { ECOMMERCE, PRODUCTS } = PERMISSIONS;

/** Orders (bars) and order value (line) per day, on two axes. */
export function OrdersRevenueChart({ rows, height = 260 }) {
  const { t, lang } = useOps();
  const f = useFormat();
  const reduced = useReducedMotion();
  if (!rows?.length) return <EmptyState title={t('noDataPeriod')} />;
  const tick = { fontSize: 11, fill: '#58677c' };
  const day = (value) => new Date(`${value}T00:00:00Z`).toLocaleDateString(lang, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return (
    <div dir="ltr" style={{ height }} role="img" aria-label={t('chartOrdersRevenue')}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ComposedChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#edf1f6" vertical={false} />
          <XAxis dataKey="date" tick={tick} tickFormatter={day} minTickGap={24} />
          <YAxis yAxisId="orders" tick={tick} width={32} allowDecimals={false} />
          <YAxis yAxisId="value" orientation="right" tick={tick} width={64} tickFormatter={(v) => f.number(v / 1000) + 'k'} />
          <Tooltip labelFormatter={day} formatter={(value, name) => [name === t('orderValue') ? f.money(value) : f.number(value), name]} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar yAxisId="orders" dataKey="orders" name={t('colOrders')} fill="#b9cdf3" radius={[3, 3, 0, 0]} maxBarSize={22} isAnimationActive={!reduced} />
          <Line yAxisId="value" dataKey="orderValue" name={t('orderValue')} stroke="#185bce" strokeWidth={2} dot={false} type="monotone" isAnimationActive={!reduced} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Created → confirmed → shipped → delivered, with step conversion. */
export function Funnel({ steps }) {
  const { t } = useOps();
  const f = useFormat();
  const top = steps?.[0]?.value || 0;
  if (!top) return <EmptyState title={t('noDataPeriod')} />;
  return (
    <ol className="grid gap-3">
      {steps.map((step, index) => {
        const share = top ? (step.value / top) * 100 : 0;
        const fromPrevious = index && steps[index - 1].value ? (step.value / steps[index - 1].value) * 100 : null;
        return (
          <li key={step.stage}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-[13px]">
              <span className="font-semibold text-[var(--sw-ink)]">{t(`funnel_${step.stage}`)}</span>
              <span className="sw-num text-[var(--sw-muted)]"><strong className="text-[var(--sw-ink)]">{f.number(step.value)}</strong>{fromPrevious != null && ` · ${f.percent(fromPrevious)}`}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[#edf1f6]"><div className="h-full rounded-full bg-[var(--sw-blue)]" style={{ width: `${Math.max(2, share)}%`, opacity: 1 - index * 0.15 }} /></div>
          </li>
        );
      })}
    </ol>
  );
}

export function TopProducts({ rows, limit = 5 }) {
  const { t } = useOps();
  const f = useFormat();
  const top = [...(rows || [])].sort((a, b) => b.units - a.units || b.revenue - a.revenue).slice(0, limit);
  if (!top.length) return <EmptyState title={t('noDataPeriod')} />;
  return (
    <table className="sw-table">
      <thead><tr><th>{t('product')}</th><th className="sw-col-num">{t('unitsOrdered')}</th><th className="sw-col-num">{t('unitsDelivered')}</th><th className="sw-col-num">{t('deliveredRevenue')}</th></tr></thead>
      <tbody>{top.map((row) => (
        <tr key={`${row.productId}:${row.variantId}`}>
          <td><span className="sw-truncate font-semibold text-[var(--sw-ink)]">{row.name}</span>{row.sku && <span className="sw-sub" dir="ltr">{row.sku}</span>}</td>
          <td className="sw-col-num">{f.number(row.units)}</td>
          <td className="sw-col-num">{f.number(row.deliveredUnits)}</td>
          <td className="sw-col-num">{f.money(row.revenue)}</td>
        </tr>
      ))}</tbody>
    </table>
  );
}

/** Delivery results per agency: delivered vs. returned, with success rate. */
export function DeliveryPerformance({ rows }) {
  const { t } = useOps();
  const f = useFormat();
  const list = (rows || []).filter((r) => r.name !== 'unknown').slice(0, 6);
  if (!list.length) return <EmptyState title={t('noDataPeriod')} />;
  return (
    <table className="sw-table">
      <thead><tr><th>{t('agency')}</th><th className="sw-col-num">{t('shipped')}</th><th className="sw-col-num">{t('deliveredOrders')}</th><th className="sw-col-num">{t('returnedShort')}</th><th>{t('deliveryRateShort')}</th></tr></thead>
      <tbody>{list.map((row) => (
        <tr key={row.name}>
          <td className="font-semibold text-[var(--sw-ink)]">{row.name}</td>
          <td className="sw-col-num">{f.number(row.shipped)}</td>
          <td className="sw-col-num">{f.number(row.delivered)}</td>
          <td className="sw-col-num">{f.number(row.returned)}</td>
          <td className="min-w-[120px]">{row.deliveryRate == null ? '—' : <span className="flex items-center gap-2"><span className="sw-meter flex-1"><span style={{ width: `${row.deliveryRate}%` }} /></span><span className="sw-num text-[12px]">{f.percent(row.deliveryRate)}</span></span>}</td>
        </tr>
      ))}</tbody>
    </table>
  );
}

export default function Home() {
  const { can, loading } = usePermissions();
  const canOrders = can(ECOMMERCE.VIEW);
  const canReports = can(ECOMMERCE.REPORTS) && canOrders;
  if (loading && !canOrders) return null;
  if (!canOrders) return <Analytics />;
  return <CommerceHome canReports={canReports} />;
}

function CommerceHome({ canReports }) {
  const { t } = useOps();
  const f = useFormat();
  const { can } = usePermissions();
  const range = useAnalyticsRange();
  const fallback = useMemo(() => rangeForDays(30), []);
  const from = range.from || fallback.from;
  const to = range.to || fallback.to;
  const report = useRemote(canReports && from <= to ? `/reports?from=${from}&to=${to}&compare=true` : null);
  const r = report.data;
  const p = r?.previous;
  const orders = (query) => `${commerceRoutes.orders}?${query}`;
  const insights = can([...new Set(Object.values(analyticsDomainPermissions).flat())]);


  const quick = [
    can(ECOMMERCE.CREATE) && [Plus, 'createOrder', `${commerceRoutes.orders}/new`],
    can(PRODUCTS.MANAGE) && [Package, 'addProduct', routes.products.create.fullPath],
    [ShoppingBag, 'viewNewOrders', orders('commercialStatus=NEW&sort=oldest')],
    can([PRODUCTS.VIEW, PRODUCTS.MANAGE]) && [Boxes, 'manageStock', `${routes.products.list.fullPath}?isEcommerce=true&view=inventory`],
    can(PRODUCTS.MANAGE) && [Truck, 'manageShipping', commerceRoutes.shipping],
  ].filter(Boolean);
  const rate = (key, ready) => (ready ? f.percent(r[key]) : '—');

  return (
    <Page width="wide" title={t('homeTitle')} subtitle={t('homeSubtitle')}
      primaryAction={can(ECOMMERCE.CREATE) && <Link className="sw-btn sw-btn-primary" to={`${commerceRoutes.orders}/new`}><Plus aria-hidden="true" />{t('createOrder')}</Link>}>
      <div className="sw-grid-3 !grid-cols-[minmax(0,2fr)_minmax(260px,1fr)] max-[1100px]:!grid-cols-1">
        <Card title={t('needsAttention')} actions={<Link className="sw-link text-[12.5px]" to={commerceRoutes.actions}>{t('navActionCenter')}</Link>} flush>
          <ActionList limit={7} compact />
        </Card>
        <Card title={t('quickActions')}>
          <div className="grid gap-1.5">
            {quick.map(([Icon, key, to]) => <Link key={key} to={to} className="sw-shortcut"><Icon aria-hidden="true" />{t(key)}<ArrowRight size={14} className="ms-auto text-[var(--sw-faint)] rtl:rotate-180" aria-hidden="true" /></Link>)}
          </div>
        </Card>
      </div>

      {canReports && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[15px] font-semibold">{t('performance')}</h2>
            <DateRange from={from} to={to} setRange={range.setRange} />
          </div>
          {report.error && <Banner tone="critical" title={report.error} action={<button type="button" className="sw-btn sw-btn-sm" onClick={report.reload}>{t('retry')}</button>} />}
          <div className="sw-stats">
            <StatTile label={t('totalOrders')} value={r ? <>{f.number(r.totalOrders)}<Delta current={r.totalOrders} previous={p?.totalOrders} /></> : '…'} to={orders(`from=${from}&to=${to}`)} hint={t('orderValueOf', { amount: r ? f.money(r.totalOrderValue) : '…' })} />
            <StatTile label={t('confirmedOrders')} value={r ? <>{f.number(r.confirmedOrders)}<Delta current={r.confirmationRate} previous={p?.confirmationRate} percent /></> : '…'} hint={r && t('rateOf', { rate: rate('confirmationRate', r.totalOrders > 0) })} to={orders(`from=${from}&to=${to}&confirmationStatus=CONFIRMED`)} />
            <StatTile label={t('deliveredOrders')} value={r ? <>{f.number(r.deliveredOrders)}<Delta current={r.deliveredOrders} previous={p?.deliveredOrders} /></> : '…'} hint={r && t('deliverySuccess', { rate: rate('deliverySuccessRate', r.deliveredOrders + r.returnedOrders > 0) })} to={orders(`from=${from}&to=${to}&commercialStatus=DELIVERED`)} />
            <StatTile emphasis label={t('collectedRevenue')} value={r ? <>{f.money(r.collectedRevenue)}<Delta current={r.collectedRevenue} previous={p?.collectedRevenue} /></> : '…'} hint={t('collectedRevenueHint')} />
            <StatTile label={t('outstandingCod')} value={r ? f.money(r.outstandingCollections) : '…'} hint={t('outstandingCodHint')} to={orders('view=paymentPending')} tone={r?.outstandingCollections ? 'warning' : undefined} />
            <StatTile label={t('returnRateLabel')} value={r ? <>{rate('returnRate', r.funnel?.[2]?.value > 0)}<Delta current={r.returnRate} previous={p?.returnRate} percent inverse /></> : '…'} hint={r && t('cancelRateHint', { rate: rate('cancellationRate', r.totalOrders > 0) })} to={orders('view=returns')} />
          </div>
          {p && <p className="sw-sub -mt-2">{t('comparedWith', { from: f.date(p.from, false), to: f.date(p.to, false) })}</p>}
          <div className="sw-grid-2 !grid-cols-[minmax(0,2fr)_minmax(280px,1fr)] max-[1100px]:!grid-cols-1">
            <Card title={t('chartOrdersRevenue')}>{r ? <OrdersRevenueChart rows={r.daily} /> : <div className="h-[260px] animate-pulse rounded-lg bg-[var(--sw-subdued)]" />}</Card>
            <Card title={t('chartFunnel')}>{r ? <Funnel steps={r.funnel} /> : <div className="h-40 animate-pulse rounded-lg bg-[var(--sw-subdued)]" />}</Card>
          </div>
          <div className="sw-grid-2 max-[1100px]:!grid-cols-1">
            <Card title={t('bestSellers')} flush actions={<Link className="sw-link text-[12.5px]" to={`${commerceRoutes.analytics}?from=${from}&to=${to}&tab=products`}>{t('viewReport')}</Link>}>{r ? <TopProducts rows={r.byProduct} /> : <div className="h-40" />}</Card>
            {r && <DistributionChart title={t('chartStatus')} distribution={{ ...r.distribution, rows: (r.distribution?.rows || []).map((row) => ({ ...row, label: t(statusKey(row.label)) })) }} />}
          </div>
          <Card title={t('deliveryPerformance')} flush actions={<Link className="sw-link text-[12.5px]" to={`${commerceRoutes.analytics}?from=${from}&to=${to}&tab=fulfillment`}>{t('viewReport')}</Link>}>{r ? <DeliveryPerformance rows={r.byAgency} /> : <div className="h-32" />}</Card>
        </>
      )}
      {insights && (
        <Link to={routes.analytics.fullPath} className="sw-card flex items-center gap-3 p-4 hover:border-[var(--sw-blue-line)]">
          <span className="sw-icon !mb-0"><Lightbulb aria-hidden="true" /></span>
          <span className="min-w-0 flex-1"><strong className="block text-[14px]">{t('navInsights')}</strong><span className="sw-sub">{t('insightsHint')}</span></span>
          <ChevronRight size={16} className="text-[var(--sw-faint)] rtl:rotate-180" aria-hidden="true" />
        </Link>
      )}
    </Page>
  );
}
