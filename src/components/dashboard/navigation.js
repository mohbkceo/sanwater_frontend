import {
  BarChart3, Boxes, Briefcase, ChartNoAxesCombined, ClipboardList, FileText, FolderTree, History, Home, Inbox, Lightbulb,
  Newspaper, Package, PanelsTopLeft, Settings, ShieldCheck, ShoppingBag, Store, Truck, Upload, UserRound, Users,
} from "lucide-react";
import { SANWATERGROUPROUTES as routes, commerceRoutes, isRouteWithin } from "@/configs/routes/routesConfig";
import { PERMISSIONS } from "@/configs/permissions";
import { analyticsDomainPermissions } from "@/components/dashboard/intelligence/routing";
import { commerce } from "@/services/ecommerce";

// Admin information architecture: sections, items, permissions and active rules.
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


let newOrders = { at: 0, value: null };
const listeners = new Set();
/** Refresh the shared Orders badge (also called after order changes). */
export function refreshNewOrderCount(force = false) {
  if (!force && Date.now() - newOrders.at < 30000) return;
  newOrders.at = Date.now();
  commerce("/orders/counts").then((data) => {
    newOrders = { at: Date.now(), value: data?.byStatus?.NEW || 0 };
    listeners.forEach((listener) => listener());
  }).catch(() => { newOrders.at = 0; });
}
export const subscribeNewOrders = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
export const newOrderCount = () => newOrders.value;
