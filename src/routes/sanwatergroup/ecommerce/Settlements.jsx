// Cash-on-delivery settlement: what each delivery agency still owes, the
// remittances received, and order-by-order reconciliation. Collected cash,
// agency fees and money actually received stay separate amounts.
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Plus, Wallet } from 'lucide-react';
import { commerceRoutes } from '@/configs/routes/routesConfig';
import { commerce } from '@/services/ecommerce';
import { message, useRemote } from '@/components/ecommerce/shared';
import useAdminNavigationGuard from '@/hooks/useAdminNavigationGuard';
import {
  Badge, Banner, Card, DescriptionList, EmptyState, Field, IndexTabs, Ltr, Page, SkeletonRows, StatTile, downloadCsv, useFormat, useOps,
} from '@/components/admin/ui';
import { DimensionBadge, useAgencies } from '@/components/admin/opsUi';

export default function Settlements() {
  const { t } = useOps();
  const f = useFormat();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = ['outstanding', 'history', 'discrepancies'].includes(params.get('tab')) ? params.get('tab') : 'outstanding';
  const list = useRemote('/settlements?limit=50');
  const pending = useRemote(tab === 'discrepancies' ? '/settlements/pending' : null);
  const outstanding = list.data?.outstanding;
  const rows = list.data?.settlements || [];
  const problems = (pending.data || []).filter((r) => ['PARTIAL', 'DISCREPANCY'].includes(r.status));
  return (
    <Page width="wide" title={t('navSettlements')} subtitle={t('settlementsSubtitle')}
      primaryAction={<Link className="sw-btn sw-btn-primary" to={`${commerceRoutes.settlements}/new`}><Plus aria-hidden="true" />{t('recordRemittance')}</Link>}>
      {list.error && <Banner tone="critical" title={list.error} />}
      <div className="sw-stats">
        <StatTile emphasis label={t('outstandingRemittance')} value={outstanding ? f.money(outstanding.total) : '…'} hint={outstanding && t('ordersCount', { count: outstanding.orders })} />
        {(outstanding?.agencies || []).slice(0, 3).map((a) => (
          <StatTile key={a.agency} label={a.agency} value={f.money(a.expected)} hint={`${t('ordersCount', { count: a.orders })}${a.oldest ? ` · ${t('oldestDelivery', { when: f.relative(a.oldest) })}` : ''}`}
            to={`${commerceRoutes.settlements}/new?agency=${encodeURIComponent(a.agency)}`} tone={a.discrepancies ? 'critical' : undefined} />
        ))}
      </div>
      <div className="sw-card">
        <IndexTabs label={t('navSettlements')} value={tab} onChange={(key) => setParams({ tab: key })}
          items={[{ key: 'outstanding', label: t('settle_outstanding') }, { key: 'history', label: t('settle_history'), count: list.data?.count }, { key: 'discrepancies', label: t('settle_discrepancies') }]} />
        {tab === 'outstanding' && (
          <div className="sw-table-scroll">
            <table className="sw-table">
              <thead><tr><th>{t('agency')}</th><th className="sw-col-num">{t('colOrders')}</th><th className="sw-col-num">{t('expectedRemittance')}</th><th>{t('oldestDeliveryCol')}</th><th /></tr></thead>
              <tbody>{(outstanding?.agencies || []).map((a) => (
                <tr key={a.agency}>
                  <td className="sw-primary-cell">{a.agency}{a.discrepancies > 0 && <span className="sw-sub text-[var(--sw-critical)]">{t('discrepanciesCount', { count: a.discrepancies })}</span>}</td>
                  <td className="sw-col-num">{f.number(a.orders)}</td><td className="sw-col-num font-semibold">{f.money(a.expected)}</td><td>{a.oldest ? f.date(a.oldest, false) : '—'}</td>
                  <td className="text-end"><Link className="sw-btn sw-btn-sm" to={`${commerceRoutes.settlements}/new?agency=${encodeURIComponent(a.agency)}`}>{t('reconcile')}</Link></td>
                </tr>
              ))}</tbody>
            </table>
            {outstanding && !outstanding.agencies.length && <EmptyState icon={Wallet} title={t('nothingOutstanding')} description={t('nothingOutstandingHint')} />}
          </div>
        )}
        {tab === 'history' && (
          <div className="sw-table-scroll">
            <table className="sw-table sw-table-stack">
              <thead><tr><th>{t('settlement')}</th><th>{t('agency')}</th><th>{t('reference')}</th><th>{t('receivedOn')}</th><th className="sw-col-num">{t('colOrders')}</th><th className="sw-col-num">{t('amountReceived')}</th><th>{t('colStatus')}</th></tr></thead>
              <tbody>{list.loading && !rows.length ? <SkeletonRows rows={4} columns={7} /> : rows.map((s) => (
                <tr key={s._id} className="sw-row-link" onClick={() => navigate(`${commerceRoutes.settlements}/${s._id}`)}>
                  <td className="sw-primary-cell"><Link to={`${commerceRoutes.settlements}/${s._id}`} className="hover:underline"><Ltr>{s.number}</Ltr></Link></td>
                  <td>{s.agency}</td><td>{s.reference ? <Ltr>{s.reference}</Ltr> : '—'}</td><td>{f.date(s.receivedAt, false)}</td>
                  <td className="sw-col-num">{f.number(s.lines?.length || 0)}</td>
                  <td className="sw-col-num font-semibold">{f.money(s.amount)}</td>
                  <td><Badge tone={s.status === 'BALANCED' ? 'success' : 'critical'}>{t(`settleStatus_${s.status}`)}</Badge>{s.totals?.difference ? <span className="sw-sub"><Ltr>{f.money(s.totals.difference)}</Ltr></span> : null}</td>
                </tr>
              ))}</tbody>
            </table>
            {!list.loading && !rows.length && <EmptyState icon={Wallet} title={t('noSettlements')} description={t('noSettlementsHint')} />}
          </div>
        )}
        {tab === 'discrepancies' && <PendingTable rows={problems} loading={pending.loading} empty={t('noDiscrepancies')} />}
      </div>
    </Page>
  );
}

