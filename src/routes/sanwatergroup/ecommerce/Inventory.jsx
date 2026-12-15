// Inventory: sellable, reserved, physical, incoming, quarantined and damaged
// units per variant, with reasoned adjustments (single or bulk), stock
// counts, low-stock thresholds, cost prices and the movement history.
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Boxes, History, Package, SlidersHorizontal } from 'lucide-react';
import useDebouncedValue from '@/hooks/useDebouncedValue';
import { usePermissions } from '@/hooks/usePermissions';
import { SANWATERGROUPROUTES as routes } from '@/configs/routes/routesConfig';
import { commerce } from '@/services/ecommerce';
import { message, useRemote } from '@/components/ecommerce/shared';
import {
  Badge, Banner, Dialog, EmptyState, Field, IndexTabs, Ltr, Page, Pagination, SearchField, SkeletonRows, StatTile, downloadCsv, useFormat, useOps,
} from '@/components/admin/ui';

const PAGE_SIZE = 50;
const STATE_TONE = { IN_STOCK: 'success', LOW_STOCK: 'warning', OUT_OF_STOCK: 'critical', UNTRACKED: 'neutral' };
const CODES = ['RECEIVED', 'COUNT', 'CORRECTION', 'DAMAGED', 'LOST', 'THEFT', 'PRODUCTION', 'RETURN', 'OTHER'];
const TABS = { all: '', attention: 'ATTENTION', LOW_STOCK: 'LOW_STOCK', OUT_OF_STOCK: 'OUT_OF_STOCK', UNTRACKED: 'UNTRACKED' };

