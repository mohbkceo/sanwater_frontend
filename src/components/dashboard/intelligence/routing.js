import { PERMISSIONS } from "../../../configs/permissions.js";

const { ANALYTICS } = PERMISSIONS;
export const analyticsDomainPermissions = {
  marketing: ANALYTICS.MARKETING, sales: ANALYTICS.SALES, products: ANALYTICS.PRODUCTS,
  hiring: ANALYTICS.HIRING, content: ANALYTICS.CONTENT, operations: ANALYTICS.SALES,
};

const orders = {
  product_manager: ['admin.nav.overview', 'admin.nav.catalog', 'Intelligence', 'admin.nav.operations', 'Marketing', 'admin.nav.system'],
  marketing_manager: ['admin.nav.overview', 'Marketing', 'Intelligence', 'admin.nav.catalog', 'admin.nav.operations', 'admin.nav.system'],
  hiring_manager: ['admin.nav.overview', 'admin.nav.operations', 'Intelligence', 'admin.nav.catalog', 'Marketing', 'admin.nav.system'],
  sales_manager: ['admin.nav.overview', 'admin.nav.operations', 'Intelligence', 'Marketing', 'admin.nav.catalog', 'admin.nav.system'],
  content_manager: ['admin.nav.overview', 'admin.nav.system', 'Intelligence', 'Marketing', 'admin.nav.catalog', 'admin.nav.operations'],
};
export function orderSections(sections, persona) {
  // "commerce.ecommerce" is no longer a whole section to reposition — it's a
  // single nav item inside "admin.nav.overview" now that E-commerce is its
  // own workspace (see Sidebar.jsx). Only "commerce.b2b" (renamed from the
  // interim "commerce.crm" label) still needs persona-based placement.
  const commerceSections = ['commerce.b2b'];
  if (!orders[persona] && !sections.some(section => commerceSections.includes(section.label))) return sections;
  const base = orders[persona] || sections.map(s => s.label).filter(label => !commerceSections.includes(label));
  const anchor = persona === 'sales_manager' ? 'admin.nav.overview' : 'admin.nav.catalog';
  const position = Math.max(0, base.indexOf(anchor) + 1);
  const order = [...base.slice(0, position), ...commerceSections, ...base.slice(position)];
  const rank = label => order.includes(label) ? order.indexOf(label) : order.length;
  return [...sections].sort((a, b) => rank(a.label) - rank(b.label));
}
export function updateRangeParams(current, next) {
  const params = new URLSearchParams(current);
  for (const key of ['from', 'to']) next[key] ? params.set(key, next[key]) : params.delete(key);
  return params;
}
export function rangeForDays(days, now = new Date()) {
  const start = new Date(now);
  start.setUTCDate(start.getUTCDate() - days + 1);
  return { from: start.toISOString().slice(0, 10), to: now.toISOString().slice(0, 10) };
}
export function subjectRoute(base, type, id, search = '') {
  return `${base}/${encodeURIComponent(type)}/${encodeURIComponent(id)}${search}`;
}