function PendingTable({ rows, loading, empty, selectable, selected = [], onSelect, edits = {}, onEdit }) {
  const { t } = useOps();
  const f = useFormat();
  const all = rows.length > 0 && rows.every((r) => selected.includes(r._id));
  const val = (r, k) => edits[r._id]?.[k] ?? r[k];
  return (
    <div className="sw-table-scroll">
      <table className="sw-table sw-table-stack" aria-busy={loading}>
        <thead><tr>
          {selectable && <th className="sw-col-check"><input type="checkbox" aria-label={t('selectAll')} checked={all} onChange={(e) => onSelect(e.target.checked ? rows.map((r) => r._id) : [])} /></th>}
          <th>{t('colOrder')}</th><th>{t('tracking')}</th><th>{t('deliveredOn')}</th><th>{t('colStatus')}</th>
          <th className="sw-col-num">{t('codCollected')}</th><th className="sw-col-num">{t('agencyFees')}</th><th className="sw-col-num">{t('expectedRemittance')}</th>{selectable && <th className="sw-col-num">{t('amountReceived')}</th>}
        </tr></thead>
        <tbody>{loading && !rows.length ? <SkeletonRows rows={5} columns={9} /> : rows.map((r) => {
          const expected = Number(val(r, 'collected')) - Number(val(r, 'fees')) - (r.alreadyReceived || 0);
          return (
            <tr key={r._id} aria-selected={selected.includes(r._id)}>
              {selectable && <td className="sw-col-check"><input type="checkbox" aria-label={t('selectOrder', { number: r.orderNumber })} checked={selected.includes(r._id)} onChange={(e) => onSelect(e.target.checked ? [...selected, r._id] : selected.filter((id) => id !== r._id))} /></td>}
              <td className="sw-primary-cell"><Link to={`${commerceRoutes.orders}/${r._id}`} className="hover:underline"><Ltr>{r.orderNumber}</Ltr></Link><span className="sw-sub">{r.customer}</span></td>
              <td data-label={t('tracking')}>{r.trackingNumber ? <Ltr>{r.trackingNumber}</Ltr> : '—'}</td>
              <td data-label={t('deliveredOn')}>{r.deliveredAt ? f.date(r.deliveredAt, false) : r.lifecycle === 'RETURNED' ? t('status_RETURNED') : '—'}</td>
              <td data-label={t('colStatus')}><DimensionBadge dimension="settlement" value={r.status} /></td>
              {selectable ? <>
                <td className="sw-col-num"><input className="sw-inline-input sw-inline-num" type="number" dir="ltr" aria-label={t('codCollected')} value={val(r, 'collected')} onChange={(e) => onEdit(r._id, { collected: e.target.value })} /></td>
                <td className="sw-col-num"><input className="sw-inline-input sw-inline-num" type="number" dir="ltr" aria-label={t('agencyFees')} value={val(r, 'fees')} onChange={(e) => onEdit(r._id, { fees: e.target.value })} /></td>
                <td className="sw-col-num">{f.money(expected)}</td>
                <td className="sw-col-num"><input className="sw-inline-input sw-inline-num" type="number" dir="ltr" aria-label={t('amountReceived')} placeholder={String(Math.round(expected))} value={edits[r._id]?.received ?? ''} onChange={(e) => onEdit(r._id, { received: e.target.value })} /></td>
              </> : <>
                <td className="sw-col-num">{f.money(r.collected)}</td><td className="sw-col-num">{f.money(r.fees)}</td><td className="sw-col-num font-semibold">{f.money(r.expected)}</td>
              </>}
            </tr>
          );
        })}</tbody>
      </table>
      {!loading && !rows.length && <EmptyState icon={Wallet} title={empty} />}
    </div>
  );
}

