import { useEffect, useState } from "react";
import {
  BarChart3, Boxes, Briefcase, ChartNoAxesCombined, ChevronDown, ClipboardList, FileText, FolderTree, History, Home, Inbox, Lightbulb,
  Newspaper, Package, PanelsTopLeft, Settings, ShieldCheck, ShoppingBag, Store, Truck, Upload, UserRound, Users,
} from "lucide-react";
import { useLocation, Link, Navigate } from "react-router-dom";
import { SANWATERGROUPROUTES as routes, commerceRoutes, isRouteWithin } from "@/configs/routes/routesConfig";
import { PERMISSIONS } from "@/configs/permissions";
import { usePermissions } from "@/hooks/usePermissions";
import { useTranslation } from "@/lib/i18n";
import { SAN_WATER_GROUP_NAME } from "@/configs/brand";
import PermissionGuard from "@/components/shared_uis/PermissionGuard";
import { analyticsDomainPermissions } from "@/components/dashboard/intelligence/routing";
import { commerce } from "@/services/ecommerce";

const { ECOMMERCE, PRODUCTS, QUOTATIONS, LEADS, CONTENT, HIRING, SUBMISSIONS, USERS, LOGS } = PERMISSIONS;
const catalogPermissions = [PRODUCTS.VIEW, PRODUCTS.MANAGE];
const insightPermissions = [...new Set(Object.values(analyticsDomainPermissions).flat())];
const productPaths = [routes.products.list.fullPath, routes.products.create.fullPath, routes.products.edit.fullPath];
const inventoryLink = `${routes.products.list.fullPath}?isEcommerce=true&view=inventory`;

// [labelKey, to, permission, Icon, isActive?(path, search), children?]
export const navigationSections = [
  { key: "home", items: [["ops.navHome", routes.home.fullPath, null, Home, (p) => p === routes.home.fullPath]] },
  {
    key: "ecommerce", label: "ops.navEcommerce", items: [
      ["ops.navOrders", commerceRoutes.orders, ECOMMERCE.VIEW, ShoppingBag, (p) => isRouteWithin(p, commerceRoutes.orders)],
      ["ops.navCustomers", commerceRoutes.customers, ECOMMERCE.CUSTOMERS, Users],
      ["ops.navProducts", routes.products.list.fullPath, catalogPermissions, Package, (p, s) => productPaths.includes(p) && !s.includes("view=inventory"), [
        ["ops.navInventory", inventoryLink, catalogPermissions, Boxes, (p, s) => p === routes.products.list.fullPath && s.includes("view=inventory")],
        ["ops.navFamilies", commerceRoutes.families, catalogPermissions, FolderTree],
      ]],
      ["ops.navShipping", commerceRoutes.shipping, PRODUCTS.MANAGE, Truck],
      ["ops.navAnalytics", commerceRoutes.analytics, [ECOMMERCE.REPORTS, PERMISSIONS.ANALYTICS.PRODUCTS], BarChart3],
      ["ops.navImports", commerceRoutes.imports, ECOMMERCE.IMPORT, Upload],
      ["ops.navStoreSettings", commerceRoutes.settings, ECOMMERCE.VIEW, Store],
    ],
  },
  {
    key: "business", label: "ops.navBusiness", items: [
      ["ops.navQuotations", routes.quotations.fullPath, [QUOTATIONS.VIEW, LEADS.VIEW], ClipboardList, (p) => [routes.quotations.fullPath, routes.leads.fullPath].includes(p)],
      ["ops.navSales", `${routes.analytics.fullPath}/sales`, analyticsDomainPermissions.sales, ChartNoAxesCombined],
      ["ops.navSubmissions", routes.submissions.list.fullPath, SUBMISSIONS.VIEW, Inbox],
      ["ops.navInsights", routes.analytics.fullPath, insightPermissions, Lightbulb, (p) =>
        (isRouteWithin(p, routes.analytics.fullPath) && p !== `${routes.analytics.fullPath}/sales`) ||
        [routes.attention, routes.explore, routes.subjects].some(({ fullPath }) => isRouteWithin(p, fullPath))],
    ],
  },
  {
    key: "content", label: "ops.navContent", items: [
      ["ops.navWebsite", routes.content.fullPath, CONTENT.VIEW, PanelsTopLeft, (p) => p === routes.content.fullPath || p === routes.content.children.sales.fullPath],
      ["ops.navNews", routes.content.children.news.fullPath, CONTENT.VIEW, Newspaper],
    ],
  },
  {
    key: "hr", label: "ops.navHr", items: [
      ["ops.navHiring", routes.hiring.list.fullPath, HIRING.VIEW, Briefcase],
      ["ops.navApplications", routes.applications.fullPath, HIRING.VIEW, FileText],
    ],
  },
  {
    key: "settings", label: "ops.navSettings", items: [
      ["ops.navGeneral", routes.settings.fullPath, null, Settings, (p) => p === routes.settings.fullPath],
      ["ops.navAdmins", routes.settings.children.manage_users.fullPath, [USERS.VIEW, USERS.CREATE], ShieldCheck, (p) => [routes.settings.children.manage_users.fullPath, routes.auth.register.fullPath].includes(p)],
      ["ops.navLogs", routes.logs.list.fullPath, LOGS.VIEW, History],
      ["ops.navProfile", routes.profile.fullPath, null, UserRound],
    ],
  },
];

