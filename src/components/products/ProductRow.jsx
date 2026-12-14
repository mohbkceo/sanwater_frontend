import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, MoreHorizontal, Package, Pencil } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "@/lib/i18n";
import { useIntelligenceCopy } from "@/lib/intelligenceCopy";
import { summary } from '@/lib/productVariants';
import { productPublicLink } from '@/lib/productPublicLink';
import { isCommerceEnabled } from '@/lib/landingLinks';
import LandingProductLinkBuilder from './LandingProductLinkBuilder';

const cell = "min-w-0 px-4 py-1 lg:border-b lg:border-slate-100 lg:py-3";
const label = "mb-0.5 block text-xs font-medium text-slate-600 lg:hidden";
const menuItem = "flex min-h-10 w-full items-center rounded px-3 text-start text-sm hover:bg-slate-100";

export default function ProductRow({ product, editTo, onDelete, onToggle, onDuplicate, selected, onSelect, saving, canManage, analyticsHref }) {
  const { t, lang } = useTranslation();
  const tx = useIntelligenceCopy();
  const menu = useRef(null);
  const [linkBuilder, setLinkBuilder] = useState(false);
  const commerceEnabled = isCommerceEnabled(product);
  const image = product.gallery?.[0];
  const name = product.name || t("admin.products.unnamed_product");
  const price = product.prices?.productPrice;
  const catalog = product.catalogSummary || summary(product);
  const money = value => new Intl.NumberFormat(lang, { style: 'currency', currency: 'DZD' }).format(value);
  const status = ["draft", "published", "archived"].includes(product.status) ? product.status : null;
  const visibility = t(product.isActive ? "admin.products.visible" : "admin.products.hidden");
  const action = t(product.isActive ? "admin.products.hide_product" : "admin.products.show_product");
  const productLink = productPublicLink(product);
  const info = <>
    {image ? <img src={image} alt="" loading="lazy" className="sw-product-image shrink-0" /> : <Package className="sw-product-image shrink-0 p-3 text-slate-500" aria-hidden="true" />}
    <span className="min-w-0">
      <span className="block break-words font-semibold">{name}</span>
      <span className="block break-all text-xs text-slate-600">{product.productId || "—"}</span>
      {catalog.variantCount > 0 && <span className="block text-xs text-slate-600">{catalog.variantCount} {t('catalog.variants')}</span>}
      {!catalog.variantCount && product.productVariants?.length > 0 && <span className="block text-xs text-slate-600">{product.productVariants.length} {t('catalog.legacyOptions')}</span>}
    </span>
  </>;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(productLink);
      toast.success(t("admin.products.link_copied"));
    } catch {
      toast.error(t("admin.products.copy_product_link_failed"));
    }
  }

  return (
    <tr role="row" className="grid grid-cols-2 gap-y-1 rounded-lg border border-slate-200 bg-white py-2 lg:table-row lg:border-0 lg:hover:bg-slate-50">
      <td role="cell" className={`${cell} col-span-2`}>
        {canManage && onSelect && <input type="checkbox" aria-label={`${t('catalog.select')} ${name}`} checked={selected} onChange={e => onSelect(e.target.checked)} className="mb-1 size-4 accent-blue-700" />}
        {canManage ? <Link to={editTo} className="sw-product-name flex min-h-11 items-center gap-3 rounded hover:underline">{info}</Link> : <div className="flex min-h-11 items-center gap-3">{info}</div>}
      </td>
      <td role="cell" className={`${cell} break-words`}><span className={label}>{t("admin.products.family")}</span>{product.family?.name || "—"}</td>
      <td role="cell" className={`${cell} break-words tabular-nums`}><span className={label}>{t("admin.products.price")}</span>{catalog.minPrice != null ? catalog.minPrice === catalog.maxPrice ? money(catalog.minPrice) : `${money(catalog.minPrice)} – ${money(catalog.maxPrice)}` : price == null ? '—' : money(price)}</td>
      <td role="cell" className={`${cell} col-span-2`}>
        <span className={label}>{t("admin.common.status")}</span>
        <div className="flex flex-wrap gap-1">
          <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${product.isActive ? "bg-blue-50 text-blue-800" : "bg-slate-100 text-slate-700"}`}>{visibility}</span>
          {status && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-700">{t(`admin.products.${status}`)}</span>}
          {commerceEnabled && <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-xs font-medium text-emerald-800">{t("admin.products.ecommerce")}</span>}
          {catalog.stock === 'outOfStock' && <span className="rounded bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-900">{t('catalog.outOfStock')}</span>}
        </div>
      </td>
      <td role="cell" className={`${cell} col-span-2`}>
        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          {canManage && <Link to={editTo} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-blue-800 hover:bg-blue-50"><Pencil size={14} aria-hidden="true" />{t('design.edit')}</Link>}
          <details ref={menu} className="relative" onBlur={(event) => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
          }} onKeyDown={(event) => {
            if (event.key === "Escape" && menu.current.open) {
              menu.current.open = false;
              menu.current.querySelector("summary").focus();
            }
          }}>
            <summary aria-label={t('design.productActions', { name })} className="grid size-10 cursor-pointer list-none place-items-center rounded-lg border border-slate-200 hover:bg-slate-100 [&::-webkit-details-marker]:hidden">
              <MoreHorizontal className="size-4" aria-hidden="true" />
            </summary>
            <div className="absolute start-0 top-full z-10 mt-1 w-60 max-w-[80vw] rounded-lg border border-slate-200 bg-white p-1 shadow-md lg:start-auto lg:end-0">
              {canManage && <button type="button" onClick={onToggle} disabled={saving} className={`${menuItem} disabled:opacity-50`}>{action}</button>}
              {productLink && <a href={productLink} target="_blank" rel="noreferrer" className={menuItem}>{t('catalog.preview')}</a>}
              {canManage && onDuplicate && <button type="button" disabled={saving} onClick={onDuplicate} className={menuItem}>{t('catalog.duplicate')}</button>}
              <button type="button" className={`${menuItem} gap-2`} onClick={() => { menu.current.open = false; setLinkBuilder(true); }}>
                <ExternalLink className="size-4 shrink-0 text-slate-500" aria-hidden="true" />{t("landingLinks.menu")}
              </button>
              {/* Landing URLs are only produced by the guided builder. */}
              {productLink && !commerceEnabled && <button type="button" className={menuItem} onClick={copyLink}>{t("admin.products.copy_product_link")}</button>}
              {analyticsHref && <Link to={analyticsHref} className={menuItem}>{tx("Performance & activity")}</Link>}
              {canManage && <button type="button" className={`${menuItem} text-rose-700`} onClick={onDelete}>{t("admin.products.delete_product_action")}</button>}
            </div>
          </details>
          {linkBuilder && <LandingProductLinkBuilder product={product} editTo={canManage ? editTo : null} onClose={() => setLinkBuilder(false)} />}
        </div>
      </td>
    </tr>
  );
}