export function NewSettlement() {
  const { t } = useOps();
  const f = useFormat();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const agencies = useAgencies();
  const [agency, setAgency] = useState(params.get('agency') || '');
  const [includeUntracked, setUntracked] = useState(false);
  const pending = useRemote(agency ? `/settlements/pending?agency=${encodeURIComponent(agency)}&includeUntracked=${includeUntracked}` : null);
  const rows = useMemo(() => pending.data || [], [pending.data]);
  const [selected, setSelected] = useState([]);
  const [edits, setEdits] = useState({});
  const [form, setForm] = useState({ reference: '', receivedAt: new Date().toISOString().slice(0, 10), method: 'BANK_TRANSFER', amount: '', note: '' });
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const dirty = selected.length > 0;
  useAdminNavigationGuard(dirty && !busy, t('leaveUnsaved'));
  useEffect(() => { if (!agency && agencies[0]) setAgency(agencies[0]); }, [agencies, agency]);
  useEffect(() => { setSelected([]); setEdits({}); }, [agency]);
  const chosen = rows.filter((r) => selected.includes(r._id));
  const lineReceived = (r) => {
    const e = edits[r._id] || {};
    const expected = Number(e.collected ?? r.collected) - Number(e.fees ?? r.fees) - (r.alreadyReceived || 0);
    return e.received !== undefined && e.received !== '' ? Number(e.received) : expected;
  };
  const totalReceived = chosen.reduce((s, r) => s + lineReceived(r), 0);
  const amount = form.amount === '' ? totalReceived : Number(form.amount);
  const difference = amount - totalReceived;

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setFailure('');
    try {
      const result = await commerce('/settlements', 'post', {
        agency, amount, method: form.method, receivedAt: new Date(form.receivedAt).toISOString(),
        ...(form.reference.trim() ? { reference: form.reference.trim() } : {}), ...(form.note.trim() ? { note: form.note.trim() } : {}),
        lines: chosen.map((r) => {
          const e = edits[r._id] || {};
          return { orderId: r._id, collected: Number(e.collected ?? r.collected), fees: Number(e.fees ?? r.fees), received: lineReceived(r) };
        }),
      });
      toast.success(t('settlementRecorded', { number: result.number }));
      setSelected([]);
      navigate(`${commerceRoutes.settlements}/${result._id}`, { replace: true });
    } catch (e) { setFailure(message(e)); } finally { setBusy(false); }
  }
  return (
    <Page width="wide" title={t('recordRemittance')} subtitle={t('recordRemittanceHint')}>
      {failure && <Banner tone="critical" title={failure} onDismiss={() => setFailure('')} />}
      <form onSubmit={save} className="grid gap-4">
        <Card>
          <div className="sw-form-grid">
            <Field label={t('agency')}><select value={agency} onChange={(e) => setAgency(e.target.value)}>{[...new Set([...agencies, agency].filter(Boolean))].map((a) => <option key={a} value={a}>{a}</option>)}</select></Field>
            <Field label={t('reference')} help={t('optional')}><input dir="ltr" value={form.reference} maxLength={150} onChange={(e) => setForm({ ...form, reference: e.target.value })} /></Field>
            <Field label={t('receivedOn')}><input type="date" value={form.receivedAt} onChange={(e) => setForm({ ...form, receivedAt: e.target.value })} /></Field>
            <Field label={t('paymentMethod')}><select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>{['BANK_TRANSFER', 'CASH', 'CHEQUE', 'OTHER'].map((m) => <option key={m} value={m}>{t(`method_${m}`)}</option>)}</select></Field>
          </div>
          <label className="sw-check mt-3"><input type="checkbox" checked={includeUntracked} onChange={(e) => setUntracked(e.target.checked)} />{t('includeOlderDeliveries')}</label>
        </Card>
        <Card title={t('ordersInRemittance')} flush actions={<button type="button" className="sw-btn sw-btn-sm" disabled={!rows.length} onClick={() => downloadCsv(`settlement-${agency}.csv`, [[t('colOrder'), t('tracking'), t('codCollected'), t('agencyFees'), t('expectedRemittance')], ...rows.map((r) => [r.orderNumber, r.trackingNumber, r.collected, r.fees, r.expected])])}>{t('export')}</button>}>
          <PendingTable rows={rows} loading={pending.loading} empty={t('nothingOutstanding')} selectable selected={selected} onSelect={setSelected} edits={edits} onEdit={(id, patch) => setEdits((cur) => ({ ...cur, [id]: { ...cur[id], ...patch } }))} />
        </Card>
        <Card>
          <div className="sw-columns !grid-cols-[minmax(0,1fr)_320px] max-[900px]:!grid-cols-1">
            <Field label={t('note')} help={t('optional')}><textarea value={form.note} maxLength={2000} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
            <div>
              <dl className="sw-amounts">
                <div><dt>{t('ordersSelected')}</dt><dd>{f.number(chosen.length)}</dd></div>
                <div><dt>{t('linesTotal')}</dt><dd>{f.money(totalReceived)}</dd></div>
              </dl>
              <Field label={t('amountReceived')} help={t('amountReceivedHelp')}><input type="number" dir="ltr" placeholder={String(Math.round(totalReceived))} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
              {Math.abs(difference) > 0.5 && <p className="mt-2 text-[12.5px] font-semibold text-[var(--sw-critical)]">{t('remittanceDifference', { amount: f.money(difference) })}</p>}
              <button type="submit" className="sw-btn sw-btn-primary mt-3 w-full justify-center" disabled={busy || !chosen.length}>{busy ? t('working') : t('saveSettlement')}</button>
            </div>
          </div>
        </Card>
      </form>
    </Page>
  );
}

