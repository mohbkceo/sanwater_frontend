import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AlertTriangle, Bookmark, BookmarkPlus, CheckCircle2, Columns3, Copy, Download, Eye, Flag, Hand, ListFilter, Phone, Plus, ShoppingBag, Truck, Upload, UserPlus, X } from 'lucide-react';
import { commerce } from '@/services/ecommerce';
import useDebouncedValue from '@/hooks/useDebouncedValue';
import { usePermissions } from '@/hooks/usePermissions';
import { commerceRoutes } from '@/configs/routes/routesConfig';
import { useRemote, message } from '@/components/ecommerce/shared';
import { getWilayas } from '@/services/shipping/shippingServices';
import ActionMenu from '@/components/dashboard/ActionMenu';
import { refreshNewOrderCount } from '@/components/dashboard/navigation';
import { ACQUISITION_CHANNELS, channelKey } from '@/lib/i18n_commerce';
import {
  Badge, Banner, ConfirmDialog, Dialog, EmptyState, Field, IndexTabs, Ltr, Page, Pagination, SearchField, SkeletonRows,
  copyText, displayPhone, downloadCsv, useFormat, useOps,
} from '@/components/admin/ui';
import {
  DIMENSIONS, OVERFLOW_TABS, PRIMARY_TABS, SOURCES, STATUS_TONE, VIEW_TEMPLATES, dimKey, isView, paymentStatus, rememberOrdersQuery, statusKey, tabFromParams, tabParams,
} from '@/components/admin/orderMeta';
import { DimensionBadge, HoldDialog, useAgencies } from '@/components/admin/opsUi';
import { bulkOrderAction, fetchOrdersForExport, orderAction } from '@/components/admin/orderApi';

const PAGE_SIZE = 25;
const COLUMNS_KEY = 'sanwater.orders.columns';
const OPTIONAL_COLUMNS = ['payment', 'confirmation', 'fulfillment', 'delivery', 'return', 'settlement', 'assigned', 'source', 'acquisition', 'deliveryType', 'tracking'];
// Dimension filters (independent states) come first, then order details.
const DIMENSION_FILTERS = [['confirmationStatus', 'confirmation'], ['fulfillmentStatus', 'fulfillment'], ['deliveryStatus', 'delivery'], ['paymentStatus', 'payment'], ['returnStatus', 'return'], ['settlementStatus', 'settlement']];
const ADVANCED = [...DIMENSION_FILTERS.map(([key]) => key), 'deliveryType', 'agency', 'wilaya', 'commune', 'product', 'source', 'channel', 'campaign', 'acquisitionSource', 'from', 'to', 'assignment', 'hold'];
const LEGACY_PAYMENT = { unpaid: 'UNPAID', partial: 'PARTIALLY_PAID', paid: 'PAID', pending: 'COD_PENDING', refunded: 'REFUNDED' };
const LIST_KEYS = ['page', 'commercialStatus', 'view', 'sort', 'limit'];

export function StatusBadge({ status }) {
  const { t } = useOps();
  return <Badge tone={STATUS_TONE[status] || 'neutral'}>{t(statusKey(status))}</Badge>;
}
export function PaymentBadge({ order }) {
  const { t } = useOps();
  const payment = paymentStatus(order);
  return <Badge tone={payment.tone} dot={false}>{t(dimKey('payment', payment.key))}</Badge>;
}

function readColumns() {
  try { const saved = JSON.parse(localStorage.getItem(COLUMNS_KEY)); if (Array.isArray(saved)) return saved; } catch { /* default */ }
  return ['payment', 'delivery', 'assigned'];
}

function acquisitionSummary(attribution, raw) {
  if (!attribution) return <span className="sw-muted">—</span>;
  const parts = [attribution.source, attribution.campaign].filter(Boolean);
  if (parts.length) return <Ltr>{parts.join(' · ')}</Ltr>;
  return attribution.channel ? raw(`commerce.${channelKey(attribution.channel)}`) : '—';
}

function productSummary(order) {
  const [first, ...rest] = order.items || [];
  if (!first) return '—';
  const options = Object.values(first.options || {}).join(' / ');
  return { first: `${first.quantity} × ${first.name}`, options, more: rest.length };
}

