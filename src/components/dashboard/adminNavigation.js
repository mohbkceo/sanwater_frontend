import { SANWATERGROUPROUTES as r, commerceRoutes as c, isCommerceWorkspace, isRouteWithin } from '@/configs/routes/routesConfig';

const item = (key, to) => ({ key, to });
const home = item('admin.shell.dashboard', r.home.fullPath);
const shop = item('commerce.ecommerce', r.ecommerce.fullPath);
const settings = item('admin.settings.title', r.settings.fullPath);
const content = item('admin.content.title', r.content.fullPath);
const products = item('admin.products.products', c.products);
const news = item('admin.content.news', r.content.children.news.fullPath);

// Explicit hierarchy also covers workflows whose URL is not nested under its parent.
export function adminRoute(pathname) {
  const path = pathname.replace(/\/$/, '');
  const exact = {
    [r.home.fullPath]: [home],
    [r.analytics.fullPath]: [home],
    [r.attention.fullPath]: [home, item('design.attention', r.attention.fullPath)],
    [r.explore.fullPath]: [home, item('design.explorer', r.explore.fullPath)],
    [r.submissions.list.fullPath]: [home, item('admin.nav.submissions', r.submissions.list.fullPath)],
    [r.content.fullPath]: [content],
    [news.to]: [content, news],
    [r.content.children.sales.fullPath]: [content, item('admin.content.sales', r.content.children.sales.fullPath)],
    [r.settings.fullPath]: [settings],
    [r.profile.fullPath]: [settings, item('admin.nav.profile', r.profile.fullPath)],
    [r.settings.children.manage_users.fullPath]: [settings, item('admin.settings.managing_admins', r.settings.children.manage_users.fullPath)],
    [r.auth.register.fullPath]: [settings, item('admin.settings.managing_admins', r.settings.children.manage_users.fullPath), item('admin.settings.add_users', path)],
    [r.logs.list.fullPath]: [settings, item('admin.nav.activity_logs', path)],
    [r.quotations.fullPath]: [item('admin.b2b.title', path)],
    [r.hiring.list.fullPath]: [item('admin.nav.hiring', path)],
    [r.applications.fullPath]: [item('admin.nav.hiring', r.hiring.list.fullPath), item('design.applications', path)],
    [r.products.list.fullPath]: [shop, products],
    [r.products.create.fullPath]: [shop, products, item('admin.products.add_product', path)],
    [r.products.edit.fullPath]: [shop, products, item('admin.products.edit_product', path)],
    [c.families]: [shop, item('admin.nav.families', path)],
    [c.shipping]: [shop, item('commerce.shipping', path)],
    [c.orders]: [shop, item('commerce.orders', path)],
    [c.customers]: [shop, item('commerce.customers', path)],
    [c.analytics]: [shop, item('commerce.analytics', path)],
    [c.imports]: [shop, item('commerce.imports', path)],
    [c.settings]: [shop, item('commerce.settings', path)],
  };
  let trail = exact[path];
  if (!trail && isRouteWithin(path, news.to)) trail = [content, news, item(path.endsWith('/create') ? 'design.createArticle' : 'design.editArticle', path)];
  if (!trail && isRouteWithin(path, r.analytics.fullPath)) trail = [home, item(`design.domain_${path.split('/').at(-1)}`, path)];
  if (!trail && isRouteWithin(path, r.subjects.fullPath)) {
    const type = path.slice(r.subjects.fullPath.length + 1).split('/')[0];
    const domain = { product: 'products', product_family: 'products', lead: 'sales', quotation: 'sales', hiring_position: 'hiring', application: 'hiring', article: 'content', campaign: 'marketing' }[type];
    trail = domain ? [home, item(`design.domain_${domain}`, `${r.analytics.fullPath}/${domain}`), item('design.recordDetails', path)]
      : [home, item('design.recordDetails', path)];
  }
  if (!trail && isRouteWithin(path, c.orders)) trail = [shop, item('commerce.orders', c.orders), item(path.endsWith('/new') ? 'design.newOrder' : path.endsWith('/edit') ? 'design.editOrder' : 'design.orderDetails', path)];
  if (!trail && isRouteWithin(path, c.customers)) trail = [shop, item('commerce.customers', c.customers), item('design.customerDetails', path)];
  trail ||= [isCommerceWorkspace(path) ? shop : home];
  // Workspace roots are landmarks, not hierarchical return destinations.
  const deep = trail.length > (isCommerceWorkspace(path) ? 2 : 1);
  return { trail, deep, title: trail.at(-1).key, parent: deep ? trail.at(-2) : null };
}

export function navigationMovement(previous, next) {
  if (previous === next) return 'none';
  if (previous === r.explore.fullPath && isRouteWithin(next, r.subjects.fullPath)) return 'deeper';
  if (next === r.explore.fullPath && isRouteWithin(previous, r.subjects.fullPath)) return 'back';
  const before = adminRoute(previous).trail;
  const after = adminRoute(next).trail;
  if (after.slice(0, -1).some(({ to }) => to.split('?')[0] === previous)) return 'deeper';
  if (before.slice(0, -1).some(({ to }) => to.split('?')[0] === next)) return 'back';
  return 'sibling';
}

export function safeParent(location) {
  const explorer = explorerReturn(location);
  if (explorer) return explorer;
  const parent = adminRoute(location.pathname).parent;
  if (!parent) return r.home.fullPath;
  const url = new URL(parent.to, 'https://admin.local');
  if (parent.to.split('?')[0] === r.products.list.fullPath) {
    const filters = new URLSearchParams(location.search);
    filters.delete('serialNumber');
    url.search = filters.toString();
  } else if (parent.to === r.content.children.news.fullPath) {
    const filters = new URLSearchParams(location.search);
    filters.delete('schedule');
    url.search = filters.toString();
  } else if (isRouteWithin(parent.to, r.analytics.fullPath) || parent.to === r.home.fullPath) {
    const current = new URLSearchParams(location.search);
    for (const name of ['from', 'to']) if (current.has(name)) url.searchParams.set(name, current.get(name));
  }
  return url.pathname + url.search;
}

export function explorerReturn(location) {
  if (!isRouteWithin(location.pathname, r.subjects.fullPath)) return null;
  const target = new URLSearchParams(location.search).get('returnTo');
  if (!target || target.length > 2000 || !target.startsWith('/')) return null;
  try {
    const url = new URL(target, 'https://admin.local');
    return url.origin === 'https://admin.local' && url.pathname === r.explore.fullPath ? url.pathname + url.search : null;
  } catch { return null; }
}
