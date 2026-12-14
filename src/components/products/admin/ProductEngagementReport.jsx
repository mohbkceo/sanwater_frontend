import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "@/lib/i18n";
import { useReport } from "@/components/dashboard/intelligence/useReport";
import { ErrorState } from "@/components/dashboard/intelligence/ui";
import { ColumnChart } from "@/components/dashboard/intelligence/Charts";
import { fetchDomain } from "@/services/analytics/analytics";
import { getCatalogHealth } from "@/services/products/productServices";
import { usePermissions } from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/configs/permissions";
import { SANWATERGROUPROUTES as routes } from "@/configs/routes/routesConfig";
export default function ProductEngagementReport({ from, to }) {
  const { t, lang } = useTranslation();
  const { can } = usePermissions();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const permitted = can(PERMISSIONS.ANALYTICS.PRODUCTS);
  const catalogAllowed = can([
    PERMISSIONS.PRODUCTS.VIEW,
    PERMISSIONS.PRODUCTS.MANAGE,
  ]);
  const report = useReport(
    () =>
      permitted ? fetchDomain("products", { from, to }) : Promise.resolve(null),
    `${permitted}:${from}:${to}`,
  );
  const health = useReport(
    () => (catalogAllowed ? getCatalogHealth() : Promise.resolve(null)),
    String(catalogAllowed),
  );
  const format = (value) => new Intl.NumberFormat(lang).format(value);
  const rows = report.data?.rows || [];
  const totalPages = Math.max(1, Math.ceil(rows.length / 50));
  const currentPage = Math.min(page, totalPages);
  const target = (row) =>
    `${routes.subjects.fullPath}/product/${encodeURIComponent(row.productId)}?${new URLSearchParams({ from: from || "", to: to || "" })}`;
  return (
    <div className="space-y-4">
      {health.error && <ErrorState retry={health.retry} />}
      {health.data && (
        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="font-semibold">{t("catalog.catalogHealth")}</h2>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-slate-600">
                {t("catalog.readyCount")}
              </dt>
              <dd className="text-xl font-semibold">
                {format(health.data.essentialsComplete)}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-slate-600">
                {t("catalog.missingCount")}
              </dt>
              <dd className="text-xl font-semibold">
                {format(health.data.total - health.data.essentialsComplete)}
              </dd>
            </div>
          </dl>
        </section>
      )}
      {permitted && (
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">
              {t("catalog.productEngagement")}
            </h2>
            <p className="text-sm text-slate-600">
              {t("catalog.engagementDefinition")}
            </p>
          </div>
          {report.loading && !report.data && (
            <p role="status">{t("commerce.loading")}</p>
          )}
          {report.error && <ErrorState retry={report.retry} />}
          {report.data && (
            <>
              <ColumnChart
                limit={15}
                rows={[...rows]
                  .sort((a, b) => b.uniqueViews - a.uniqueViews)
                  .slice(0, 15)}
                labelKey="product"
                value="uniqueViews"
                title={t("catalog.top15")}
                unit={t("catalog.viewers")}
                onSelect={(row) => navigate(target(row))}
              />
              <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                <table className="w-full text-start text-sm">
                  <thead>
                    <tr>
                      {[
                        "admin.products.product_name",
                        "admin.analytics.unique_visitors",
                        "admin.analytics.sales_intent",
                        "admin.analytics.qualified_leads",
                      ].map((key, i) => (
                        <th scope="col" key={key} className="p-3 text-start">
                          {i === 0
                            ? t(key)
                            : t(
                                `catalog.${["", "viewers", "inquiries", "qualified"][i]}`,
                              )}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows
                      .slice((currentPage - 1) * 50, currentPage * 50)
                      .map((row) => (
                        <tr
                          key={row.productId}
                          className="border-t border-slate-100"
                        >
                          <td className="p-3">
                            <Link
                              to={target(row)}
                              className="font-medium text-blue-800 underline"
                            >
                              {row.product}
                            </Link>
                          </td>
                          <td className="p-3">{format(row.uniqueViews)}</td>
                          <td className="p-3">{format(row.salesIntent)}</td>
                          <td className="p-3">{format(row.qualifiedLeads)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
                {totalPages > 1 && (
                  <nav
                    className="flex items-center justify-between gap-2 p-3"
                    aria-label={t("catalog.productEngagement")}
                  >
                    <button
                      className="min-h-11 rounded border px-3"
                      aria-label={t("admin.products.previous")}
                      disabled={currentPage === 1}
                      onClick={() => setPage(currentPage - 1)}
                    >
                      ←
                    </button>
                    <span>
                      {currentPage} / {totalPages}
                    </span>
                    <button
                      className="min-h-11 rounded border px-3"
                      aria-label={t("admin.products.next")}
                      disabled={currentPage === totalPages}
                      onClick={() => setPage(currentPage + 1)}
                    >
                      →
                    </button>
                  </nav>
                )}
                {!rows.length && (
                  <p className="p-4 text-sm">{t("commerce.empty")}</p>
                )}
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
