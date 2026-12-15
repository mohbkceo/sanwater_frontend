/* eslint-disable react-refresh/only-export-components */
// Shared pieces of the operations workspaces: dimension badges and summary,
// the delivery update dialog, holds, returns and small data hooks. Every
// rule about what is allowed stays on the server; these only present it.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus } from 'lucide-react';
import { useRemote, toLocalDateTime } from '@/components/ecommerce/shared';
import { commerceRoutes } from '@/configs/routes/routesConfig';
import { Badge, ConfirmDialog, Dialog, Field, Ltr, useFormat, useOps } from '@/components/admin/ui';
import {
  DELIVERY_EXCEPTIONS, DELIVERY_OPTIONS, DIMENSION_PARAM, DIMENSION_TONE, RETURN_REASONS, dimKey,
} from '@/components/admin/orderMeta';

/** One dimension value as a badge. */
export function DimensionBadge({ dimension, value, dot = true }) {
  const { t } = useOps();
  if (!value) return null;
  return <Badge tone={DIMENSION_TONE[dimension](value)} dot={dot}>{t(dimKey(dimension, value))}</Badge>;
}

/** The independent states of an order side by side, each a link to its filtered list. */
export function DimensionSummary({ order }) {
  const { t } = useOps();
  const d = order.dimensions || {};
  const rows = [
    ['confirmation', d.confirmation],
    ['fulfillment', d.fulfillment],
    ['delivery', d.delivery],
    ['payment', d.payment],
    d.return && d.return !== 'NONE' && ['return', d.return],
    d.settlement && d.settlement !== 'NOT_APPLICABLE' && ['settlement', d.settlement],
  ].filter(Boolean);
  return (
    <dl className="sw-dimensions">
      {rows.map(([dimension, value]) => (
        <div key={dimension}>
          <dt>{t(`dim_${dimension}`)}</dt>
          <dd><Link to={`${commerceRoutes.orders}?${DIMENSION_PARAM[dimension]}=${value}`} title={t('seeSimilar')}><DimensionBadge dimension={dimension} value={value} /></Link></dd>
        </div>
      ))}
    </dl>
  );
}

/** Active delivery agencies from the store settings (with a safe default). */
export function useAgencies() {
  const settings = useRemote('/settings/operations');
  return useMemo(() => {
    const list = (settings.data?.agencies || []).filter((a) => a.active).map((a) => a.name);
    return list.length ? list : ['NOEST Express'];
  }, [settings.data]);
}

export function useStaffNames() {
  const staff = useRemote('/staff');
  const names = useMemo(() => new Map((staff.data || []).map((u) => [String(u._id), u.fullName])), [staff.data]);
  return { staff: staff.data || [], names };
}

/**
 * Detailed delivery update. Picking a state is enough: the server moves the
 * order to the matching stage (out for delivery, failed, delivered...).
 */
export function DeliveryDialog({ order, busy, onClose, onSave, initial, canCollect }) {
  const { t } = useOps();
  const f = useFormat();
  const options = DELIVERY_OPTIONS[order.commercialStatus] || [];
  const [status, setStatus] = useState(initial && options.includes(initial) ? initial : options[0]);
  const [note, setNote] = useState('');
  const [when, setWhen] = useState(() => toLocalDateTime(new Date(Date.now() + 86400e3)));
  const due = Math.max(0, (order.financials?.total || 0) - ((order.payment?.paid || 0) + (order.payment?.collected || 0) - (order.payment?.refunded || 0)));
  const [collected, setCollected] = useState(true);
  const needsNote = ['RETURNING', 'LOST', 'DAMAGED', 'REFUSED'].includes(status);
  const exception = DELIVERY_EXCEPTIONS.includes(status);
  return (
    <Dialog title={t('updateDelivery')} onClose={onClose}
      footer={<><button type="button" className="sw-btn" onClick={onClose}>{t('cancel')}</button><button type="submit" form="delivery-form" className={`sw-btn ${exception ? '' : 'sw-btn-primary'}`} disabled={busy || !status || (needsNote && !note.trim())}>{t('save')}</button></>}>
      <form id="delivery-form" className="grid gap-3" onSubmit={(e) => {
        e.preventDefault();
        onSave({
          deliveryStatus: status,
          ...(note.trim() ? { note: note.trim(), ...(status === 'RETURNING' ? { reason: note.trim() } : {}) } : {}),
          ...(status === 'RESCHEDULED' && when ? { rescheduledFor: new Date(when).toISOString() } : {}),
          ...(status === 'DELIVERED' && canCollect && collected && due > 0 ? { collected: true } : {}),
        });
      }}>
        <fieldset className="sw-choice-grid">
          <legend className="sw-form-field-label">{t('deliveryState')}</legend>
          {options.map((value) => (
            <label key={value} className={`sw-choice ${DELIVERY_EXCEPTIONS.includes(value) ? 'sw-choice-exception' : ''}`}>
              <input type="radio" name="delivery-status" value={value} checked={status === value} onChange={() => setStatus(value)} />
              <span>{t(dimKey('delivery', value))}</span>
            </label>
          ))}
        </fieldset>
        {status === 'RESCHEDULED' && <Field label={t('rescheduledFor')}><input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></Field>}
        {status === 'DELIVERED' && canCollect && due > 0 && (
          <label className="sw-check"><input type="checkbox" checked={collected} onChange={(e) => setCollected(e.target.checked)} />{t('cashCollected', { amount: f.money(due) })}</label>
        )}
        <Field label={needsNote ? t('reasonLabel') : t('note')} help={needsNote ? undefined : t('optional')}>
          <textarea value={note} maxLength={1000} required={needsNote} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </form>
    </Dialog>
  );
}

