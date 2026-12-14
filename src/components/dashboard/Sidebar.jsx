import {
  ArrowLeft, Box, Briefcase, ChartColumnBig, FileText, FolderTree, LayoutGrid, Rss, Settings, ShoppingBag, Truck, Upload, Users,
} from "lucide-react";
import { useLocation, Link, Navigate } from "react-router-dom";
import { SANWATERGROUPROUTES as routes, commerceRoutes, isCommerceWorkspace, isRouteWithin } from "@/configs/routes/routesConfig";
import { PERMISSIONS } from "@/configs/permissions";
import { usePermissions } from "@/hooks/usePermissions";
import { useTranslation } from "@/lib/i18n";
import { SAN_WATER_GROUP_NAME } from "@/configs/brand";
import PermissionGuard from "@/components/shared_uis/PermissionGuard";

const { ECOMMERCE, PRODUCTS, QUOTATIONS, LEADS, CONTENT, HIRING } = PERMISSIONS;
const catalogPermissions = [PRODUCTS.VIEW, PRODUCTS.MANAGE];
const workspaceLinks = [
  ["admin.nav.products", commerceRoutes.products, catalogPermissions, Box, (path) => [
    routes.products.list.fullPath, routes.products.create.fullPath, routes.products.edit.fullPath,
  ].includes(path)],
  ["commerce.orders", commerceRoutes.orders, ECOMMERCE.VIEW, ShoppingBag, (path) =>
    isRouteWithin(path, commerceRoutes.orders) || path === commerceRoutes.imports || path === commerceRoutes.settings],
  ["admin.nav.families", commerceRoutes.families, catalogPermissions, FolderTree],
  ["commerce.shipping", commerceRoutes.shipping, PRODUCTS.MANAGE, Truck],
  ["commerce.analytics", commerceRoutes.analytics, [ECOMMERCE.REPORTS, PERMISSIONS.ANALYTICS.PRODUCTS], ChartColumnBig],
  ["commerce.customers", commerceRoutes.customers, ECOMMERCE.CUSTOMERS, Users],
  ["commerce.imports", commerceRoutes.imports, ECOMMERCE.IMPORT, Upload],
];
const workspacePermissions = [...new Set(workspaceLinks.flatMap(([, , permission]) => permission))];

export function CommerceEntry() {
  const { can, loading } = usePermissions();
  const { search } = useLocation();
  if (loading) return null;
  const destination = workspaceLinks.find(([, , permission]) => can(permission))?.[1];
  return destination ? (
    <Navigate to={destination.includes("?") ? destination : destination + search} replace />
  ) : <PermissionGuard permission={workspacePermissions} />;
}

const adminLinks = [
  ["admin.shell.dashboard", routes.home.fullPath, null, ChartColumnBig, (path) => [
    routes.analytics, routes.attention, routes.explore, routes.subjects, routes.submissions.list,
  ].some(({ fullPath }) => isRouteWithin(path, fullPath)) || path === routes.home.fullPath],
  ["commerce.ecommerce", routes.ecommerce.fullPath, workspacePermissions, ShoppingBag],
  ["admin.b2b.title", routes.quotations.fullPath, [QUOTATIONS.VIEW, LEADS.VIEW], FileText],
  ["admin.nav.content", routes.content.fullPath, CONTENT.VIEW, Rss],
  ["admin.nav.hiring", routes.hiring.list.fullPath, HIRING.VIEW, Briefcase,
    (path) => [routes.hiring.list.fullPath, routes.applications.fullPath].includes(path)],
  ["admin.nav.settings", routes.settings.fullPath, null, Settings,
    (path) => isRouteWithin(path, routes.settings.fullPath) ||
      [routes.logs.list.fullPath, routes.profile.fullPath, routes.auth.register.fullPath].includes(path)],
];

export default function Sidebar({ onNavigate, returnPath }) {
  const { can } = usePermissions();
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const path = pathname.replace(/\/$/, "");
  const ecommerce = isCommerceWorkspace(path);
  const links = ecommerce
    ? workspaceLinks.filter(([label]) => label !== "commerce.imports" || !can(ECOMMERCE.VIEW))
    : adminLinks;
  const title = ecommerce ? t("commerce.ecommerce") : SAN_WATER_GROUP_NAME;

  return (
    <nav aria-label={title} className="sw-nav">
      <div className="sw-brand"><img src="/logo.svg" alt="" /><div><strong>{SAN_WATER_GROUP_NAME}</strong><span>{t('design.administration')}</span></div></div>
      <div className="sw-workspace"><span className="sw-workspace-icon">{ecommerce ? <ShoppingBag size={18} aria-hidden="true" /> : <LayoutGrid size={18} aria-hidden="true" />}</span><div><p>{t('design.workspace')}</p><strong>{ecommerce ? t('commerce.ecommerce') : t('design.administration')}</strong></div></div>
      {ecommerce && (
        <Link to={returnPath} onClick={onNavigate} className="sw-nav-return">
          <ArrowLeft className="size-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
          {t("admin.shell.back_to_administration")}
        </Link>
      )}
      <p className="sw-nav-label">{t('design.navigation')}</p>
      <ul key={ecommerce ? 'commerce' : 'admin'} className="sw-navigation-change">
        {links.filter(([, , permission]) => !permission || can(permission)).map(([label, to, , Icon, matches]) => {
          const active = matches ? matches(path) : isRouteWithin(path, to.split("?")[0]);
          return (
            <li key={label}>
              <Link
                to={to}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className="sw-nav-link"
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                {t(label)}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="sw-nav-footer"><strong>{SAN_WATER_GROUP_NAME}</strong><p>{t('design.workspaceHint')}</p></div>
    </nav>
  );
}