export default function Inventory() {
  const { t } = useOps();
  const f = useFormat();
  const { can } = usePermissions();
  const canAdjust = can(['products.manage', 'ecommerce.inventory']);
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const tab = Object.entries(TABS).find(([, v]) => v === status)?.[0] || 'all';
  const input = params.get('search') || '';
  const search = useDebouncedValue(input.trim());
  const page = Math.max(1, Number(params.get('page')) || 1);
  const { data, error, loading, reload } = useRemote(`/inventory?${new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE), ...(status ? { status } : {}), ...(search ? { search } : {}) })}`);
  const rows = data?.rows || [];
  const totals = data?.totals;
  const [selected, setSelected] = useState([]);
  const [dialog, setDialog] = useState(null);
  const rowKey = (r) => `${r.productId}:${r.variantId}`;
  const chosen = rows.filter((r) => selected.includes(rowKey(r)));
  const set = (changes) => { setSelected([]); setParams((cur) => { const next = new URLSearchParams(cur); for (const [k, v] of Object.entries(changes)) { if (v) next.set(k, v); else next.delete(k); } if (!('page' in changes)) next.delete('page'); return next; }, { replace: 'search' in changes }); };
  const showCost = rows.some((r) => 'costPrice' in r);

  async function adjust(adjustments) {
    try {
      await commerce('/inventory/adjust', 'post', { adjustments });
      toast.success(t('stockUpdated', { count: adjustments.length }));
      setDialog(null);
      setSelected([]);
      reload();
    } catch (e) { toast.error(message(e)); }
  }
  function exportRows() {
    downloadCsv(`sanwater-inventory-${new Date().toISOString().slice(0, 10)}.csv`, [
      [t('product'), t('sku'), t('variant'), t('invAvailable'), t('reserved'), t('physical'), t('incoming'), t('quarantined'), t('damaged'), t('lowStockThreshold'), t('colStatus')],
      ...rows.map((r) => [r.productName, r.sku, Object.values(r.options).join(' / '), r.trackStock ? r.available : '', r.reserved, r.trackStock ? r.physical : '', r.incoming, r.quarantined, r.damaged, r.threshold, t(`stock_${r.state}`)]),
    ]);
  }
  return (
    <Page width="wide" title={t('navInventory')} subtitle={t('inventorySubtitle')}
      secondaryActions={<button type="button" className="sw-btn" onClick={exportRows} disabled={!rows.length}>{t('export')}</button>}>
      <div className="sw-stats">
        <StatTile label={t('trackedVariants')} value={totals ? f.number(totals.tracked) : '…'} hint={totals && t('ofVariants', { count: totals.variants })} />
        <StatTile label={t('invAvailable')} value={totals ? f.number(totals.available) : '…'} />
        <StatTile label={t('reserved')} value={totals ? f.number(totals.reserved) : '…'} hint={t('reservedHint')} />
        <StatTile label={t('stock_LOW_STOCK')} value={totals ? f.number(totals.lowStock) : '…'} tone={totals?.lowStock ? 'warning' : undefined} onClick={() => set({ status: 'LOW_STOCK' })} />
        <StatTile label={t('stock_OUT_OF_STOCK')} value={totals ? f.number(totals.outOfStock) : '…'} tone={totals?.outOfStock ? 'critical' : undefined} onClick={() => set({ status: 'OUT_OF_STOCK' })} />
        {totals?.stockValue != null && <StatTile label={t('stockValue')} value={f.money(totals.stockValue)} hint={t('stockValueHint')} />}
      </div>
      <div className="sw-card">
        <IndexTabs label={t('navInventory')} value={tab} onChange={(key) => set({ status: TABS[key] })}
          items={[{ key: 'all', label: t('tabAll') }, { key: 'attention', label: t('needsAttention'), count: totals ? totals.lowStock + totals.outOfStock : null }, { key: 'LOW_STOCK', label: t('stock_LOW_STOCK') }, { key: 'OUT_OF_STOCK', label: t('stock_OUT_OF_STOCK') }, { key: 'UNTRACKED', label: t('stock_UNTRACKED') }]} />
        <div className="sw-toolbar"><SearchField value={input} onChange={(v) => set({ search: v })} placeholder={t('invSearchSku')} /></div>
        {selected.length > 0 && canAdjust && (
          <div className="sw-bulkbar" role="region" aria-label={t('bulkActions')}>
            <strong>{t('selectedCount', { count: selected.length })}</strong>
            <button type="button" className="sw-btn sw-btn-sm sw-btn-primary" onClick={() => setDialog({ kind: 'bulk' })}><SlidersHorizontal aria-hidden="true" />{t('bulkAdjust')}</button>
            <button type="button" className="sw-btn sw-btn-sm sw-btn-plain ms-auto" onClick={() => setSelected([])}>{t('clearSelection')}</button>
          </div>
        )}
        {error && <div className="p-3"><Banner tone="critical" title={error} action={<button type="button" className="sw-btn sw-btn-sm" onClick={reload}>{t('retry')}</button>} /></div>}
        <div className="sw-table-scroll">
          <table className="sw-table sw-table-stack" aria-busy={loading}>
            <thead><tr>
              {canAdjust && <th className="sw-col-check"><input type="checkbox" aria-label={t('selectAll')} checked={rows.length > 0 && rows.filter((r) => r.trackStock).every((r) => selected.includes(rowKey(r)))} onChange={(e) => setSelected(e.target.checked ? rows.filter((r) => r.trackStock).map(rowKey) : [])} /></th>}
              <th>{t('product')}</th><th className="sw-col-num">{t('invAvailable')}</th><th className="sw-col-num">{t('reserved')}</th><th className="sw-col-num">{t('physical')}</th>
              <th className="sw-col-num">{t('incoming')}</th><th className="sw-col-num">{t('quarantined')}</th><th className="sw-col-num">{t('damaged')}</th>
              {showCost && <th className="sw-col-num">{t('costPrice')}</th>}<th>{t('colStatus')}</th><th className="sw-col-actions" />
            </tr></thead>
            <tbody>
              {loading && !rows.length ? <SkeletonRows rows={8} columns={11} /> : rows.map((r) => (
                <tr key={rowKey(r)} aria-selected={selected.includes(rowKey(r))}>
                  {canAdjust && <td className="sw-col-check">{r.trackStock && <input type="checkbox" aria-label={t('selectVariant', { sku: r.sku })} checked={selected.includes(rowKey(r))} onChange={(e) => setSelected((cur) => (e.target.checked ? [...cur, rowKey(r)] : cur.filter((k) => k !== rowKey(r))))} />}</td>}
                  <td className="sw-primary-cell">
                    <div className="flex items-center gap-2">
                      {r.image ? <img src={r.image} alt="" className="sw-thumb !h-9 !w-9" loading="lazy" /> : <span className="sw-thumb !h-9 !w-9"><Package size={16} aria-hidden="true" /></span>}
                      <span className="min-w-0"><span className="sw-truncate block font-semibold">{r.productName}</span><span className="sw-sub">{[Object.values(r.options).join(' / '), r.sku].filter(Boolean).join(' · ')}</span></span>
                    </div>
                  </td>
                  <td data-label={t('invAvailable')} className="sw-col-num font-semibold">{r.trackStock ? f.number(r.available) : '∞'}</td>
                  <td data-label={t('reserved')} className="sw-col-num">{f.number(r.reserved)}</td>
                  <td data-label={t('physical')} className="sw-col-num">{r.trackStock ? f.number(r.physical) : '—'}</td>
                  <td data-label={t('incoming')} className="sw-col-num">{r.incoming ? f.number(r.incoming) : '—'}</td>
                  <td data-label={t('quarantined')} className="sw-col-num">{r.quarantined ? f.number(r.quarantined) : '—'}</td>
                  <td data-label={t('damaged')} className="sw-col-num">{r.damaged ? f.number(r.damaged) : '—'}</td>
                  {showCost && <td data-label={t('costPrice')} className="sw-col-num">{r.costPrice != null ? f.money(r.costPrice) : <span className="sw-muted">—</span>}</td>}
                  <td data-label={t('colStatus')}><Badge tone={STATE_TONE[r.state]}>{t(`stock_${r.state}`)}</Badge>{r.trackStock && <span className="sw-sub">{t('thresholdAt', { count: r.threshold })}</span>}</td>
                  <td className="sw-col-actions whitespace-nowrap">
                    {canAdjust && r.trackStock && <button type="button" className="sw-btn sw-btn-sm" onClick={() => setDialog({ kind: 'adjust', row: r })}>{t('invEdit')}</button>}
                    <button type="button" className="sw-icon-btn" aria-label={t('stockHistory')} onClick={() => setDialog({ kind: 'history', row: r })}><History size={15} aria-hidden="true" /></button>
                    {canAdjust && <button type="button" className="sw-icon-btn" aria-label={t('variantSettings')} onClick={() => setDialog({ kind: 'item', row: r })}><SlidersHorizontal size={15} aria-hidden="true" /></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && !rows.length && <EmptyState icon={Boxes} title={t('invEmpty')} description={t('invEmptyHint')} action={<Link className="sw-btn" to={`${routes.products.list.fullPath}?isEcommerce=true`}>{t('navProducts')}</Link>} />}
        <Pagination page={page} pageSize={PAGE_SIZE} total={data?.count || 0} onChange={(n) => set({ page: n > 1 ? String(n) : '' })} />
      </div>
      {dialog?.kind === 'adjust' && <AdjustDialog rows={[dialog.row]} onClose={() => setDialog(null)} onSave={adjust} />}
      {dialog?.kind === 'bulk' && <AdjustDialog rows={chosen} onClose={() => setDialog(null)} onSave={adjust} />}
      {dialog?.kind === 'history' && <HistoryDialog row={dialog.row} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'item' && <ItemDialog row={dialog.row} canCost={can(['ecommerce.finance', 'products.manage'])} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); reload(); }} />}
    </Page>
  );
}

