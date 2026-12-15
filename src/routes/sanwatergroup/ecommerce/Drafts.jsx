// Draft orders (prepared by staff, no stock reserved, not a sale) and
// abandoned checkouts (visitors who typed their phone but did not order).
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { FilePen, MessageCircle, Phone, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import useDebouncedValue from '@/hooks/useDebouncedValue';
import { usePermissions } from '@/hooks/usePermissions';
import { commerceRoutes } from '@/configs/routes/routesConfig';
import { commerce } from '@/services/ecommerce';
import { message, useRemote } from '@/components/ecommerce/shared';
import ActionMenu from '@/components/dashboard/ActionMenu';
import {
  Badge, Banner, EmptyState, IndexTabs, Ltr, Page, Pagination, SearchField, SkeletonRows, displayPhone, useFormat, useOps,
} from '@/components/admin/ui';

const PAGE_SIZE = 25;

export default function Drafts() {
  const { t } = useOps();
  const f = useFormat();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') === 'CONVERTED' ? 'CONVERTED' : 'OPEN';
  const input = params.get('search') || '';
  const search = useDebouncedValue(input.trim());
  const page = Math.max(1, Number(params.get('page')) || 1);
  const { data, error, loading, reload } = useRemote(`/drafts?${new URLSearchParams({ status, page: String(page), limit: String(PAGE_SIZE), ...(search ? { search } : {}) })}`);
  const rows = data?.drafts || [];
  const set = (changes) => setParams((cur) => { const next = new URLSearchParams(cur); for (const [k, v] of Object.entries(changes)) { if (v) next.set(k, v); else next.delete(k); } if (!('page' in changes)) next.delete('page'); return next; }, { replace: 'search' in changes });
  async function remove(draft) {
    try { await commerce(`/drafts/${draft._id}`, 'delete'); toast.success(t('draftDeleted')); reload(); } catch (e) { toast.error(message(e)); }
  }
  return (
    <Page width="wide" title={t('navDrafts')} subtitle={t('draftsSubtitle')}
      primaryAction={<Link className="sw-btn sw-btn-primary" to={`${commerceRoutes.orders}/new`}><Plus aria-hidden="true" />{t('createOrder')}</Link>}>
      <div className="sw-card">
        <IndexTabs label={t('navDrafts')} value={status} onChange={(key) => set({ status: key === 'OPEN' ? '' : key })} items={[{ key: 'OPEN', label: t('draftsOpen'), count: status === 'OPEN' ? data?.count : undefined }, { key: 'CONVERTED', label: t('draftsConverted') }]} />
        <div className="sw-toolbar"><SearchField value={input} onChange={(v) => set({ search: v })} placeholder={t('searchDrafts')} /></div>
        {error && <div className="p-3"><Banner tone="critical" title={error} /></div>}
        <div className="sw-table-scroll">
          <table className="sw-table sw-table-stack" aria-busy={loading}>
            <thead><tr><th>{t('draft')}</th><th>{t('colCustomer')}</th><th>{t('colProducts')}</th><th className="sw-col-num">{t('estimate')}</th><th>{t('updated')}</th><th className="sw-col-actions" /></tr></thead>
            <tbody>
              {loading && !rows.length ? <SkeletonRows rows={5} columns={6} /> : rows.map((d) => {
                const href = status === 'OPEN' ? `${commerceRoutes.drafts}/${d._id}` : `${commerceRoutes.orders}/${d.convertedOrderId}`;
                return (
                  <tr key={d._id} className="sw-row-link" onClick={(e) => { if (!e.target.closest('a,button')) navigate(href); }}>
                    <td className="sw-primary-cell"><Link to={href} className="hover:underline"><Ltr>{d.number}</Ltr></Link>{status === 'CONVERTED' && <span className="sw-sub">{t('convertedOn', { when: f.date(d.convertedAt) })}</span>}</td>
                    <td data-label={t('colCustomer')}>{d.customer?.name || <span className="sw-muted">—</span>}<span className="sw-sub">{d.customer?.phone ? <Ltr>{displayPhone(d.customer.phone)}</Ltr> : t('noPhoneYet')}</span></td>
                    <td data-label={t('colProducts')}>{d.items?.length ? t('linesCount', { count: d.items.length }) : <span className="sw-muted">{t('noProductsYet')}</span>}</td>
                    <td data-label={t('estimate')} className="sw-col-num">{d.estimate?.total != null ? f.money(d.estimate.total) : '—'}</td>
                    <td data-label={t('updated')}>{f.relative(d.updatedAt)}</td>
                    <td className="sw-col-actions">{status === 'OPEN' && (
                      <ActionMenu label={t('actions')}>
                        <Link to={href}><FilePen aria-hidden="true" />{t('resumeDraft')}</Link>
                        <button type="button" className="text-[var(--sw-critical)]" onClick={() => remove(d)}><Trash2 aria-hidden="true" />{t('deleteDraft')}</button>
                      </ActionMenu>
                    )}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!loading && !rows.length && <EmptyState icon={FilePen} title={t('noDrafts')} description={t('noDraftsHint')} />}
        <Pagination page={page} pageSize={PAGE_SIZE} total={data?.count || 0} onChange={(n) => set({ page: n > 1 ? String(n) : '' })} />
      </div>
    </Page>
  );
}

const ABANDONED_TABS = ['OPEN', 'CONTACTED', 'RECOVERED', 'DISMISSED'];
export function Abandoned() {
  const { t } = useOps();
  const f = useFormat();
  const { can } = usePermissions();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = ABANDONED_TABS.includes(params.get('status')) ? params.get('status') : 'OPEN';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const { data, error, loading, reload } = useRemote(`/abandoned-checkouts?status=${status}&page=${page}&limit=${PAGE_SIZE}`);
  const rows = data?.sessions || [];
  async function mark(row, next) {
    try { await commerce(`/abandoned-checkouts/${row._id}`, 'patch', { status: next }); toast.success(t('toastSaved')); reload(); } catch (e) { toast.error(message(e)); }
  }
  async function draft(row) {
    try { const d = await commerce(`/abandoned-checkouts/${row._id}/draft`, 'post', {}); navigate(`${commerceRoutes.drafts}/${d._id}`); } catch (e) { toast.error(message(e)); }
  }
  return (
    <Page width="wide" title={t('navAbandoned')} subtitle={t('abandonedSubtitle')}>
      <Banner tone="info" title={t('abandonedPrivacy')} />
      <div className="sw-card">
        <IndexTabs label={t('navAbandoned')} value={status} onChange={(key) => setParams(key === 'OPEN' ? {} : { status: key })} items={ABANDONED_TABS.map((key) => ({ key, label: t(`abandoned_${key}`), count: key === status ? data?.count : undefined }))} />
        {error && <div className="p-3"><Banner tone="critical" title={error} /></div>}
        <div className="sw-table-scroll">
          <table className="sw-table sw-table-stack" aria-busy={loading}>
            <thead><tr><th>{t('colCustomer')}</th><th>{t('colProducts')}</th><th className="sw-col-num">{t('estimate')}</th><th>{t('colDestination')}</th><th>{t('lastActivity')}</th><th className="sw-col-actions" /></tr></thead>
            <tbody>
              {loading && !rows.length ? <SkeletonRows rows={5} columns={6} /> : rows.map((r) => (
                <tr key={r._id}>
                  <td className="sw-primary-cell">{r.name || <span className="sw-muted">—</span>}<span className="sw-sub"><a className="sw-link" href={`tel:${r.phone}`}><Ltr>{displayPhone(r.phone)}</Ltr></a></span></td>
                  <td data-label={t('colProducts')}>{(r.items || []).map((i) => `${i.quantity} × ${i.name || t('product')}`).join(', ')}</td>
                  <td data-label={t('estimate')} className="sw-col-num">{r.estimate ? f.money(r.estimate) : '—'}</td>
                  <td data-label={t('colDestination')}>{r.delivery?.wilayaCode || '—'}</td>
                  <td data-label={t('lastActivity')}>{f.relative(r.lastActivityAt)}{r.status === 'RECOVERED' && <Badge tone="success">{t('abandoned_RECOVERED')}</Badge>}</td>
                  <td className="sw-col-actions">
                    {['OPEN', 'CONTACTED'].includes(r.status) && (
                      <ActionMenu label={t('actions')}>
                        <a href={`tel:${r.phone}`}><Phone aria-hidden="true" />{t('callCustomer')}</a>
                        <a href={`https://wa.me/${r.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer"><MessageCircle aria-hidden="true" />WhatsApp</a>
                        {can('ecommerce.create') && <button type="button" onClick={() => draft(r)}><FilePen aria-hidden="true" />{t('createDraftFromCheckout')}</button>}
                        {r.status === 'OPEN' && <button type="button" onClick={() => mark(r, 'CONTACTED')}>{t('markContacted')}</button>}
                        <button type="button" onClick={() => mark(r, 'DISMISSED')}>{t('dismissCheckout')}</button>
                      </ActionMenu>
                    )}
                    {r.status === 'RECOVERED' && r.recoveredOrderId && <Link className="sw-btn sw-btn-sm" to={`${commerceRoutes.orders}/${r.recoveredOrderId}`}>{t('viewOrder')}</Link>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && !rows.length && <EmptyState icon={ShoppingCart} title={t('noAbandoned')} description={t('noAbandonedHint')} />}
        <Pagination page={page} pageSize={PAGE_SIZE} total={data?.count || 0} onChange={(n) => setParams({ ...(status !== 'OPEN' ? { status } : {}), ...(n > 1 ? { page: String(n) } : {}) })} />
      </div>
    </Page>
  );
}
