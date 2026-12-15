// Shipping & logistics: dispatch ready orders in bulk (agency, tracking,
// cost typed in the table), follow deliveries, handle failed attempts and
// returns in transit, and print delivery manifests. Everything is manual:
// no courier account or API token is needed.
import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ClipboardList, Download, Phone, Printer, Truck } from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import { commerceRoutes } from '@/configs/routes/routesConfig';
import { commerce } from '@/services/ecommerce';
import { message, useRemote } from '@/components/ecommerce/shared';
import ActionMenu from '@/components/dashboard/ActionMenu';
import {
  Banner, Card, ConfirmDialog, EmptyState, Field, IndexTabs, Ltr, Page, SkeletonRows, displayPhone, downloadCsv, useFormat, useOps,
} from '@/components/admin/ui';
import { bulkOrderAction } from '@/components/admin/orderApi';
import { DimensionBadge, useAgencies } from '@/components/admin/opsUi';

const TABS = {
  ready: 'commercialStatus=READY_TO_SHIP&sort=oldest',
  inDelivery: 'commercialStatus=SHIPPED,OUT_FOR_DELIVERY&sort=oldest',
  failed: 'commercialStatus=FAILED_DELIVERY&sort=oldest',
  returning: 'commercialStatus=RETURNING&sort=oldest',
};
const daysSince = (value) => (value ? Math.floor((Date.now() - new Date(value)) / 86400e3) : null);

export default function Logistics() {
  const { t } = useOps();
  const [params, setParams] = useSearchParams();
  const tab = [...Object.keys(TABS), 'manifests'].includes(params.get('tab')) ? params.get('tab') : 'ready';
  const counts = useRemote('/orders/counts');
  const c = counts.data;
  const items = [
    { key: 'ready', label: t('ship_ready'), count: c?.byStatus?.READY_TO_SHIP },
    { key: 'inDelivery', label: t('ship_inDelivery'), count: c ? (c.byStatus?.SHIPPED || 0) + (c.byStatus?.OUT_FOR_DELIVERY || 0) : null },
    { key: 'failed', label: t('ship_failed'), count: c?.byStatus?.FAILED_DELIVERY },
    { key: 'returning', label: t('ship_returning'), count: c?.byStatus?.RETURNING },
    { key: 'manifests', label: t('ship_manifests') },
  ];
  return (
    <Page width="wide" title={t('navLogistics')} subtitle={t('logisticsSubtitle')}
      secondaryActions={<Link className="sw-btn" to={commerceRoutes.shipping}>{t('navDeliveryRates')}</Link>}>
      <div className="sw-card">
        <IndexTabs label={t('navLogistics')} items={items} value={tab} onChange={(key) => setParams({ tab: key })} />
        {tab === 'manifests' ? <Manifests /> : <ShipmentTable key={tab} tab={tab} onChanged={counts.reload} />}
      </div>
    </Page>
  );
}