function AdjustDialog({ rows, onClose, onSave }) {
  const { t } = useOps();
  const [mode, setMode] = useState('delta');
  const [value, setValue] = useState('');
  const [code, setCode] = useState(rows.length > 1 ? 'COUNT' : 'RECEIVED');
  const [bucket, setBucket] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const n = Number(value);
  const valid = value !== '' && Number.isInteger(n) && (mode === 'set' ? n >= 0 : n !== 0);
  const single = rows.length === 1 ? rows[0] : null;
  const after = single ? (mode === 'set' ? n : single.available + n) : null;
  return (
    <Dialog title={single ? t('adjustStockFor', { name: single.productName }) : t('bulkAdjustCount', { count: rows.length })} onClose={onClose}
      footer={<><button type="button" className="sw-btn" onClick={onClose}>{t('cancel')}</button><button type="submit" form="adjust-form" className="sw-btn sw-btn-primary" disabled={busy || !valid || (after != null && after < 0)}>{t('save')}</button></>}>
      <form id="adjust-form" className="grid gap-3" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await onSave(rows.map((r) => ({ productId: r.productId, variantId: r.variantId, mode, value: n, code, ...(note.trim() ? { note: note.trim() } : {}), ...(mode === 'delta' && n < 0 && bucket ? { bucket } : {}) })));
        setBusy(false);
      }}>
        <div className="sw-segmented" role="group" aria-label={t('adjustMode')}>
          <button type="button" aria-pressed={mode === 'delta'} onClick={() => setMode('delta')}>{t('adjustAddRemove')}</button>
          <button type="button" aria-pressed={mode === 'set'} onClick={() => { setMode('set'); setCode('COUNT'); }}>{t('adjustSetCount')}</button>
        </div>
        <Field label={mode === 'set' ? t('countedQuantity') : t('unitsToAddRemove')} help={single ? t('stockAfter', { before: single.available, after: Number.isFinite(after) ? after : '…' }) : t('appliesToEach')}>
          <input type="number" step="1" dir="ltr" value={value} autoFocus onChange={(e) => setValue(e.target.value)} placeholder={mode === 'set' ? '0' : '+10 / -2'} />
        </Field>
        <Field label={t('adjustReason')}><select value={code} onChange={(e) => setCode(e.target.value)}>{CODES.map((c) => <option key={c} value={c}>{t(`adjust_${c}`)}</option>)}</select></Field>
        {mode === 'delta' && n < 0 && (
          <Field label={t('removedUnitsGoTo')}><select value={bucket} onChange={(e) => setBucket(e.target.value)}><option value="">{t('removedNowhere')}</option><option value="quarantined">{t('quarantined')}</option><option value="damaged">{t('damaged')}</option></select></Field>
        )}
        <Field label={t('note')} help={t('optional')}><textarea value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} /></Field>
      </form>
    </Dialog>
  );
}

