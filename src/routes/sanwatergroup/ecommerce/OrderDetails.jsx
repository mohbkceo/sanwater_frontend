import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  AlertTriangle, ArrowRight, Ban, Calendar, CheckCircle2, CircleDot, Copy, CreditCard, Edit3, Factory, Flag, MessageCircle,
  MessageSquare, Package, PackageCheck, Phone, PhoneOff, RotateCcw, Truck, UserPlus, Wrench, Hand, Boxes, ArrowLeftRight, Wallet, Undo2,
} from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import { commerceRoutes } from '@/configs/routes/routesConfig';
import { useRemote, message, toLocalDateTime } from '@/components/ecommerce/shared';
import ActionMenu from '@/components/dashboard/ActionMenu';
import { refreshNewOrderCount } from '@/components/dashboard/navigation';
import { channelKey } from '@/lib/i18n_commerce';
import {
  Badge, Banner, Card, ConfirmDialog, DescriptionList, Dialog, Field, Ltr, Page, copyText, displayPhone, useFormat, useOps,
} from '@/components/admin/ui';
import {
  ACTION_KEY, CONFIRMATION_OUTCOMES, EXCEPTION_TARGETS, ISSUE_TYPES, MANUAL_STAGES, OUTCOME_KEY, REASON_TARGETS, RETURN_TONE, dimKey, lastOrdersQuery, nextStep, statusKey,
} from '@/components/admin/orderMeta';
import { DeliveryDialog, DimensionBadge, DimensionSummary, HoldDialog, ReturnDialog } from '@/components/admin/opsUi';
import { commerce } from '@/services/ecommerce';
import { nextOrder, orderAction } from '@/components/admin/orderApi';
import { AssignDialog, PaymentBadge, StatusBadge } from './OrdersList';

const WHATSAPP = 'WhatsApp';
const STAGE_DEFAULT = 'PENDING';
const AUTO_NEXT_KEY = 'sanwater.orders.autoNext';
const readAutoNext = () => { try { return localStorage.getItem(AUTO_NEXT_KEY) !== 'false'; } catch { return true; } };

