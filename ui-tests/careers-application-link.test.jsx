import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { I18nProvider } from '@/lib/i18n';
import HiringPage from '@/routes/HiringPage';
import JobApplicationPage from '@/routes/JobApplicationPage';
import HiringManagement from '@/routes/sanwatergroup/dashboard/pages/HiringManagement';
import { normalizeApplicationUrl, getApplyTarget } from '@/lib/applicationUrl';
import { contentAPI } from '@/services/baseAPIs';
import { trackCustomEvent } from '@/services/analytics/analytics';

vi.mock('@/layouts/MainLayout', () => ({ default: ({ children }) => <>{children}</> }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ can: () => true }) }));
vi.mock('@/services/baseAPIs', () => ({ contentAPI: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('@/services/analytics/analytics', () => ({ trackCustomEvent: vi.fn() }));

const external = { _id: 'job-ext', title: 'Sales adviser', location: 'Oran', type: 'Full-time', description: 'Sell water systems', status: 'published', applicationUrl: 'https://jobs.example.com/apply/sales' };
const internal = { _id: 'job-int', title: 'Installer', location: 'Alger', type: 'Full-time', description: 'Install water systems', status: 'published' };
const unsafe = { _id: 'job-bad', title: 'Driver', location: 'Blida', type: 'Contract', description: 'Deliver products', status: 'published', applicationUrl: 'javascript:alert(1)' };

const mount = (element, path = '/', route = '*') => render(<I18nProvider><MemoryRouter initialEntries={[path]}><Routes><Route path={route} element={element} /></Routes></MemoryRouter></I18nProvider>);
const articleFor = title => screen.getByRole('heading', { name: title }).closest('article');

beforeEach(() => { localStorage.setItem('lang', 'en'); vi.clearAllMocks(); });
afterEach(() => { cleanup(); localStorage.clear(); });

describe('application URL rules (client mirror of the server)', () => {
  it('normalizes safe links, rejects unsafe ones and falls back to the built-in form', () => {
    expect(normalizeApplicationUrl('jobs.example.com/apply')).toBe('https://jobs.example.com/apply');
    expect(normalizeApplicationUrl('')).toBe('');
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', '//evil.example.com', 'https://u:p@example.com', 'http://localhost/x', 'http://10.0.0.1/']) expect(normalizeApplicationUrl(bad)).toBe(null);
    expect(getApplyTarget(external)).toEqual({ href: 'https://jobs.example.com/apply/sales', external: true });
    expect(getApplyTarget(internal)).toEqual({ href: '/hiring/job-int/apply', external: false });
    expect(getApplyTarget(unsafe)).toEqual({ href: '/hiring/job-bad/apply', external: false });
  });
});

describe('public careers page', () => {
  it('sends "Apply Now" to the configured link in a new tab, and keeps the built-in form otherwise', async () => {
    contentAPI.get.mockResolvedValue({ data: { data: [external, internal, unsafe] } });
    mount(<HiringPage />);
    await screen.findByRole('heading', { name: 'Sales adviser' });

    const externalApply = within(articleFor('Sales adviser')).getByRole('link', { name: /Apply Now/ });
    expect(externalApply.getAttribute('href')).toBe('https://jobs.example.com/apply/sales');
    expect(externalApply.getAttribute('target')).toBe('_blank');
    expect(externalApply.getAttribute('rel')).toBe('noopener noreferrer');
    expect(externalApply.textContent).toContain('(opens in a new tab)');

    const internalApply = within(articleFor('Installer')).getByRole('link', { name: /Apply Now/ });
    expect(internalApply.getAttribute('href')).toBe('/hiring/job-int/apply');
    expect(internalApply.getAttribute('target')).toBe(null);

    const unsafeApply = within(articleFor('Driver')).getByRole('link', { name: /Apply Now/ });
    expect(unsafeApply.getAttribute('href')).toBe('/hiring/job-bad/apply');

    fireEvent.click(externalApply);
    expect(trackCustomEvent).toHaveBeenCalledWith('job_apply_clicked', { hiring_id: 'job-ext' });
  });
});

describe('job detail page', () => {
  it('replaces the built-in form with an "Apply for this position" link when a URL is configured', async () => {
    contentAPI.get.mockResolvedValue({ data: { data: external } });
    mount(<JobApplicationPage />, '/hiring/job-ext/apply', '/hiring/:id/apply');
    await screen.findByRole('heading', { name: 'Sales adviser' });
    const apply = screen.getByRole('link', { name: /Apply for this position/ });
    expect(apply.getAttribute('href')).toBe('https://jobs.example.com/apply/sales');
    expect(apply.getAttribute('target')).toBe('_blank');
    expect(apply.getAttribute('rel')).toBe('noopener noreferrer');
    expect(screen.getByText(/handled on jobs\.example\.com/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Submit application' })).toBe(null);
  });

  it('keeps the built-in form for postings without a URL', async () => {
    contentAPI.get.mockResolvedValue({ data: { data: internal } });
    mount(<JobApplicationPage />, '/hiring/job-int/apply', '/hiring/:id/apply');
    await screen.findByRole('heading', { name: 'Installer' });
    expect(screen.getByRole('button', { name: 'Submit application' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Apply for this position/ })).toBe(null);
  });
});

describe('admin hiring management', () => {
  const fillRequired = () => {
    fireEvent.change(screen.getByPlaceholderText('Frontend Developer'), { target: { value: 'Technician' } });
    fireEvent.change(screen.getByPlaceholderText('Remote / Algiers / Hybrid'), { target: { value: 'Alger' } });
    fireEvent.change(screen.getByPlaceholderText('Full-time / Part-time / Contract'), { target: { value: 'Full-time' } });
    fireEvent.change(screen.getByPlaceholderText(/Write a clear description/), { target: { value: 'Maintain systems' } });
  };

  it('validates the link before saving and sends the normalized URL', async () => {
    contentAPI.get.mockResolvedValue({ data: { data: [] } });
    contentAPI.post.mockResolvedValue({ data: { success: true } });
    mount(<HiringManagement />);
    fireEvent.click(await screen.findByRole('button', { name: /New job post/ }));
    fillRequired();
    const field = screen.getByLabelText('Application link');
    const form = within(field.closest('form'));
    fireEvent.change(field, { target: { value: 'javascript:alert(1)' } });
    fireEvent.click(form.getByRole('button', { name: 'Create job post' }));
    expect(form.getByRole('alert').textContent).toContain('Enter a valid link starting with https://');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(contentAPI.post).not.toHaveBeenCalled();

    fireEvent.change(field, { target: { value: 'jobs.example.com/apply' } });
    expect(form.getByRole('link', { name: /Test link/ }).getAttribute('href')).toBe('https://jobs.example.com/apply');
    fireEvent.click(form.getByRole('button', { name: 'Create job post' }));
    await waitFor(() => expect(contentAPI.post).toHaveBeenCalledTimes(1));
    expect(contentAPI.post.mock.calls[0][0]).toBe('/hiring');
    expect(contentAPI.post.mock.calls[0][1].applicationUrl).toBe('https://jobs.example.com/apply');
  });

  it('shows configured links, lets admins edit and remove them', async () => {
    contentAPI.get.mockResolvedValue({ data: { data: [external, internal] } });
    contentAPI.put.mockResolvedValue({ data: { success: true } });
    mount(<HiringManagement />);
    await screen.findByText('Applies via jobs.example.com');
    expect(screen.getAllByText(/Applies via/).length).toBe(1);

    const card = screen.getByRole('heading', { name: 'Sales adviser' }).closest('article');
    fireEvent.click(within(card).getByRole('button', { name: 'Edit' }));
    const field = screen.getByLabelText('Application link');
    expect(field.value).toBe('https://jobs.example.com/apply/sales');
    fireEvent.change(field, { target: { value: 'https://careers.example.org/42' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(contentAPI.put).toHaveBeenCalledTimes(1));
    expect(contentAPI.put.mock.calls[0][0]).toBe('/hiring/job-ext');
    expect(contentAPI.put.mock.calls[0][1].applicationUrl).toBe('https://careers.example.org/42');

    fireEvent.click(within(card).getByRole('button', { name: 'Edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove link' }));
    expect(screen.getByLabelText('Application link').value).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(contentAPI.put).toHaveBeenCalledTimes(2));
    expect(contentAPI.put.mock.calls[1][1].applicationUrl).toBe('');
  });
});
