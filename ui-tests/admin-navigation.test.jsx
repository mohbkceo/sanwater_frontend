import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';
import DashboardLayout from '@/layouts/DashboardLayout';
import { adminRoute, navigationMovement, safeParent } from '@/components/dashboard/adminNavigation';
import { SANWATERGROUPROUTES as r } from '@/configs/routes/routesConfig';
import { I18nProvider } from '@/lib/i18n';
import Content from '@/routes/sanwatergroup/dashboard/pages/Content';
import Settings from '@/routes/sanwatergroup/dashboard/pages/Settings';
import { MetricCard } from '@/components/dashboard/intelligence/ui';
import { ADMIN_LEAVE_EVENT } from '@/hooks/useAdminNavigationGuard';
import NewsManagementPage from '@/routes/sanwatergroup/dashboard/pages/News/NewsManagementPage';
import { getAdminNewsArticles } from '@/services/newsServices';

const config = vi.hoisted(() => ({ reduced: false, permissions: [], resize: null }));
vi.mock('framer-motion', () => ({ useReducedMotion: () => config.reduced }));
vi.mock('@/services/newsServices', () => ({ getAdminNewsArticles: vi.fn(), bulkUpdateNews: vi.fn(), deleteNewsArticle: vi.fn(), updateNewsArticle: vi.fn() }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ can: required => !required || (Array.isArray(required) ? required : [required]).some(p => config.permissions.includes(p)) }) }));
vi.mock('@/components', () => ({
  Topbar: ({ title }) => <header data-testid="topbar">{title}</header>,
  Sidebar: () => <nav aria-label="test-sidebar"><Link to="/sanwater/admins/secure/products?search=filter&family=water&page=2">Catalog</Link><Link to="/sanwater/admins/secure/settings">Settings</Link></nav>,
}));

beforeEach(() => {
  localStorage.setItem('lang', 'en');
  config.reduced = false;
  config.permissions = [];
  HTMLElement.prototype.animate = vi.fn(() => ({ cancel: vi.fn() }));
  vi.stubGlobal('ResizeObserver', class { constructor(cb) { config.resize = cb; } observe() {} disconnect() {} });
});
afterEach(() => { cleanup(); localStorage.clear(); sessionStorage.clear(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

function Catalog() {
  const [params, setParams] = useSearchParams();
  const edit = new URLSearchParams(params);
  edit.set('serialNumber', 'water-1');
  return <><h1>Catalog records</h1><input aria-label="Find product" value={params.get('search') || ''} onChange={event => setParams({ search: event.target.value }, { replace: true })} /><Link to={`${r.products.edit.fullPath}?${edit}`}>Water filter</Link></>;
}
function CurrentPath() { const location = useLocation(); return <p data-testid="path">{location.pathname}{location.search}</p>; }
function mount(path, language = 'en') {
  localStorage.setItem('lang', language);
  return render(<I18nProvider><MemoryRouter initialEntries={[path]}><Routes><Route path={r.home.fullPath} element={<DashboardLayout />}>
    <Route path="products" element={<Catalog />} />
    <Route path="products/edit" element={<h1>Edit record</h1>} />
    <Route path="settings" element={<><h1>Team settings</h1><Link to={r.settings.children.manage_users.fullPath}>Team access</Link></>} />
    <Route path="settings/manage_users" element={<h1>Team members</h1>} />
    <Route path="content" element={<><h1>Publishing</h1><Link to={r.content.children.news.fullPath}>Articles</Link></>} />
    <Route path="content/edit-news" element={<h1>All articles</h1>} />
  </Route></Routes><CurrentPath /></MemoryRouter></I18nProvider>);
}

describe('spatial navigation', () => {
  it('recognizes workflow hierarchy without treating sibling catalog pages as children', () => {
    expect(navigationMovement(r.products.list.fullPath, r.products.edit.fullPath)).toBe('deeper');
    expect(navigationMovement(r.products.edit.fullPath, r.products.list.fullPath)).toBe('back');
    expect(navigationMovement(r.products.list.fullPath, r.products.families.control.fullPath)).toBe('sibling');
    expect(navigationMovement(r.content.fullPath, r.settings.fullPath)).toBe('sibling');
    expect(adminRoute(r.profile.fullPath).parent.to).toBe(r.settings.fullPath);
    expect(safeParent({ pathname: `${r.subjects.fullPath}/product/abc`, search: '?from=2026-10-01&to=2026-10-30' })).toBe(`${r.analytics.fullPath}/products?from=2026-10-01&to=2026-10-30`);
  });
  it('uses a safe parent with list filters on direct product links', () => {
    expect(safeParent({ pathname: r.products.edit.fullPath, search: '?serialNumber=x&search=water&family=taps&page=3' })).toBe(`${r.products.list.fullPath}?search=water&family=taps&page=3`);
    mount(`${r.products.edit.fullPath}?serialNumber=x&search=water&page=3`);
    fireEvent.click(screen.getByRole('button', { name: 'Back to Products' }));
    expect(screen.getByTestId('path').textContent).toBe(`${r.products.list.fullPath}?search=water&page=3`);
  });
  it('returns to the actual filtered list and restores scroll, focus, and stable shell', () => {
    const path = `${r.products.list.fullPath}?search=filter&family=water&page=2`;
    mount(path);
    const topbar = screen.getByTestId('topbar');
    const main = document.getElementById('admin-content');
    main.scrollTop = 360;
    fireEvent.scroll(main);
    fireEvent.click(screen.getByRole('link', { name: 'Water filter' }));
    expect(screen.getByRole('navigation', { name: 'Page hierarchy' })).toBeTruthy();
    expect(HTMLElement.prototype.animate.mock.calls.at(-1)[0][0].transform).toBe('translateX(14px)');
    fireEvent.click(screen.getByRole('button', { name: 'Back to Products' }));
    expect(screen.getByTestId('path').textContent).toBe(path);
    expect(screen.getByTestId('topbar')).toBe(topbar);
    expect(main.scrollTop).toBe(360);
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Water filter' }));
    expect(HTMLElement.prototype.animate.mock.calls.at(-1)[0][0].transform).toBe('translateX(-14px)');
  });
  it('keeps filter edits interactive without route animation or scroll reset', () => {
    mount(`${r.products.list.fullPath}?search=filter`);
    const main = document.getElementById('admin-content');
    main.scrollTop = 120;
    fireEvent.change(screen.getByLabelText('Find product'), { target: { value: 'tap' } });
    expect(main.scrollTop).toBe(120);
    expect(HTMLElement.prototype.animate).not.toHaveBeenCalled();
  });
  it.each([
    [r.settings.fullPath, 'Team access', 'Back to Settings'],
    [r.content.fullPath, 'Articles', 'Back to Content management'],
  ])('provides a contextual return journey for %s', (path, link, back) => {
    mount(path);
    fireEvent.click(screen.getByRole('link', { name: link }));
    fireEvent.click(screen.getByRole('button', { name: back }));
    expect(screen.getByTestId('path').textContent).toBe(path);
  });
  it('reverses hierarchical motion for Arabic', () => {
    mount(r.products.list.fullPath, 'ar');
    fireEvent.click(screen.getByRole('link', { name: 'Water filter' }));
    expect(document.documentElement.dir).toBe('rtl');
    expect(HTMLElement.prototype.animate.mock.calls.at(-1)[0][0].transform).toBe('translateX(-14px)');
  });
  it('preserves navigation and focus with reduced motion', () => {
    config.reduced = true;
    mount(r.content.fullPath);
    fireEvent.click(screen.getByRole('link', { name: 'Articles' }));
    expect(HTMLElement.prototype.animate).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'All articles' }));
  });
  it('lets an unsaved form cancel contextual Back and sidebar navigation', () => {
    mount(r.products.edit.fullPath);
    const block = event => event.preventDefault();
    window.addEventListener(ADMIN_LEAVE_EVENT, block);
    fireEvent.click(screen.getByRole('button', { name: 'Back to Products' }));
    expect(screen.getByTestId('path').textContent).toBe(r.products.edit.fullPath);
    fireEvent.click(screen.getByRole('link', { name: 'Settings', exact: true }));
    expect(screen.getByTestId('path').textContent).toBe(r.products.edit.fullPath);
    window.removeEventListener(ADMIN_LEAVE_EVENT, block);
  });
});