function HistoryDialog({ row, onClose }) {
  const { t } = useOps();
  const f = useFormat();
  const { data, loading } = useRemote(`/inventory/movements?productId=${row.productId}&variantId=${encodeURIComponent(row.variantId)}&limit=50`);
  return (
    <Dialog size="lg" title={t('stockHistoryFor', { name: row.productName })} onClose={onClose}>
      <table className="sw-table">
        <thead><tr><th>{t('colDate')}</th><th>{t('movement')}</th><th className="sw-col-num">{t('change')}</th><th>{t('reasonLabel')}</th><th>{t('by')}</th></tr></thead>
        <tbody>{loading && !data ? <SkeletonRows rows={4} columns={5} /> : (data?.rows || []).map((m) => (
          <tr key={m._id}>
            <td className="whitespace-nowrap">{f.date(m.at)}</td>
            <td>{t(`mv_${m.kind}`)}{m.bucket && <span className="sw-sub">{t(m.bucket)}</span>}{m.orderNumber && <span className="sw-sub"><Ltr>{m.orderNumber}</Ltr></span>}</td>
            <td className="sw-col-num font-semibold"><Ltr>{m.quantity ? `${m.quantity > 0 ? '+' : ''}${m.quantity}` : m.units ? `(${m.units})` : '0'}</Ltr></td>
            <td>{[m.code && t(`adjust_${m.code}`), m.reason].filter(Boolean).join(' · ') || '—'}</td>
            <td>{m.actorName || '—'}</td>
          </tr>
        ))}</tbody>
      </table>
      {!loading && !data?.rows?.length && <EmptyState title={t('noMovements')} />}
    </Dialog>
  );
}

function ItemDialog({ row, canCost, onClose, onSaved }) {
  const { t } = useOps();
  const [v, setV] = useState({ lowStockThreshold: row.lowStockThreshold ?? '', incoming: String(row.incoming || 0), costPrice: row.costPrice ?? '', compareAtPrice: row.compareAtPrice ?? '' });
  const [busy, setBusy] = useState(false);
  const num = (x) => (x === '' || x == null ? null : Number(x));
  return (
    <Dialog title={t('variantSettings')} onClose={onClose}
      footer={<><button type="button" className="sw-btn" onClick={onClose}>{t('cancel')}</button><button type="submit" form="item-form" className="sw-btn sw-btn-primary" disabled={busy}>{t('save')}</button></>}>
      <form id="item-form" className="sw-form-grid" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await commerce('/inventory/items', 'patch', { productId: row.productId, variantId: row.variantId, lowStockThreshold: num(v.lowStockThreshold), incoming: Number(v.incoming) || 0, compareAtPrice: num(v.compareAtPrice), ...(canCost ? { costPrice: num(v.costPrice) } : {}) });
          toast.success(t('toastSaved'));
          onSaved();
        } catch (err) { toast.error(message(err)); } finally { setBusy(false); }
      }}>
        <Field label={t('lowStockThreshold')} help={t('lowStockThresholdHelp')}><input type="number" min="0" dir="ltr" value={v.lowStockThreshold} placeholder={String(row.threshold)} onChange={(e) => setV({ ...v, lowStockThreshold: e.target.value })} /></Field>
        <Field label={t('incoming')} help={t('incomingHelp')}><input type="number" min="0" dir="ltr" value={v.incoming} onChange={(e) => setV({ ...v, incoming: e.target.value })} /></Field>
        {canCost && <Field label={t('costPrice')} help={t('costPriceHelp')}><input type="number" min="0" step="0.01" dir="ltr" value={v.costPrice} onChange={(e) => setV({ ...v, costPrice: e.target.value })} /></Field>}
        <Field label={t('compareAtPrice')} help={t('compareAtHelp')}><input type="number" min="0" step="0.01" dir="ltr" value={v.compareAtPrice} onChange={(e) => setV({ ...v, compareAtPrice: e.target.value })} /></Field>
      </form>
    </Dialog>
  );
}
