import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Sidebar, { CommerceEntry } from '../src/components/dashboard/Sidebar';
import { SANWATERGROUPROUTES as routes } from '../src/configs/routes/routesConfig';

const auth = vi.hoisted(() => ({ permissions: [] }));
vi.mock('../src/hooks/usePermissions', () => ({
  usePermissions: () => ({
    can: required => (Array.isArray(required) ? required : [required]).some(permission => auth.permissions.includes(permission)),
    loading: false,
  }),
}));
vi.mock('../src/lib/i18n', () => ({ useTranslation: () => ({ lang: 'en', t: key => key }) }));
afterEach(() => { cleanup(); auth.permissions = []; });

describe('administration workspace navigation', () => {
  it('keeps reporting out of the main sidebar and shows one B2B entry for either record permission', () => {
    auth.permissions = ['analytics.products.view', 'leads.view'];
    render(<MemoryRouter initialEntries={[routes.home.fullPath]}><Sidebar /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'admin.shell.dashboard' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'admin.b2b.title' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'admin.nav.leads' })).toBeNull();
    expect(screen.getByRole('link', { name: 'commerce.ecommerce' })).toBeTruthy();
  });

  it('opens Orders for order staff without requesting the analytics route', async () => {
    auth.permissions = ['ecommerce.view'];
    render(<MemoryRouter initialEntries={[routes.ecommerce.fullPath]}><Routes>
      <Route path={routes.ecommerce.fullPath} element={<CommerceEntry />} />
      <Route path={routes.ecommerce.fullPath + '/orders'} element={<Sidebar returnPath={routes.settings.fullPath} />} />
    </Routes></MemoryRouter>);
    expect((await screen.findByRole('link', { name: 'commerce.orders' })).getAttribute('aria-current')).toBe('page');
    expect(screen.queryByRole('link', { name: 'commerce.analytics' })).toBeNull();
    expect(screen.getByRole('link', { name: 'admin.shell.back_to_administration' }).getAttribute('href')).toBe(routes.settings.fullPath);
  });

  it('opens product analytics for reporting staff without granting catalog or order access', async () => {
    auth.permissions = ['analytics.products.view'];
    render(<MemoryRouter initialEntries={[routes.ecommerce.fullPath]}><Routes>
      <Route path={routes.ecommerce.fullPath} element={<CommerceEntry />} />
      <Route path={routes.ecommerce.fullPath + '/analytics'} element={<Sidebar returnPath={routes.home.fullPath} />} />
    </Routes></MemoryRouter>);
    expect((await screen.findByRole('link', { name: 'commerce.analytics' })).getAttribute('aria-current')).toBe('page');
    expect(screen.queryByRole('link', { name: 'commerce.orders' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'admin.nav.products' })).toBeNull();
  });
});
