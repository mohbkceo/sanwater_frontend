import useDebouncedValue from "@/hooks/useDebouncedValue";
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { AlertTriangle, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "@/lib/i18n";
import { useIntelligenceCopy } from "@/lib/intelligenceCopy";
import { SANWATERGROUPROUTES as routes, commerceRoutes } from "@/configs/routes/routesConfig";
import { deleteProduct, duplicateProduct, getProducts, updateProduct } from "@/services/products/productServices";
import ProductBulkActions from '@/components/products/admin/ProductBulkActions';
import { getFamilies } from "@/services/products/familyServices";
import { useReport } from "@/components/dashboard/intelligence/useReport";
import { ErrorState } from "@/components/dashboard/intelligence/ui";
import ProductRow from "@/components/products/ProductRow";
import { PageHeader } from '@/components/dashboard/AdminUI';
import { usePermissions } from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/configs/permissions";

const PAGE_SIZE = 24;
const control = "min-h-11 min-w-0 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-blue-600";
const action = "min-h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold hover:bg-slate-100 disabled:opacity-40";

function DeleteProductDialog({ product, busy, onCancel, onConfirm, t }) {
  const cancelRef = useRef(null);
  const confirmRef = useRef(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    cancelRef.current?.focus();
    return () => {
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, []);

  function handleKeyDown(event) {
    if (event.key === "Escape" && !busy) {
      event.preventDefault();
      onCancel();
    }
    if (event.key !== "Tab") return;

    const first = cancelRef.current;
    const last = confirmRef.current;
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-product-title"
      aria-describedby="delete-product-description"
      onKeyDown={handleKeyDown}
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-6 shadow-2xl sm:p-7">
        <div className="mb-4 grid h-12 w-12 place-items-center rounded-xl bg-red-50 text-red-600">
          <Trash2 className="h-5 w-5" />
        </div>
        <h2
          id="delete-product-title"
          className="text-lg font-semibold tracking-tight text-slate-950"
        >
          {t("admin.products.delete_product")}
        </h2>
        <p
          id="delete-product-description"
          className="mt-2 text-sm leading-6 text-slate-600"
        >
          {t("admin.products.delete_confirmation", {
            product: product.name || product.productId || product.serialNumber,
          })}
        </p>
        <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50"
          >
            {t("admin.products.cancel")}
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-red-600 px-5 text-sm font-semibold text-white hover:bg-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-wait disabled:opacity-60"
          >
            {busy && <RefreshCw className="h-4 w-4 animate-spin" />}
            {t("admin.products.delete_permanently")}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ProductsPage() {
  const [params] = useSearchParams();
  // Inventory has one workspace (stock buckets, adjustments, history).
  return params.get("view") === "inventory" ? <Navigate to={commerceRoutes.inventory} replace /> : <CatalogPage />;
}

function CatalogPage() {
  const { t, lang } = useTranslation();
  const tx = useIntelligenceCopy();
  const { can } = usePermissions();
  const canManage = can(PERMISSIONS.PRODUCTS.MANAGE);
  const canSeeAnalytics = can(PERMISSIONS.ANALYTICS.PRODUCTS);
  const [params, setParams] = useSearchParams();
  const search = params.get("search") || "";
  const family = params.get("family") || "";
  const subFamily = params.get("subFamily") || "";
  const scope = ["true", "false"].includes(params.get("isEcommerce")) ? params.get("isEcommerce") : "";
  const page = Math.max(1, parseInt(params.get("page"), 10) || 1);
  const hasFilters = [search, family, subFamily, scope, ...['status', 'isActive', 'hasVariants', 'stock', 'sort'].map(key => params.get(key))].some(Boolean);
  const debouncedSearch = useDebouncedValue(search.trim());
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState([]);
  const results = useRef(null);

  const familyReport = useReport(() => getFamilies({ isAdmin: true }).then((response) => response.data?.families || []), "taxonomy");
  const families = familyReport.data || [];
  const subFamilies = families.find((item) => item.slug === family)?.subFamilies || [];
  const report = useReport(
    (signal) => getProducts({ isAdmin: true, search: debouncedSearch, ...(family === "_none" ? { assignment: "unassigned" } : { family, subFamily }), isEcommerce: scope || undefined, status: params.get('status') || undefined, isActive: params.get('isActive') || undefined, hasVariants: params.get('hasVariants') || undefined, stock: params.get('stock') || undefined, sortBy: (params.get('sort') || 'updatedAt:desc').split(':')[0], sortOrder: (params.get('sort') || 'updatedAt:desc').split(':')[1], page, limit: PAGE_SIZE }, { signal }).then((response) => response.data),
    JSON.stringify([debouncedSearch, family, subFamily, scope, page, params.get('status'), params.get('isActive'), params.get('hasVariants'), params.get('stock'), params.get('sort')]),
  );
  const products = report.data?.products || [];
  const totalPages = Math.max(1, report.data?.totalPages || 1);
  const loading = (!report.data && report.loading) || search.trim() !== debouncedSearch;

  function filter(updates, replace = false) {
    setSelected([]);
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("page");
      for (const [key, value] of Object.entries(updates)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    }, { replace });
  }

  function goToPage(next) {
    filter({ page: next > 1 ? String(next) : "" });
    results.current?.scrollIntoView?.({ block: "start" });
  }

  async function remove() {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      await deleteProduct(pendingDelete.serialNumber);
      toast.success(t("admin.products.product_deleted_successfully"));
      setPendingDelete(null);
      if (products.length === 1 && page > 1) goToPage(page - 1);
      else report.retry();
    } catch {
      toast.error(t("admin.products.failed_to_delete_product"));
    } finally {
      setDeleting(false);
    }
  }

  async function toggle(product) {
    if (saving) return;
    setSaving(true);
    try {
      await updateProduct(product.serialNumber, { isActive: !product.isActive, ...(product.variantSchemaVersion === 2 ? { catalogRevision: product.catalogRevision || 0 } : {}) });
      toast.success(t(product.isActive ? "admin.products.product_is_now_hidden" : "admin.products.product_is_now_visible"));
      await report.retry();
    } catch {
      toast.error(t("admin.products.failed_to_update_product_visibility"));
    } finally {
      setSaving(false);
    }
  }

  async function duplicate(product) {
    if (saving || !window.confirm(t('catalog.duplicateConfirm'))) return;
    setSaving(true);
    try { await duplicateProduct(product.serialNumber); toast.success(t('catalog.duplicated')); report.retry(); }
    catch (err) { toast.error(err.response?.data?.message || t('catalog.failed')); }
    finally { setSaving(false); }
  }

  return (
    <section className="space-y-5">
      <PageHeader eyebrow={t('commerce.ecommerce')} title={t('admin.products.products')} description={t('design.productsDescription')} badge={report.data && ((report.data.totalCount ?? products.length) === 1 ? t('design.resultOne') : t('design.results', { count: new Intl.NumberFormat(lang).format(report.data.totalCount ?? products.length) }))}
        action={canManage && (
          <Link to={{ pathname: routes.products.create.fullPath, search: params.toString() }} className="sw-button sw-button-primary">
            <Plus className="size-4" aria-hidden="true" />{t("admin.products.add_product")}
          </Link>
        )} />
      <div className="sw-filter-bar" role="group" aria-label={t('design.filters')}>
        <label className="min-w-[min(100%,16rem)] flex-1">
          <span className="mb-1 block text-xs font-semibold text-slate-600">{t("admin.common.search")}</span>
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-3.5 size-4 text-slate-500" aria-hidden="true" />
            <input type="search" className={`${control} ps-9`} value={search} onChange={(event) => filter({ search: event.target.value }, true)} placeholder={t("admin.families.search_by_name_id_or_serial")} />
          </div>
        </label>
        <label className="min-w-0 text-xs font-semibold text-slate-600">
          <span className="mb-1 block">{t("admin.products.family")}</span>
          <select className={control} value={family} onChange={(event) => filter({ family: event.target.value, subFamily: "" })}>
            <option value="">{t("admin.products.all_families")}</option><option value="_none">{t("groups.unassigned")}</option>
            {families.map((item) => <option key={item._id} value={item.slug}>{item.name}</option>)}
          </select>
        </label>
        {family && family !== "_none" && (
          <label className="min-w-0 text-xs font-semibold text-slate-600">
            <span className="mb-1 block">{t("admin.products.sub_family")}</span>
            <select className={control} value={subFamily} onChange={(event) => filter({ subFamily: event.target.value })}>
              <option value="">{t("admin.products.all_sub_families")}</option>
              {subFamilies.map((item) => <option key={item._id} value={item.slug}>{item.name}</option>)}
            </select>
          </label>
        )}
        <label className="min-w-0 text-xs font-semibold text-slate-600">
          <span className="mb-1 block">{tx("Catalog scope")}</span>
          <select className={control} value={scope} onChange={(event) => filter({ isEcommerce: event.target.value })}>
            <option value="">{tx("All products")}</option>
            <option value="true">{t("catalog.scopeEcommerce")}</option>
            <option value="false">{t("catalog.scopeCatalog")}</option>
          </select>
        </label>
        {hasFilters && <button type="button" className={action} onClick={() => setParams({})}>{tx("Clear filters")}</button>}
      </div>
      <details className="rounded-lg border border-slate-200 bg-white px-3"><summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">{t('design.filters')}</summary><div className="grid gap-3 pb-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          ['status', 'status', [['draft','draft'],['published','published'],['archived','archived']]],
          ['isActive', 'active', [['true','activate'],['false','hidden']]],
          ['hasVariants', 'hasVariants', [['true','yes'],['false','no']]],
          ['stock', 'stock', [['inStock','inStock'],['outOfStock','outOfStock']]],
          ['sort', 'sort', [['updatedAt:desc','updatedAt'],['name:asc','nameSort'],['price:asc','priceSort'],['status:asc','statusSort']]],
        ].map(([key,label,options]) => <label key={key} className="text-xs font-semibold text-slate-600">{t(`catalog.${label}`)}<select className={`${control} mt-1`} value={params.get(key) || ''} onChange={e => filter({ [key]: e.target.value })}><option value="">—</option>{options.map(([value,name]) => <option key={value} value={value}>{t(`catalog.${name}`)}</option>)}</select></label>)}
      </div></details>
      {canManage && <ProductBulkActions products={products.filter(p => selected.includes(p.serialNumber))} families={families} onDone={() => { setSelected([]); report.retry(); }} />}
      {canManage && products.length > 0 && <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={products.every(p => selected.includes(p.serialNumber))} onChange={e => setSelected(e.target.checked ? products.map(p => p.serialNumber) : [])} className="size-4 accent-blue-700" />{t('catalog.all')}</label>}
      {familyReport.error && <ErrorState retry={familyReport.retry} />}
      <div ref={results} aria-busy={loading || report.loading} className="sw-table-wrap">
        <div className="sw-table-caption"><strong>{t('design.catalog')}</strong>{!loading && !report.error && <span role="status">{products.length === 1 ? t('design.displayedOne') : t('design.displayed', { count: new Intl.NumberFormat(lang).format(products.length) })}{hasFilters && ` · ${t('design.filtered')}`}</span>}</div>
        {loading ? (
          <p role="status" className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">{t("commerce.loading")}</p>
        ) : report.error ? <ErrorState retry={report.retry} /> : products.length ? (
          <table role="table" aria-label={t('design.catalog')} className="sw-product-table block w-full text-start text-sm lg:table lg:table-fixed lg:border-separate lg:border-spacing-0 lg:bg-white">
            <thead role="rowgroup" className="sr-only bg-slate-100 lg:not-sr-only lg:table-header-group">
              <tr role="row">
                {["admin.products.product_name", "admin.products.family", "admin.products.price", "admin.common.status", "design.actions"].map((key, index) => (
                  <th role="columnheader" scope="col" key={key} className={`px-4 py-2.5 text-start text-xs text-slate-600 ${['w-[31%]', 'w-[17%]', 'w-[16%]', 'w-[20%]', 'w-[16%]'][index]}`}>{t(key)}</th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup" className="grid gap-2 md:grid-cols-2 lg:table-row-group">
              {products.map((product) => {
                const editParams = new URLSearchParams(params);
                editParams.set("serialNumber", product.serialNumber);
                return <ProductRow key={product.serialNumber} product={product} canManage={canManage} saving={saving}
                  editTo={{ pathname: routes.products.edit.fullPath, search: editParams.toString() }}
                  onToggle={() => toggle(product)} onDelete={() => setPendingDelete(product)} onDuplicate={() => duplicate(product)}
                  selected={selected.includes(product.serialNumber)} onSelect={checked => setSelected(previous => checked ? [...previous, product.serialNumber] : previous.filter(id => id !== product.serialNumber))}
                  analyticsHref={canSeeAnalytics && product._id ? `${routes.subjects.fullPath}/product/${product._id}` : null} />;
              })}
            </tbody>
          </table>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-b-xl bg-white p-8 text-sm">
            <div><p className="font-semibold text-slate-800">{t("admin.products.no_product_found")}</p><p className="mt-2 text-slate-600">{t('design.noProductsDescription')}</p></div>
            {canManage && <Link className="sw-button sw-button-secondary" to={{ pathname: routes.products.create.fullPath, search: params.toString() }}>{t('admin.products.add_product')}</Link>}
            {page > 1 && <button type="button" className={action} onClick={() => goToPage(1)}>{t("admin.products.previous")}</button>}
          </div>
        )}
      </div>
      <p className="text-xs leading-relaxed text-slate-600">{t('design.catalogNote')}</p>
      {!loading && !report.error && totalPages > 1 && (
        <nav aria-label={tx("Product pages")} className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>{t("admin.common.page_of", { page, total: totalPages })}</span>
          <div className="flex gap-2">
            <button type="button" className={action} disabled={page <= 1} onClick={() => goToPage(page - 1)}>{t("admin.products.previous")}</button>
            <button type="button" className={action} disabled={page >= totalPages} onClick={() => goToPage(page + 1)}>{t("admin.products.next")}</button>
          </div>
        </nav>
      )}
      {pendingDelete && <DeleteProductDialog product={pendingDelete} busy={deleting} onCancel={() => setPendingDelete(null)} onConfirm={remove} t={t} />}
    </section>
  );
}