function ShipmentTable({ tab, onChanged }) {
  const { t, raw } = useOps();
  const f = useFormat();
  const { can } = usePermissions();
  const agencies = useAgencies();
  const list = useRemote(`/orders?${TABS[tab]}&limit=100`);
  const rows = list.data?.orders || [];
  const [selected, setSelected] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [defaultAgency, setDefaultAgency] = useState('');
  const agencyFor = (o) => drafts[o._id]?.agency ?? (o.shipment?.agency || defaultAgency || agencies[0] || '');
  const value = (o, field) => drafts[o._id]?.[field] ?? (field === 'trackingNumber' ? o.shipment?.trackingNumber || '' : o.shipment?.cost ?? '');
  const setDraft = (o, field, v) => setDrafts((d) => ({ ...d, [o._id]: { ...d[o._id], [field]: v } }));
  const chosen = rows.filter((o) => selected.includes(o._id));
  const reload = () => { list.reload(); onChanged(); setSelected([]); };

  function summarize(results, label) {
    const byId = new Map(rows.map((o) => [o._id, o.orderNumber]));
    const summary = { label, applied: 0, skipped: [], failed: [] };
    for (const r of results) {
      if (r.status === 'applied') summary.applied += 1;
      else summary[r.status === 'skipped' ? 'skipped' : 'failed'].push(`${byId.get(r.id) || r.id}: ${r.error}`);
    }
    setResult(summary);
  }
  async function dispatch(ship) {
    const ready = chosen.filter((o) => value(o, 'trackingNumber').trim() && agencyFor(o));
    if (!ready.length) { toast.error(t('trackingRequired')); return; }
    setBusy(true);
    try {
      const results = await commerce('/shipping/bulk', 'post', {
        ship,
        orders: ready.map((o) => ({ id: o._id, revision: o.revision, agency: agencyFor(o), trackingNumber: value(o, 'trackingNumber').trim(), ...(value(o, 'shippingCost') !== '' ? { shippingCost: Number(value(o, 'shippingCost')) } : {}) })),
      });
      summarize(results, ship ? t('registerAndShip') : t('registerShipments'));
      setDrafts({});
      reload();
    } catch (error) { toast.error(message(error)); } finally { setBusy(false); }
  }
  async function bulkDelivery(deliveryStatus, reason) {
    setBusy(true);
    try {
      const results = await bulkOrderAction(chosen, { action: 'delivery', deliveryStatus, ...(reason ? { reason } : {}), ...(deliveryStatus === 'DELIVERED' && can('ecommerce.payment') ? { collected: true } : {}) });
      summarize(results, t(`d_delivery_${deliveryStatus}`));
      setDialog(null);
      reload();
    } catch (error) { toast.error(message(error)); } finally { setBusy(false); }
  }
  async function createManifest() {
    const withTracking = chosen.filter((o) => o.shipment?.trackingNumber);
    const agency = withTracking[0]?.shipment?.agency;
    if (!withTracking.length || withTracking.some((o) => o.shipment.agency !== agency)) { toast.error(t('manifestOneAgency')); return; }
    setBusy(true);
    try {
      const manifest = await commerce('/manifests', 'post', { agency, orderIds: withTracking.map((o) => o._id) });
      toast.success(t('manifestCreated', { number: manifest.number }));
      window.open(`${commerceRoutes.logistics}/manifests/${manifest._id}`, '_blank', 'noopener');
      reload();
    } catch (error) { toast.error(message(error)); } finally { setBusy(false); }
  }
  function exportRows() {
    const source = chosen.length ? chosen : rows;
    downloadCsv(`sanwater-${tab}-${new Date().toISOString().slice(0, 10)}.csv`, [
      [t('colOrder'), t('colCustomer'), t('colPhone'), raw('commerce.wilaya'), raw('commerce.commune'), t('colDeliveryType'), t('address'), t('toCollect'), t('agency'), t('tracking'), t('colProducts')],
      ...source.map((o) => [o.orderNumber, o.customer?.name, o.customer?.phone, o.delivery?.wilayaName, o.delivery?.communeName, o.delivery?.deliveryType ? raw(`commerce.${o.delivery.deliveryType}`) : '', o.delivery?.deliveryType === 'stopDesk' ? o.delivery?.office?.name : o.delivery?.address, o.outstandingBalance, o.shipment?.agency || '', o.shipment?.trackingNumber || '', (o.items || []).map((i) => `${i.quantity} x ${i.name}`).join(' | ')]),
    ]);
  }

  const allSelected = rows.length > 0 && rows.every((o) => selected.includes(o._id));
  return (
    <>
      {result && (
        <div className="p-3"><Banner tone={result.failed.length ? 'critical' : result.skipped.length ? 'warning' : 'success'} onDismiss={() => setResult(null)}
          title={t('bulkSummary', { action: result.label, applied: result.applied, skipped: result.skipped.length, failed: result.failed.length })}>
          {[...result.skipped, ...result.failed].length > 0 && <ul className="mt-1 list-disc ps-5">{[...result.skipped, ...result.failed].slice(0, 8).map((line) => <li key={line}>{line}</li>)}</ul>}
        </Banner></div>
      )}
      <div className="sw-toolbar">
        {tab === 'ready' && can('ecommerce.ship') && (
          <Field label={t('defaultAgency')} className="!flex-row !items-center gap-2">
            <select className="w-auto" value={defaultAgency || agencies[0] || ''} onChange={(e) => setDefaultAgency(e.target.value)}>{agencies.map((a) => <option key={a} value={a}>{a}</option>)}</select>
          </Field>
        )}
        <button type="button" className="sw-btn ms-auto" onClick={exportRows} disabled={!rows.length}><Download aria-hidden="true" />{t('export')}</button>
      </div>
      {list.error && <div className="p-3"><Banner tone="critical" title={list.error} /></div>}
      <div className="sw-table-scroll">
        <table className="sw-table sw-table-stack" aria-busy={list.loading}>
          <thead><tr>
            <th className="sw-col-check"><input type="checkbox" aria-label={t('selectAll')} checked={allSelected} onChange={(e) => setSelected(e.target.checked ? rows.map((o) => o._id) : [])} /></th>
            <th>{t('colOrder')}</th><th>{t('colCustomer')}</th><th>{t('colDestination')}</th><th className="sw-col-num">{t('toCollect')}</th>
            {tab === 'ready' ? <><th>{t('agency')}</th><th>{t('tracking')}</th><th className="sw-col-num">{t('shippingCost')}</th></> : <><th>{t('agency')} · {t('tracking')}</th><th>{t('dim_delivery')}</th><th className="sw-col-num">{t('daysInTransit')}</th></>}
            <th className="sw-col-actions"><span className="sr-only">{t('actions')}</span></th>
          </tr></thead>
          <tbody>
            {list.loading && !rows.length ? <SkeletonRows rows={6} columns={9} /> : rows.map((o) => (
              <tr key={o._id} aria-selected={selected.includes(o._id)}>
                <td className="sw-col-check"><input type="checkbox" aria-label={t('selectOrder', { number: o.orderNumber })} checked={selected.includes(o._id)} onChange={(e) => setSelected((cur) => (e.target.checked ? [...cur, o._id] : cur.filter((id) => id !== o._id)))} /></td>
                <td className="sw-primary-cell"><Link to={`${commerceRoutes.orders}/${o._id}`} className="hover:underline"><Ltr>{o.orderNumber}</Ltr></Link><span className="sw-sub">{(o.items || []).reduce((s, i) => s + i.quantity, 0)} {t('itemsShort')}</span></td>
                <td data-label={t('colCustomer')}><span className="sw-name">{o.customer?.name}</span><span className="sw-sub"><Ltr>{displayPhone(o.customer?.phone)}</Ltr></span></td>
                <td data-label={t('colDestination')}>{o.delivery?.wilayaName}<span className="sw-sub">{o.delivery?.communeName} · {o.delivery?.deliveryType ? raw(`commerce.${o.delivery.deliveryType}`) : ''}</span></td>
                <td data-label={t('toCollect')} className="sw-col-num font-semibold">{f.money(o.outstandingBalance)}</td>
                {tab === 'ready' ? <>
                  <td data-label={t('agency')}><select className="sw-inline-input" aria-label={t('agency')} value={agencyFor(o)} onChange={(e) => setDraft(o, 'agency', e.target.value)} disabled={!can('ecommerce.ship')}>{[...new Set([...agencies, o.shipment?.agency].filter(Boolean))].map((a) => <option key={a} value={a}>{a}</option>)}</select></td>
                  <td data-label={t('tracking')}><input className="sw-inline-input" dir="ltr" aria-label={t('trackingFor', { number: o.orderNumber })} value={value(o, 'trackingNumber')} maxLength={150} disabled={!can('ecommerce.ship')}
                    onChange={(e) => { setDraft(o, 'trackingNumber', e.target.value); if (e.target.value && !selected.includes(o._id)) setSelected((cur) => [...cur, o._id]); }} /></td>
                  <td data-label={t('shippingCost')} className="sw-col-num"><input className="sw-inline-input sw-inline-num" type="number" min="0" dir="ltr" aria-label={t('shippingCost')} placeholder={String(o.delivery?.shippingFee ?? '')} value={value(o, 'shippingCost')} onChange={(e) => setDraft(o, 'shippingCost', e.target.value)} disabled={!can('ecommerce.ship')} /></td>
                </> : <>
                  <td data-label={t('tracking')}>{o.shipment?.agency}<span className="sw-sub">{o.shipment?.trackingNumber ? <Ltr>{o.shipment.trackingNumber}</Ltr> : '—'}</span></td>
                  <td data-label={t('dim_delivery')}><DimensionBadge dimension="delivery" value={o.dimensions?.delivery} />{o.shipment?.rescheduledFor && <span className="sw-sub">{t('rescheduledOn', { when: f.date(o.shipment.rescheduledFor) })}</span>}</td>
                  <td data-label={t('daysInTransit')} className="sw-col-num">{daysSince(o.shipment?.shippedAt) ?? '—'}</td>
                </>}
                <td className="sw-col-actions">
                  <ActionMenu label={t('orderActions', { number: o.orderNumber })}>
                    <Link to={`${commerceRoutes.orders}/${o._id}`}>{t('viewOrder')}</Link>
                    {o.customer?.phone && <a href={`tel:${o.customer.phone}`}><Phone aria-hidden="true" />{t('callCustomer')}</a>}
                  </ActionMenu>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!list.loading && !rows.length && <EmptyState icon={Truck} title={t(`shipEmpty_${tab}`)} />}
      {selected.length > 0 && (
        <div className="sw-bulkbar sticky bottom-0 z-10 border-t border-[var(--sw-line)]" role="region" aria-label={t('bulkActions')}>
          <strong>{t('selectedCount', { count: selected.length })}</strong>
          {tab === 'ready' && can('ecommerce.ship') && <>
            <button type="button" className="sw-btn sw-btn-sm sw-btn-primary" disabled={busy} onClick={() => dispatch(true)}><Truck aria-hidden="true" />{t('registerAndShip')}</button>
            <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={() => dispatch(false)}>{t('registerShipments')}</button>
            <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={createManifest}><ClipboardList aria-hidden="true" />{t('createManifest')}</button>
          </>}
          {tab === 'inDelivery' && can('ecommerce.ship') && <>
            <button type="button" className="sw-btn sw-btn-sm sw-btn-primary" disabled={busy} onClick={() => bulkDelivery('DELIVERED')}>{t('d_delivery_DELIVERED')}</button>
            <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={() => bulkDelivery('OUT_FOR_DELIVERY')}>{t('d_delivery_OUT_FOR_DELIVERY')}</button>
            <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={() => bulkDelivery('ATTEMPTED')}>{t('d_delivery_ATTEMPTED')}</button>
            <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={createManifest}><ClipboardList aria-hidden="true" />{t('createManifest')}</button>
          </>}
          {tab === 'failed' && can('ecommerce.ship') && <>
            <button type="button" className="sw-btn sw-btn-sm sw-btn-primary" disabled={busy} onClick={() => bulkDelivery('OUT_FOR_DELIVERY')}>{t('actRetryDelivery')}</button>
            <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={() => bulkDelivery('DELIVERED')}>{t('d_delivery_DELIVERED')}</button>
            <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={() => setDialog('returning')}>{t('d_delivery_RETURNING')}</button>
          </>}
          {tab === 'returning' && can('ecommerce.ship') && <button type="button" className="sw-btn sw-btn-sm sw-btn-primary" disabled={busy} onClick={() => bulkDelivery('RETURNED')}>{t('markReturnReceived')}</button>}
          <button type="button" className="sw-btn sw-btn-sm sw-btn-plain ms-auto" onClick={() => setSelected([])}>{t('clearSelection')}</button>
        </div>
      )}
      {dialog === 'returning' && (
        <ConfirmDialog title={t('d_delivery_RETURNING')} confirmLabel={t('d_delivery_RETURNING')} busy={busy} reasonLabel={t('reasonLabel')} reasonRequired onClose={() => setDialog(null)} onConfirm={(reason) => bulkDelivery('RETURNING', reason)}>
          <p>{t('bulkReturningBody', { count: chosen.length })}</p>
        </ConfirmDialog>
      )}
    </>
  );
}

function Manifests() {
  const { t } = useOps();
  const f = useFormat();
  const { data, loading } = useRemote('/manifests?limit=50');
  const rows = data?.manifests || [];
  return (
    <div className="sw-table-scroll">
      <table className="sw-table">
        <thead><tr><th>{t('manifest')}</th><th>{t('agency')}</th><th className="sw-col-num">{t('colOrders')}</th><th>{t('colDate')}</th><th /></tr></thead>
        <tbody>
          {loading && !rows.length ? <SkeletonRows rows={4} columns={5} /> : rows.map((m) => (
            <tr key={m._id}>
              <td className="sw-primary-cell"><Ltr>{m.number}</Ltr></td><td>{m.agency}</td><td className="sw-col-num">{m.orderIds.length}</td><td>{f.date(m.createdAt)}</td>
              <td className="text-end"><Link className="sw-btn sw-btn-sm" to={`${commerceRoutes.logistics}/manifests/${m._id}`}><Printer aria-hidden="true" />{t('print')}</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
      {!loading && !rows.length && <EmptyState icon={ClipboardList} title={t('noManifests')} description={t('noManifestsHint')} />}
    </div>
  );
}

/** Printable delivery manifest (one agency, signatures at the bottom). */
export function ManifestPrint() {
  const { id } = useParams();
  const { t, raw } = useOps();
  const f = useFormat();
  const { data, error } = useRemote(`/manifests/${id}`);
  const totals = useMemo(() => ({ orders: data?.orders?.length || 0, cod: (data?.orders || []).reduce((s, o) => s + Math.max(0, (o.financials?.total || 0) - (o.payment?.paid || 0)), 0) }), [data]);
  if (!data) return <Page title={t('manifest')}>{error ? <Banner tone="critical" title={error} /> : <div className="sw-card h-48 animate-pulse" />}</Page>;
  return (
    <Page width="wide" title={<>{t('manifest')} <Ltr>{data.number}</Ltr></>} subtitle={`${data.agency} · ${f.date(data.createdAt)}`}
      primaryAction={<button type="button" className="sw-btn sw-btn-primary" onClick={() => window.print()}><Printer aria-hidden="true" />{t('print')}</button>}>
      <Card flush>
        <table className="sw-table">
          <thead><tr><th>#</th><th>{t('colOrder')}</th><th>{t('tracking')}</th><th>{t('colCustomer')}</th><th>{t('colDestination')}</th><th>{t('colProducts')}</th><th className="sw-col-num">{t('toCollect')}</th></tr></thead>
          <tbody>{data.orders.map((o, i) => (
            <tr key={o._id}>
              <td>{i + 1}</td><td><Ltr>{o.orderNumber}</Ltr></td><td><Ltr>{o.shipment?.trackingNumber}</Ltr></td>
              <td>{o.customer?.name}<span className="sw-sub"><Ltr>{displayPhone(o.customer?.phone)}</Ltr></span></td>
              <td>{o.delivery?.wilayaName}<span className="sw-sub">{o.delivery?.communeName} · {o.delivery?.deliveryType ? raw(`commerce.${o.delivery.deliveryType}`) : ''}</span></td>
              <td>{(o.items || []).map((it) => `${it.quantity} × ${it.name}`).join(', ')}</td>
              <td className="sw-col-num">{f.money(Math.max(0, (o.financials?.total || 0) - (o.payment?.paid || 0)))}</td>
            </tr>
          ))}</tbody>
          <tfoot><tr><td colSpan={6} className="font-semibold">{t('manifestTotals', { count: totals.orders })}</td><td className="sw-col-num font-semibold">{f.money(totals.cod)}</td></tr></tfoot>
        </table>
        <div className="grid grid-cols-2 gap-8 p-6 text-[13px]"><div>{t('signatureStore')}<div className="mt-10 border-t border-[var(--sw-line)]" /></div><div>{t('signatureAgency')}<div className="mt-10 border-t border-[var(--sw-line)]" /></div></div>
      </Card>
    </Page>
  );
}