export default function OrdersList() {
  const { t, raw } = useOps();
  const f = useFormat();
  const { can } = usePermissions();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = tabFromParams(params);
  const page = Math.max(1, Number(params.get('page')) || 1);
  const searchInput = params.get('search') || '';
  const search = useDebouncedValue(searchInput.trim());
  const [filtersOpen, setFiltersOpen] = useState(() => ADVANCED.some((key) => params.has(key)));
  const [columns, setColumns] = useState(readColumns);
  const [selected, setSelected] = useState([]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [wilayas, setWilayas] = useState([]);
  const agencies = useAgencies();
  const savedViews = useRemote('/saved-views?scope=orders');

  const query = useMemo(() => {
    const next = new URLSearchParams(params);
    if (search) next.set('search', search); else next.delete('search');
    next.set('limit', String(PAGE_SIZE));
    return next;
  }, [params, search]);
  const countQuery = useMemo(() => {
    const next = new URLSearchParams(query);
    LIST_KEYS.forEach((key) => next.delete(key));
    return next.toString();
  }, [query]);
  const list = useRemote(`/orders?${query}`);
  const counts = useRemote(`/orders/counts${countQuery ? `?${countQuery}` : ''}`);
  const staff = useRemote('/staff');
  const staffName = useMemo(() => new Map((staff.data || []).map((u) => [String(u._id), u.fullName])), [staff.data]);
  const orders = list.data?.orders || [];
  const loading = list.loading || searchInput.trim() !== search;

  useEffect(() => {
    const remembered = new URLSearchParams(params);
    remembered.delete('page');
    rememberOrdersQuery(remembered.toString());
  }, [params]);
  useEffect(() => {
    if (!filtersOpen || wilayas.length) return;
    getWilayas().then(setWilayas).catch(() => {});
  }, [filtersOpen, wilayas.length]);

  function update(changes, { replace = false } = {}) {
    setSelected([]);
    setResult(null);
    setParams((current) => {
      const next = new URLSearchParams(current);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value); else next.delete(key);
      }
      if (!('page' in changes)) next.delete('page');
      return next;
    }, { replace });
  }
  function selectTab(key) {
    update({ commercialStatus: '', view: '', ...tabParams(key) });
  }
  function toggleColumn(key) {
    setColumns((current) => {
      const next = current.includes(key) ? current.filter((c) => c !== key) : [...current, key];
      try { localStorage.setItem(COLUMNS_KEY, JSON.stringify(next)); } catch { /* optional */ }
      return next;
    });
  }
  const reload = () => { list.reload(); counts.reload(); refreshNewOrderCount(true); };

  const tabCount = (key) => {
    const c = counts.data;
    if (!c) return null;
    if (key === 'all') return c.all;
    return isView(key) ? c[key] : c.byStatus?.[key] || 0;
  };
  const tabLabel = (key) => (key === 'all' ? t('tabAll') : isView(key) ? t(`view_${key}`) : t(statusKey(key)));
  // Saved views store the list query (filters, sort, tab).
  const currentQuery = (() => { const q = new URLSearchParams(params); q.delete('page'); return q.toString(); })();
  async function saveView(name, shared) {
    try {
      await commerce('/saved-views', 'post', { name, query: currentQuery, shared, scope: 'orders' });
      toast.success(t('viewSaved'));
      savedViews.reload();
      setDialog(null);
    } catch (error) { toast.error(message(error)); }
  }
  async function deleteView(view) {
    try { await commerce(`/saved-views/${view._id}`, 'delete'); savedViews.reload(); } catch (error) { toast.error(message(error)); }
  }
  function applyQuery(query) {
    setSelected([]);
    setResult(null);
    setParams(new URLSearchParams(query));
  }
  const tabs = PRIMARY_TABS.map((key) => ({ key, label: tabLabel(key), count: tabCount(key) }));
  const overflow = OVERFLOW_TABS
    .filter((key) => key !== 'mine' || can('ecommerce.view'))
    .map((key) => ({ key, label: tabLabel(key), count: tabCount(key) }));

  const chosen = orders.filter((o) => selected.includes(o._id));
  const allSelected = orders.length > 0 && orders.every((o) => selected.includes(o._id));
  const show = (key) => columns.includes(key);

  async function runBulk(body, label) {
    setBusy(true);
    setResult(null);
    try {
      const results = await bulkOrderAction(chosen, body);
      const byNumber = new Map(chosen.map((o) => [o._id, o.orderNumber]));
      const summary = { label, applied: [], skipped: [], failed: [] };
      for (const r of results) summary[r.status === 'applied' ? 'applied' : r.status === 'skipped' ? 'skipped' : 'failed'].push({ number: byNumber.get(r.id), error: r.error });
      setResult(summary);
      setSelected([]);
      setDialog(null);
      reload();
    } catch (error) {
      setResult({ label, error: message(error), applied: [], skipped: [], failed: [] });
    } finally {
      setBusy(false);
    }
  }
  async function quickConfirm(order) {
    try {
      await orderAction(order, { action: 'transition', target: 'CONFIRMED' });
      toast.success(t('toastConfirmed', { number: order.orderNumber }));
      reload();
    } catch (error) {
      toast.error(message(error));
      reload();
    }
  }
  async function assignToMe(order) {
    const me = localStorage.getItem('public_id');
    if (!me) return;
    try {
      await orderAction(order, { action: 'assign', assignment: me });
      toast.success(t('toastAssigned'));
      reload();
    } catch (error) { toast.error(message(error)); }
  }
  async function exportOrders() {
    setBusy(true);
    try {
      const rows = chosen.length ? chosen : await fetchOrdersForExport(countQuery ? `${countQuery}&${tabQuery()}` : tabQuery());
      const header = [t('colOrder'), t('colDate'), t('colCustomer'), t('colPhone'), t('colProducts'), raw('commerce.wilaya'), raw('commerce.commune'), t('colDeliveryType'), t('colTotal'), t('colStatus'), t('colPayment'), t('colTracking'), t('colSource')];
      downloadCsv(`sanwater-orders-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...rows.map((o) => [
        o.orderNumber, new Date(o.createdAt).toISOString(), o.customer?.name, o.customer?.phone,
        (o.items || []).map((i) => `${i.quantity} x ${i.name}${i.sku ? ` (${i.sku})` : ''}`).join(' | '),
        o.delivery?.wilayaName || o.delivery?.wilayaCode, o.delivery?.communeName || o.delivery?.communeCode,
        o.delivery?.deliveryType ? raw(`commerce.${o.delivery.deliveryType}`) : '', o.financials?.total, t(statusKey(o.commercialStatus)),
        t(dimKey('payment', paymentStatus(o).key)), o.shipment?.trackingNumber || '', raw(`commerce.${o.source}`),
      ])]);
      toast.success(t('toastExported', { count: rows.length }));
    } catch (error) { toast.error(message(error)); }
    finally { setBusy(false); }
  }
  function tabQuery() {
    return new URLSearchParams(tabParams(tab)).toString();
  }

  const chips = ADVANCED.filter((key) => params.get(key)).map((key) => {
    const value = params.get(key);
    const dimension = DIMENSION_FILTERS.find(([param]) => param === key)?.[1];
    const display = dimension ? value.split(',').map((v) => t(dimKey(dimension, LEGACY_PAYMENT[v] || v))).join(', ')
      : key === 'hold' ? t('yes')
      : key === 'deliveryType' ? raw(`commerce.${value}`)
        : key === 'source' ? raw(`commerce.${value}`)
          : key === 'channel' ? raw(`commerce.${channelKey(value)}`)
            : key === 'assignment' ? staffName.get(value) || '…'
              : key === 'wilaya' ? wilayas.find((w) => w.code === value)?.name || value
                : value;
    return { key, label: `${t(`filter_${key}`)}: ${display}` };
  });

  const bulkTargets = [
    ...(can('ecommerce.fulfill') ? ['PREPARING', 'READY_TO_SHIP'] : []),
  ];
  const bulkDelivery = can('ecommerce.ship') ? ['OUT_FOR_DELIVERY', 'DELIVERED', 'ATTEMPTED', 'RETURNED'] : [];

  return (
    <Page
      width="wide"
      title={t('ordersTitle')}
      secondaryActions={<>
        {can('ecommerce.import') && <Link className="sw-btn" to={commerceRoutes.imports}><Upload aria-hidden="true" />{t('import')}</Link>}
        <button type="button" className="sw-btn" onClick={exportOrders} disabled={busy}><Download aria-hidden="true" />{t('export')}</button>
      </>}
      primaryAction={can('ecommerce.create') && <Link className="sw-btn sw-btn-primary" to={`${commerceRoutes.orders}/new`}><Plus aria-hidden="true" />{t('createOrder')}</Link>}
    >
      {result && (
        <Banner tone={result.error || result.failed.length ? 'critical' : result.skipped.length ? 'warning' : 'success'} onDismiss={() => setResult(null)}
          title={result.error || t('bulkSummary', { action: result.label, applied: result.applied.length, skipped: result.skipped.length, failed: result.failed.length })}>
          {[...result.skipped, ...result.failed].length > 0 && (
            <ul className="mt-1 list-disc ps-5">
              {[...result.skipped, ...result.failed].slice(0, 8).map((row) => <li key={row.number}><Ltr>{row.number}</Ltr> — {row.error}</li>)}
            </ul>
          )}
        </Banner>
      )}
      <div className="sw-card">
        {((savedViews.data || []).length > 0) && (
          <div className="sw-saved-views" aria-label={t('savedViews')}>
            {(savedViews.data || []).map((view) => (
              <span key={view._id} className="sw-view-chip" aria-current={view.query === currentQuery}>
                <button type="button" onClick={() => applyQuery(view.query)} className="!inline-flex items-center gap-1 !text-inherit"><Bookmark size={12} aria-hidden="true" />{view.name}</button>
                {String(view.owner) === localStorage.getItem('public_id') && <button type="button" aria-label={t('deleteView', { name: view.name })} onClick={() => deleteView(view)}><X size={12} aria-hidden="true" /></button>}
              </span>
            ))}
          </div>
        )}
        <IndexTabs label={t('ordersTitle')} items={tabs} overflow={overflow} value={tab} onChange={selectTab} />
        <div className="sw-toolbar">
          <SearchField value={searchInput} onChange={(value) => update({ search: value }, { replace: true })} placeholder={t('searchOrdersPlaceholder')} />
          <button type="button" className="sw-btn" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((v) => !v)}>
            <ListFilter aria-hidden="true" />{t('filters')}{chips.length > 0 && <span className="sw-tab-count">{chips.length}</span>}
          </button>
          <label className="sr-only" htmlFor="orders-sort">{t('sort')}</label>
          <select id="orders-sort" className="sw-select w-auto" value={params.get('sort') || 'newest'} onChange={(e) => update({ sort: e.target.value === 'newest' ? '' : e.target.value })}>
            {['newest', 'oldest', 'totalDesc', 'totalAsc'].map((key) => <option key={key} value={key}>{t(`sort_${key}`)}</option>)}
          </select>
          <ActionMenu label={t('savedViews')} trigger={<><BookmarkPlus aria-hidden="true" /><span className="hidden md:inline">{t('views')}</span></>}>
            <button type="button" disabled={!currentQuery} onClick={() => setDialog('saveView')}><BookmarkPlus aria-hidden="true" />{t('saveCurrentView')}</button>
            <div className="sw-menu-sep" />
            {VIEW_TEMPLATES.map(([key, query]) => <button key={key} type="button" onClick={() => applyQuery(query)}>{t(key)}</button>)}
          </ActionMenu>
          <ActionMenu label={t('columns')} trigger={<><Columns3 aria-hidden="true" /><span className="hidden md:inline">{t('columns')}</span></>}>
            {OPTIONAL_COLUMNS.map((key) => (
              <button key={key} type="button" role="menuitemcheckbox" aria-checked={show(key)} onClick={() => toggleColumn(key)}>
                <input type="checkbox" readOnly checked={show(key)} tabIndex={-1} aria-hidden="true" />{t(`col_${key}`)}
              </button>
            ))}
          </ActionMenu>
        </div>
        {filtersOpen && (
          <div className="sw-filter-panel">
            {DIMENSION_FILTERS.map(([param, dimension]) => (
              <Field key={param} label={t(`filter_${param}`)}>
                <select value={LEGACY_PAYMENT[params.get(param)] || params.get(param) || ''} onChange={(e) => update({ [param]: e.target.value })}>
                  <option value="">{t('any')}</option>
                  {DIMENSIONS[dimension].filter((v) => !['NONE', 'NOT_APPLICABLE'].includes(v) || dimension === 'return').map((value) => <option key={value} value={value}>{t(dimKey(dimension, value))}</option>)}
                </select>
              </Field>
            ))}
            <Field label={t('agency')}>
              <select value={params.get('agency') || ''} onChange={(e) => update({ agency: e.target.value })}>
                <option value="">{t('any')}</option>
                {agencies.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </Field>
            <Field label={t('filter_deliveryType')}>
              <select value={params.get('deliveryType') || ''} onChange={(e) => update({ deliveryType: e.target.value })}>
                <option value="">{t('any')}</option>
                <option value="home">{raw('commerce.home')}</option>
                <option value="stopDesk">{raw('commerce.stopDesk')}</option>
              </select>
            </Field>
            <Field label={t('filter_wilaya')}>
              <select value={params.get('wilaya') || ''} onChange={(e) => update({ wilaya: e.target.value })}>
                <option value="">{t('any')}</option>
                {wilayas.map((w) => <option key={w.code} value={w.code}>{w.code} · {w.name}</option>)}
              </select>
            </Field>
            {[['commune', 80], ['product', 100], ['campaign', 100], ['acquisitionSource', 60]].map(([key, max]) => (
              <Field key={key} label={t(`filter_${key}`)}>
                <input key={params.get(key) || ''} defaultValue={params.get(key) || ''} maxLength={max}
                  onBlur={(e) => { const value = e.target.value.trim(); if (value !== (params.get(key) || '')) update({ [key]: value }); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
              </Field>
            ))}
            <Field label={t('filter_source')}>
              <select value={params.get('source') || ''} onChange={(e) => update({ source: e.target.value })}>
                <option value="">{t('any')}</option>
                {SOURCES.map((s) => <option key={s} value={s}>{raw(`commerce.${s}`)}</option>)}
              </select>
            </Field>
            <Field label={t('filter_channel')}>
              <select value={params.get('channel') || ''} onChange={(e) => update({ channel: e.target.value })}>
                <option value="">{t('any')}</option>
                {ACQUISITION_CHANNELS.map((c) => <option key={c} value={c}>{raw(`commerce.${channelKey(c)}`)}</option>)}
              </select>
            </Field>
            <Field label={t('filter_assignment')}>
              <select value={params.get('assignment') || ''} onChange={(e) => update({ assignment: e.target.value })}>
                <option value="">{t('any')}</option>
                {(staff.data || []).map((u) => <option key={u._id} value={u._id}>{u.fullName}</option>)}
              </select>
            </Field>
            <Field label={t('filter_from')}><input type="date" value={params.get('from') || ''} max={params.get('to') || undefined} onChange={(e) => update({ from: e.target.value })} /></Field>
            <Field label={t('filter_to')}><input type="date" value={params.get('to') || ''} min={params.get('from') || undefined} onChange={(e) => update({ to: e.target.value })} /></Field>
            <label className="sw-check self-end pb-2"><input type="checkbox" checked={params.get('hold') === 'true'} onChange={(e) => update({ hold: e.target.checked ? 'true' : '' })} />{t('filter_hold')}</label>
          </div>
        )}
        {chips.length > 0 && (
          <div className="sw-filter-chips">
            {chips.map((chip) => <span key={chip.key} className="sw-filter-chip">{chip.label}<button type="button" aria-label={t('removeFilter', { filter: chip.label })} onClick={() => update({ [chip.key]: '' })}><X size={12} aria-hidden="true" /></button></span>)}
            <button type="button" className="sw-btn sw-btn-plain sw-btn-sm" onClick={() => update(Object.fromEntries(ADVANCED.map((key) => [key, ''])))}>{t('clearAll')}</button>
          </div>
        )}
        {selected.length > 0 && (
          <div className="sw-bulkbar" role="region" aria-label={t('bulkActions')}>
            <strong>{t('selectedCount', { count: selected.length })}</strong>
            {can('ecommerce.confirm') && <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={() => runBulk({ target: 'CONFIRMED' }, t('actConfirm'))}><CheckCircle2 aria-hidden="true" />{t('actConfirm')}</button>}
            {bulkTargets.length > 0 && (
              <ActionMenu label={t('moveTo')} trigger={<>{t('moveTo')}</>} className="sw-btn-sm">
                {bulkTargets.map((target) => <button key={target} type="button" disabled={busy} onClick={() => runBulk({ target }, t(statusKey(target)))}>{t(statusKey(target))}</button>)}
              </ActionMenu>
            )}
            {bulkDelivery.length > 0 && (
              <ActionMenu label={t('updateDelivery')} trigger={<><Truck aria-hidden="true" />{t('updateDelivery')}</>} className="sw-btn-sm">
                {bulkDelivery.map((value) => <button key={value} type="button" disabled={busy} onClick={() => runBulk({ action: 'delivery', deliveryStatus: value, ...(value === 'DELIVERED' && can('ecommerce.payment') ? { collected: true } : {}) }, t(dimKey('delivery', value)))}>{t(dimKey('delivery', value))}</button>)}
              </ActionMenu>
            )}
            {can('ecommerce.assign') && <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={() => setDialog('assign')}><UserPlus aria-hidden="true" />{t('assign')}</button>}
            {can('ecommerce.assign') && <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={() => setDialog('hold')}><Hand aria-hidden="true" />{t('putOnHold')}</button>}
            <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={exportOrders}><Download aria-hidden="true" />{t('export')}</button>
            {can('ecommerce.cancel') && <button type="button" className="sw-btn sw-btn-sm sw-btn-tertiary text-[var(--sw-critical)]" disabled={busy} onClick={() => setDialog('cancel')}>{t('actCancel')}</button>}
            <button type="button" className="sw-btn sw-btn-sm sw-btn-plain ms-auto" onClick={() => setSelected([])}>{t('clearSelection')}</button>
          </div>
        )}
        {list.error && <div className="p-3"><Banner tone="critical" title={list.error} action={<button type="button" className="sw-btn sw-btn-sm" onClick={reload}>{t('retry')}</button>} /></div>}
        <div className="sw-table-scroll">
          <table className="sw-table sw-table-stack" aria-busy={loading}>
            <thead>
              <tr>
                <th className="sw-col-check"><input type="checkbox" aria-label={t('selectAll')} checked={allSelected} onChange={(e) => setSelected(e.target.checked ? orders.map((o) => o._id) : [])} /></th>
                <th>{t('colOrder')}</th>
                <th>{t('colDate')}</th>
                <th>{t('colCustomer')}</th>
                <th>{t('colProducts')}</th>
                <th>{t('colDestination')}</th>
                <th className="sw-col-num">{t('colTotal')}</th>
                <th>{t('colStatus')}</th>
                {show('payment') && <th>{t('colPayment')}</th>}
                {['confirmation', 'fulfillment', 'delivery', 'return', 'settlement'].filter(show).map((key) => <th key={key}>{t(`dim_${key}`)}</th>)}
                {show('assigned') && <th>{t('colAssigned')}</th>}
                {show('source') && <th>{t('colSource')}</th>}
                {show('acquisition') && <th>{t('col_acquisition')}</th>}
                {show('deliveryType') && <th>{t('colDeliveryType')}</th>}
                {show('tracking') && <th>{t('colTracking')}</th>}
                <th className="sw-col-actions"><span className="sr-only">{t('actions')}</span></th>
              </tr>
            </thead>
            <tbody>
              {loading && !orders.length ? <SkeletonRows rows={8} columns={9 + columns.length} /> : orders.map((o) => {
                const summary = productSummary(o);
                const href = `${commerceRoutes.orders}/${o._id}`;
                const openIssues = (o.issues || []).filter((i) => i.status === 'OPEN').length;
                return (
                  <tr key={o._id} className="sw-row-link" aria-selected={selected.includes(o._id)}
                    onClick={(e) => { if (!e.target.closest('a,button,input,label,select')) navigate(href); }}>
                    <td className="sw-col-check"><input type="checkbox" aria-label={t('selectOrder', { number: o.orderNumber })} checked={selected.includes(o._id)} onChange={(e) => setSelected((cur) => (e.target.checked ? [...cur, o._id] : cur.filter((id) => id !== o._id)))} /></td>
                    <td className="sw-primary-cell">
                      <Link to={href} className="hover:underline"><Ltr>{o.orderNumber}</Ltr></Link>
                      {o.important && <Flag size={13} className="ms-1.5 inline text-[var(--sw-critical)]" aria-label={t('important')} />}
                      {o.hold?.active && <Hand size={13} className="ms-1.5 inline text-[var(--sw-warning)]" aria-label={t('onHold')} />}
                      {openIssues > 0 && <AlertTriangle size={13} className="ms-1.5 inline text-[var(--sw-warning)]" aria-label={t('openIssues', { count: openIssues })} />}
                    </td>
                    <td data-label={t('colDate')} className="whitespace-nowrap"><time dateTime={o.createdAt} title={new Date(o.createdAt).toLocaleString()}>{f.date(o.createdAt)}</time>
                      {o.commercialStatus === 'NEW' && o.confirmation?.followUpAt && <span className="sw-sub">{t('followUpAt', { when: f.relative(o.confirmation.followUpAt) })}</span>}
                    </td>
                    <td data-label={t('colCustomer')}><span className="sw-name" title={o.customer?.name}>{o.customer?.name}</span><span className="sw-sub"><Ltr>{displayPhone(o.customer?.phone)}</Ltr></span></td>
                    <td data-label={t('colProducts')}><span className="sw-truncate" title={(o.items || []).map((i) => `${i.quantity} × ${i.name}`).join(', ')}>{summary.first}</span>
                      {(summary.options || summary.more > 0) && <span className="sw-sub">{summary.options}{summary.more > 0 && `${summary.options ? ' · ' : ''}${t('moreItems', { count: summary.more })}`}</span>}
                    </td>
                    <td data-label={t('colDestination')}>{o.delivery?.wilayaName || o.delivery?.wilayaCode || '—'}<span className="sw-sub">{o.delivery?.communeName || o.delivery?.communeCode}</span></td>
                    <td data-label={t('colTotal')} className="sw-col-num font-semibold text-[var(--sw-ink)]">{f.money(o.financials?.total)}</td>
                    <td data-label={t('colStatus')}><StatusBadge status={o.commercialStatus} /></td>
                    {show('payment') && <td data-label={t('colPayment')}><PaymentBadge order={o} /></td>}
                    {['confirmation', 'fulfillment', 'delivery', 'return', 'settlement'].filter(show).map((key) => <td key={key} data-label={t(`dim_${key}`)}><DimensionBadge dimension={key} value={o.dimensions?.[key]} dot={false} /></td>)}
                    {show('assigned') && <td data-label={t('colAssigned')} className="whitespace-nowrap">{o.assignment ? staffName.get(String(o.assignment)) || '—' : <span className="sw-muted">{t('unassigned')}</span>}</td>}
                    {show('source') && <td data-label={t('colSource')}>{raw(`commerce.${o.source}`)}</td>}
                    {show('acquisition') && <td data-label={t('col_acquisition')}>{acquisitionSummary(o.attribution, raw)}</td>}
                    {show('deliveryType') && <td data-label={t('colDeliveryType')}>{o.delivery?.deliveryType ? raw(`commerce.${o.delivery.deliveryType}`) : '—'}</td>}
                    {show('tracking') && <td data-label={t('colTracking')}>{o.shipment?.trackingNumber ? <Ltr>{o.shipment.trackingNumber}</Ltr> : '—'}</td>}
                    <td className="sw-col-actions">
                      <ActionMenu label={t('orderActions', { number: o.orderNumber })}>
                        <Link to={href}><Eye aria-hidden="true" />{t('viewOrder')}</Link>
                        {o.customer?.phone && <a href={`tel:${o.customer.phone}`}><Phone aria-hidden="true" />{t('callCustomer')}</a>}
                        {o.customer?.phone && <button type="button" onClick={() => copyText(displayPhone(o.customer.phone).replace(/\s/g, ''), t('copied'))}><Copy aria-hidden="true" />{t('copyPhone')}</button>}
                        {o.availableActions?.includes('CONFIRMED') && <button type="button" onClick={() => quickConfirm(o)}><CheckCircle2 aria-hidden="true" />{t('actConfirm')}</button>}
                        {can('ecommerce.assign') && <button type="button" onClick={() => assignToMe(o)}><UserPlus aria-hidden="true" />{t('assignToMe')}</button>}
                      </ActionMenu>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!loading && !list.error && orders.length === 0 && (
          <EmptyState icon={ShoppingBag} title={search || chips.length ? t('noOrdersMatch') : t('noOrdersHere')} description={search || chips.length ? t('noOrdersMatchHint') : t('noOrdersHereHint')}
            action={(search || chips.length > 0) && <button type="button" className="sw-btn" onClick={() => update({ search: '', ...Object.fromEntries(ADVANCED.map((key) => [key, ''])) })}>{t('clearFilters')}</button>} />
        )}
        <Pagination page={page} pageSize={PAGE_SIZE} total={list.data?.count || 0} onChange={(next) => update({ page: next > 1 ? String(next) : '' })} />
      </div>

      {dialog === 'cancel' && (
        <ConfirmDialog title={t('bulkCancelTitle', { count: chosen.length })} tone="critical" confirmLabel={t('actCancel')} busy={busy}
          reasonLabel={t('cancelReason')} reasonRequired onClose={() => setDialog(null)}
          onConfirm={(reason) => runBulk({ target: 'CANCELLED', reason }, t('actCancel'))}>
          <p>{t('bulkCancelBody')}</p>
        </ConfirmDialog>
      )}
      {dialog === 'hold' && <HoldDialog busy={busy} onClose={() => setDialog(null)} onSave={(reason) => runBulk({ action: 'hold', reason }, t('putOnHold'))} />}
      {dialog === 'saveView' && <SaveViewDialog onClose={() => setDialog(null)} onSave={saveView} canShare={can('ecommerce.viewAll')} />}
      {dialog === 'assign' && <AssignDialog staff={staff.data || []} busy={busy} onClose={() => setDialog(null)} onAssign={(assignment) => runBulk({ action: 'assign', assignment }, t('assign'))} count={chosen.length} />}
    </Page>
  );
}

function SaveViewDialog({ onClose, onSave, canShare }) {
  const { t } = useOps();
  const [name, setName] = useState('');
  const [shared, setShared] = useState(false);
  return (
    <Dialog title={t('saveCurrentView')} onClose={onClose}
      footer={<><button type="button" className="sw-btn" onClick={onClose}>{t('cancel')}</button><button type="button" className="sw-btn sw-btn-primary" disabled={!name.trim()} onClick={() => onSave(name.trim(), shared)}>{t('save')}</button></>}>
      <Field label={t('viewName')} help={t('viewNameHelp')}><input value={name} maxLength={60} autoFocus onChange={(e) => setName(e.target.value)} /></Field>
      {canShare && <label className="sw-check mt-3"><input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />{t('shareView')}</label>}
    </Dialog>
  );
}

export function AssignDialog({ staff, busy, onClose, onAssign, count, current = '' }) {
  const { t } = useOps();
  const [value, setValue] = useState(current ? String(current) : '');
  return (
    <Dialog title={count ? t('assignCount', { count }) : t('assign')} onClose={onClose}
      footer={<><button type="button" className="sw-btn" onClick={onClose}>{t('cancel')}</button><button type="button" className="sw-btn sw-btn-primary" disabled={busy} onClick={() => onAssign(value || null)}>{t('assign')}</button></>}>
      <Field label={t('colAssigned')}>
        <select value={value} onChange={(e) => setValue(e.target.value)} autoFocus>
          <option value="">{t('unassigned')}</option>
          {staff.map((u) => <option key={u._id} value={u._id}>{u.fullName}</option>)}
        </select>
      </Field>
    </Dialog>
  );
}
