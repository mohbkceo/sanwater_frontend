import {
  BarChart3, Boxes, Briefcase, ChartNoAxesCombined, ClipboardList, FileText, FolderTree, History, Home, Inbox, Lightbulb, ListChecks,
  Megaphone, Newspaper, Package, PanelsTopLeft, PercentCircle, PhoneCall, RotateCcw, Settings, ShieldCheck, ShoppingBag,
  ShoppingCart, Store, Truck, UserRound, Users, Wallet, FilePen, Map,
} from "lucide-react";
import { SANWATERGROUPROUTES as routes, commerceRoutes, isRouteWithin } from "@/configs/routes/routesConfig";
import { PERMISSIONS } from "@/configs/permissions";
import { analyticsDomainPermissions } from "@/components/dashboard/intelligence/routing";
import { commerce } from "@/services/ecommerce";

// Admin information architecture, organised around daily operations rather
// than technical modules. Frequently used workspaces sit at the top level;
// their sub-pages appear when the parent is open (progressive disclosure).
const { ECOMMERCE, PRODUCTS, QUOTATIONS, LEADS, CONTENT, HIRING, SUBMISSIONS, USERS, LOGS, ANALYTICS } = PERMISSIONS;
const catalogPermissions = [PRODUCTS.VIEW, PRODUCTS.MANAGE];
const inventoryPermissions = [PRODUCTS.VIEW, PRODUCTS.MANAGE, ECOMMERCE.INVENTORY];
const insightPermissions = [...new Set(Object.values(analyticsDomainPermissions).flat())];
const productPaths = [routes.products.list.fullPath, routes.products.create.fullPath, routes.products.edit.fullPath];
const ordersBase = commerceRoutes.orders;
const within = (base) => (p) => isRouteWithin(p, base);

// [labelKey, to, permission, Icon, isActive?(path, search), children?]
export const navigationSections = [
  {
    key: "home", items: [
      ["ops.navHome", routes.home.fullPath, null, Home, (p) => p === routes.home.fullPath],
      ["ops.navActionCenter", commerceRoutes.actions, ECOMMERCE.VIEW, ListChecks],
    ],
  },
  {
    key: "store", items: [
      ["ops.navOrders", ordersBase, ECOMMERCE.VIEW, ShoppingBag, (p) => isRouteWithin(p, ordersBase) || p === commerceRoutes.imports, [
        ["ops.navConfirmation", commerceRoutes.confirmation, ECOMMERCE.CONFIRM, PhoneCall],
        ["ops.navLogistics", commerceRoutes.logistics, [ECOMMERCE.SHIP, ECOMMERCE.FULFILL], Truck, within(commerceRoutes.logistics)],
        ["ops.navReturns", commerceRoutes.returns, ECOMMERCE.VIEW, RotateCcw, within(commerceRoutes.returns)],
        ["ops.navSettlements", commerceRoutes.settlements, ECOMMERCE.FINANCE, Wallet, within(commerceRoutes.settlements)],
        ["ops.navDrafts", commerceRoutes.drafts, ECOMMERCE.CREATE, FilePen, within(commerceRoutes.drafts)],
        ["ops.navAbandoned", commerceRoutes.abandoned, ECOMMERCE.CUSTOMERS, ShoppingCart],
      ]],
      ["ops.navProducts", routes.products.list.fullPath, catalogPermissions, Package, (p) => productPaths.includes(p), [
        ["ops.navInventory", commerceRoutes.inventory, inventoryPermissions, Boxes],
        ["ops.navFamilies", commerceRoutes.families, catalogPermissions, FolderTree],
        ["ops.navDiscounts", commerceRoutes.discounts, [ECOMMERCE.DISCOUNTS, ECOMMERCE.VIEW, PRODUCTS.MANAGE], PercentCircle],
      ]],
      ["ops.navCustomers", commerceRoutes.customers, ECOMMERCE.CUSTOMERS, Users],
      ["ops.navMarketing", commerceRoutes.marketing, [ECOMMERCE.MARKETING, ECOMMERCE.REPORTS, ANALYTICS.MARKETING], Megaphone],
      ["ops.navAnalytics", commerceRoutes.analytics, [ECOMMERCE.REPORTS, ANALYTICS.PRODUCTS], BarChart3],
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
      ["ops.navWebsite", routes.content.fullPath, [CONTENT.VIEW,CONTENT.MANAGE], PanelsTopLeft, (p) => p === routes.content.fullPath || p === routes.content.children.sales.fullPath],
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
      ["ops.navStoreSettings", commerceRoutes.settings, ECOMMERCE.VIEW, Store],
      ["ops.navDeliveryRates", commerceRoutes.shipping, PRODUCTS.MANAGE, Map],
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
