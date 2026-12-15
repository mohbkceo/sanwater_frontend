import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Sidebar, { CommerceEntry } from '../src/components/dashboard/Sidebar';
import { SANWATERGROUPROUTES as routes, commerceRoutes } from '../src/configs/routes/routesConfig';

const auth = vi.hoisted(() => ({ permissions: [] }));
vi.mock('../src/hooks/usePermissions', () => ({
  usePermissions: () => ({
    can: required => !required || (Array.isArray(required) ? required : [required]).some(permission => auth.permissions.includes(permission)),
    loading: false,
  }),
}));
vi.mock('../src/services/ecommerce', () => ({ commerce: vi.fn(async () => ({ byStatus: { NEW: 4 } })) }));
vi.mock('../src/lib/i18n', () => ({ useTranslation: () => ({ lang: 'en', t: key => key }) }));
afterEach(() => { cleanup(); auth.permissions = []; localStorage.clear(); });

describe('administration navigation', () => {
  it('shows one navigation with only permitted sections and one B2B entry for either record permission', () => {
    auth.permissions = ['analytics.products.view', 'leads.view'];
    render(<MemoryRouter initialEntries={[routes.home.fullPath]}><Sidebar /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'ops.navHome' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'ops.navQuotations' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'admin.nav.leads' })).toBeNull();
    // Reporting lives under its section; order and catalog pages stay hidden.
    expect(screen.getByRole('link', { name: 'ops.navAnalytics' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: /ops.navOrders/ })).toBeNull();
    expect(screen.queryByRole('link', { name: 'ops.navProducts' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'ops.navHr' })).toBeNull();
  });

  it('opens Orders for order staff, marks it current and shows the new-order count', async () => {
    auth.permissions = ['ecommerce.view'];
    render(<MemoryRouter initialEntries={[routes.ecommerce.fullPath]}><Routes>
      <Route path={routes.ecommerce.fullPath} element={<CommerceEntry />} />
      <Route path={commerceRoutes.orders} element={<Sidebar />} />
    </Routes></MemoryRouter>);
    const orders = await screen.findByRole('link', { name: /ops.navOrders/ });
    expect(orders.getAttribute('aria-current')).toBe('page');
    expect(await screen.findByText('4')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'ops.navAnalytics' })).toBeNull();
  });

  it('opens product analytics for reporting staff without granting catalog or order access', async () => {
    auth.permissions = ['analytics.products.view'];
    render(<MemoryRouter initialEntries={[routes.ecommerce.fullPath]}><Routes>
      <Route path={routes.ecommerce.fullPath} element={<CommerceEntry />} />
      <Route path={commerceRoutes.analytics} element={<Sidebar />} />
    </Routes></MemoryRouter>);
    expect((await screen.findByRole('link', { name: 'ops.navAnalytics' })).getAttribute('aria-current')).toBe('page');
    expect(screen.queryByRole('link', { name: /ops.navOrders/ })).toBeNull();
    expect(screen.queryByRole('link', { name: 'ops.navProducts' })).toBeNull();
  });

  it('expands Products into Inventory and Families only inside the catalog', () => {
    auth.permissions = ['products.view'];
    render(<MemoryRouter initialEntries={[commerceRoutes.inventory]}><Sidebar /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'ops.navInventory' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'ops.navProducts' }).getAttribute('aria-current')).toBeNull();
    expect(screen.getByRole('link', { name: 'ops.navFamilies' })).toBeTruthy();
    // Operations sub-pages stay hidden without their permissions.
    expect(screen.queryByRole('link', { name: 'ops.navDiscounts' })).toBeNull();
  });

  it('shows order workspaces under Orders according to permissions', () => {
    auth.permissions = ['ecommerce.view', 'ecommerce.confirm', 'ecommerce.ship'];
    render(<MemoryRouter initialEntries={[commerceRoutes.confirmation]}><Sidebar /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'ops.navConfirmation' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'ops.navLogistics' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'ops.navReturns' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'ops.navSettlements' })).toBeNull();
    expect(screen.getByRole('link', { name: 'ops.navActionCenter' })).toBeTruthy();
  });
});