export function SettlementDetail() {
  const { id } = useParams();
  const { t } = useOps();
  const f = useFormat();
  const { data: s, error } = useRemote(`/settlements/${id}`);
  if (!s) return <Page title={t('settlement')}>{error ? <Banner tone="critical" title={error} /> : <div className="sw-card h-48 animate-pulse" />}</Page>;
  return (
    <Page width="wide" title={<Ltr>{s.number}</Ltr>} titleMeta={<Badge tone={s.status === 'BALANCED' ? 'success' : 'critical'}>{t(`settleStatus_${s.status}`)}</Badge>} subtitle={`${s.agency} · ${f.date(s.receivedAt, false)}`}>
      <div className="sw-stats">
        <StatTile label={t('codCollected')} value={f.money(s.totals?.collected)} />
        <StatTile label={t('agencyFees')} value={f.money(s.totals?.fees)} />
        <StatTile label={t('expectedRemittance')} value={f.money(s.totals?.expected)} />
        <StatTile emphasis label={t('amountReceived')} value={f.money(s.amount)} hint={s.totals?.difference ? t('remittanceDifference', { amount: f.money(s.totals.difference) }) : undefined} tone={s.totals?.difference ? 'critical' : undefined} />
      </div>
      <Card title={t('ordersInRemittance')} flush>
        <table className="sw-table sw-table-stack">
          <thead><tr><th>{t('colOrder')}</th><th className="sw-col-num">{t('codCollected')}</th><th className="sw-col-num">{t('agencyFees')}</th><th className="sw-col-num">{t('expectedRemittance')}</th><th className="sw-col-num">{t('amountReceived')}</th><th>{t('colStatus')}</th></tr></thead>
          <tbody>{s.lines.map((l) => (
            <tr key={l.orderId}>
              <td className="sw-primary-cell"><Link className="hover:underline" to={`${commerceRoutes.orders}/${l.orderId}`}><Ltr>{l.orderNumber}</Ltr></Link></td>
              <td className="sw-col-num">{f.money(l.collected)}</td><td className="sw-col-num">{f.money(l.fees)}</td><td className="sw-col-num">{f.money(l.expected)}</td><td className="sw-col-num font-semibold">{f.money(l.received)}</td>
              <td><DimensionBadge dimension="settlement" value={l.status} /></td>
            </tr>
          ))}</tbody>
        </table>
      </Card>
      {(s.reference || s.note) && <Card><DescriptionList items={[[t('reference'), s.reference && <Ltr key="r">{s.reference}</Ltr>], [t('paymentMethod'), t(`method_${s.method}`)], [t('note'), s.note]]} /></Card>}
    </Page>
  );
}
