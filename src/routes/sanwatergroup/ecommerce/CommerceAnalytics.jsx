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
import { DeliveryPerformance, Funnel, OrdersRevenueChart } from '../dashboard/pages/Home';
import { FunnelTable } from './Marketing';
import { Delta } from '@/components/admin/opsUi';
import { OUTCOME_KEY } from '@/components/admin/orderMeta';
import { rangeForDays } from '@/components/dashboard/intelligence/routing';

const TABS = ['sales', 'confirmation', 'fulfillment', 'products', 'customers', 'finance', 'acquisition'];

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
  const report = useRemote(invalid || !canReadOrders ? null : `/reports?from=${from}&to=${to}&compare=true`);
  const counts = useRemote(canReadOrders && can(PERMISSIONS.ECOMMERCE.VIEW) ? '/orders/counts' : null);
  const r = report.data;
  const c = counts.data;
  const p = r?.previous;
  const fin = r?.finance;
  const period = { from, to };
  const rate = (value, ready) => (r && ready ? f.percent(value) : '—');
  const ordersLink = (query) => `${commerceRoutes.orders}?${query}`;
  const visibleTabs = TABS.filter((key) => canReadOrders || key === 'products');


  return (
    <Page width="wide" title={t('navAnalytics')} subtitle={t('analyticsSubtitle')}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="sw-card min-w-0 basis-full !rounded-[10px]">
          <IndexTabs label={t('navAnalytics')} value={tab} onChange={(key) => setParams((cur) => { const next = new URLSearchParams(cur); next.set('tab', key); return next; }, { replace: true })}
            items={visibleTabs.map((key) => ({ key, label: t(`atab_${key}`) }))} />
        </div>
        <div className="ms-auto"><DateRange from={from} to={to} setRange={range.setRange} /></div>
      </div>
      {invalid && <Banner tone="critical" title={t('invalidRange')} />}
      {report.error && <Banner tone="critical" title={report.error} action={<button type="button" className="sw-btn sw-btn-sm" onClick={report.reload}>{t('retry')}</button>} />}

      {tab === 'sales' && r && (
        <>
          <div className="sw-stats">
            <StatTile emphasis label={t('orderValue')} value={<>{f.money(r.totalOrderValue)}<Delta current={r.totalOrderValue} previous={p?.totalOrderValue} /></>} hint={t('orderValueHint')} />
            <StatTile emphasis label={t('collectedRevenue')} value={<>{f.money(r.collectedRevenue)}<Delta current={r.collectedRevenue} previous={p?.collectedRevenue} /></>} hint={t('collectedRevenueHint')} />
            <StatTile label={t('deliveredRevenue')} value={<>{f.money(r.netRealizedRevenue)}<Delta current={r.netRealizedRevenue} previous={p?.netRealizedRevenue} /></>} hint={t('deliveredRevenueHint')} />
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
          <div className="sw-stats">
            <StatTile label={t('avgHoursToConfirm')} value={r.confirmationStats?.averageHoursToConfirm != null ? t('hoursValue', { count: f.number(r.confirmationStats.averageHoursToConfirm, 1) }) : '—'} />
            <StatTile label={t('avgAttempts')} value={r.confirmationStats?.averageAttempts != null ? f.number(r.confirmationStats.averageAttempts, 1) : '—'} />
            <StatTile label={t('rejectedByCustomer')} value={f.number(r.confirmationStats?.rejected || 0)} to={ordersLink(`confirmationStatus=REJECTED&from=${from}&to=${to}`)} />
          </div>
          <div className="sw-grid-2 max-[1100px]:!grid-cols-1">
            <Card title={t('chartFunnel')}><Funnel steps={r.funnel} /></Card>
            <Card title={t('callOutcomes')} flush>
              {r.confirmationStats?.outcomes?.length ? (
                <table className="sw-table"><tbody>{r.confirmationStats.outcomes.sort((a, b) => b.value - a.value).map((o) => <tr key={o.outcome}><td>{t(OUTCOME_KEY[o.outcome] || 'outNoAnswer')}</td><td className="sw-col-num">{f.number(o.value)}</td></tr>)}</tbody></table>
              ) : <EmptyState title={t('noDataPeriod')} />}
            </Card>
          </div>
          <Card title={t('confirmationBySource')} flush><FunnelTable rows={r.bySource} label={t('orderSource')} linkParam="source" render={(row) => raw(`commerce.${row.name}`)} /></Card>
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
          <Card title={t('deliveryPerformance')} flush><DeliveryPerformance rows={r.byAgency} /></Card>
          <Card title={t('byWilaya')} flush><FunnelTable rows={r.byWilaya} label={t('wilaya')} render={(row) => (row.name === 'unknown' ? t('untagged') : row.name)} /></Card>
        </>
      )}

      {tab === 'customers' && r && (
        <>
          <div className="sw-stats">
            <StatTile label={t('customersOrdering')} value={f.number(r.customers?.total || 0)} />
            <StatTile label={t('newCustomers')} value={f.number(r.customers?.new || 0)} to={`${commerceRoutes.customers}?segment=new`} />
            <StatTile label={t('returningCustomers')} value={f.number(r.customers?.returning || 0)} to={`${commerceRoutes.customers}?segment=returning`} />
            <StatTile emphasis label={t('repeatRate')} value={f.percent(r.customers?.repeatRate || 0)} hint={t('repeatRateHint')} />
            <StatTile label={t('averageOrderValue')} value={r.deliveredOrders ? f.money(r.averageOrderValue) : '—'} hint={t('aovHint')} />
          </div>
          <Card title={t('byWilaya')} flush><FunnelTable rows={r.byWilaya} label={t('wilaya')} render={(row) => (row.name === 'unknown' ? t('untagged') : row.name)} /></Card>
        </>
      )}

      {tab === 'finance' && fin && (
        <>
          <div className="sw-stats">
            <StatTile emphasis label={t('netRevenue')} value={f.money(fin.netRevenue)} hint={t('netRevenueHint')} />
            <StatTile label={t('codCollected')} value={f.money(fin.codCollected)} />
            <StatTile label={t('agencyRemitted')} value={f.money(fin.agencyRemitted)} to={commerceRoutes.settlements} />
            <StatTile label={t('outstandingRemittance')} value={f.money(fin.outstandingSettlements)} tone={fin.outstandingSettlements ? 'warning' : undefined} to={commerceRoutes.settlements} />
            <StatTile label={t('grossProfit')} value={fin.grossProfit != null ? f.money(fin.grossProfit) : '—'} hint={fin.grossProfit == null ? t('profitUnavailable') : t('grossProfitHint')} />
          </div>
          <div className="sw-grid-2 max-[1100px]:!grid-cols-1">
            <Card title={t('orderValues')}>
              <dl className="sw-amounts">
                <div><dt>{t('orderValue')}</dt><dd>{f.money(fin.totalOrderValue)}</dd></div>
                <div><dt>{t('confirmedValue')}</dt><dd>{f.money(fin.confirmedOrderValue)}</dd></div>
                <div><dt>{t('deliveredValue')}</dt><dd>{f.money(fin.deliveredOrderValue)}</dd></div>
                <div><dt>{t('discounts')}</dt><dd>−{f.money(fin.discounts)}</dd></div>
                <div><dt>{t('refunds')}</dt><dd>−{f.money(fin.refunds)}</dd></div>
                <div className="sw-total-strong"><dt>{t('netRevenue')}</dt><dd>{f.money(fin.netRevenue)}</dd></div>
              </dl>
            </Card>
            <Card title={t('moneyFlows')}>
              <dl className="sw-amounts">
                <div><dt>{t('paidOnline')}</dt><dd>{f.money(fin.customerPayments)}</dd></div>
                <div><dt>{t('codCollected')}</dt><dd>{f.money(fin.codCollected)}</dd></div>
                <div><dt>{t('agencyRemitted')}</dt><dd>{f.money(fin.agencyRemitted)}</dd></div>
                <div><dt>{t('shippingCharged')}</dt><dd>{f.money(fin.shippingCharged)}</dd></div>
                <div><dt>{t('shippingExpenses')}</dt><dd>{f.money(fin.shippingExpenses)}{fin.shippingExpenseCoverage != null && fin.shippingExpenseCoverage < 100 && <span className="sw-sub block">{t('coverage', { rate: f.percent(fin.shippingExpenseCoverage) })}</span>}</dd></div>
                <div><dt>{t('returnExpenses')}</dt><dd>{f.money(fin.returnExpenses)}</dd></div>
                {fin.costOfGoods != null && <div><dt>{t('costOfGoods')}</dt><dd>{f.money(fin.costOfGoods)}</dd></div>}
              </dl>
            </Card>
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
          <Card title={t('byCampaign')} flush><FunnelTable rows={r.byCampaign} label={t('campaign')} spend linkParam="campaign" render={(row) => (row.name === 'unknown' ? t('untagged') : <bdi dir="ltr">{row.name}</bdi>)} /></Card>
          <Card title={t('byChannel')} flush><FunnelTable rows={r.byChannel} label={t('channel')} linkParam="channel" render={(row) => (row.name === 'unknown' ? t('untagged') : raw(`commerce.${channelKey(row.name)}`))} /></Card>
          <Link className="sw-card flex items-center justify-between gap-3 p-4 hover:border-[var(--sw-blue-line)]" to={commerceRoutes.marketing}><span><strong className="block">{t('navMarketing')}</strong><span className="sw-sub">{t('marketingLinkHint')}</span></span><span className="sw-link">{t('open')}</span></Link>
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
            {['defOrderValue', 'defCollected', 'defDelivered', 'defConfirmation', 'defDelivery', 'defReturn', 'defPeriod', 'defNetRevenue', 'defProfit', 'defRemitted'].map((key) => <li key={key}>{t(key)}</li>)}
          </ul>
        </details>
      )}
    </Page>
  );
}