describe('permission-aware redesigned pages', () => {
  it('shows only news reading actions to a content reader', () => {
    config.permissions = ['content.view'];
    render(<I18nProvider><MemoryRouter><Content /></MemoryRouter></I18nProvider>);
    expect(screen.getByRole('link', { name: 'Manage articles' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Create article' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Manage sales content' })).toBeNull();
  });
  it('omits empty administration and commerce groups for an account-only user', () => {
    render(<I18nProvider><MemoryRouter><Settings /></MemoryRouter></I18nProvider>);
    expect(screen.getByRole('heading', { name: 'Your account' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Administration', exact: true })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'E-commerce' })).toBeNull();
  });
  it('renders a numeric zero once and does not invent comparison data', () => {
    const result = render(<I18nProvider><MetricCard name="awaitingReview" metric={0} context="Current state" /></I18nProvider>);
    expect(screen.getAllByText('0')).toHaveLength(1);
    expect(result.container.textContent).not.toContain('vs previous period');
  });
  it('preserves news filters in editor links, debounces search, and avoids repeat requests on rerender', async () => {
    config.permissions = ['content.view', 'content.manage'];
    getAdminNewsArticles.mockResolvedValue({ data: { news: [{ _id: 'article-1', title: 'Water care guide', status: 'published', slug: 'water-care' }], totalPages: 4, totalItems: 45 } });
    const base = r.content.children.news.fullPath;
    render(<I18nProvider><MemoryRouter initialEntries={[`${base}?search=water&status=published&page=3`]}><Routes><Route path={base} element={<NewsManagementPage />} /><Route path={`${base}/edit/:id`} element={<h1>Editor</h1>} /></Routes><CurrentPath /></MemoryRouter></I18nProvider>);
    await screen.findByText('Water care guide');
    expect(getAdminNewsArticles).toHaveBeenCalledTimes(1);
    expect(getAdminNewsArticles.mock.calls[0][0]).toMatchObject({ page: 3, search: 'water', status: 'published' });
    expect(screen.getByRole('link', { name: 'Edit: Water care guide' }).getAttribute('href')).toBe(`${base}/edit/article-1?search=water&status=published&page=3`);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search' }), { target: { value: 'tap' } });
    await waitFor(() => expect(getAdminNewsArticles.mock.calls.at(-1)[0].search).toBe('tap'));
    expect(getAdminNewsArticles.mock.calls.at(-1)[0].page).toBe(1);
    fireEvent.click(screen.getByRole('link', { name: 'Edit: Water care guide' }));
    expect(safeParent({ pathname: `${base}/edit/article-1`, search: '?search=tap&status=published' })).toBe(`${base}?search=tap&status=published`);
  });
});
