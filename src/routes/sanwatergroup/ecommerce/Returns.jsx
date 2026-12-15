// Returns and exchanges: requests, approval, return shipping, reception and
// the inspection that decides, line by line, whether units go back to stock,
// to quarantine, to damaged stock or are discarded. Nothing is restocked
// before that decision.
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeftRight, CheckCircle2, Package, PackageCheck, RotateCcw, SearchCheck, Truck, XCircle } from 'lucide-react';
import useDebouncedValue from '@/hooks/useDebouncedValue';
import { usePermissions } from '@/hooks/usePermissions';
import { commerceRoutes } from '@/configs/routes/routesConfig';
import { commerce } from '@/services/ecommerce';
import { message, useRemote } from '@/components/ecommerce/shared';
import {
  Badge, Banner, Card, ConfirmDialog, DescriptionList, Dialog, EmptyState, Field, IndexTabs, Ltr, Page, Pagination, SearchField, SkeletonRows,
  displayPhone, useFormat, useOps,
} from '@/components/admin/ui';
import { INSPECTION_DECISIONS, ITEM_CONDITIONS, RETURN_TONE } from '@/components/admin/orderMeta';
import { useAgencies, useStaffNames } from '@/components/admin/opsUi';

const GROUPS = {
  REQUESTED: 'REQUESTED',
  progress: 'APPROVED,RETURNING',
  inspect: 'RECEIVED,INSPECTING',
  COMPLETED: 'COMPLETED',
  closed: 'REJECTED,CANCELLED',
  all: '',
};
const PAGE_SIZE = 25;

export function ReturnStatus({ status }) {
  const { t } = useOps();
  return <Badge tone={RETURN_TONE(status)}>{t(`rstatus_${status}`)}</Badge>;
}

