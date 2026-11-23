import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, BriefcaseBusiness, ChartNoAxesCombined, FileText, Layers3, Mail, MousePointer2, Plus, Search, ShoppingBag } from 'lucide-react';
import { analyticsDomainPermissions as reportPermissions } from '@/components/dashboard/intelligence/routing';
import { PageHeader, SectionHeader } from '@/components/dashboard/AdminUI';
import { ActivityTimeline, DateRange, EmptyState, ErrorState, InsightList, LoadingState, MetricCard } from '@/components/dashboard/intelligence/ui';
import { chartDataForDomain, domainChartConfig } from '@/components/dashboard/intelligence/domainChartData';
import { useAnalyticsRange, useReport } from '@/components/dashboard/intelligence/useReport';
import { fetchDashboard } from '@/services/analytics/analytics';
import { SANWATERGROUPROUTES as routes } from '@/configs/routes/routesConfig';
import { PERMISSIONS } from '@/configs/permissions';
import { usePermissions } from '@/hooks/usePermissions';
import { useTranslation } from '@/lib/i18n';
import { useIntelligenceCopy } from '@/lib/intelligenceCopy';

const reports = [['marketing', MousePointer2], ['sales', ChartNoAxesCombined], ['products', Layers3], ['hiring', BriefcaseBusiness], ['content', FileText], ['operations', BarChart3]];
const DomainChart = lazy(() => import('@/components/dashboard/intelligence/DomainChart'));
const preferred = {
  sales: ['newLeads', 'followUpsDue', 'unassigned', 'quotesSent'], products: ['activeProducts', 'uniqueViewers', 'inquiries'],
  marketing: ['visitors', 'qualifiedLeads'], hiring: ['awaitingReview', 'openPositions', 'applications'],
  content: ['publishedArticles', 'uniqueReaders'], operations: ['overdueFollowups', 'unassignedQuotes', 'staleLeads'],
};
const currentMetrics = new Set(['activeProducts', 'followUpsDue', 'unassigned', 'openPositions', 'awaitingReview', 'publishedArticles', 'overdueFollowups', 'unassignedQuotes', 'staleLeads']);

