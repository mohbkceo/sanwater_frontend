// Marketing: which campaigns and sources produce delivered orders (not just
// order volume), landing pages and their links, and advertising spend so
// cost per delivered order and return on ad spend can be computed.
// No advertising platform integration is required.
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ExternalLink, Link2, Megaphone, Plus, Trash2 } from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import { SANWATERGROUPROUTES as routes, commerceRoutes } from '@/configs/routes/routesConfig';
import { commerce } from '@/services/ecommerce';
import { message, useRemote } from '@/components/ecommerce/shared';
import { useAnalyticsRange } from '@/components/dashboard/intelligence/useReport';
import { DateRange } from '@/components/dashboard/intelligence/ui';
import { rangeForDays } from '@/components/dashboard/intelligence/routing';
import { channelKey } from '@/lib/i18n_commerce';
import LandingProductLinkBuilder from '@/components/products/LandingProductLinkBuilder';
import { Banner, Card, ConfirmDialog, Dialog, EmptyState, Field, IndexTabs, Ltr, Page, StatTile, useFormat, useOps } from '@/components/admin/ui';

const TABS = ['campaigns', 'sources', 'landing', 'spend'];

/** Funnel table: orders → confirmed → delivered, with delivered revenue and spend. */
export function FunnelTable({ rows, label, render = (r) => r.name, spend = false, linkParam }) {
  const { t } = useOps();
  const f = useFormat();
  if (!rows?.length) return <EmptyState title={t('noDataPeriod')} />;
  return (
    <div className="sw-table-scroll">
      <table className="sw-table sw-table-stack">
        <thead><tr>
          <th>{label}</th><th className="sw-col-num">{t('colOrders')}</th><th className="sw-col-num">{t('confirmationRateShort')}</th><th className="sw-col-num">{t('deliveredOrders')}</th>
          <th className="sw-col-num">{t('deliveryRateShort')}</th><th className="sw-col-num">{t('deliveredRevenue')}</th>
          {spend && <><th className="sw-col-num">{t('adSpend')}</th><th className="sw-col-num">{t('costPerDelivered')}</th><th className="sw-col-num">{t('roas')}</th></>}
        </tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.name}>
            <td className="sw-primary-cell">{linkParam && r.name !== 'unknown' ? <Link className="hover:underline" to={`${commerceRoutes.orders}?${linkParam}=${encodeURIComponent(r.name)}`}>{render(r)}</Link> : render(r)}</td>
            <td data-label={t('colOrders')} className="sw-col-num">{f.number(r.orders)}</td>
            <td data-label={t('confirmationRateShort')} className="sw-col-num">{f.percent(r.confirmationRate)}</td>
            <td data-label={t('deliveredOrders')} className="sw-col-num">{f.number(r.delivered)}</td>
            <td data-label={t('deliveryRateShort')} className="sw-col-num">{r.deliveryRate == null ? '—' : f.percent(r.deliveryRate)}</td>
            <td data-label={t('deliveredRevenue')} className="sw-col-num font-semibold">{f.money(r.revenue)}</td>
            {spend && <>
              <td data-label={t('adSpend')} className="sw-col-num">{r.spend != null ? f.money(r.spend) : '—'}</td>
              <td data-label={t('costPerDelivered')} className="sw-col-num">{r.costPerDelivered != null ? f.money(r.costPerDelivered) : '—'}</td>
              <td data-label={t('roas')} className="sw-col-num">{r.roas != null ? `${f.number(r.roas, 2)}×` : '—'}</td>
            </>}
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

export default function Marketing() {
  const { t, raw } = useOps();
  const f = useFormat();
  const { can } = usePermissions();
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'campaigns';
  const range = useAnalyticsRange();
  const fallback = useMemo(() => rangeForDays(30), []);
  const from = range.from || fallback.from;
  const to = range.to || fallback.to;
  const canReports = can('ecommerce.reports');
  const report = useRemote(canReports && from <= to ? `/reports?from=${from}&to=${to}` : null);
  const r = report.data;
  const sourceRows = (r?.bySourceAttribution || []).map((row) => ({ ...row }));
  return (
    <Page width="wide" title={t('navMarketing')} subtitle={t('marketingSubtitle')}
      secondaryActions={can('analytics.marketing.view') && <Link className="sw-btn" to={`${routes.analytics.fullPath}/marketing`}>{t('conversionTracking')}<ExternalLink aria-hidden="true" /></Link>}>
      {canReports && <div className="flex justify-end"><DateRange from={from} to={to} setRange={range.setRange} /></div>}
      {!canReports && <Banner tone="info" title={t('marketingNeedsReports')} />}
      {report.error && <Banner tone="critical" title={report.error} />}
      {r && (
        <div className="sw-stats">
          <StatTile label={t('attributedOrders')} value={f.number(r.byCampaign.filter((c) => c.name !== 'unknown').reduce((s, c) => s + c.orders, 0))} hint={t('ofOrders', { count: r.totalOrders })} />
          <StatTile label={t('deliveredRevenue')} value={f.money(r.netRealizedRevenue)} />
          <StatTile label={t('adSpend')} value={r.marketing ? f.money(r.marketing.spend) : '—'} />
          <StatTile label={t('costPerDelivered')} value={r.marketing?.costPerDelivered != null ? f.money(r.marketing.costPerDelivered) : '—'} />
          <StatTile label={t('roas')} value={r.marketing?.roas != null ? `${f.number(r.marketing.roas, 2)}×` : '—'} hint={t('roasHint')} />
        </div>
      )}
      <div className="sw-card">
        <IndexTabs label={t('navMarketing')} value={tab} onChange={(key) => setParams({ tab: key })} items={TABS.map((key) => ({ key, label: t(`mkt_${key}`) }))} />
        {tab === 'campaigns' && (r ? <FunnelTable rows={r.byCampaign} label={t('campaign')} spend linkParam="campaign" render={(row) => (row.name === 'unknown' ? <span className="sw-muted">{t('noCampaign')}</span> : <Ltr>{row.name}</Ltr>)} /> : <div className="h-40" />)}
        {tab === 'sources' && (r ? (
          <div className="grid gap-4 p-0">
            <FunnelTable rows={sourceRows} label={t('filter_acquisitionSource')} spend linkParam="acquisitionSource" render={(row) => (row.name === 'unknown' ? <span className="sw-muted">{t('directOrUnknown')}</span> : <Ltr>{row.name}</Ltr>)} />
            <FunnelTable rows={r.byChannel} label={t('channel')} linkParam="channel" render={(row) => (row.name === 'unknown' ? <span className="sw-muted">{t('directOrUnknown')}</span> : raw(`commerce.${channelKey(row.name)}`))} />
            <FunnelTable rows={r.bySource} label={t('orderSource')} linkParam="source" render={(row) => raw(`commerce.${row.name}`)} />
          </div>
        ) : <div className="h-40" />)}
        {tab === 'landing' && <LandingPages report={r} />}
        {tab === 'spend' && <Spend />}
      </div>
      {r?.productsByCampaign?.length > 0 && tab === 'campaigns' && (
        <Card title={t('productsByCampaign')} flush>
          <table className="sw-table">
            <thead><tr><th>{t('campaign')}</th><th>{t('product')}</th><th className="sw-col-num">{t('colOrders')}</th><th className="sw-col-num">{t('deliveredOrders')}</th></tr></thead>
            <tbody>{r.productsByCampaign.slice(0, 15).map((row) => <tr key={`${row.campaign}:${row.productId}`}><td><Ltr>{row.campaign}</Ltr></td><td>{row.name}</td><td className="sw-col-num">{f.number(row.orders)}</td><td className="sw-col-num">{f.number(row.delivered)}</td></tr>)}</tbody>
          </table>
        </Card>
      )}
    </Page>
  );
}

function LandingPages({ report }) {
  const { t } = useOps();
  const products = useRemote('/catalog?sellable=true&limit=100');
  const [builder, setBuilder] = useState(null);
  return (
    <div className="grid gap-4">
      {report?.byLandingPage?.length > 0 && <FunnelTable rows={report.byLandingPage} label={t('landingPage')} render={(row) => (row.name === 'unknown' ? <span className="sw-muted">{t('directOrUnknown')}</span> : <Ltr className="break-all">{row.name}</Ltr>)} />}
      <div className="sw-table-scroll">
        <table className="sw-table">
          <thead><tr><th>{t('publishedLandingProducts')}</th><th className="text-end">{t('actions')}</th></tr></thead>
          <tbody>{(products.data?.products || []).map((p) => (
            <tr key={p._id}><td className="sw-primary-cell">{p.name}<span className="sw-sub"><Ltr>{p.serialNumber}</Ltr></span></td>
              <td className="text-end"><button type="button" className="sw-btn sw-btn-sm" onClick={() => setBuilder(p)}><Link2 aria-hidden="true" />{t('buildCampaignLink')}</button></td></tr>
          ))}</tbody>
        </table>
        {!products.loading && !products.data?.products?.length && <EmptyState icon={Megaphone} title={t('noLandingProducts')} />}
      </div>
      {builder && <LandingProductLinkBuilder product={builder} editTo={null} onClose={() => setBuilder(null)} />}
    </div>
  );
}

function Spend() {
  const { t } = useOps();
  const f = useFormat();
  const { can } = usePermissions();
  const manage = can(['ecommerce.marketing', 'ecommerce.finance']);
  const { data, loading, reload } = useRemote('/marketing/spend');
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null);
  const rows = data || [];
  return (
    <div>
      {manage && <div className="sw-toolbar"><button type="button" className="sw-btn sw-btn-primary ms-auto" onClick={() => setAdding(true)}><Plus aria-hidden="true" />{t('addSpend')}</button></div>}
      <div className="sw-table-scroll">
        <table className="sw-table sw-table-stack">
          <thead><tr><th>{t('campaign')}</th><th>{t('filter_acquisitionSource')}</th><th>{t('period')}</th><th className="sw-col-num">{t('amount')}</th><th /></tr></thead>
          <tbody>{rows.map((s) => (
            <tr key={s._id}>
              <td className="sw-primary-cell">{s.campaign ? <Ltr>{s.campaign}</Ltr> : '—'}{s.note && <span className="sw-sub">{s.note}</span>}</td>
              <td>{s.source ? <Ltr>{s.source}</Ltr> : '—'}</td><td>{f.date(s.from, false)} → {f.date(s.to, false)}</td><td className="sw-col-num font-semibold">{f.money(s.amount)}</td>
              <td className="text-end">{manage && <button type="button" className="sw-icon-btn" aria-label={t('delete')} onClick={() => setRemoving(s)}><Trash2 size={15} aria-hidden="true" /></button>}</td>
            </tr>
          ))}</tbody>
        </table>
        {!loading && !rows.length && <EmptyState icon={Megaphone} title={t('noSpend')} description={t('noSpendHint')} />}
      </div>
      {adding && <SpendDialog onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
      {removing && <ConfirmDialog title={t('deleteSpend')} tone="critical" confirmLabel={t('delete')} onClose={() => setRemoving(null)} onConfirm={async () => { try { await commerce(`/marketing/spend/${removing._id}`, 'delete'); setRemoving(null); reload(); } catch (e) { toast.error(message(e)); } }}><p>{t('deleteSpendBody')}</p></ConfirmDialog>}
    </div>
  );
}

function SpendDialog({ onClose, onSaved }) {
  const { t } = useOps();
  const today = new Date().toISOString().slice(0, 10);
  const [v, setV] = useState({ campaign: '', source: '', from: today, to: today, amount: '', note: '' });
  const [busy, setBusy] = useState(false);
  return (
    <Dialog title={t('addSpend')} onClose={onClose}
      footer={<><button type="button" className="sw-btn" onClick={onClose}>{t('cancel')}</button><button type="submit" form="spend-form" className="sw-btn sw-btn-primary" disabled={busy || !v.amount || (!v.campaign.trim() && !v.source.trim())}>{t('save')}</button></>}>
      <form id="spend-form" className="sw-form-grid" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await commerce('/marketing/spend', 'post', { campaign: v.campaign.trim(), source: v.source.trim(), from: new Date(`${v.from}T00:00:00Z`).toISOString(), to: new Date(`${v.to}T00:00:00Z`).toISOString(), amount: Number(v.amount), note: v.note.trim() });
          onSaved();
        } catch (err) { toast.error(message(err)); } finally { setBusy(false); }
      }}>
        <Field label={t('campaign')} help={t('spendCampaignHelp')}><input dir="ltr" value={v.campaign} maxLength={160} onChange={(e) => setV({ ...v, campaign: e.target.value })} /></Field>
        <Field label={t('filter_acquisitionSource')} help={t('spendSourceHelp')}><input dir="ltr" value={v.source} maxLength={100} placeholder="facebook" onChange={(e) => setV({ ...v, source: e.target.value })} /></Field>
        <Field label={t('filter_from')}><input type="date" value={v.from} onChange={(e) => setV({ ...v, from: e.target.value })} /></Field>
        <Field label={t('filter_to')}><input type="date" value={v.to} min={v.from} onChange={(e) => setV({ ...v, to: e.target.value })} /></Field>
        <Field label={t('amount')}><input type="number" min="0" dir="ltr" required value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} /></Field>
        <Field label={t('note')} help={t('optional')}><input value={v.note} maxLength={500} onChange={(e) => setV({ ...v, note: e.target.value })} /></Field>
      </form>
    </Dialog>
  );
}
