import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Copy, Phone, Plus, Users } from 'lucide-react';
import useDebouncedValue from '@/hooks/useDebouncedValue';
import { usePermissions } from '@/hooks/usePermissions';
import { commerceRoutes } from '@/configs/routes/routesConfig';
import { commerce } from '@/services/ecommerce';
import { useRemote, message, toLocalDateTime } from '@/components/ecommerce/shared';
import {
  Banner, Card, DescriptionList, EmptyState, Field, IndexTabs, Ltr, Page, Pagination, SearchField, SkeletonRows, StatTile, copyText, displayPhone, downloadCsv, useFormat, useOps,
} from '@/components/admin/ui';

const SEGMENTS = ['all', 'new', 'returning', 'highValue', 'inactive', 'unresolved', 'followUp'];
import { PaymentBadge, StatusBadge } from './OrdersList';

const PAGE_SIZE = 25;

export function Customers() {
  const { t } = useOps();
  const f = useFormat();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const input = params.get('search') || '';
  const search = useDebouncedValue(input.trim());
  const page = Math.max(1, Number(params.get('page')) || 1);
  const segment = SEGMENTS.includes(params.get('segment')) ? params.get('segment') : 'all';
  const query = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE), ...(search ? { search } : {}), ...(segment !== 'all' ? { segment } : {}) });
  const { data, error, loading, reload } = useRemote(`/customers?${query}`);
  const segments = useRemote('/customer-segments');
  const rows = data?.customers || [];
  const set = (changes) => setParams((current) => {
    const next = new URLSearchParams(current);
    for (const [key, value] of Object.entries(changes)) { if (value) next.set(key, value); else next.delete(key); }
    return next;
  }, { replace: 'search' in changes });

  return (
    <Page width="wide" title={t('navCustomers')}
      secondaryActions={<button type="button" className="sw-btn" disabled={!rows.length} onClick={() => downloadCsv(`sanwater-customers-${segment}.csv`, [[t('colCustomer'), t('colPhone'), t('wilaya'), t('colOrders'), t('colOrderValue'), t('colLastOrder')], ...rows.map((c) => [c.name, c.phone, c.delivery?.wilayaName || '', c.stats?.orderCount, c.stats?.orderValue, c.stats?.lastOrderAt || ''])])}>{t('export')}</button>}>
      <div className="sw-card">
        <IndexTabs label={t('customerSegments')} value={segment} onChange={(key) => set({ segment: key === 'all' ? '' : key, page: '' })}
          items={SEGMENTS.map((key) => ({ key, label: t(`seg_${key}`), count: key === 'all' ? undefined : segments.data?.[key] }))} />
        {segment !== 'all' && <p className="px-4 pt-3 text-[12.5px] text-[var(--sw-muted)]">{t(`segHint_${segment}`, { amount: f.money(segments.data?.thresholds?.highValueCustomer), days: segments.data?.thresholds?.inactiveCustomerDays })}</p>}
        <div className="sw-toolbar"><SearchField value={input} onChange={(value) => set({ search: value, page: '' })} placeholder={t('searchCustomers')} /></div>
        {error && <div className="p-3"><Banner tone="critical" title={error} action={<button type="button" className="sw-btn sw-btn-sm" onClick={reload}>{t('retry')}</button>} /></div>}
        <div className="sw-table-scroll">
          <table className="sw-table sw-table-stack" aria-busy={loading}>
            <thead><tr>
              <th>{t('colCustomer')}</th><th>{t('colPhone')}</th><th>{t('wilaya')}</th>
              <th className="sw-col-num">{t('colOrders')}</th><th className="sw-col-num">{t('colOrderValue')}</th><th>{t('colLastOrder')}</th>
            </tr></thead>
            <tbody>
              {loading && !rows.length ? <SkeletonRows rows={8} columns={6} /> : rows.map((c) => (
                <tr key={c._id} className="sw-row-link" onClick={(e) => { if (!e.target.closest('a,button')) navigate(`${commerceRoutes.customers}/${c._id}`); }}>
                  <td className="sw-primary-cell"><Link to={`${commerceRoutes.customers}/${c._id}`} className="hover:underline">{c.name}</Link>{c.nextFollowUpAt && <span className="sw-sub">{t('followUpAt', { when: f.date(c.nextFollowUpAt) })}</span>}</td>
                  <td data-label={t('colPhone')}><Ltr>{displayPhone(c.phone)}</Ltr></td>
                  <td data-label={t('wilaya')}>{c.delivery?.wilayaName || '—'}</td>
                  <td data-label={t('colOrders')} className="sw-col-num">{f.number(c.stats?.orderCount)}{(c.stats?.cancelled > 0 || c.stats?.returned > 0) && <span className="sw-sub">{[c.stats.cancelled > 0 && t('cancelledCount', { count: c.stats.cancelled }), c.stats.returned > 0 && t('returnedCount', { count: c.stats.returned })].filter(Boolean).join(' · ')}</span>}</td>
                  <td data-label={t('colOrderValue')} className="sw-col-num">{f.money(c.stats?.orderValue)}</td>
                  <td data-label={t('colLastOrder')}>{c.stats?.lastOrderAt ? f.date(c.stats.lastOrderAt, false) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && !error && rows.length === 0 && <EmptyState icon={Users} title={search ? t('noCustomersMatch') : t('noCustomers')} description={search ? t('noOrdersMatchHint') : t('noCustomersHint')} />}
        <Pagination page={page} pageSize={PAGE_SIZE} total={data?.count || 0} onChange={(next) => set({ page: next > 1 ? String(next) : '' })} />
      </div>
    </Page>
  );
}

export function CustomerDetail() {
  const { id } = useParams();
  const { t, raw } = useOps();
  const f = useFormat();
  const { can } = usePermissions();
  const [page, setPage] = useState(1);
  const { data, error, reload } = useRemote(`/customers/${id}?page=${page}&limit=10`);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');
  const customer = data?.customer;
  useEffect(() => {
    if (customer) setForm({ notes: customer.notes || '', secondaryPhone: customer.secondaryPhone || '', followUp: toLocalDateTime(customer.nextFollowUpAt) });
  }, [customer]);
  if (!data) return <Page title={t('customer')}>{error ? <Banner tone="critical" title={error} /> : <div className="sw-card h-48 animate-pulse" />}</Page>;
  const stats = data.stats || {};
  const dirty = form && (form.notes !== (customer.notes || '') || form.secondaryPhone !== (customer.secondaryPhone || '') || form.followUp !== toLocalDateTime(customer.nextFollowUpAt));

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setFailure('');
    try {
      await commerce(`/customers/${id}`, 'patch', {
        revision: customer.revision, notes: form.notes, secondaryPhone: form.secondaryPhone.trim(),
        nextFollowUpAt: form.followUp ? new Date(form.followUp).toISOString() : null,
      });
      toast.success(t('toastSaved'));
      reload();
    } catch (e) {
      setFailure(message(e));
      if (e.response?.status === 409) reload();
    } finally { setSaving(false); }
  }

  return (
    <Page width="wide" title={customer.name} subtitle={t('customerSince', { date: f.date(customer.createdAt, false) })}
      primaryAction={can('ecommerce.create') && <Link className="sw-btn sw-btn-primary" to={`${commerceRoutes.orders}/new?phone=${encodeURIComponent(customer.phone)}`}><Plus aria-hidden="true" />{t('createOrder')}</Link>}>
      <div className="sw-stats">
        <StatTile label={t('colOrders')} value={f.number(stats.orderCount)} />
        <StatTile label={t('colOrderValue')} value={f.money(stats.orderValue)} hint={t('excludesCancelled')} />
        <StatTile label={t('deliveredRevenue')} value={f.money(stats.realizedPurchases)} />
        <StatTile label={t('averageOrderValue')} value={stats.averageOrderValue != null ? f.money(stats.averageOrderValue) : '—'} hint={t('aovHint')} />
        <StatTile label={t('statusSplit')} value={`${f.number(stats.delivered)} / ${f.number(stats.cancelled)} / ${f.number(stats.returned || 0)}`} hint={t('deliveredCancelledReturned')} />
        <StatTile label={t('colLastOrder')} value={stats.lastOrderAt ? f.relative(stats.lastOrderAt) : '—'} />
      </div>
      {(stats.failedDeliveries > 0 || stats.returnedUndelivered > 0) && (
        <Banner tone="info" title={t('deliveryFacts')}>{[stats.failedDeliveries > 0 && t('factFailedDeliveries', { count: stats.failedDeliveries }), stats.returnedUndelivered > 0 && t('factReturnedUndelivered', { count: stats.returnedUndelivered })].filter(Boolean).join(' · ')}</Banner>
      )}
      <div className="sw-columns">
        <div>
          <Card title={t('orderHistory')} flush>
            <div className="sw-table-scroll">
              <table className="sw-table sw-table-stack">
                <thead><tr><th>{t('colOrder')}</th><th>{t('colDate')}</th><th>{t('colProducts')}</th><th className="sw-col-num">{t('colTotal')}</th><th>{t('colStatus')}</th><th>{t('colPayment')}</th></tr></thead>
                <tbody>
                  {data.orders.map((o) => (
                    <tr key={o._id}>
                      <td className="sw-primary-cell"><Link className="hover:underline" to={`${commerceRoutes.orders}/${o._id}`}><Ltr>{o.orderNumber}</Ltr></Link></td>
                      <td data-label={t('colDate')}>{f.date(o.createdAt)}</td>
                      <td data-label={t('colProducts')}><span className="sw-truncate">{o.items.map((i) => `${i.quantity} × ${i.name}`).join(', ')}</span></td>
                      <td data-label={t('colTotal')} className="sw-col-num">{f.money(o.financials?.total)}</td>
                      <td data-label={t('colStatus')}><StatusBadge status={o.commercialStatus} /></td>
                      <td data-label={t('colPayment')}><PaymentBadge order={o} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.orders.length === 0 && <EmptyState title={t('noOrdersHere')} />}
            <Pagination page={page} pageSize={10} total={data.count} onChange={setPage} />
          </Card>
        </div>
        <div>
          <Card title={t('contact')}>
            <div className="flex flex-wrap items-center gap-1">
              <a className="sw-link" href={`tel:${customer.phone}`}><Phone size={14} aria-hidden="true" /><Ltr>{displayPhone(customer.phone)}</Ltr></a>
              <button type="button" className="sw-icon-btn" aria-label={t('copyPhone')} onClick={() => copyText(displayPhone(customer.phone).replace(/\s/g, ''), t('copied'))}><Copy size={14} aria-hidden="true" /></button>
            </div>
            {customer.secondaryPhone && <p className="mt-1"><a className="sw-link" href={`tel:${customer.secondaryPhone}`}><Ltr>{displayPhone(customer.secondaryPhone)}</Ltr></a></p>}
            {customer.email && <p className="mt-1 break-all text-[var(--sw-muted)]">{customer.email}</p>}
          </Card>
          {(data.addresses?.length > 0 || customer.delivery) && (
            <Card title={t('deliveryAddresses')}>
              {data.addresses?.length > 0 ? (
                <ul className="grid gap-2">{data.addresses.map((a, i) => (
                  <li key={i} className="rounded-lg border border-[var(--sw-line)] p-2.5 text-[13px]">
                    <p className="font-semibold">{[a.wilayaName, a.communeName].filter(Boolean).join(' · ')}</p>
                    <p className="sw-sub">{a.deliveryType === 'stopDesk' ? `${raw('commerce.stopDesk')} · ${a.office?.name || ''}` : a.address}</p>
                    <p className="sw-sub">{t('usedTimes', { count: a.uses })} · {f.date(a.lastUsedAt, false)}</p>
                  </li>
                ))}</ul>
              ) : (
                <DescriptionList items={[
                  [t('wilaya'), [customer.delivery.wilayaCode, customer.delivery.wilayaName].filter(Boolean).join(' · ')],
                  [t('commune'), customer.delivery.communeName || customer.delivery.communeCode],
                  [t('deliveryMethod'), customer.delivery.deliveryType && raw(`commerce.${customer.delivery.deliveryType}`)],
                  [t('address'), customer.delivery.address || customer.delivery.office?.name],
                ]} />
              )}
            </Card>
          )}
          {form && (
            <Card title={t('notesAndFollowUp')}>
              <form className="grid gap-3" onSubmit={save}>
                <Field label={t('internalNote')}><textarea value={form.notes} maxLength={3000} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
                <Field label={t('secondaryPhone')}><input type="tel" dir="ltr" value={form.secondaryPhone} onChange={(e) => setForm({ ...form, secondaryPhone: e.target.value })} /></Field>
                <Field label={t('followUpDate')}><input type="datetime-local" value={form.followUp} onChange={(e) => setForm({ ...form, followUp: e.target.value })} /></Field>
                {failure && <Banner tone="critical" title={failure} />}
                <div className="flex justify-end gap-2">
                  {dirty && <button type="button" className="sw-btn" onClick={() => setForm({ notes: customer.notes || '', secondaryPhone: customer.secondaryPhone || '', followUp: toLocalDateTime(customer.nextFollowUpAt) })}>{t('discard')}</button>}
                  <button type="submit" className="sw-btn sw-btn-primary" disabled={!dirty || saving}>{saving ? t('working') : t('save')}</button>
                </div>
              </form>
            </Card>
          )}
        </div>
      </div>
    </Page>
  );
}