export default function Analytics() {
  const { t, lang } = useTranslation();
  const tx = useIntelligenceCopy();
  const { can } = usePermissions();
  const { from, to, setRange } = useAnalyticsRange();
  const allowedReports = reports.filter(([domain]) => can(reportPermissions[domain]));
  const hasReports = allowedReports.length > 0;
  const report = useReport(() => fetchDashboard({ from, to }), hasReports ? `${from}:${to}` : null);
  const data = report.data;
  const formatDate = value => new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value));
  const visible = (data?.visibleDomains || []).filter(domain => can(reportPermissions[domain]));
  const params = new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}) });
  const search = params.size ? `?${params}` : '';
  const candidates = visible.flatMap(domain => (preferred[domain] || []).map((name, index) => ({ domain, name, index, metric: data.sections?.[domain]?.kpis?.[name] }))).filter(({ metric }) => metric != null);
  const metrics = candidates.sort((a, b) => a.index - b.index).slice(0, 4);
  const chartDomain = visible.find(domain => {
    const config = domainChartConfig[domain];
    return config && data.sections?.[domain]?.available !== false && chartDataForDomain(domain, data.sections?.[domain], Object.keys(config.metrics)[0]).length > 0;
  });
  const canCommerce = can([PERMISSIONS.PRODUCTS.VIEW, PERMISSIONS.PRODUCTS.MANAGE, PERMISSIONS.ECOMMERCE.VIEW, PERMISSIONS.ECOMMERCE.REPORTS, PERMISSIONS.ECOMMERCE.CUSTOMERS, PERMISSIONS.ECOMMERCE.IMPORT]);
  const shortcuts = [
    ...(canCommerce ? [[ShoppingBag, t('commerce.ecommerce'), routes.ecommerce.fullPath]] : []),
    ...(can([PERMISSIONS.QUOTATIONS.VIEW, PERMISSIONS.LEADS.VIEW]) ? [[FileText, t('admin.b2b.title'), routes.quotations.fullPath]] : []),
    ...(can(PERMISSIONS.SUBMISSIONS.VIEW) ? [[Mail, t('admin.nav.submissions'), routes.submissions.list.fullPath]] : []),
    ...(can(PERMISSIONS.ANALYTICS.EXPLORE) ? [[Search, t('design.explorer'), routes.explore.fullPath + search]] : []),
  ];
  return <section className="space-y-6">
    <PageHeader eyebrow={t('design.overview')} title={t('admin.shell.dashboard')} description={t('design.dashboardDescription')}
      action={can(PERMISSIONS.PRODUCTS.MANAGE) && <Link className="sw-button sw-button-primary" to={routes.products.create.fullPath}><Plus size={16} aria-hidden="true" />{t('admin.products.add_product')}</Link>} />
    {hasReports && <div className="space-y-2"><DateRange from={from} to={to} setRange={setRange} />{data?.period && <p className="text-xs text-slate-600">{t('design.period')}: <time dateTime={data.period.from}>{formatDate(data.period.from)}</time> – <time dateTime={data.period.to}>{formatDate(data.period.to)}</time></p>}</div>}
    {report.error && <ErrorState retry={report.retry} />}
    {report.loading && !data && <LoadingState />}
    {metrics.length > 0 && <div className="sw-kpi-grid">{metrics.map(({ domain, name, metric }) => <MetricCard key={`${domain}:${name}`} name={name} metric={metric} context={t(currentMetrics.has(name) ? 'design.currentState' : 'design.metricPeriod')} />)}</div>}
    <div className={shortcuts.length ? 'sw-dashboard-grid' : ''}>
      {hasReports && <section className="sw-surface sw-priority">
        <SectionHeader title={t('design.priorities')} description={t('design.prioritiesDescription')} action={<Link className="sw-text-link" to={routes.attention.fullPath + search}>{t('design.attention')}</Link>} />
        {report.loading && !data ? <div aria-busy="true" className="h-32 rounded-xl bg-slate-50" /> : data ? <InsightList insights={data.attention} /> : !report.error && <EmptyState />}
      </section>}
      {shortcuts.length > 0 && <section className="sw-surface"><SectionHeader title={t('design.quickActions')} /><div className="sw-shortcuts">{shortcuts.map(([Icon, label, to]) => <Link key={to} to={to} className="sw-shortcut"><Icon aria-hidden="true" />{label}</Link>)}</div></section>}
    </div>
    {data?.importantChanges?.length > 0 || chartDomain ? <div className={data?.importantChanges?.length > 0 && chartDomain ? 'sw-dashboard-grid' : ''}>
      {chartDomain && <section className="sw-surface"><SectionHeader title={t(`design.domain_${chartDomain}`)} action={<Link className="sw-text-link" to={`${routes.analytics.fullPath}/${chartDomain}${search}`}>{tx('Open report')}</Link>} /><Suspense fallback={<div className="h-48 rounded-lg bg-slate-50" aria-busy="true" />}><DomainChart domain={chartDomain} report={data.sections[chartDomain]} compact /></Suspense></section>}
      {data?.importantChanges?.length > 0 && <section className="sw-surface"><SectionHeader title={t('design.activity')} description={t('design.activityPeriod')} /><ActivityTimeline rows={data.importantChanges} /></section>}
    </div> : null}
    {hasReports && <section><SectionHeader title={t('design.reports')} description={t('design.reportsDescription')} /><div className="sw-report-grid">{allowedReports.map(([domain, Icon]) => <Link key={domain} className="sw-report-link" to={`${routes.analytics.fullPath}/${domain}${search}`}><Icon aria-hidden="true" /><span>{t(`design.domain_${domain}`)}{data?.sections?.[domain]?.available === false && <span className="mt-1 block text-xs font-normal text-amber-800">{t('design.unavailable')}</span>}</span></Link>)}</div></section>}
    {!hasReports && shortcuts.length === 0 && <EmptyState>{tx('No analytics domains are assigned to this account.')}</EmptyState>}
  </section>;
}