export default function Returns() {
  const { t } = useOps();
  const f = useFormat();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = params.get('status');
  const tab = Object.entries(GROUPS).find(([, v]) => v === status)?.[0] || (status ? 'all' : 'all');
  const input = params.get('search') || '';
  const search = useDebouncedValue(input.trim());
  const page = Math.max(1, Number(params.get('page')) || 1);
  const query = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE), ...(status ? { status } : {}), ...(search ? { search } : {}) });
  const { data, error, loading, reload } = useRemote(`/returns?${query}`);
  const rows = data?.returns || [];
  const counts = data?.counts || {};
  const sum = (list) => list.split(',').reduce((s, k) => s + (counts[k] || 0), 0);
  const set = (changes) => setParams((cur) => { const next = new URLSearchParams(cur); for (const [k, v] of Object.entries(changes)) { if (v) next.set(k, v); else next.delete(k); } if (!('page' in changes)) next.delete('page'); return next; }, { replace: 'search' in changes });
  return (
    <Page width="wide" title={t('navReturns')} subtitle={t('returnsSubtitle')}>
      <div className="sw-card">
        <IndexTabs label={t('navReturns')} value={tab} onChange={(key) => set({ status: GROUPS[key] })}
          items={[
            { key: 'all', label: t('tabAll') },
            { key: 'REQUESTED', label: t('rgroup_requested'), count: counts.REQUESTED || 0 },
            { key: 'progress', label: t('rgroup_progress'), count: sum(GROUPS.progress) },
            { key: 'inspect', label: t('rgroup_inspect'), count: sum(GROUPS.inspect) },
            { key: 'COMPLETED', label: t('rgroup_completed') },
            { key: 'closed', label: t('rgroup_closed') },
          ]} />
        <div className="sw-toolbar"><SearchField value={input} onChange={(v) => set({ search: v })} placeholder={t('searchReturns')} /></div>
        {error && <div className="p-3"><Banner tone="critical" title={error} action={<button type="button" className="sw-btn sw-btn-sm" onClick={reload}>{t('retry')}</button>} /></div>}
        <div className="sw-table-scroll">
          <table className="sw-table sw-table-stack" aria-busy={loading}>
            <thead><tr><th>{t('returnCol')}</th><th>{t('colOrder')}</th><th>{t('colCustomer')}</th><th>{t('returnType')}</th><th>{t('returnReason')}</th><th className="sw-col-num">{t('units')}</th><th className="sw-col-num">{t('refund')}</th><th>{t('colStatus')}</th><th>{t('colDate')}</th></tr></thead>
            <tbody>
              {loading && !rows.length ? <SkeletonRows rows={6} columns={9} /> : rows.map((r) => (
                <tr key={r._id} className="sw-row-link" onClick={(e) => { if (!e.target.closest('a,button')) navigate(`${commerceRoutes.returns}/${r._id}`); }}>
                  <td className="sw-primary-cell"><Link to={`${commerceRoutes.returns}/${r._id}`} className="hover:underline"><Ltr>{r.number}</Ltr></Link>{r.overdue && <span className="sw-sub text-[var(--sw-warning)]">{t('inspectionOverdue')}</span>}</td>
                  <td data-label={t('colOrder')}><Link to={`${commerceRoutes.orders}/${r.orderId}`} className="sw-link"><Ltr>{r.orderNumber}</Ltr></Link></td>
                  <td data-label={t('colCustomer')}>{r.customer?.name}<span className="sw-sub"><Ltr>{displayPhone(r.customer?.phone)}</Ltr></span></td>
                  <td data-label={t('returnType')}>{t(`rtype_${r.type}`)}{r.full && <span className="sw-sub">{t('fullReturn')}</span>}</td>
                  <td data-label={t('returnReason')}>{t(`rreason_${r.reason}`)}</td>
                  <td data-label={t('units')} className="sw-col-num">{r.lines.reduce((s, l) => s + l.quantity, 0)}</td>
                  <td data-label={t('refund')} className="sw-col-num">{r.refund?.approved ? f.money(r.refund.approved) : '—'}</td>
                  <td data-label={t('colStatus')}><ReturnStatus status={r.status} /></td>
                  <td data-label={t('colDate')}>{f.date(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && !error && !rows.length && <EmptyState icon={RotateCcw} title={t('noReturns')} description={t('noReturnsHint')} />}
        <Pagination page={page} pageSize={PAGE_SIZE} total={data?.count || 0} onChange={(n) => set({ page: n > 1 ? String(n) : '' })} />
      </div>
    </Page>
  );
}

export function ReturnDetail() {
  const { id } = useParams();
  const { t } = useOps();
  const f = useFormat();
  const { can } = usePermissions();
  const { names } = useStaffNames();
  const { data, error, reload } = useRemote(`/returns/${id}`);
  const [saved, setSaved] = useState(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [dialog, setDialog] = useState(null);
  const r = saved && saved._id === id && (!data || saved.revision >= data.revision) ? { ...data, ...saved, order: data?.order } : data;
  const manage = can('ecommerce.returns');

  async function act(body, success) {
    setBusy(true);
    setFailure('');
    try {
      const updated = await commerce(`/returns/${id}/actions`, 'post', { ...body, revision: r.revision });
      setSaved(updated);
      toast.success(success);
      setDialog(null);
      reload();
    } catch (e) {
      setFailure(message(e));
      if (e.response?.status === 409) { setSaved(null); reload(); }
    } finally { setBusy(false); }
  }
  async function replacement() {
    setBusy(true);
    try {
      const created = await commerce(`/returns/${id}/replacement`, 'post', { items: r.lines.map((l) => ({ productId: String(l.productId), variantId: l.variantId, quantity: l.quantity, unitPrice: 0 })) });
      toast.success(t('replacementCreated', { number: created.orderNumber }));
      reload();
    } catch (e) { setFailure(message(e)); } finally { setBusy(false); }
  }
  if (!r) return <Page title={t('navReturns')}>{error ? <Banner tone="critical" title={error} /> : <div className="sw-card h-64 animate-pulse" />}</Page>;

  const primary = !manage ? null
    : r.status === 'REQUESTED' ? <button type="button" className="sw-btn sw-btn-primary" disabled={busy} onClick={() => setDialog('approve')}><CheckCircle2 aria-hidden="true" />{t('approveReturn')}</button>
      : r.status === 'APPROVED' ? <button type="button" className="sw-btn sw-btn-primary" disabled={busy} onClick={() => setDialog('ship')}><Truck aria-hidden="true" />{t('returnShipping')}</button>
        : r.status === 'RETURNING' ? <button type="button" className="sw-btn sw-btn-primary" disabled={busy} onClick={() => act({ action: 'receive' }, t('toastSaved'))}><PackageCheck aria-hidden="true" />{t('markReturnReceived')}</button>
          : ['RECEIVED', 'INSPECTING'].includes(r.status) ? <button type="button" className="sw-btn sw-btn-primary" disabled={busy} onClick={() => setDialog('inspect')}><SearchCheck aria-hidden="true" />{t('actInspectReturn')}</button>
            : null;
  return (
    <Page width="wide" title={<Ltr>{r.number}</Ltr>} titleMeta={<><ReturnStatus status={r.status} /><Badge tone="neutral" dot={false}>{t(`rtype_${r.type}`)}</Badge></>}
      subtitle={<>{t('forOrder')} <Link className="sw-link" to={`${commerceRoutes.orders}/${r.orderId}`}><Ltr>{r.orderNumber}</Ltr></Link> · {f.date(r.createdAt)}</>}
      primaryAction={primary}
      secondaryActions={manage && <>
        {r.status === 'APPROVED' && <button type="button" className="sw-btn" disabled={busy} onClick={() => act({ action: 'receive' }, t('toastSaved'))}>{t('markReturnReceived')}</button>}
        {['REQUESTED', 'APPROVED'].includes(r.status) && <button type="button" className="sw-btn" disabled={busy} onClick={() => setDialog('reject')}><XCircle aria-hidden="true" />{t('rejectReturn')}</button>}
        {r.type === 'EXCHANGE' && !r.exchangeOrderId && !['REQUESTED', 'REJECTED', 'CANCELLED'].includes(r.status) && can('ecommerce.create') && <button type="button" className="sw-btn" disabled={busy} onClick={replacement}><ArrowLeftRight aria-hidden="true" />{t('createReplacement')}</button>}
      </>}>
      {failure && <Banner tone="critical" title={failure} onDismiss={() => setFailure('')} />}
      {r.overdue && <Banner tone="warning" title={t('inspectionOverdue')} />}
      <div className="sw-columns">
        <div>
          <Card title={t('returnedItems')}>
            {r.lines.map((l) => (
              <div key={`${l.productId}:${l.variantId}`} className="sw-line-item">
                <span className="sw-thumb"><Package size={18} aria-hidden="true" /></span>
                <div className="min-w-0">
                  <p className="font-semibold">{l.name}</p>
                  <p className="sw-sub">{[Object.values(l.options || {}).join(' / '), l.sku].filter(Boolean).join(' · ')}</p>
                  {l.decision !== 'PENDING' && <p className="sw-sub">{t(`cond_${l.condition}`)} → <strong>{t(`decision_${l.decision}`)}</strong></p>}
                </div>
                <span className="sw-num text-[var(--sw-muted)]">{f.money(l.unitPrice)} × {l.quantity}</span>
                <span className="sw-num font-semibold">{f.money(l.unitPrice * l.quantity)}</span>
              </div>
            ))}
            <p className="sw-sub mt-3">{r.status === 'COMPLETED' ? t('stockDecided') : t('returnStockNote')}</p>
          </Card>
          <Card title={t('timeline')}>
            <ol className="sw-timeline">{[...(r.history || [])].reverse().map((h, i) => (
              <li key={`${h.at}:${i}`}><span className="sw-timeline-dot"><RotateCcw aria-hidden="true" /></span>
                <div className="sw-timeline-body"><p>{t(`rev_${h.kind}`)}{h.actor && names.get(String(h.actor)) && <span className="sw-muted"> · {names.get(String(h.actor))}</span>}</p>{(h.note || h.orderNumber) && <p className="sw-sub">{h.note || <Ltr>{h.orderNumber}</Ltr>}</p>}</div>
                <time dateTime={h.at}>{f.date(h.at)}</time></li>
            ))}</ol>
          </Card>
        </div>
        <div>
          <Card title={t('summary')}>
            <DescriptionList items={[
              [t('returnReason'), t(`rreason_${r.reason}`)],
              r.reasonNote && [t('note'), r.reasonNote],
              [t('colCustomer'), <span key="c">{r.customer?.name} · <Ltr>{displayPhone(r.customer?.phone)}</Ltr></span>],
              [t('fullReturn'), r.full ? t('yes') : t('no')],
              [t('responsible'), names.get(String(r.responsible)) || '—'],
              r.exchangeOrderId && [t('replacementOrder'), <Link key="x" className="sw-link" to={`${commerceRoutes.orders}/${r.exchangeOrderId}`}>{t('viewOrder')}</Link>],
            ]} />
          </Card>
          <Card title={t('refund')}>
            <dl className="sw-amounts">
              <div><dt>{t('refundRequested')}</dt><dd>{f.money(r.refund?.requested)}</dd></div>
              <div><dt>{t('refundApproved')}</dt><dd>{f.money(r.refund?.approved)}</dd></div>
              <div className="sw-total-strong"><dt>{t('refunded')}</dt><dd>{f.money(r.refund?.refunded)}</dd></div>
            </dl>
            {r.refund?.approved > r.refund?.refunded && can('ecommerce.payment') && <Link className="sw-btn sw-btn-sm mt-3" to={`${commerceRoutes.orders}/${r.orderId}?refund=1`}>{t('recordRefundOnOrder')}</Link>}
          </Card>
          <Card title={t('returnShipping')}>
            <DescriptionList items={[
              [t('agency'), r.shipping?.agency], [t('tracking'), r.shipping?.trackingNumber && <Ltr key="t">{r.shipping.trackingNumber}</Ltr>],
              [t('returnCost'), f.money(r.shipping?.cost || 0)], [t('paidBy'), r.shipping?.paidBy && t(`paidBy_${r.shipping.paidBy}`)],
            ]} />
          </Card>
          {r.inspection?.at && <Card title={t('inspection')}><DescriptionList items={[[t('result'), t(`inspect_${r.inspection.result}`)], [t('note'), r.inspection.note], [t('inspectedBy'), names.get(String(r.inspection.by))], [t('colDate'), f.date(r.inspection.at)]]} /></Card>}
        </div>
      </div>
      {dialog === 'approve' && <ApproveDialog r={r} busy={busy} onClose={() => setDialog(null)} onSave={(refundApproved) => act({ action: 'approve', ...(r.type !== 'EXCHANGE' ? { refundApproved } : {}) }, t('toastSaved'))} />}
      {dialog === 'reject' && <ConfirmDialog title={t('rejectReturn')} tone="critical" confirmLabel={t('rejectReturn')} busy={busy} reasonLabel={t('reasonLabel')} reasonRequired onClose={() => setDialog(null)} onConfirm={(note) => act({ action: 'reject', note }, t('toastSaved'))}><p>{t('rejectReturnBody')}</p></ConfirmDialog>}
      {dialog === 'ship' && <ReturnShippingDialog r={r} busy={busy} onClose={() => setDialog(null)} onSave={(shipping) => act({ action: 'ship', shipping }, t('toastSaved'))} />}
      {dialog === 'inspect' && <InspectionDialog r={r} busy={busy} onClose={() => setDialog(null)} onSave={(body) => act({ action: 'inspect', ...body }, t('toastInspected'))} />}
    </Page>
  );
}

function ApproveDialog({ r, busy, onClose, onSave }) {
  const { t } = useOps();
  const f = useFormat();
  const [amount, setAmount] = useState(String(r.refund?.requested ?? 0));
  return (
    <ConfirmDialog title={t('approveReturn')} confirmLabel={t('approveReturn')} busy={busy} onClose={onClose} onConfirm={() => onSave(Number(amount) || 0)}>
      {r.type === 'EXCHANGE' ? <p>{t('approveExchangeBody')}</p> : (
        <Field label={t('refundApproved')} help={t('refundRequestedHelp', { amount: f.money(r.refund?.requested) })}><input type="number" min="0" dir="ltr" value={amount} autoFocus onChange={(e) => setAmount(e.target.value)} /></Field>
      )}
    </ConfirmDialog>
  );
}

function ReturnShippingDialog({ r, busy, onClose, onSave }) {
  const { t } = useOps();
  const agencies = useAgencies();
  const [v, setV] = useState({ agency: r.shipping?.agency || agencies[0] || '', trackingNumber: r.shipping?.trackingNumber || '', cost: String(r.shipping?.cost || ''), paidBy: r.shipping?.paidBy || 'STORE' });
  return (
    <Dialog title={t('returnShipping')} onClose={onClose}
      footer={<><button type="button" className="sw-btn" onClick={onClose}>{t('cancel')}</button><button type="submit" form="return-ship" className="sw-btn sw-btn-primary" disabled={busy}>{t('save')}</button></>}>
      <form id="return-ship" className="sw-form-grid" onSubmit={(e) => { e.preventDefault(); onSave({ agency: v.agency, trackingNumber: v.trackingNumber.trim(), cost: Number(v.cost) || 0, paidBy: v.paidBy }); }}>
        <Field label={t('agency')}><input list="return-agencies" value={v.agency} onChange={(e) => setV({ ...v, agency: e.target.value })} /></Field>
        <datalist id="return-agencies">{agencies.map((a) => <option key={a} value={a} />)}</datalist>
        <Field label={t('tracking')} help={t('optional')}><input dir="ltr" value={v.trackingNumber} onChange={(e) => setV({ ...v, trackingNumber: e.target.value })} /></Field>
        <Field label={t('returnCost')}><input type="number" min="0" dir="ltr" value={v.cost} onChange={(e) => setV({ ...v, cost: e.target.value })} /></Field>
        <Field label={t('paidBy')}><select value={v.paidBy} onChange={(e) => setV({ ...v, paidBy: e.target.value })}>{['STORE', 'CUSTOMER', 'AGENCY'].map((p) => <option key={p} value={p}>{t(`paidBy_${p}`)}</option>)}</select></Field>
      </form>
    </Dialog>
  );
}

function InspectionDialog({ r, busy, onClose, onSave }) {
  const { t } = useOps();
  const f = useFormat();
  const [lines, setLines] = useState(() => r.lines.map((l) => ({ productId: String(l.productId), variantId: l.variantId, name: l.name, quantity: l.quantity, condition: 'GOOD', decision: 'RESTOCK' })));
  const [note, setNote] = useState('');
  const [refund, setRefund] = useState(String(r.refund?.approved ?? 0));
  const [cost, setCost] = useState(String(r.shipping?.cost ?? 0));
  const update = (index, patch) => setLines((cur) => cur.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  const restocked = useMemo(() => lines.filter((l) => l.decision === 'RESTOCK').reduce((s, l) => s + l.quantity, 0), [lines]);
  return (
    <Dialog size="lg" title={t('actInspectReturn')} onClose={onClose}
      footer={<><button type="button" className="sw-btn" onClick={onClose}>{t('cancel')}</button><button type="submit" form="inspect-form" className="sw-btn sw-btn-primary" disabled={busy}>{t('completeInspection')}</button></>}>
      <form id="inspect-form" className="grid gap-4" onSubmit={(e) => {
        e.preventDefault();
        onSave({ lines: lines.map(({ productId, variantId, condition, decision }) => ({ productId, variantId, condition, decision })), ...(note.trim() ? { note: note.trim() } : {}), ...(r.type !== 'EXCHANGE' ? { refundApproved: Number(refund) || 0 } : {}), returnCost: Number(cost) || 0 });
      }}>
        <table className="sw-table">
          <thead><tr><th>{t('product')}</th><th className="sw-col-num">{t('units')}</th><th>{t('condition')}</th><th>{t('stockDecision')}</th></tr></thead>
          <tbody>{lines.map((l, i) => (
            <tr key={`${l.productId}:${l.variantId}`}>
              <td>{l.name}</td><td className="sw-col-num">{l.quantity}</td>
              <td><select className="sw-inline-input" aria-label={t('condition')} value={l.condition} onChange={(e) => update(i, { condition: e.target.value, ...(['DAMAGED', 'DEFECTIVE'].includes(e.target.value) ? { decision: 'DAMAGED' } : {}) })}>{ITEM_CONDITIONS.map((c) => <option key={c} value={c}>{t(`cond_${c}`)}</option>)}</select></td>
              <td><select className="sw-inline-input" aria-label={t('stockDecision')} value={l.decision} onChange={(e) => update(i, { decision: e.target.value })}>{INSPECTION_DECISIONS.map((d) => <option key={d} value={d}>{t(`decision_${d}`)}</option>)}</select></td>
            </tr>
          ))}</tbody>
        </table>
        <p className="sw-sub">{t('inspectionSummary', { count: restocked })}</p>
        <div className="sw-form-grid">
          {r.type !== 'EXCHANGE' && <Field label={t('refundApproved')} help={t('refundRequestedHelp', { amount: f.money(r.refund?.requested) })}><input type="number" min="0" dir="ltr" value={refund} onChange={(e) => setRefund(e.target.value)} /></Field>}
          <Field label={t('returnCost')}><input type="number" min="0" dir="ltr" value={cost} onChange={(e) => setCost(e.target.value)} /></Field>
          <Field label={t('note')} help={t('optional')} className="sw-span-2"><textarea value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
      </form>
    </Dialog>
  );
}
