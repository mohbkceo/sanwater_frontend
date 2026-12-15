// Offers and discounts: store-level automatic offers and promo codes, on top
// of product offers (set in each product). The server applies at most one
// order discount and one shipping discount, the same way for staff orders
// and the public checkout, and refuses conflicting offers.
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { PercentCircle, Plus } from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import { commerce } from '@/services/ecommerce';
import { getFamilies } from '@/services/products/familyServices';
import { message, useRemote } from '@/components/ecommerce/shared';
import { Badge, Banner, Card, Dialog, EmptyState, Field, Ltr, Page, SkeletonRows, useFormat, useOps } from '@/components/admin/ui';

const STATUS_TONE = { ACTIVE: 'success', SCHEDULED: 'info', EXPIRED: 'neutral', EXHAUSTED: 'warning', DISABLED: 'neutral' };
const empty = { title: '', method: 'AUTOMATIC', code: '', type: 'PERCENTAGE', value: '', appliesTo: 'ALL', productIds: [], familyIds: [], minQuantity: '', minSubtotal: '', startsAt: '', endsAt: '', usageLimit: '', channels: ['online', 'admin'], active: true };
const toDate = (v) => (v ? new Date(v).toISOString().slice(0, 10) : '');

export default function Discounts() {
  const { t } = useOps();
  const f = useFormat();
  const { can } = usePermissions();
  const manage = can('ecommerce.discounts');
  const { data, error, loading, reload } = useRemote('/discounts');
  const [editing, setEditing] = useState(null);
  const rows = data || [];
  const value = (d) => (d.type === 'PERCENTAGE' ? `${d.value}%` : d.type === 'FREE_SHIPPING' ? t('freeShipping') : f.money(d.value));
  return (
    <Page width="wide" title={t('navDiscounts')} subtitle={t('discountsSubtitle')}
      primaryAction={manage && <button type="button" className="sw-btn sw-btn-primary" onClick={() => setEditing(empty)}><Plus aria-hidden="true" />{t('createDiscount')}</button>}>
      <Banner tone="info" title={t('discountRulesTitle')}>{t('discountRules')}</Banner>
      <Card flush>
        {error && <div className="p-3"><Banner tone="critical" title={error} /></div>}
        <div className="sw-table-scroll">
          <table className="sw-table sw-table-stack" aria-busy={loading}>
            <thead><tr><th>{t('discount')}</th><th>{t('discountMethod')}</th><th>{t('discountValue')}</th><th>{t('appliesTo')}</th><th>{t('activePeriod')}</th><th className="sw-col-num">{t('usage')}</th><th>{t('colStatus')}</th></tr></thead>
            <tbody>
              {loading && !rows.length ? <SkeletonRows rows={4} columns={7} /> : rows.map((d) => (
                <tr key={d._id} className={manage ? 'sw-row-link' : ''} onClick={() => manage && setEditing({ ...empty, ...d, value: String(d.value ?? ''), minQuantity: String(d.minQuantity || ''), minSubtotal: String(d.minSubtotal || ''), usageLimit: d.usageLimit ?? '', startsAt: toDate(d.startsAt), endsAt: toDate(d.endsAt), code: d.code || '' })}>
                  <td className="sw-primary-cell">{d.title}{(d.minQuantity > 0 || d.minSubtotal > 0) && <span className="sw-sub">{[d.minQuantity > 0 && t('minQuantityShort', { count: d.minQuantity }), d.minSubtotal > 0 && t('minSubtotalShort', { amount: f.money(d.minSubtotal) })].filter(Boolean).join(' · ')}</span>}</td>
                  <td data-label={t('discountMethod')}>{d.method === 'CODE' ? <Ltr className="font-semibold">{d.code}</Ltr> : t('automatic')}</td>
                  <td data-label={t('discountValue')}>{value(d)}<span className="sw-sub">{t(`dtype_${d.type}`)}</span></td>
                  <td data-label={t('appliesTo')}>{t(`applies_${d.appliesTo}`)}{d.appliesTo !== 'ALL' && <span className="sw-sub">{t('itemsCount', { count: (d.appliesTo === 'PRODUCTS' ? d.productIds : d.familyIds).length })}</span>}</td>
                  <td data-label={t('activePeriod')}>{d.startsAt || d.endsAt ? `${d.startsAt ? f.date(d.startsAt, false) : '…'} → ${d.endsAt ? f.date(d.endsAt, false) : '…'}` : t('noEndDate')}</td>
                  <td data-label={t('usage')} className="sw-col-num">{f.number(d.usageCount)}{d.usageLimit ? ` / ${f.number(d.usageLimit)}` : ''}</td>
                  <td data-label={t('colStatus')}><Badge tone={STATUS_TONE[d.status]}>{t(`dstatus_${d.status}`)}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && !rows.length && <EmptyState icon={PercentCircle} title={t('noDiscounts')} description={t('noDiscountsHint')} />}
      </Card>
      {editing && <DiscountDialog initial={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </Page>
  );
}

function DiscountDialog({ initial, onClose, onSaved }) {
  const { t } = useOps();
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const products = useRemote(v.appliesTo === 'PRODUCTS' ? '/catalog?commerce=true&limit=100' : null);
  const [families, setFamilies] = useState([]);
  useEffect(() => { if (v.appliesTo === 'FAMILIES' && !families.length) getFamilies().then((r) => setFamilies(r?.data?.families || [])).catch(() => {}); }, [v.appliesTo, families.length]);
  const set = (patch) => setV((cur) => ({ ...cur, ...patch }));
  const toggle = (field, id) => set({ [field]: v[field].map(String).includes(String(id)) ? v[field].filter((x) => String(x) !== String(id)) : [...v[field], id] });
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setFailure('');
    const body = {
      title: v.title.trim(), method: v.method, ...(v.method === 'CODE' ? { code: v.code.trim().toUpperCase() } : {}), type: v.type,
      value: v.type === 'FREE_SHIPPING' ? 0 : Number(v.value) || 0, appliesTo: v.appliesTo,
      productIds: v.appliesTo === 'PRODUCTS' ? v.productIds.map(String) : [], familyIds: v.appliesTo === 'FAMILIES' ? v.familyIds.map(String) : [],
      minQuantity: Number(v.minQuantity) || 0, minSubtotal: Number(v.minSubtotal) || 0,
      startsAt: v.startsAt ? new Date(`${v.startsAt}T00:00:00`).toISOString() : null, endsAt: v.endsAt ? new Date(`${v.endsAt}T23:59:59`).toISOString() : null,
      usageLimit: v.usageLimit === '' ? null : Number(v.usageLimit), channels: v.channels, active: v.active,
      ...(v._id ? { revision: v.revision } : {}),
    };
    try {
      if (v._id) await commerce(`/discounts/${v._id}`, 'put', body); else await commerce('/discounts', 'post', body);
      toast.success(t('toastSaved'));
      onSaved();
    } catch (e) { setFailure(message(e)); } finally { setBusy(false); }
  }
  return (
    <Dialog size="lg" title={v._id ? t('editDiscount') : t('createDiscount')} onClose={onClose}
      footer={<><button type="button" className="sw-btn" onClick={onClose}>{t('cancel')}</button><button type="submit" form="discount-form" className="sw-btn sw-btn-primary" disabled={busy || !v.title.trim()}>{t('save')}</button></>}>
      <form id="discount-form" className="grid gap-4" onSubmit={save}>
        {failure && <Banner tone="critical" title={failure} />}
        <div className="sw-form-grid">
          <Field label={t('discountTitle')} help={t('discountTitleHelp')} className="sw-span-2"><input value={v.title} maxLength={120} required autoFocus onChange={(e) => set({ title: e.target.value })} /></Field>
          <div className="sw-span-2 sw-segmented" role="group" aria-label={t('discountMethod')}>
            <button type="button" aria-pressed={v.method === 'AUTOMATIC'} onClick={() => set({ method: 'AUTOMATIC' })}>{t('automatic')}</button>
            <button type="button" aria-pressed={v.method === 'CODE'} onClick={() => set({ method: 'CODE' })}>{t('promoCode')}</button>
          </div>
          {v.method === 'CODE' && <Field label={t('discountCode')} className="sw-span-2"><input dir="ltr" value={v.code} maxLength={40} required pattern="[A-Za-z0-9_\-]{3,40}" onChange={(e) => set({ code: e.target.value.toUpperCase() })} /></Field>}
          <Field label={t('discountType')}><select value={v.type} onChange={(e) => set({ type: e.target.value })}>{['PERCENTAGE', 'FIXED', 'FREE_SHIPPING', 'SHIPPING_FIXED'].map((x) => <option key={x} value={x}>{t(`dtype_${x}`)}</option>)}</select></Field>
          {v.type !== 'FREE_SHIPPING' && <Field label={v.type === 'PERCENTAGE' ? t('percentOff') : t('amountOff')}><input type="number" min="0" max={v.type === 'PERCENTAGE' ? 100 : undefined} dir="ltr" required value={v.value} onChange={(e) => set({ value: e.target.value })} /></Field>}
        </div>
        <details open={v.appliesTo !== 'ALL' || Boolean(v.minQuantity || v.minSubtotal)}>
          <summary className="sw-link w-fit text-[13px]">{t('eligibility')}</summary>
          <div className="mt-3 sw-form-grid">
            <Field label={t('appliesTo')} className="sw-span-2"><select value={v.appliesTo} onChange={(e) => set({ appliesTo: e.target.value })}>{['ALL', 'PRODUCTS', 'FAMILIES'].map((x) => <option key={x} value={x}>{t(`applies_${x}`)}</option>)}</select></Field>
            {v.appliesTo === 'PRODUCTS' && (
              <div className="sw-span-2 grid max-h-48 gap-1 overflow-auto rounded-lg border border-[var(--sw-line)] p-2">
                {(products.data?.products || []).map((p) => <label key={p._id} className="sw-check"><input type="checkbox" checked={v.productIds.map(String).includes(String(p._id))} onChange={() => toggle('productIds', p._id)} />{p.name}</label>)}
              </div>
            )}
            {v.appliesTo === 'FAMILIES' && (
              <div className="sw-span-2 grid max-h-48 gap-1 overflow-auto rounded-lg border border-[var(--sw-line)] p-2">
                {families.map((fam) => <label key={fam._id} className="sw-check"><input type="checkbox" checked={v.familyIds.map(String).includes(String(fam._id))} onChange={() => toggle('familyIds', fam._id)} />{typeof fam.name === 'object' ? fam.name.fr || fam.name.en || Object.values(fam.name)[0] : fam.name}</label>)}
              </div>
            )}
            <Field label={t('minQuantity')} help={t('optional')}><input type="number" min="0" dir="ltr" value={v.minQuantity} onChange={(e) => set({ minQuantity: e.target.value })} /></Field>
            <Field label={t('minSubtotal')} help={t('optional')}><input type="number" min="0" dir="ltr" value={v.minSubtotal} onChange={(e) => set({ minSubtotal: e.target.value })} /></Field>
          </div>
        </details>
        <details open={Boolean(v.startsAt || v.endsAt || v.usageLimit)}>
          <summary className="sw-link w-fit text-[13px]">{t('scheduleAndLimits')}</summary>
          <div className="mt-3 sw-form-grid">
            <Field label={t('startsOn')}><input type="date" value={v.startsAt} onChange={(e) => set({ startsAt: e.target.value })} /></Field>
            <Field label={t('endsOn')}><input type="date" value={v.endsAt} min={v.startsAt || undefined} onChange={(e) => set({ endsAt: e.target.value })} /></Field>
            <Field label={t('usageLimit')} help={t('usageLimitHelp')}><input type="number" min="1" dir="ltr" value={v.usageLimit} onChange={(e) => set({ usageLimit: e.target.value })} /></Field>
            <fieldset className="grid gap-1"><legend className="sw-form-field-label">{t('channels')}</legend>
              {['online', 'admin'].map((c) => <label key={c} className="sw-check"><input type="checkbox" checked={v.channels.includes(c)} onChange={() => set({ channels: v.channels.includes(c) ? v.channels.filter((x) => x !== c) : [...v.channels, c] })} />{t(`channel_${c}`)}</label>)}
            </fieldset>
          </div>
        </details>
        <label className="sw-check"><input type="checkbox" checked={v.active} onChange={(e) => set({ active: e.target.checked })} />{t('discountActive')}</label>
      </form>
    </Dialog>
  );
}