/** `/ecommerce` lands on the first commerce page the user may open. */
export function CommerceEntry() {
  const { can, loading } = usePermissions();
  const { search } = useLocation();
  if (loading) return null;
  const items = navigationSections.find((s) => s.key === "ecommerce").items;
  const destination = items.find(([, , permission]) => can(permission))?.[1];
  const all = [...new Set(items.flatMap(([, , permission]) => permission))];
  return destination ? (
    <Navigate to={destination.includes("?") ? destination : destination + search} replace />
  ) : <PermissionGuard permission={all} />;
}

const collapsedKey = "sanwater.nav.collapsed";
function readCollapsed() {
  try { return new Set(JSON.parse(localStorage.getItem(collapsedKey) || "[]")); } catch { return new Set(); }
}

// New-order count for the Orders badge; refreshed on navigation, at most every 30s.
let newOrders = { at: 0, value: null };
const listeners = new Set();
/** Refresh the shared Orders badge (also called after order changes). */
export function refreshNewOrderCount(force = false) {
  if (!force && Date.now() - newOrders.at < 30000) return;
  newOrders.at = Date.now();
  commerce("/orders/counts").then((data) => {
    newOrders = { at: Date.now(), value: data?.byStatus?.NEW || 0 };
    listeners.forEach((listener) => listener(newOrders.value));
  }).catch(() => { newOrders.at = 0; });
}
function useNewOrderCount(enabled, pathname) {
  const [value, setValue] = useState(newOrders.value);
  useEffect(() => {
    if (!enabled) return undefined;
    listeners.add(setValue);
    setValue(newOrders.value);
    return () => listeners.delete(setValue);
  }, [enabled]);
  useEffect(() => { if (enabled) refreshNewOrderCount(); }, [enabled, pathname]);
  return enabled ? value : null;
}

export default function Sidebar({ onNavigate }) {
  const { can } = usePermissions();
  const { t, lang } = useTranslation();
  const { pathname, search } = useLocation();
  const path = pathname.replace(/\/$/, "");
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const count = useNewOrderCount(can(ECOMMERCE.VIEW), pathname);
  const allowed = (permission) => !permission || can(permission);
  const isActive = ([, to, , , matches]) => (matches ? matches(path, search) : isRouteWithin(path, to.split("?")[0]));
  function toggle(key) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key); else next.add(key);
      try { localStorage.setItem(collapsedKey, JSON.stringify([...next])); } catch { /* optional */ }
      return next;
    });
  }
  const link = (item, sub = false) => {
    const [label, to, , Icon] = item;
    const active = isActive(item);
    const badge = label === "ops.navOrders" && count > 0 ? <span className="sw-nav-badge" aria-label={t("ops.newOrdersCount", { count })}>{new Intl.NumberFormat(lang).format(count)}</span> : null;
    return (
      <Link to={to} onClick={onNavigate} aria-current={active ? "page" : undefined} className="sw-nav-link">
        {!sub && <Icon aria-hidden="true" />}
        <span className="truncate">{t(label)}</span>
        {badge}
      </Link>
    );
  };

  return (
    <nav aria-label={t("ops.mainNavigation")} className="sw-nav">
      <div className="sw-brand"><img src="/logo.svg" alt="" /><div><strong>{SAN_WATER_GROUP_NAME}</strong><span>{t("design.administration")}</span></div></div>
      {navigationSections.map((section) => {
        const items = section.items.filter(([, , permission]) => allowed(permission));
        if (!items.length) return null;
        const hasActive = items.some((item) => isActive(item) || item[5]?.some(isActive));
        const open = !section.label || hasActive || !collapsed.has(section.key);
        const listId = `sw-nav-${section.key}`;
        return (
          <div key={section.key} className="sw-nav-section">
            {section.label && (
              <button type="button" className="sw-nav-label flex w-full items-center justify-between rounded-md py-1 hover:text-[var(--sw-ink)]" aria-expanded={open} aria-controls={listId} onClick={() => toggle(section.key)} disabled={hasActive}>
                {t(section.label)}{!hasActive && <ChevronDown size={14} aria-hidden="true" className={open ? "" : "-rotate-90 rtl:rotate-90"} />}
              </button>
            )}
            {open && (
              <ul id={listId}>
                {items.map((item) => {
                  const children = (item[5] || []).filter(([, , permission]) => allowed(permission));
                  const expanded = isActive(item) || children.some(isActive);
                  return (
                    <li key={item[0]}>
                      {link(item)}
                      {expanded && children.length > 0 && <ul className="sw-nav-sub">{children.map((child) => <li key={child[0]}>{link(child, true)}</li>)}</ul>}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
      <div className="sw-nav-footer">{SAN_WATER_GROUP_NAME}</div>
    </nav>
  );
}