export function HoldDialog({ busy, onClose, onSave }) {
  const { t } = useOps();
  return (
    <ConfirmDialog title={t('putOnHold')} confirmLabel={t('putOnHold')} busy={busy} reasonLabel={t('holdReason')} reasonRequired onClose={onClose} onConfirm={(reason) => onSave(reason)}>
      <p>{t('holdBody')}</p>
    </ConfirmDialog>
  );
}

/** Starts a return or an exchange from a delivered order. */
export function ReturnDialog({ order, busy, onClose, onSave, canExchange }) {
  const { t } = useOps();
  const f = useFormat();
  const [type, setType] = useState('RETURN');
  const [reason, setReason] = useState('DAMAGED');
  const [note, setNote] = useState('');
  const [approve, setApprove] = useState(true);
  const [qty, setQty] = useState(() => Object.fromEntries((order.items || []).map((i) => [`${i.productId}:${i.variantId}`, i.quantity])));
  const lines = (order.items || []).map((i) => ({ ...i, key: `${i.productId}:${i.variantId}`, chosen: qty[`${i.productId}:${i.variantId}`] || 0 }));
  const value = lines.reduce((s, l) => s + (l.lineTotal / l.quantity) * l.chosen, 0);
  const [refund, setRefund] = useState('');
  const set = (key, n, max) => setQty((q) => ({ ...q, [key]: Math.max(0, Math.min(max, n)) }));
  return (
    <Dialog size="lg" title={t('createReturn')} onClose={onClose}
      footer={<><button type="button" className="sw-btn" onClick={onClose}>{t('cancel')}</button><button type="submit" form="return-form" className="sw-btn sw-btn-primary" disabled={busy || !lines.some((l) => l.chosen > 0)}>{t('createReturn')}</button></>}>
      <form id="return-form" className="grid gap-4" onSubmit={(e) => {
        e.preventDefault();
        onSave({
          type, reason, ...(note.trim() ? { reasonNote: note.trim() } : {}), approve,
          lines: lines.filter((l) => l.chosen > 0).map((l) => ({ productId: String(l.productId), variantId: l.variantId, quantity: l.chosen })),
          ...(type === 'RETURN' && refund !== '' ? { refundRequested: Number(refund) } : {}),
          ...(type === 'EXCHANGE' && approve ? { exchangeItems: lines.filter((l) => l.chosen > 0).map((l) => ({ productId: String(l.productId), variantId: l.variantId, quantity: l.chosen, unitPrice: 0 })) } : {}),
        });
      }}>
        <div className="sw-segmented" role="group" aria-label={t('returnType')}>
          <button type="button" aria-pressed={type === 'RETURN'} onClick={() => setType('RETURN')}>{t('rtype_RETURN')}</button>
          {canExchange && <button type="button" aria-pressed={type === 'EXCHANGE'} onClick={() => setType('EXCHANGE')}>{t('rtype_EXCHANGE')}</button>}
        </div>
        <div className="grid gap-2">
          {lines.map((l) => (
            <div key={l.key} className="sw-line-item">
              {l.image ? <img src={l.image} alt="" className="sw-thumb" /> : <span className="sw-thumb" />}
              <div className="min-w-0"><p className="font-semibold">{l.name}</p><p className="sw-sub">{Object.values(l.options || {}).join(' / ')} · {f.money(l.lineTotal / l.quantity)}</p></div>
              <div className="sw-qty" role="group" aria-label={t('quantityFor', { name: l.name })}>
                <button type="button" className="sw-icon-btn" onClick={() => set(l.key, l.chosen - 1, l.quantity)} aria-label={t('decrease')}><Minus size={14} aria-hidden="true" /></button>
                <span className="sw-num">{l.chosen} / {l.quantity}</span>
                <button type="button" className="sw-icon-btn" onClick={() => set(l.key, l.chosen + 1, l.quantity)} aria-label={t('increase')}><Plus size={14} aria-hidden="true" /></button>
              </div>
            </div>
          ))}
        </div>
        <div className="sw-form-grid">
          <Field label={t('returnReason')}><select value={reason} onChange={(e) => setReason(e.target.value)}>{RETURN_REASONS.map((r) => <option key={r} value={r}>{t(`rreason_${r}`)}</option>)}</select></Field>
          {type === 'RETURN' && <Field label={t('refundRequested')} help={t('returnedValue', { amount: f.money(value) })}><input type="number" min="0" step="1" dir="ltr" placeholder={String(Math.round(value))} value={refund} onChange={(e) => setRefund(e.target.value)} /></Field>}
          <Field label={t('note')} help={t('optional')} className="sw-span-2"><textarea value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
        <label className="sw-check"><input type="checkbox" checked={approve} onChange={(e) => setApprove(e.target.checked)} />{type === 'EXCHANGE' ? t('approveAndReplace') : t('approveNow')}</label>
        <p className="sw-sub">{t('returnStockNote')}</p>
      </form>
    </Dialog>
  );
}

/** Up/down compared with the previous period. */
export function Delta({ current, previous, inverse = false, percent = false }) {
  const f = useFormat();
  if (previous == null || current == null) return null;
  const diff = percent ? current - previous : previous ? ((current - previous) / Math.abs(previous)) * 100 : null;
  if (diff == null || !Number.isFinite(diff)) return null;
  const good = inverse ? diff < 0 : diff > 0;
  const label = `${diff > 0 ? '+' : ''}${f.number(diff, 1)}${percent ? ' pt' : '%'}`;
  return <span className={`sw-delta ${diff === 0 ? '' : good ? 'sw-delta-up' : 'sw-delta-down'}`}><Ltr>{label}</Ltr></span>;
}
