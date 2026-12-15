// Confirmation workspace: agents call customers one order after another
// without going back to the list. The server picks and claims the next
// eligible order (due callbacks, then new orders, then retries) so two agents
// never call the same customer; recording an outcome moves to the next one.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Ban, Calendar, CheckCircle2, Copy, Edit3, ExternalLink, Hand, MessageCircle, Package, Phone, PhoneOff, SkipForward, TriangleAlert } from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import { commerceRoutes } from '@/configs/routes/routesConfig';
import { commerce } from '@/services/ecommerce';
import { message, toLocalDateTime, useRemote } from '@/components/ecommerce/shared';
import { refreshNewOrderCount } from '@/components/dashboard/navigation';
import {
  Banner, Card, ConfirmDialog, DescriptionList, Dialog, EmptyState, Field, Ltr, Page, StatTile, copyText, displayPhone, useFormat, useOps,
} from '@/components/admin/ui';
import { OUTCOME_KEY } from '@/components/admin/orderMeta';
import { orderAction } from '@/components/admin/orderApi';
import { DimensionBadge, HoldDialog } from '@/components/admin/opsUi';

const MINE_KEY = 'sanwater.confirmation.mine';

export default function Confirmation() {
  const { t, raw } = useOps();
  const f = useFormat();
  const { can } = usePermissions();
  const [mine, setMine] = useState(() => { try { return localStorage.getItem(MINE_KEY) === 'true'; } catch { return false; } });
  const [order, setOrder] = useState(undefined);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [dialog, setDialog] = useState(null);
  const [verified, setVerified] = useState(false);
  const skipped = useRef([]);
  const stats = useRemote('/confirmation/stats');
  const history = useRemote(order?.customerId && can('ecommerce.customers') ? `/customers/${order.customerId}?limit=5` : null);

  const load = useCallback(async () => {
    setFailure('');
    setVerified(false);
    try {
      const params = new URLSearchParams({ mine: String(mine), skip: skipped.current.join(',') });
      setOrder(await commerce(`/confirmation/next?${params}`));
    } catch (error) {
      setFailure(message(error));
      setOrder(null);
    }
    stats.reload();
  }, [mine, stats]);

  useEffect(() => { load(); }, [mine]); // eslint-disable-line react-hooks/exhaustive-deps
  // Release the claim when the agent leaves the workspace.
  useEffect(() => () => { if (order?._id) commerce(`/orders/${order._id}/claim`, 'post', {}).catch(() => {}); }, [order?._id]);

  async function act(data, success, { next = true } = {}) {
    if (!order) return null;
    setBusy(true);
    setFailure('');
    try {
      const updated = await orderAction(order, data);
      toast.success(success);
      refreshNewOrderCount(true);
      setDialog(null);
      if (next) await load(); else setOrder(updated);
      return updated;
    } catch (error) {
      setFailure(message(error));
      if (error.response?.status === 409) await load();
      return null;
    } finally {
      setBusy(false);
    }
  }
  const confirm = () => act({ action: 'transition', target: 'CONFIRMED' }, t('toastConfirmed', { number: order.orderNumber }));
  const outcome = (value, extra = {}) => act({ action: 'confirmation', outcome: value, ...(verified ? { addressVerified: true } : {}), ...extra }, t('toastOutcome', { outcome: t(OUTCOME_KEY[value]) }));
  function skip() {
    if (!order) return;
    skipped.current = [...skipped.current, order._id].slice(-50);
    commerce(`/orders/${order._id}/claim`, 'post', {}).catch(() => {});
    load();
  }

  // One key per outcome while no field has focus.
  useEffect(() => {
    const onKey = (event) => {
      if (!order || busy || dialog || event.target.closest('input,textarea,select,[contenteditable]') || event.metaKey || event.ctrlKey || event.altKey) return;
      const map = { 1: () => order.availableActions?.includes('CONFIRMED') && confirm(), 2: () => outcome('NO_ANSWER'), 3: () => setDialog({ kind: 'callback' }), 4: () => outcome('INVALID_PHONE'), 5: () => setDialog({ kind: 'refused' }), s: skip };
      const run = map[event.key.toLowerCase()];
      if (run) { event.preventDefault(); run(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const s = stats.data;
  const attempts = order?.confirmation?.attempts || [];
  const phone = displayPhone(order?.customer?.phone);
  const whatsapp = order?.customer?.phone ? `https://wa.me/${order.customer.phone.replace(/\D/g, '')}` : null;
  const max = s?.thresholds?.maxAttempts;

  return (
    <Page width="wide" title={t('navConfirmation')} subtitle={t('confirmationSubtitle')}
      secondaryActions={<label className="sw-check text-[13px]"><input type="checkbox" checked={mine} onChange={(e) => { setMine(e.target.checked); try { localStorage.setItem(MINE_KEY, String(e.target.checked)); } catch { /* optional */ } }} />{t('onlyMineOrUnassigned')}</label>}>
      <div className="sw-stats">
        <StatTile label={t('queueNew')} value={s ? f.number(s.queue.pending) : '…'} to={`${commerceRoutes.orders}?view=new&sort=oldest`} />
        <StatTile label={t('queueCallbacks')} value={s ? f.number(s.queue.callbacksDue) : '…'} tone={s?.queue.callbacksDue ? 'warning' : undefined} to={`${commerceRoutes.orders}?view=followUpDue&sort=oldest`} />
        <StatTile label={t('queueRetries')} value={s ? f.number(s.queue.retryDue) : '…'} to={`${commerceRoutes.orders}?view=retryDue&sort=oldest`} />
        <StatTile label={t('myCallsToday')} value={s ? f.number(s.today.calls) : '…'} hint={s && t('myConfirmedToday', { count: s.today.confirmed })} />
        <StatTile label={t('myRateToday')} value={s?.today.confirmationRate != null ? f.percent(s.today.confirmationRate) : '—'} hint={t('myRateHint')} />
      </div>
      {failure && <Banner tone="critical" title={failure} onDismiss={() => setFailure('')} />}
      {order === undefined ? <div className="sw-card h-72 animate-pulse" aria-busy="true" /> : !order ? (
        <Card><EmptyState icon={CheckCircle2} title={t('queueEmpty')} description={skipped.current.length ? t('queueEmptySkipped', { count: skipped.current.length }) : t('queueEmptyHint')}
          action={<>{skipped.current.length > 0 && <button type="button" className="sw-btn" onClick={() => { skipped.current = []; load(); }}>{t('reviewSkipped')}</button>}<button type="button" className="sw-btn" onClick={load}>{t('refresh')}</button></>} /></Card>
      ) : (
        <div className="sw-queue">
          <div className="grid gap-4">
            <Card title={<span className="inline-flex items-center gap-2"><Link to={`${commerceRoutes.orders}/${order._id}`} className="hover:underline"><Ltr>{order.orderNumber}</Ltr></Link><DimensionBadge dimension="confirmation" value={order.dimensions?.confirmation} /></span>}
              actions={<span className="sw-sub">{f.relative(order.createdAt)} · {raw(`commerce.${order.source}`)}</span>}>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--sw-ink)]">{order.customer?.name}</p>
                  <a href={`tel:${order.customer?.phone}`} className="sw-call-phone hover:underline"><Ltr>{phone}</Ltr></a>
                  <p className="sw-sub mt-1">{attempts.length ? t('attemptsSummary', { count: attempts.length, outcome: t(OUTCOME_KEY[attempts.at(-1).outcome] || OUTCOME_KEY.NO_ANSWER), when: f.relative(attempts.at(-1).at) }) : t('noAttempts')}{max && attempts.length >= max ? ` · ${t('maxAttemptsReached')}` : ''}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a className="sw-btn sw-btn-primary" href={`tel:${order.customer?.phone}`}><Phone aria-hidden="true" />{t('call')}</a>
                  {whatsapp && <a className="sw-btn" href={whatsapp} target="_blank" rel="noreferrer"><MessageCircle aria-hidden="true" />WhatsApp</a>}
                  <button type="button" className="sw-btn sw-btn-icon" onClick={() => copyText(phone.replace(/\s/g, ''), t('copied'))} aria-label={t('copyPhone')}><Copy aria-hidden="true" /></button>
                </div>
              </div>
              {history.data?.stats?.orderCount > 1 && (
                <p className="mt-3 text-[12.5px] text-[var(--sw-muted)]">{t('customerHistory', { orders: history.data.stats.orderCount, delivered: history.data.stats.delivered || 0, cancelled: history.data.stats.cancelled || 0 })}{history.data.stats.failedDeliveries > 0 && ` · ${t('factFailedDeliveries', { count: history.data.stats.failedDeliveries })}`}</p>
              )}
              <div className="sw-card-section">
                <p className="sw-card-subtitle">{t('callOutcome')}</p>
                <div className="sw-outcome-grid">
                  {order.availableActions?.includes('CONFIRMED') && <button type="button" className="sw-btn sw-btn-primary" disabled={busy} onClick={confirm}><CheckCircle2 aria-hidden="true" />{t('outConfirmed')}<span className="sw-kbd-hint">1</span></button>}
                  <button type="button" className="sw-btn" disabled={busy} onClick={() => outcome('NO_ANSWER')}><PhoneOff aria-hidden="true" />{t('outNoAnswer')}<span className="sw-kbd-hint">2</span></button>
                  <button type="button" className="sw-btn" disabled={busy} onClick={() => setDialog({ kind: 'callback' })}><Calendar aria-hidden="true" />{t('outCallBack')}<span className="sw-kbd-hint">3</span></button>
                  <button type="button" className="sw-btn" disabled={busy} onClick={() => outcome('INVALID_PHONE')}><TriangleAlert aria-hidden="true" />{t('outInvalidPhone')}<span className="sw-kbd-hint">4</span></button>
                  <button type="button" className="sw-btn text-[var(--sw-critical)]" disabled={busy} onClick={() => setDialog({ kind: 'refused' })}><Ban aria-hidden="true" />{t('outRefused')}<span className="sw-kbd-hint">5</span></button>
                  {order.availableOperations?.includes('hold') && <button type="button" className="sw-btn" disabled={busy} onClick={() => setDialog({ kind: 'hold' })}><Hand aria-hidden="true" />{t('putOnHold')}</button>}
                  <button type="button" className="sw-btn sw-btn-plain" disabled={busy} onClick={skip}><SkipForward aria-hidden="true" />{t('skip')}<span className="sw-kbd-hint">S</span></button>
                </div>
              </div>
            </Card>
            <Card title={t('verifyOrder')} actions={order.availableOperations?.includes('edit') && <Link className="sw-btn sw-btn-sm" to={`${commerceRoutes.orders}/${order._id}/edit`}><Edit3 aria-hidden="true" />{t('editOrder')}</Link>}>
              {(order.items || []).map((item) => (
                <div key={`${item.productId}:${item.variantId}`} className="sw-line-item">
                  {item.image ? <img src={item.image} alt="" className="sw-thumb" loading="lazy" /> : <span className="sw-thumb"><Package size={18} aria-hidden="true" /></span>}
                  <div className="min-w-0"><p className="font-semibold">{item.name}</p>{Object.keys(item.options || {}).length > 0 && <p className="sw-sub">{Object.values(item.options).join(' / ')}</p>}</div>
                  <span className="sw-num text-[var(--sw-muted)]">× {item.quantity}</span>
                  <span className="sw-num font-semibold">{f.money(item.lineTotal)}</span>
                </div>
              ))}
              <dl className="sw-amounts mt-2">
                <div><dt>{t('shippingFee')}</dt><dd>{f.money(order.financials?.shippingFee)}</dd></div>
                <div className="sw-total-strong"><dt>{t('toCollect')}</dt><dd>{f.money(order.outstandingBalance)}</dd></div>
              </dl>
              <div className="sw-card-section">
                <DescriptionList items={[
                  [t('wilaya'), [order.delivery?.wilayaCode, order.delivery?.wilayaName].filter(Boolean).join(' · ')],
                  [t('commune'), order.delivery?.communeName || order.delivery?.communeCode],
                  [t('deliveryMethod'), order.delivery?.deliveryType && raw(`commerce.${order.delivery.deliveryType}`)],
                  [t('address'), order.delivery?.deliveryType === 'stopDesk' ? [order.delivery?.office?.name, order.delivery?.office?.address].filter(Boolean).join(' · ') : order.delivery?.address],
                ]} />
                <label className="sw-check mt-3"><input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} />{t('addressVerified')}</label>
              </div>
            </Card>
          </div>
          <div className="grid gap-4">
            <Card title={t('attemptsHistory')}>
              {attempts.length ? (
                <ol className="sw-timeline">{[...attempts].reverse().map((a, i) => (
                  <li key={`${a.at}:${i}`}><span className="sw-timeline-dot"><Phone aria-hidden="true" /></span><div className="sw-timeline-body"><p>{t(OUTCOME_KEY[a.outcome] || OUTCOME_KEY.NO_ANSWER)}</p>{a.note && <p className="sw-sub">{a.note}</p>}</div><time dateTime={a.at}>{f.date(a.at)}</time></li>
                ))}</ol>
              ) : <p className="sw-sub">{t('noAttempts')}</p>}
            </Card>
            <Card title={t('shortcuts')} subdued>
              <ul className="grid gap-1 text-[12.5px] text-[var(--sw-muted)]">
                {[['1', 'outConfirmed'], ['2', 'outNoAnswer'], ['3', 'outCallBack'], ['4', 'outInvalidPhone'], ['5', 'outRefused'], ['S', 'skip']].map(([k, label]) => <li key={k} className="flex justify-between"><span>{t(label)}</span><kbd className="sw-kbd">{k}</kbd></li>)}
              </ul>
              <Link to={`${commerceRoutes.orders}/${order._id}`} className="sw-link mt-3 inline-flex items-center gap-1 text-[12.5px]">{t('openFullOrder')}<ExternalLink size={12} aria-hidden="true" /></Link>
            </Card>
          </div>
        </div>
      )}
      {dialog?.kind === 'callback' && <CallbackDialog busy={busy} onClose={() => setDialog(null)} onSave={(followUpAt, note) => outcome('POSTPONED', { followUpAt, ...(note ? { note } : {}) })} />}
      {dialog?.kind === 'hold' && <HoldDialog busy={busy} onClose={() => setDialog(null)} onSave={(reason) => act({ action: 'hold', reason }, t('toastOnHold'))} />}
      {dialog?.kind === 'refused' && (
        <ConfirmDialog title={t('outRefused')} tone="critical" busy={busy} confirmLabel={order.availableActions?.includes('CANCELLED') ? t('refuseAndCancel') : t('recordOutcome')}
          reason={t('refusedReason')} reasonLabel={t('reasonLabel')} reasonRequired onClose={() => setDialog(null)}
          onConfirm={async (reason) => {
            const recorded = await act({ action: 'confirmation', outcome: 'REFUSED', note: reason }, t('toastOutcome', { outcome: t('outRefused') }), { next: false });
            if (recorded?.availableActions?.includes('CANCELLED')) {
              setBusy(true);
              try { await orderAction(recorded, { action: 'transition', target: 'CANCELLED', reason }); } catch (error) { setFailure(message(error)); } finally { setBusy(false); }
            }
            setDialog(null);
            load();
          }}>
          <p>{t('refusedBody')}</p>
        </ConfirmDialog>
      )}
    </Page>
  );
}

function CallbackDialog({ busy, onClose, onSave }) {
  const { t } = useOps();
  const presets = [[1, 'in1h'], [2, 'in2h'], [24, 'tomorrow'], [72, 'in3days']];
  const [when, setWhen] = useState(() => toLocalDateTime(new Date(Date.now() + 2 * 3600e3)));
  const [note, setNote] = useState('');
  return (
    <Dialog title={t('outCallBack')} onClose={onClose}
      footer={<><button type="button" className="sw-btn" onClick={onClose}>{t('cancel')}</button><button type="submit" form="callback-form" className="sw-btn sw-btn-primary" disabled={busy || !when}>{t('scheduleCallback')}</button></>}>
      <form id="callback-form" className="grid gap-3" onSubmit={(e) => { e.preventDefault(); onSave(new Date(when).toISOString(), note.trim()); }}>
        <div className="flex flex-wrap gap-2">{presets.map(([hours, key]) => <button key={key} type="button" className="sw-btn sw-btn-sm" onClick={() => setWhen(toLocalDateTime(new Date(Date.now() + hours * 3600e3)))}>{t(key)}</button>)}</div>
        <Field label={t('followUpDate')}><input type="datetime-local" value={when} min={toLocalDateTime(new Date())} required onChange={(e) => setWhen(e.target.value)} autoFocus /></Field>
        <Field label={t('note')} help={t('optional')}><textarea value={note} maxLength={3000} onChange={(e) => setNote(e.target.value)} /></Field>
      </form>
    </Dialog>
  );
}