export default function OrderDetails() {
  const { id } = useParams();
  const { t, raw } = useOps();
  const f = useFormat();
  const { can } = usePermissions();
  const navigate = useNavigate();
  const { data: remote, error, reload } = useRemote(`/orders/${id}`);
  const staff = useRemote('/staff');
  const [order, setOrder] = useState(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [dialog, setDialog] = useState(null);
  const [next, setNext] = useState(undefined);
  const [autoNext, setAutoNext] = useState(readAutoNext);
  const o = order && order._id === id && (!remote || order.revision >= remote.revision) ? order : remote;
  const query = useMemo(() => lastOrdersQuery(), []);
  const staffName = useMemo(() => new Map((staff.data || []).map((u) => [String(u._id), u.fullName])), [staff.data]);
  const history = useRemote(o?.customerId && can('ecommerce.customers') ? `/customers/${o.customerId}?limit=5` : null);
  const returnsList = useRemote(o?.returnIds?.length ? `/returns?orderId=${o._id}&limit=20` : null);
  const [search, setSearch] = useSearchParams();
  // Deep link from a return: open the refund dialog once.
  useEffect(() => {
    if (search.get('refund') && o && (o.availableOperations || []).includes('payment')) {
      setDialog({ kind: 'payment', paymentKind: 'refunded' });
      setSearch((cur) => { const next = new URLSearchParams(cur); next.delete('refund'); return next; }, { replace: true });
    }
  }, [search, o, setSearch]);

  useEffect(() => {
    let active = true;
    setNext(undefined);
    nextOrder(id, query).then((value) => { if (active) setNext(value); }).catch(() => { if (active) setNext(null); });
    return () => { active = false; };
  }, [id, query]);

  const goNext = () => next && navigate(`${commerceRoutes.orders}/${next.id}`, { replace: true });

  /** Runs one backend action; returns the updated order or null on failure. */
  async function act(data, success, { advance = false, base = o } = {}) {
    setBusy(true);
    setFailure('');
    try {
      const updated = await orderAction(base, data);
      setOrder(updated);
      refreshNewOrderCount(true);
      if (success) toast.success(success);
      setDialog(null);
      if (advance && autoNext && next) goNext();
      return updated;
    } catch (e) {
      setFailure(message(e));
      if (e.response?.status === 409) { setOrder(null); reload(); }
      return null;
    } finally {
      setBusy(false);
    }
  }
  const transition = (target, reason, opts) =>
    act({ action: 'transition', target, ...(reason ? { reason } : {}) }, t('toastStatus', { status: t(statusKey(target)) }), opts);

  if (!o) {
    return <Page title={t('orderDetails')}>{error ? <Banner tone="critical" title={error} action={<button type="button" className="sw-btn sw-btn-sm" onClick={reload}>{t('retry')}</button>} /> : <div className="sw-card h-64 animate-pulse" aria-busy="true" />}</Page>;
  }

  const step = nextStep(o, can);
  const ops = o.availableOperations || [];
  const exceptions = (o.availableActions || []).filter((target) => EXCEPTION_TARGETS.includes(target));
  const secondaryTransitions = (o.availableActions || []).filter((target) => !EXCEPTION_TARGETS.includes(target) && target !== step?.target);
  const openIssues = (o.issues || []).filter((i) => i.status === 'OPEN');
  const isNew = o.commercialStatus === 'NEW';

  function runStep() {
    if (!step) return;
    if (step.type === 'shipment') setDialog({ kind: 'shipment', thenShip: true });
    else if (step.type === 'operation') act({ action: step.action }, t('toastSaved'));
    else if (step.type === 'stage') act({ action: 'fulfillmentStage', stage: step.stage }, t('toastSaved'));
    else if (step.type === 'delivery') setDialog({ kind: 'delivery', initial: step.status || (o.commercialStatus === 'SHIPPED' ? 'DELIVERED' : o.commercialStatus === 'OUT_FOR_DELIVERY' ? 'DELIVERED' : undefined) });
    else if (step.type === 'payment') setDialog({ kind: 'payment', paymentKind: 'collected' });
    else if (step.type === 'refund') setDialog({ kind: 'payment', paymentKind: 'refunded' });
    else if (step.type === 'inspect') {
      const open = (returnsList.data?.returns || []).find((r) => ['RECEIVED', 'INSPECTING'].includes(r.status));
      navigate(open ? `${commerceRoutes.returns}/${open._id}` : `${commerceRoutes.returns}?status=RECEIVED,INSPECTING`);
    } else transition(step.target, undefined, { advance: step.target === 'CONFIRMED' });
  }
  const stages = (MANUAL_STAGES[o.commercialStatus] || []).filter((stage) => stage !== o.fulfillment?.stage && (stage !== 'AWAITING_PRODUCTION' || o.fulfillment?.requiresProduction));

  return (
    <Page
      width="wide"
      title={<Ltr>{o.orderNumber}</Ltr>}
      titleMeta={<><StatusBadge status={o.commercialStatus} /><PaymentBadge order={o} />{o.hold?.active && <Badge tone="warning">{t('onHold')}</Badge>}{o.important && <Badge tone="critical">{t('important')}</Badge>}</>}
      subtitle={<>{f.date(o.createdAt)} · {t('fromSource', { source: raw(`commerce.${o.source}`) })}{o.createdBy && staffName.get(String(o.createdBy)) ? ` · ${t('createdBy', { name: staffName.get(String(o.createdBy)) })}` : ''}</>}
      secondaryActions={<>
        <button type="button" className="sw-btn" onClick={goNext} disabled={!next} title={next ? t('nextOrderTitle', { number: next.orderNumber }) : t('noNextOrder')}>
          {t('nextOrder')}<ArrowRight aria-hidden="true" className="rtl:rotate-180" />
        </button>
        <ActionMenu label={t('moreActions')} trigger={<>{t('moreActions')}</>}>
          {isNew && can('ecommerce.edit') && ops.includes('edit') && <Link to={`${commerceRoutes.orders}/${o._id}/edit`}><Edit3 aria-hidden="true" />{t('editOrder')}</Link>}
          {secondaryTransitions.map((target) => <button key={target} type="button" disabled={busy} onClick={() => transition(target)}><CircleDot aria-hidden="true" />{t(ACTION_KEY[target])}</button>)}
          {ops.includes('shipment') && <button type="button" onClick={() => setDialog({ kind: 'shipment' })}><Truck aria-hidden="true" />{(o.shipment?.trackingNumber ? t('editShipment') : t('actRegisterShipment'))}</button>}
          {ops.includes('delivery') && <button type="button" onClick={() => setDialog({ kind: 'delivery' })}><Truck aria-hidden="true" />{t('updateDelivery')}</button>}
          {ops.includes('fulfillmentStage') && stages.map((stage) => <button key={stage} type="button" disabled={busy} onClick={() => act({ action: 'fulfillmentStage', stage }, t('toastSaved'))}><Boxes aria-hidden="true" />{t(`setStage_${stage}`)}</button>)}
          {o.commercialStatus === 'DELIVERED' && can('ecommerce.returns') && <button type="button" onClick={() => setDialog({ kind: 'return' })}><Undo2 aria-hidden="true" />{t('createReturn')}</button>}
          {ops.includes('hold') && <button type="button" onClick={() => setDialog({ kind: 'hold' })}><Hand aria-hidden="true" />{t('putOnHold')}</button>}
          {ops.includes('release') && <button type="button" disabled={busy} onClick={() => act({ action: 'release' }, t('toastSaved'))}><Hand aria-hidden="true" />{t('actReleaseHold')}</button>}
          {ops.includes('payment') && <button type="button" onClick={() => setDialog({ kind: 'payment', paymentKind: 'collected' })}><CreditCard aria-hidden="true" />{t('recordPayment')}</button>}
          {ops.includes('important') && <button type="button" disabled={busy} onClick={() => act({ action: 'important', important: !o.important }, t('toastSaved'))}><Flag aria-hidden="true" />{(o.important ? t('unmarkImportant') : t('markImportant'))}</button>}
          {ops.includes('issue') && <button type="button" onClick={() => setDialog({ kind: 'issue' })}><AlertTriangle aria-hidden="true" />{t('reportIssue')}</button>}
          {ops.includes('restock') && <button type="button" onClick={() => setDialog({ kind: 'restock' })}><RotateCcw aria-hidden="true" />{t('restock')}</button>}
          {exceptions.length > 0 && <div className="sw-menu-sep" />}
          {exceptions.map((target) => (
            <button key={target} type="button" className={target === 'CANCELLED' ? 'text-[var(--sw-critical)]' : ''} onClick={() => setDialog({ kind: 'exception', target })}>
              {target === 'CANCELLED' ? <Ban aria-hidden="true" /> : target === 'RETURNING' ? <RotateCcw aria-hidden="true" /> : <PhoneOff aria-hidden="true" />}{t(ACTION_KEY[target])}
            </button>
          ))}
        </ActionMenu>
      </>}
      primaryAction={step && <button type="button" className="sw-btn sw-btn-primary" disabled={busy} onClick={runStep}>{t(step.label)}</button>}
    >
      {failure && <Banner tone="critical" title={failure} onDismiss={() => setFailure('')} />}
      {o.hold?.active && <Banner tone="warning" title={t('orderOnHold')} action={ops.includes('release') && <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={() => act({ action: 'release' }, t('toastSaved'))}>{t('actReleaseHold')}</button>}>{o.hold.reason}{o.hold.by && staffName.get(String(o.hold.by)) ? ` — ${staffName.get(String(o.hold.by))}` : ''}</Banner>}
      {openIssues.some((i) => i.blocking || i.severity === 'CRITICAL') && <Banner tone="warning" title={t('blockedByIssue')}>{t('blockedByIssueHint')}</Banner>}
      {o.fulfillment?.stage === 'LEGACY_UNINITIALIZED' && <Banner tone="warning" title={t('legacyOrder')} />}

      <Card title={t('situation')} actions={step && <span className="sw-sub">{t('nextStepIs', { step: t(step.label) })}</span>}><DimensionSummary order={o} /></Card>
      <div className="sw-columns">
        <div>
          {isNew && ops.includes('confirmation') && (
            <ConfirmationCard order={o} busy={busy} autoNext={autoNext} hasNext={Boolean(next)}
              setAutoNext={(value) => { setAutoNext(value); try { localStorage.setItem(AUTO_NEXT_KEY, String(value)); } catch { /* optional */ } }}
              canConfirm={o.availableActions?.includes('CONFIRMED')}
              canCancel={o.availableActions?.includes('CANCELLED')}
              onConfirm={() => transition('CONFIRMED', undefined, { advance: true })}
              onOutcome={(outcome) => {
                if (outcome === 'POSTPONED' || outcome === 'FOLLOW_UP') setDialog({ kind: 'followUp', outcome });
                else if (outcome === 'REFUSED') setDialog({ kind: 'refused' });
                else act({ action: 'confirmation', outcome }, t('toastOutcome', { outcome: t(OUTCOME_KEY[outcome]) }), { advance: true });
              }}
            />
          )}

          <Card title={t('products')} actions={<>{['NEW', 'CONFIRMED', 'PREPARING', 'READY_TO_SHIP', 'RETURNED'].includes(o.commercialStatus) && <Badge tone="neutral" dot={false}>{t(`stage_${o.fulfillment?.stage || STAGE_DEFAULT}`)}</Badge>}{o.fulfillment?.requiresProduction && <Badge tone="new"><Factory size={12} aria-hidden="true" />{t('requiresProduction')}</Badge>}</>}>
            {(o.items || []).map((item) => (
              <div key={`${item.productId}:${item.variantId || item.sku}`} className="sw-line-item">
                {item.image ? <img src={item.image} alt="" className="sw-thumb" loading="lazy" /> : <span className="sw-thumb"><Package size={18} aria-hidden="true" /></span>}
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--sw-ink)]">{item.name}</p>
                  {Object.keys(item.options || {}).length > 0 && <p className="sw-sub">{Object.entries(item.options).map(([k, v]) => `${k}: ${v}`).join(' · ')}</p>}
                  {item.sku && <p className="sw-sub">{t('sku')} <Ltr>{item.sku}</Ltr></p>}
                  {item.overrideReason && <p className="sw-sub text-[var(--sw-warning)]">{t('priceOverride')}: {item.overrideReason}</p>}
                </div>
                <span className="sw-num whitespace-nowrap text-[var(--sw-muted)]">{f.money(item.unitPrice)} × {item.quantity}{item.discount > 0 && <span className="sw-sub">−{f.money(item.discount)}</span>}</span>
                <span className="sw-num whitespace-nowrap font-semibold">{f.money(item.lineTotal)}</span>
              </div>
            ))}
          </Card>

          <Card title={t('payment')} actions={<PaymentBadge order={o} />}>
            <dl className="sw-amounts">
              <div><dt>{t('subtotal')}</dt><dd>{f.money(o.financials?.subtotal)}</dd></div>
              {o.financials?.discount > 0 && <div><dt>{t('discount')}</dt><dd>−{f.money(o.financials.discount)}</dd></div>}
              <div><dt>{t('shippingFee')}</dt><dd>{f.money(o.financials?.shippingFee)}</dd></div>
              <div className="sw-total-strong"><dt>{t('total')}</dt><dd>{f.money(o.financials?.total)}</dd></div>
            </dl>
            <div className="sw-card-section">
              <dl className="sw-amounts">
                <div><dt>{t('paymentMethod')}</dt><dd>{o.payment?.method === 'COD' ? t('cod') : o.payment?.method}</dd></div>
                <div><dt>{t('paidOnline')}</dt><dd>{f.money(o.payment?.paid)}</dd></div>
                <div><dt>{t('collected')}</dt><dd>{f.money(o.payment?.collected)}</dd></div>
                {o.payment?.refunded > 0 && <div><dt>{t('refunded')}</dt><dd>−{f.money(o.payment.refunded)}</dd></div>}
                {o.payment?.refundDue > 0 && <div className="text-[var(--sw-warning)]"><dt>{t('refundDueLabel')}</dt><dd>{f.money(o.payment.refundDue)}</dd></div>}
                <div className="sw-total-strong"><dt>{t('outstanding')}</dt><dd>{f.money(o.outstandingBalance)}</dd></div>
              </dl>
            </div>
            {o.settlement?.status && (
              <div className="sw-card-section">
                <p className="sw-card-subtitle flex items-center gap-2"><Wallet size={14} aria-hidden="true" />{t('dim_settlement')} <DimensionBadge dimension="settlement" value={o.dimensions?.settlement} /></p>
                <dl className="sw-amounts">
                  {o.settlement.expected != null && <div><dt>{t('expectedRemittance')}</dt><dd>{f.money(o.settlement.expected)}</dd></div>}
                  <div><dt>{t('agencyRemitted')}</dt><dd>{f.money(o.settlement.received || 0)}</dd></div>
                  {o.settlement.fees != null && <div><dt>{t('agencyFees')}</dt><dd>{f.money(o.settlement.fees)}</dd></div>}
                </dl>
              </div>
            )}
            {ops.includes('payment') && (
              <div className="mt-3 flex flex-wrap gap-2">
                {o.outstandingBalance > 0 && !['CANCELLED', 'RETURNED'].includes(o.commercialStatus) && <button type="button" className="sw-btn sw-btn-sm" onClick={() => setDialog({ kind: 'payment', paymentKind: 'collected' })}>{t('recordPayment')}</button>}
                {(o.payment?.paid || 0) + (o.payment?.collected || 0) > (o.payment?.refunded || 0) && <button type="button" className="sw-btn sw-btn-sm" onClick={() => setDialog({ kind: 'payment', paymentKind: 'refunded' })}>{t('refund')}</button>}
              </div>
            )}
          </Card>

          <Timeline order={o} staffName={staffName} canNote={ops.includes('note')} busy={busy}
            onNote={(note) => act({ action: 'note', note }, t('toastNoteAdded'))} />
        </div>

        <div>
          <Card title={t('customer')} actions={o.customerId && can('ecommerce.customers') && <Link className="sw-link text-xs" to={`${commerceRoutes.customers}/${o.customerId}`}>{t('viewCustomer')}</Link>}>
            <p className="font-semibold text-[var(--sw-ink)]">{o.customer?.name}</p>
            <div className="mt-1 flex flex-wrap items-center gap-1">
              <a className="sw-link" href={`tel:${o.customer?.phone}`}><Ltr>{displayPhone(o.customer?.phone)}</Ltr></a>
              <button type="button" className="sw-icon-btn" onClick={() => copyText(displayPhone(o.customer?.phone).replace(/\s/g, ''), t('copied'))} aria-label={t('copyPhone')}><Copy size={14} aria-hidden="true" /></button>
            </div>
            {o.customer?.email && <p className="mt-1 break-all text-[var(--sw-muted)]">{o.customer.email}</p>}
            {history.data?.stats && (
              <p className="mt-2 text-[12.5px] text-[var(--sw-muted)]">
                {t('customerHistory', { orders: history.data.stats.orderCount, delivered: history.data.stats.delivered || 0, cancelled: history.data.stats.cancelled || 0 })}
              </p>
            )}
          </Card>

          {(returnsList.data?.returns?.length > 0 || o.exchangeOf || o.exchangeOrderIds?.length > 0) && (
            <Card title={t('returnsAndExchanges')}>
              <ul className="grid gap-2">
                {(returnsList.data?.returns || []).map((r) => (
                  <li key={r._id} className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                    <Link className="sw-link" to={`${commerceRoutes.returns}/${r._id}`}><Ltr>{r.number}</Ltr></Link>
                    <span className="sw-sub">{t(`rtype_${r.type}`)} · {r.lines.reduce((n, l) => n + l.quantity, 0)} {t('units')}</span>
                    <Badge tone={RETURN_TONE(r.status)}>{t(`rstatus_${r.status}`)}</Badge>
                  </li>
                ))}
                {o.exchangeOf && <li className="flex items-center gap-2 text-[13px]"><ArrowLeftRight size={14} aria-hidden="true" />{t('replacementFor')} <Link className="sw-link" to={`${commerceRoutes.orders}/${o.exchangeOf}`}>{t('viewOrder')}</Link></li>}
                {(o.exchangeOrderIds || []).map((oid) => <li key={oid} className="flex items-center gap-2 text-[13px]"><ArrowLeftRight size={14} aria-hidden="true" />{t('replacementOrder')} <Link className="sw-link" to={`${commerceRoutes.orders}/${oid}`}>{t('viewOrder')}</Link></li>)}
              </ul>
            </Card>
          )}

          <Card title={t('delivery')} actions={ops.includes('shipment') && <button type="button" className="sw-btn sw-btn-plain sw-btn-sm" onClick={() => setDialog({ kind: 'shipment' })}>{(o.shipment?.trackingNumber ? t('edit') : t('addTracking'))}</button>}>
            <DescriptionList items={[
              [t('wilaya'), [o.delivery?.wilayaCode, o.delivery?.wilayaName].filter(Boolean).join(' · ')],
              [t('commune'), o.delivery?.communeName || o.delivery?.communeCode],
              [t('deliveryMethod'), o.delivery?.deliveryType && raw(`commerce.${o.delivery.deliveryType}`)],
              [t('address'), o.delivery?.deliveryType === 'stopDesk' ? [o.delivery?.office?.name, o.delivery?.office?.address].filter(Boolean).join(' · ') : o.delivery?.address],
              [t('shippingFee'), f.money(o.financials?.shippingFee)],
              [t('agency'), o.shipment?.agency],
              [t('tracking'), o.shipment?.trackingNumber && <span className="inline-flex items-center gap-1"><Ltr>{o.shipment.trackingNumber}</Ltr><button type="button" className="sw-icon-btn" onClick={() => copyText(o.shipment.trackingNumber, t('copied'))} aria-label={t('copyTracking')}><Copy size={13} aria-hidden="true" /></button></span>],
              [t('carrierStatus'), o.shipment?.externalState],
              o.shipment?.cost != null && [t('shippingCost'), f.money(o.shipment.cost)],
              o.shipment?.rescheduledFor && [t('rescheduledFor'), f.date(o.shipment.rescheduledFor)],
            ]} />
            {o.shipment?.history?.length > 0 && (
              <details className="sw-card-section text-[12.5px]">
                <summary className="sw-link w-fit">{t('deliveryHistory', { count: o.shipment.history.length })}</summary>
                <ol className="mt-2 grid gap-1">{[...o.shipment.history].reverse().map((h, i) => <li key={`${h.at}:${i}`} className="flex justify-between gap-2"><span>{h.status === 'REGISTERED' ? t('shipmentRegistered') : t(dimKey('delivery', h.status))}{h.note && <span className="sw-muted"> · {h.note}</span>}</span><time className="sw-muted" dateTime={h.at}>{f.date(h.at)}</time></li>)}</ol>
              </details>
            )}
          </Card>

          <Card title={t('operations')}>
            <DescriptionList items={[
              [t('colAssigned'), <span key="a" className="inline-flex flex-wrap items-center gap-1">{o.assignment ? staffName.get(String(o.assignment)) || '—' : <span className="sw-muted">{t('unassigned')}</span>}{ops.includes('assign') && <button type="button" className="sw-btn sw-btn-plain sw-btn-sm" onClick={() => setDialog({ kind: 'assign' })}><UserPlus size={14} aria-hidden="true" />{t('change')}</button>}</span>],
              [t('confirmationAttempts'), String(o.confirmation?.attempts?.length || 0)],
              o.confirmation?.followUpAt && [t('followUp'), f.date(o.confirmation.followUpAt)],
              o.confirmation?.confirmedAt && [t('confirmedAt'), f.date(o.confirmation.confirmedAt)],
              [t('inventory'), t(`inv_${o.inventoryState || 'NONE'}`)],
              o.fulfillment?.requiresProduction && [t('production'), t(`stage_${o.fulfillment.stage}`)],
              o.campaign && [t('campaign'), <Ltr key="c">{o.campaign}</Ltr>],
            ]} />
          </Card>

          {(openIssues.length > 0 || (o.issues || []).length > 0) && (
            <Card title={t('issues')} actions={ops.includes('issue') && <button type="button" className="sw-btn sw-btn-plain sw-btn-sm" onClick={() => setDialog({ kind: 'issue' })}>{t('add')}</button>}>
              <ul className="grid gap-2">
                {o.issues.map((issue) => (
                  <li key={issue._id} className="rounded-lg border border-[var(--sw-line)] p-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={issue.status === 'RESOLVED' ? 'success' : issue.severity === 'CRITICAL' ? 'critical' : issue.severity === 'WARNING' ? 'warning' : 'info'}>{issue.status === 'RESOLVED' ? t('resolved') : t(`sev_${issue.severity}`)}</Badge>
                      <strong className="text-[13px]">{ISSUE_TYPES.includes(issue.type) ? t(`issue_${issue.type}`) : issue.type}</strong>
                      {issue.blocking && issue.status === 'OPEN' && <Badge tone="critical" dot={false}>{t('blocking')}</Badge>}
                    </div>
                    {issue.description && <p className="mt-1 text-[13px]">{issue.description}</p>}
                    <p className="sw-sub mt-1">{[issue.responsibleTeam, f.date(issue.createdAt)].filter(Boolean).join(' · ')}</p>
                    {issue.status === 'OPEN' && ops.includes('resolve') && <button type="button" className="sw-btn sw-btn-sm mt-2" disabled={busy} onClick={() => act({ action: 'resolve', issueId: issue._id }, t('toastSaved'))}><Wrench size={14} aria-hidden="true" />{t('resolve')}</button>}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card title={t('acquisition')}>
            {!o.attribution ? <p className="text-[13px] text-[var(--sw-muted)]">{raw('commerce.noAttribution')}</p> : (
              <DescriptionList items={[
                [t('channel'), o.attribution.channel && raw(`commerce.${channelKey(o.attribution.channel)}`)],
                [t('filter_acquisitionSource'), o.attribution.source && <Ltr key="s">{o.attribution.source}</Ltr>],
                [t('medium'), o.attribution.medium && <Ltr key="m">{o.attribution.medium}</Ltr>],
                [t('campaign'), o.attribution.campaign && <Ltr key="c">{o.attribution.campaign}</Ltr>],
                [t('adContent'), o.attribution.content && <Ltr key="a">{o.attribution.content}</Ltr>],
                [t('keyword'), o.attribution.term && <Ltr key="k">{o.attribution.term}</Ltr>],
                [t('landingPage'), o.attribution.landingPage && <Ltr key="l" className="break-all">{o.attribution.landingPage}</Ltr>],
                [t('attributionModel'), o.attribution.model && raw(`commerce.model_${o.attribution.model}`)],
              ]} />
            )}
          </Card>
        </div>
      </div>

      {dialog?.kind === 'shipment' && (
        <ShipmentDialog order={o} busy={busy} thenShip={dialog.thenShip} onClose={() => setDialog(null)}
          onSave={async (shipment, ship) => {
            const saved = await act({ action: 'shipment', ...shipment }, ship ? null : t('toastSaved'));
            if (saved && ship && saved.availableActions?.includes('SHIPPED')) await act({ action: 'transition', target: 'SHIPPED' }, t('toastStatus', { status: t(statusKey('SHIPPED')) }), { base: saved });
          }} />
      )}
      {dialog?.kind === 'delivery' && <DeliveryDialog order={o} busy={busy} initial={dialog.initial} canCollect={can('ecommerce.payment')} onClose={() => setDialog(null)} onSave={(data) => act({ action: 'delivery', ...data }, t('toastDeliveryUpdated'))} />}
      {dialog?.kind === 'hold' && <HoldDialog busy={busy} onClose={() => setDialog(null)} onSave={(reason) => act({ action: 'hold', reason }, t('toastOnHold'))} />}
      {dialog?.kind === 'return' && <ReturnDialog order={o} busy={busy} canExchange={can('ecommerce.create')} onClose={() => setDialog(null)} onSave={async (body) => {
        setBusy(true);
        try {
          const created = await commerce(`/orders/${o._id}/returns`, 'post', body);
          toast.success(t('returnCreated', { number: created.number }));
          setDialog(null);
          navigate(`${commerceRoutes.returns}/${created._id}`);
        } catch (e) { setFailure(message(e)); setDialog(null); } finally { setBusy(false); }
      }} />}
      {dialog?.kind === 'payment' && <PaymentDialog order={o} kind={dialog.paymentKind} busy={busy} onClose={() => setDialog(null)} onSave={(amount, paymentKind) => act({ action: 'payment', amount, paymentKind }, t('toastPayment'))} />}
      {dialog?.kind === 'issue' && <IssueDialog busy={busy} onClose={() => setDialog(null)} onSave={(issue) => act({ action: 'issue', ...issue }, t('toastSaved'))} />}
      {dialog?.kind === 'assign' && <AssignDialog staff={staff.data || []} busy={busy} current={o.assignment} onClose={() => setDialog(null)} onAssign={(assignment) => act({ action: 'assign', assignment }, t('toastAssigned'))} />}
      {dialog?.kind === 'restock' && (
        <ConfirmDialog title={t('restock')} confirmLabel={t('restock')} busy={busy} reasonLabel={t('restockReason')} reasonRequired onClose={() => setDialog(null)}
          onConfirm={(reason) => act({ action: 'restock', reason }, t('toastSaved'))}><p>{t('restockBody')}</p></ConfirmDialog>
      )}
      {dialog?.kind === 'exception' && (
        <ConfirmDialog title={t(ACTION_KEY[dialog.target])} tone={dialog.target === 'CANCELLED' ? 'critical' : 'primary'} confirmLabel={t(ACTION_KEY[dialog.target])} busy={busy}
          reasonLabel={REASON_TARGETS.includes(dialog.target) ? t('reasonLabel') : undefined} reasonRequired={REASON_TARGETS.includes(dialog.target)}
          onClose={() => setDialog(null)} onConfirm={(reason) => transition(dialog.target, reason)}>
          <p>{t(`confirm_${dialog.target}`)}</p>
        </ConfirmDialog>
      )}
      {dialog?.kind === 'followUp' && (
        <FollowUpDialog outcome={dialog.outcome} busy={busy} onClose={() => setDialog(null)}
          onSave={(followUpAt, note) => act({ action: 'confirmation', outcome: dialog.outcome, ...(followUpAt ? { followUpAt } : {}), ...(note ? { note } : {}) }, t('toastOutcome', { outcome: t(OUTCOME_KEY[dialog.outcome]) }), { advance: true })} />
      )}
      {dialog?.kind === 'refused' && (
        <ConfirmDialog title={t('outRefused')} tone={o.availableActions?.includes('CANCELLED') ? 'critical' : 'primary'} busy={busy}
          confirmLabel={o.availableActions?.includes('CANCELLED') ? t('refuseAndCancel') : t('recordOutcome')}
          reason={t('refusedReason')} reasonLabel={t('reasonLabel')} reasonRequired onClose={() => setDialog(null)}
          onConfirm={async (reason) => {
            const recorded = await act({ action: 'confirmation', outcome: 'REFUSED', note: reason }, null);
            if (recorded && recorded.availableActions?.includes('CANCELLED')) await act({ action: 'transition', target: 'CANCELLED', reason }, t('toastStatus', { status: t(statusKey('CANCELLED')) }), { base: recorded, advance: true });
          }}>
          <p>{o.availableActions?.includes('CANCELLED') ? t('refusedBody') : t('refusedNoCancelBody')}</p>
        </ConfirmDialog>
      )}
    </Page>
  );
}

function ConfirmationCard({ order, busy, canConfirm, onConfirm, onOutcome, autoNext, setAutoNext, hasNext }) {
  const { t } = useOps();
  const f = useFormat();
  const attempts = order.confirmation?.attempts || [];
  const last = attempts.at(-1);
  const phone = displayPhone(order.customer?.phone);
  const whatsapp = order.customer?.phone ? `https://wa.me/${order.customer.phone.replace(/\D/g, '')}` : null;
  return (
    <Card title={t('confirmationTitle')} className="border-[var(--sw-attention-line)]"
      actions={<label className="sw-check text-[12.5px] text-[var(--sw-muted)]"><input type="checkbox" checked={autoNext} onChange={(e) => setAutoNext(e.target.checked)} />{t('autoNext')}{!hasNext && autoNext && ` (${t('lastInQueue')})`}</label>}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="sw-sub">{order.customer?.name}</p>
          <a href={`tel:${order.customer?.phone}`} className="sw-phone hover:underline"><Ltr>{phone}</Ltr></a>
          <p className="sw-sub mt-0.5">{attempts.length ? t('attemptsSummary', { count: attempts.length, outcome: t(OUTCOME_KEY[last.outcome] || OUTCOME_KEY.NO_ANSWER), when: f.relative(last.at) }) : t('noAttempts')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a className="sw-btn" href={`tel:${order.customer?.phone}`}><Phone aria-hidden="true" />{t('call')}</a>
          {whatsapp && <a className="sw-btn" href={whatsapp} target="_blank" rel="noreferrer"><MessageCircle aria-hidden="true" />{WHATSAPP}</a>}
          <button type="button" className="sw-btn sw-btn-icon" onClick={() => copyText(phone.replace(/\s/g, ''), t('copied'))} aria-label={t('copyPhone')}><Copy aria-hidden="true" /></button>
        </div>
      </div>
      <div className="sw-card-section">
        <p className="sw-card-subtitle">{t('callOutcome')}</p>
        <div className="sw-outcomes">
          {canConfirm && <button type="button" className="sw-btn sw-btn-primary" disabled={busy} onClick={onConfirm}><CheckCircle2 aria-hidden="true" />{t('outConfirmed')}</button>}
          {CONFIRMATION_OUTCOMES.map((outcome) => (
            <button key={outcome} type="button" className={`sw-btn ${outcome === 'REFUSED' ? 'text-[var(--sw-critical)]' : ''}`} disabled={busy} onClick={() => onOutcome(outcome)}>
              {outcome === 'POSTPONED' || outcome === 'FOLLOW_UP' ? <Calendar aria-hidden="true" /> : outcome === 'NO_ANSWER' ? <PhoneOff aria-hidden="true" /> : outcome === 'REFUSED' ? <Ban aria-hidden="true" /> : <AlertTriangle aria-hidden="true" />}
              {t(OUTCOME_KEY[outcome])}
            </button>
          ))}
        </div>
      </div>
    </Card>
  );
}

const EVENT_ICON = { CREATED: PackageCheck, transition: CircleDot, confirmation: Phone, note: MessageSquare, assign: UserPlus, important: Flag, issue: AlertTriangle, resolve: Wrench, shipment: Truck, delivery: Truck, payment: CreditCard, restock: RotateCcw, productionStart: Factory, productionFinish: Factory, edit: Edit3, hold: Hand, release: Hand, fulfillmentStage: Boxes, return: Undo2, exchange: ArrowLeftRight, settlement: Wallet };

function Timeline({ order, staffName, canNote, onNote, busy }) {
  const { t, raw } = useOps();
  const f = useFormat();
  const [note, setNote] = useState('');
  const events = [...(order.events || [])].reverse();
  function describe(event) {
    const d = event.data || {};
    switch (event.kind) {
      case 'CREATED': return t('evCreated', { source: raw(`commerce.${d.source || order.source}`) });
      case 'transition': return t('evTransition', { status: t(statusKey(d.after)) });
      case 'confirmation': return t('evConfirmation', { outcome: t(OUTCOME_KEY[d.outcome] || OUTCOME_KEY.NO_ANSWER) });
      case 'note': return t('evNote');
      case 'assign': return d.assignment ? t('evAssigned', { name: staffName.get(String(d.assignment)) || '—' }) : t('evUnassigned');
      case 'important': return (d.important ? t('evImportant') : t('evNotImportant'));
      case 'issue': return t('evIssue', { type: d.type || '' });
      case 'resolve': return t('evResolved');
      case 'shipment': return t('evShipment', { agency: d.agency || '' });
      case 'payment': return t(`evPayment_${d.paymentKind}`, { amount: f.money(d.amount) });
      case 'restock': return t('evRestock');
      case 'productionStart': return t('actProductionStart');
      case 'productionFinish': return t('actProductionFinish');
      case 'edit': return t('evEdited');
      case 'delivery': return t('evDelivery', { status: t(dimKey('delivery', d.deliveryStatus)) });
      case 'hold': return t('evHold');
      case 'release': return t('evRelease');
      case 'fulfillmentStage': return t('evStage', { stage: t(`stage_${d.stage}`) });
      case 'return': return t('evReturn', { number: d.number || '', status: d.status ? t(`rstatus_${d.status}`) : '' });
      case 'exchange': return t('evExchange', { number: d.orderNumber || '' });
      case 'settlement': return t('evSettlement', { number: d.number || '' });
      default: return event.kind;
    }
  }
  return (
    <Card title={t('timeline')}>
      {canNote && (
        <form className="mb-3 grid gap-2" onSubmit={(e) => { e.preventDefault(); if (note.trim()) onNote(note.trim()).then((ok) => ok && setNote('')); }}>
          <label className="sr-only" htmlFor="order-note">{t('addNote')}</label>
          <textarea id="order-note" className="sw-input" rows={2} maxLength={3000} placeholder={t('notePlaceholder')} value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex justify-end"><button type="submit" className="sw-btn sw-btn-sm" disabled={busy || !note.trim()}>{t('addNote')}</button></div>
        </form>
      )}
      <ol className="sw-timeline">
        {events.map((event, index) => {
          const Icon = EVENT_ICON[event.kind] || CircleDot;
          const d = event.data || {};
          const detail = d.note || d.reason || (event.kind === 'shipment' && d.trackingNumber) || (event.kind === 'confirmation' && d.followUpAt && t('followUpAt', { when: f.date(d.followUpAt) }));
          return (
            <li key={`${event.at}:${index}`}>
              <span className="sw-timeline-dot"><Icon aria-hidden="true" /></span>
              <div className="sw-timeline-body min-w-0">
                <p>{describe(event)}{event.actor && staffName.get(String(event.actor)) && <span className="sw-muted"> · {staffName.get(String(event.actor))}</span>}</p>
                {detail && <p className="sw-sub whitespace-pre-line break-words">{event.kind === 'shipment' ? <Ltr>{detail}</Ltr> : detail}</p>}
              </div>
              <time dateTime={event.at} title={new Date(event.at).toLocaleString()}>{f.date(event.at)}</time>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

const AGENCIES = ['NOEST Express', 'Yalidine', 'ZR Express', 'Maystro', 'Ecotrack', 'EMS'];
function ShipmentDialog({ order, busy, onClose, onSave, thenShip }) {
  const { t } = useOps();
  const [agency, setAgency] = useState(order.shipment?.agency || '');
  const [trackingNumber, setTracking] = useState(order.shipment?.trackingNumber || '');
  const [externalState, setState] = useState(order.shipment?.externalState || '');
  const [ship, setShip] = useState(Boolean(thenShip));
  const canShipNow = order.commercialStatus === 'READY_TO_SHIP';
  return (
    <Dialog title={(order.shipment?.trackingNumber ? t('editShipment') : t('actRegisterShipment'))} onClose={onClose}
      footer={<><button type="button" className="sw-btn" onClick={onClose}>{t('cancel')}</button><button type="submit" form="shipment-form" className="sw-btn sw-btn-primary" disabled={busy || !agency.trim() || !trackingNumber.trim()}>{ship && canShipNow ? t('saveAndShip') : t('save')}</button></>}>
      <form id="shipment-form" className="grid gap-3" onSubmit={(e) => { e.preventDefault(); onSave({ agency: agency.trim(), trackingNumber: trackingNumber.trim(), ...(externalState.trim() ? { externalState: externalState.trim() } : {}) }, ship && canShipNow); }}>
        <Field label={t('agency')}><input list="sw-agencies" value={agency} required maxLength={150} autoFocus onChange={(e) => setAgency(e.target.value)} /></Field>
        <datalist id="sw-agencies">{AGENCIES.map((a) => <option key={a} value={a} />)}</datalist>
        <Field label={t('tracking')}><input dir="ltr" value={trackingNumber} required maxLength={150} onChange={(e) => setTracking(e.target.value)} /></Field>
        <Field label={t('carrierStatus')} help={t('optional')}><input value={externalState} maxLength={150} onChange={(e) => setState(e.target.value)} /></Field>
        {canShipNow && <label className="sw-check"><input type="checkbox" checked={ship} onChange={(e) => setShip(e.target.checked)} />{t('markShippedNow')}</label>}
      </form>
    </Dialog>
  );
}

function PaymentDialog({ order, kind: initialKind, busy, onClose, onSave }) {
  const { t } = useOps();
  const f = useFormat();
  const [kind, setKind] = useState(initialKind);
  const received = (order.payment?.paid || 0) + (order.payment?.collected || 0) - (order.payment?.refunded || 0);
  const [amount, setAmount] = useState(String(initialKind === 'refunded' ? Math.max(0, received) : order.outstandingBalance || ''));
  const value = Number(amount);
  return (
    <ConfirmDialog title={(kind === 'refunded' ? t('refund') : t('recordPayment'))} tone={kind === 'refunded' ? 'critical' : 'primary'} busy={busy}
      confirmLabel={(kind === 'refunded' ? t('confirmRefund') : t('recordPayment'))} onClose={onClose}
      onConfirm={() => value > 0 && onSave(value, kind)}>
      <div className="grid gap-3">
        {kind !== 'refunded' && (
          <div className="sw-segmented" role="group" aria-label={t('paymentKind')}>
            {['collected', 'paid'].map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{(k === 'collected' ? t('collected') : t('paidOnline'))}</button>)}
          </div>
        )}
        <Field label={t('amount')} help={kind === 'refunded' ? t('refundHelp', { amount: f.money(received) }) : t('outstandingHelp', { amount: f.money(order.outstandingBalance) })}>
          <input type="number" min="0.01" step="0.01" inputMode="decimal" dir="ltr" value={amount} autoFocus onChange={(e) => setAmount(e.target.value)} />
        </Field>
      </div>
    </ConfirmDialog>
  );
}

function IssueDialog({ busy, onClose, onSave }) {
  const { t } = useOps();
  const [v, setV] = useState({ type: '', severity: 'WARNING', blocking: false, responsibleTeam: '', note: '' });
  return (
    <Dialog title={t('reportIssue')} onClose={onClose}
      footer={<><button type="button" className="sw-btn" onClick={onClose}>{t('cancel')}</button><button type="submit" form="issue-form" className="sw-btn sw-btn-primary" disabled={busy || !v.type.trim()}>{t('reportIssue')}</button></>}>
      <form id="issue-form" className="sw-form-grid" onSubmit={(e) => { e.preventDefault(); onSave({ type: v.type.trim(), severity: v.severity, blocking: v.blocking, ...(v.responsibleTeam.trim() ? { responsibleTeam: v.responsibleTeam.trim() } : {}), ...(v.note.trim() ? { note: v.note.trim() } : {}) }); }}>
        <Field label={t('issueType')} className="sw-span-2">
          <select value={ISSUE_TYPES.includes(v.type) ? v.type : v.type ? 'OTHER' : ''} required autoFocus onChange={(e) => setV({ ...v, type: e.target.value, ...(['LOST_SHIPMENT', 'DAMAGED_SHIPMENT'].includes(e.target.value) ? { severity: 'CRITICAL' } : {}) })}>
            <option value="">{t('choose')}</option>
            {ISSUE_TYPES.map((type) => <option key={type} value={type}>{t(`issue_${type}`)}</option>)}
          </select>
        </Field>
        <Field label={t('severity')}><select value={v.severity} onChange={(e) => setV({ ...v, severity: e.target.value })}>{['INFO', 'WARNING', 'CRITICAL'].map((s) => <option key={s} value={s}>{t(`sev_${s}`)}</option>)}</select></Field>
        <Field label={t('team')}><input value={v.responsibleTeam} maxLength={100} onChange={(e) => setV({ ...v, responsibleTeam: e.target.value })} /></Field>
        <Field label={t('description')} className="sw-span-2"><textarea value={v.note} maxLength={3000} onChange={(e) => setV({ ...v, note: e.target.value })} /></Field>
        <label className="sw-check sw-span-2"><input type="checkbox" checked={v.blocking || v.severity === 'CRITICAL'} disabled={v.severity === 'CRITICAL'} onChange={(e) => setV({ ...v, blocking: e.target.checked })} />{t('blockingHelp')}</label>
      </form>
    </Dialog>
  );
}

function FollowUpDialog({ outcome, busy, onClose, onSave }) {
  const { t } = useOps();
  const presets = [[2, 'in2h'], [24, 'tomorrow'], [72, 'in3days']];
  const [when, setWhen] = useState(() => toLocalDateTime(new Date(Date.now() + 2 * 3600e3)));
  const [note, setNote] = useState('');
  const required = outcome === 'POSTPONED';
  return (
    <Dialog title={t(OUTCOME_KEY[outcome])} onClose={onClose}
      footer={<><button type="button" className="sw-btn" onClick={onClose}>{t('cancel')}</button><button type="submit" form="follow-form" className="sw-btn sw-btn-primary" disabled={busy || (required && !when)}>{t('recordOutcome')}</button></>}>
      <form id="follow-form" className="grid gap-3" onSubmit={(e) => { e.preventDefault(); onSave(when ? new Date(when).toISOString() : null, note.trim()); }}>
        <div className="flex flex-wrap gap-2">{presets.map(([hours, key]) => <button key={key} type="button" className="sw-btn sw-btn-sm" onClick={() => setWhen(toLocalDateTime(new Date(Date.now() + hours * 3600e3)))}>{t(key)}</button>)}</div>
        <Field label={t('followUpDate')} help={required ? undefined : t('optional')}><input type="datetime-local" value={when} min={toLocalDateTime(new Date())} required={required} onChange={(e) => setWhen(e.target.value)} /></Field>
        <Field label={t('note')} help={t('optional')}><textarea value={note} maxLength={3000} onChange={(e) => setNote(e.target.value)} /></Field>
      </form>
    </Dialog>
  );
}
