import { useAnalyticsRange } from "@/components/dashboard/intelligence/useReport";
import { DateRange, ErrorState } from "@/components/dashboard/intelligence/ui";
import { Frame, useRemote, useCommerceCopy } from "@/components/ecommerce/shared";
import { ColumnChart, DistributionChart, TimeSeriesChart } from '@/components/dashboard/intelligence/Charts';
import { useNavigate } from 'react-router-dom';
import { SANWATERGROUPROUTES } from '@/configs/routes/routesConfig';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/configs/permissions';
import ProductEngagementReport from '@/components/products/admin/ProductEngagementReport';
import { channelKey } from "@/lib/i18n_commerce";

const primaryMetrics = ["netRealizedRevenue", "totalOrders", "deliveredOrders", "confirmationRate"];
const otherMetrics = [
  "grossSales", "outstandingCollections", "averageOrderValue", "deliverySuccessRate",
  "pendingConfirmation", "confirmedOrders", "cancelledOrders", "returnedOrders",
];
const currencyMetrics = new Set(["netRealizedRevenue", "grossSales", "outstandingCollections", "averageOrderValue"]);

function ReportTable({ title, rows, columns, empty }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <h2 className="border-b border-slate-200 px-4 py-3 text-base font-semibold">{title}</h2>
      {rows.length ? (
        <table className="w-full table-fixed text-start text-sm">
          <thead className="bg-slate-50">
            <tr>{columns.map(([label], index) => <th key={label} scope="col" className={`px-2 py-2.5 text-start text-xs break-words sm:px-4 ${index === 0 ? "w-2/5" : ""}`}>{label}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.variantId ? `${row.productId}:${row.variantId}` : row.name} className="border-t border-slate-100">
                {columns.map(([label, render]) => <td key={label} className="px-2 py-2.5 align-top break-words sm:px-4">{render(row)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="p-4 text-sm text-slate-500">{empty}</p>}
    </section>
  );
}

export default function CommerceAnalytics() {
  const navigate = useNavigate();
  const { can } = usePermissions();
  const canReadOrders = can(PERMISSIONS.ECOMMERCE.REPORTS);
  const { t, lang } = useCommerceCopy();
  const { from, to, setRange } = useAnalyticsRange();
  const invalidRange = Boolean(from && to && from > to);
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const report = useRemote(invalidRange || !canReadOrders ? null : `/reports?${params}`);
  const number = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 });
  const money = new Intl.NumberFormat(lang, { style: "currency", currency: "DZD" });
  const percent = new Intl.NumberFormat(lang, { style: "percent", maximumFractionDigits: 1 });
  const metric = (key) => {
    const value = report.data?.[key];
    if (value == null ||
        (key === "confirmationRate" && report.data.totalOrders === 0) ||
        (key === "deliverySuccessRate" && report.data.deliveredOrders + report.data.returnedOrders === 0)) return "—";
    if (currencyMetrics.has(key)) return money.format(value);
    if (key.endsWith("Rate")) return percent.format(value / 100);
    return number.format(value);
  };
  const products = report.data?.byProduct || [];
  const sources = report.data?.bySource || [];
  const locations = report.data?.byWilaya || [];
  const campaigns = report.data?.byCampaign || [];
  const channels = report.data?.byChannel || [];
  const unknown = (row, label) => (row.name === "unknown" ? t("untagged") : label);
  const revenue = [t("revenue"), (row) => money.format(row.revenue)];
  const orders = [t("orders"), (row) => number.format(row.orders)];

  return (
    <Frame title={t("analytics")}>
      <div className="space-y-4">
        <DateRange from={from} to={to} setRange={setRange} />
        {invalidRange && <p role="alert" className="text-sm text-rose-700">{t("invalidReportRange")}</p>}
        {!invalidRange && <ProductEngagementReport from={from} to={to} />}
        {report.loading && <p role="status" className="py-2 text-sm text-slate-600">{t("loading")}</p>}
        {report.error && <ErrorState retry={report.reload} />}
        {report.data && <>
          <dl className="grid grid-cols-2 gap-2 xl:grid-cols-4">
            {primaryMetrics.map((key, index) => (
              <div key={key} className={`min-w-0 rounded-lg border p-3 ${index ? "border-slate-200 bg-white" : "border-blue-200 bg-blue-50"}`}>
                <dt className="text-sm text-slate-700">{t(key)}</dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums break-words">{metric(key)}</dd>
              </div>
            ))}
          </dl>
          <div className="grid min-w-0 items-start gap-4 xl:grid-cols-2">
            <TimeSeriesChart series={report.data.timeSeries} period={from && to ? {from,to} : undefined}/>
            <DistributionChart distribution={report.data.distribution} period={from && to ? {from,to} : undefined}/>
          </div>
          <ColumnChart rows={products} labelKey="name" value="units" title={t('byProduct')} unit={t('quantity')} period={from && to ? {from,to} : undefined} onSelect={can(PERMISSIONS.ANALYTICS.PRODUCTS) ? row=>navigate(`${SANWATERGROUPROUTES.subjects.fullPath}/product/${encodeURIComponent(row.productId)}${from && to ? `?from=${from}&to=${to}` : ''}`) : undefined}/>
          <ReportTable
            title={t("byProduct")}
            rows={[...products].sort((a, b) => b.revenue - a.revenue || b.orders - a.orders)}
            empty={t("empty")}
            columns={[[t("product"), (row) => <>{row.name}{row.sku && <span className="block text-xs text-slate-500">{row.sku}</span>}</>], orders, [t("quantity"), (row) => number.format(row.units)], revenue]}
          />
          <div className="grid items-start gap-4 xl:grid-cols-2">
            <ReportTable title={t("bySource")} rows={sources} empty={t("empty")} columns={[
              [t("source"), (row) => <div>{t(row.name)}<meter className="mt-1 block h-2 w-full accent-blue-600" min={0} max={report.data.totalOrders || 1} value={row.orders} aria-label={t("orders")} /></div>],
              orders, revenue,
            ]} />
            <ReportTable title={t("byWilaya")} rows={locations} empty={t("empty")} columns={[[t("wilaya"), (row) => row.name], orders, revenue]} />
          </div>
          <div className="grid items-start gap-4 xl:grid-cols-2">
            <ReportTable title={t("byCampaign")} rows={campaigns} empty={t("empty")} columns={[[t("campaign"), (row) => unknown(row, <bdi dir="ltr">{row.name}</bdi>)], orders, revenue]} />
            <ReportTable title={t("byChannel")} rows={channels} empty={t("empty")} columns={[[t("channel"), (row) => unknown(row, t(channelKey(row.name)))], orders, revenue]} />
          </div>
          <details className="rounded-lg border border-slate-200 bg-white">
            <summary className="min-h-11 cursor-pointer px-4 py-3 text-sm font-semibold">{t("reportDetails")}</summary>
            <div className="space-y-3 border-t border-slate-200 p-4">
              <p className="text-sm text-slate-600">{t("reportDefinition")}</p>
              <dl className="grid grid-cols-2 gap-3 text-sm lg:grid-cols-4">
                {otherMetrics.map((key) => <div key={key}><dt className="text-slate-600">{t(key)}</dt><dd className="font-semibold">{metric(key)}</dd></div>)}
              </dl>
            </div>
          </details>
        </>}
      </div>
    </Frame>
  );
}
