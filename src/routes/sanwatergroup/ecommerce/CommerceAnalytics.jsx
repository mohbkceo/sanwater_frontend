import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMemo } from 'react';
import { useAnalyticsRange } from '@/components/dashboard/intelligence/useReport';
import { DateRange } from '@/components/dashboard/intelligence/ui';
import { ColumnChart, DistributionChart } from '@/components/dashboard/intelligence/Charts';
import { useRemote } from '@/components/ecommerce/shared';
import { SANWATERGROUPROUTES, commerceRoutes } from '@/configs/routes/routesConfig';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/configs/permissions';
import ProductEngagementReport from '@/components/products/admin/ProductEngagementReport';
import { channelKey } from '@/lib/i18n_commerce';
import { Banner, Card, EmptyState, IndexTabs, Page, StatTile, useFormat, useOps } from '@/components/admin/ui';
import { statusKey } from '@/components/admin/orderMeta';
import { Funnel, OrdersRevenueChart } from '../dashboard/pages/Home';
import { rangeForDays } from '@/components/dashboard/intelligence/routing';

const TABS = ['sales', 'confirmation', 'fulfillment', 'products', 'acquisition'];

function Breakdown({ title, rows, label, empty, extra = [] }) {
  const { t } = useOps();
  const f = useFormat();
  const total = rows.reduce((sum, row) => sum + row.orders, 0) || 1;
  return (
    <Card title={title} flush>
      {rows.length ? (
        <div className="sw-table-scroll">
          <table className="sw-table">
            <thead><tr><th>{label}</th><th className="sw-col-num">{t('colOrders')}</th>{extra.map(([name]) => <th key={name} className="sw-col-num">{name}</th>)}<th className="sw-col-num">{t('deliveredRevenue')}</th></tr></thead>
            <tbody>{rows.map((row) => (
              <tr key={row.name}>
                <td><span className="block font-medium text-[var(--sw-ink)]">{row.display}</span><span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[#edf1f6]"><span className="block h-full rounded-full bg-[var(--sw-blue)]" style={{ width: `${(row.orders / total) * 100}%` }} /></span></td>
                <td className="sw-col-num">{f.number(row.orders)}</td>
                {extra.map(([name, render]) => <td key={name} className="sw-col-num">{render(row)}</td>)}
                <td className="sw-col-num">{f.money(row.revenue)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <EmptyState title={empty} />}
    </Card>
  );
}

export default function CommerceAnalytics() {
  const navigate = useNavigate();
  const { can } = usePermissions();
  const canReadOrders = can(PERMISSIONS.ECOMMERCE.REPORTS);
  const { t, raw } = useOps();
  const f = useFormat();
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : canReadOrders ? 'sales' : 'products';
  const range = useAnalyticsRange();
  const fallback = useMemo(() => rangeForDays(30), []);
  const from = range.from || fallback.from;
  const to = range.to || fallback.to;
  const invalid = from > to;
  const report = useRemote(invalid || !canReadOrders ? null : `/reports?from=${from}&to=${to}`);
  const counts = useRemote(canReadOrders && can(PERMISSIONS.ECOMMERCE.VIEW) ? '/orders/counts' : null);
  const r = report.data;
  const c = counts.data;
  const period = { from, to };
  const rate = (value, ready) => (r && ready ? f.percent(value) : '—');
  const ordersLink = (query) => `${commerceRoutes.orders}?${query}`;
  const visibleTabs = TABS.filter((key) => canReadOrders || key === 'products');

  const named = (rows, display) => (rows || []).map((row) => ({ ...row, display: row.name === 'unknown' ? t('untagged') : display(row.name) }));

  return (
    <Page width="wide" title={t('navAnalytics')} subtitle={t('analyticsSubtitle')}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="sw-card min-w-0 flex-1 !rounded-[10px]">
          <IndexTabs label={t('navAnalytics')} value={tab} onChange={(key) => setParams((cur) => { const next = new URLSearchParams(cur); next.set('tab', key); return next; }, { replace: true })}
            items={visibleTabs.map((key) => ({ key, label: t(`atab_${key}`) }))} />
        </div>
        <DateRange from={from} to={to} setRange={range.setRange} />
      </div>
      {invalid && <Banner tone="critical" title={t('invalidRange')} />}
      {report.error && <Banner tone="critical" title={report.error} action={<button type="button" className="sw-btn sw-btn-sm" onClick={report.reload}>{t('retry')}</button>} />}

      {tab === 'sales' && r && (
        <>
          <div className="sw-stats">
            <StatTile emphasis label={t('orderValue')} value={f.money(r.totalOrderValue)} hint={t('orderValueHint')} />
            <StatTile emphasis label={t('collectedRevenue')} value={f.money(r.collectedRevenue)} hint={t('collectedRevenueHint')} />
            <StatTile label={t('deliveredRevenue')} value={f.money(r.netRealizedRevenue)} hint={t('deliveredRevenueHint')} />
            <StatTile label={t('averageOrderValue')} value={r.deliveredOrders ? f.money(r.averageOrderValue) : '—'} hint={t('aovHint')} />
            <StatTile label={t('toCollect')} value={f.money(r.outstandingCollections)} hint={t('toCollectHint')} to={ordersLink('view=paymentPending')} />
          </div>
          <div className="sw-grid-2 !grid-cols-[minmax(0,2fr)_minmax(280px,1fr)] max-[1100px]:!grid-cols-1">
            <Card title={t('chartOrdersRevenue')}><OrdersRevenueChart rows={r.daily} height={300} /></Card>
            <DistributionChart title={t('chartStatus')} period={period} distribution={{ ...r.distribution, rows: (r.distribution?.rows || []).map((row) => ({ ...row, label: t(statusKey(row.label)) })) }} />
          </div>
        </>
      )}

      {tab === 'confirmation' && r && (
        <>
          <div className="sw-stats">
            <StatTile label={t('awaitingConfirmation')} value={c ? f.number(c.byStatus?.NEW || 0) : '…'} hint={t('rightNow')} to={ordersLink('commercialStatus=NEW&sort=oldest')} />
            <StatTile label={t('followUpsDue')} value={c ? f.number(c.followUpDue) : '…'} hint={t('followUpsScheduled', { count: c?.followUp ?? 0 })} to={ordersLink('view=followUpDue&sort=oldest')} />
            <StatTile emphasis label={t('confirmationRate')} value={rate(r.confirmationRate, r.totalOrders > 0)} hint={t('confirmationRateHint')} />
            <StatTile label={t('confirmedOrders')} value={f.number(r.confirmedOrders)} hint={t('ofOrders', { count: f.number(r.totalOrders) })} />
            <StatTile label={t('cancellationRate')} value={rate(r.cancellationRate, r.totalOrders > 0)} />
          </div>
          <div className="sw-grid-2 max-[1100px]:!grid-cols-1">
            <Card title={t('chartFunnel')}><Funnel steps={r.funnel} /></Card>
            <Breakdown title={t('bySource')} label={t('filter_source')} empty={t('noDataPeriod')} rows={named(r.bySource, (name) => raw(`commerce.${name}`))} />
          </div>
        </>
      )}

      {tab === 'fulfillment' && r && (
        <>
          <div className="sw-stats">
            <StatTile emphasis label={t('deliverySuccessRate')} value={rate(r.deliverySuccessRate, r.deliveredOrders + r.returnedOrders > 0)} hint={t('deliverySuccessHint')} />
            <StatTile label={t('deliveredOrders')} value={f.number(r.deliveredOrders)} />
            <StatTile label={t('failedDeliveries')} value={f.number(r.failedDeliveries)} hint={t('inCohort')} to={ordersLink(`commercialStatus=FAILED_DELIVERY&from=${from}&to=${to}`)} />
            <StatTile label={t('returnRate')} value={rate(r.returnRate, (r.funnel?.[2]?.value || 0) > 0)} hint={t('returnRateHint')} />
            <StatTile label={t('averageDeliveryTime')} value={r.averageDeliveryDays == null ? '—' : t('daysValue', { count: f.number(r.averageDeliveryDays, 1) })} hint={t('averageDeliveryHint')} />
          </div>
          <div className="sw-grid-2 max-[1100px]:!grid-cols-1">
            <Card title={t('chartFunnel')}><Funnel steps={r.funnel} /></Card>
            <Breakdown title={t('byWilaya')} label={t('wilaya')} empty={t('noDataPeriod')} rows={named(r.byWilaya, (name) => name)} />
          </div>
        </>
      )}

      {tab === 'products' && (
        <>
          {r && (
            <Card title={t('productPerformance')} flush>
              {r.byProduct?.length ? (
                <div className="sw-table-scroll">
                  <table className="sw-table">
                    <thead><tr><th>{t('product')}</th><th className="sw-col-num">{t('colOrders')}</th><th className="sw-col-num">{t('unitsOrdered')}</th><th className="sw-col-num">{t('unitsDelivered')}</th><th className="sw-col-num">{t('cancellations')}</th><th className="sw-col-num">{t('returns')}</th><th className="sw-col-num">{t('deliveredRevenue')}</th></tr></thead>
                    <tbody>{[...r.byProduct].sort((a, b) => b.revenue - a.revenue || b.units - a.units).map((row) => (
                      <tr key={`${row.productId}:${row.variantId}`}>
                        <td><span className="font-semibold text-[var(--sw-ink)]">{row.name}</span>{row.sku && <span className="sw-sub" dir="ltr">{row.sku}</span>}</td>
                        <td className="sw-col-num">{f.number(row.orders)}</td>
                        <td className="sw-col-num">{f.number(row.units)}</td>
                        <td className="sw-col-num">{f.number(row.deliveredUnits)}</td>
                        <td className="sw-col-num">{f.number(row.cancelled)}{row.orders > 0 && <span className="sw-sub">{f.percent((row.cancelled / row.orders) * 100)}</span>}</td>
                        <td className="sw-col-num">{f.number(row.returned)}{row.orders > 0 && <span className="sw-sub">{f.percent((row.returned / row.orders) * 100)}</span>}</td>
                        <td className="sw-col-num">{f.money(row.revenue)}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              ) : <EmptyState title={t('noDataPeriod')} />}
            </Card>
          )}
          {r && r.byProduct?.length > 0 && (
            <ColumnChart rows={r.byProduct} labelKey="name" value="units" title={t('unitsOrdered')} unit={t('unitsOrdered')} period={period}
              onSelect={can(PERMISSIONS.ANALYTICS.PRODUCTS) ? (row) => navigate(`${SANWATERGROUPROUTES.subjects.fullPath}/product/${encodeURIComponent(row.productId)}?from=${from}&to=${to}`) : undefined} />
          )}
          {!invalid && <ProductEngagementReport from={from} to={to} />}
        </>
      )}

      {tab === 'acquisition' && r && (
        <>
          <div className="sw-grid-2 max-[1100px]:!grid-cols-1">
            <Breakdown title={t('byChannel')} label={t('channel')} empty={t('noDataPeriod')} rows={named(r.byChannel, (name) => raw(`commerce.${channelKey(name)}`))} />
            <Breakdown title={t('bySource')} label={t('filter_source')} empty={t('noDataPeriod')} rows={named(r.bySource, (name) => raw(`commerce.${name}`))} />
          </div>
          <Breakdown title={t('byCampaign')} label={t('campaign')} empty={t('noDataPeriod')} rows={named(r.byCampaign, (name) => <bdi dir="ltr">{name}</bdi>)} />
          {can(PERMISSIONS.ANALYTICS.MARKETING) && (
            <Link className="sw-card flex items-center justify-between gap-3 p-4 hover:border-[var(--sw-blue-line)]" to={`${SANWATERGROUPROUTES.analytics.fullPath}/marketing?from=${from}&to=${to}`}>
              <span><strong className="block">{t('landingPerformance')}</strong><span className="sw-sub">{t('landingPerformanceHint')}</span></span><span className="sw-link">{t('viewReport')}</span>
            </Link>
          )}
        </>
      )}

      {canReadOrders && !r && !report.error && !invalid && <div className="sw-stats">{[1, 2, 3, 4].map((i) => <div key={i} className="sw-stat h-[86px] animate-pulse" />)}</div>}
      {r && tab !== 'products' && (
        <details className="sw-card px-4 py-3 text-[13px]">
          <summary className="font-semibold">{t('definitions')}</summary>
          <ul className="mt-2 grid list-disc gap-1 ps-5 text-[var(--sw-muted)]">
            {['defOrderValue', 'defCollected', 'defDelivered', 'defConfirmation', 'defDelivery', 'defReturn', 'defPeriod'].map((key) => <li key={key}>{t(key)}</li>)}
          </ul>
        </details>
      )}
    </Page>
  );
}
