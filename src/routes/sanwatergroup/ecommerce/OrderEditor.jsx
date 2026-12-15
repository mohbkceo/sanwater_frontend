import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { FilePen, Minus, Package, Plus, Search, Tag, Trash2, UserCheck } from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import useDebouncedValue from '@/hooks/useDebouncedValue';
import { commerceRoutes } from '@/configs/routes/routesConfig';
import { commerce } from '@/services/ecommerce';
import { getCommunes, getOffices, getWilayas } from '@/services/shipping/shippingServices';
import { useRemote, message } from '@/components/ecommerce/shared';
import useAdminNavigationGuard from '@/hooks/useAdminNavigationGuard';
import { Banner, Card, Field, Ltr, Page, useFormat, useOps } from '@/components/admin/ui';

export function NewOrder() {
  const [params] = useSearchParams();
  const { t } = useOps();
  const kind = params.get('conversion');
  const id = params.get('id');
  const { data, error } = useRemote(kind && id ? `/conversion-source/${kind}/${id}` : null);
  if (kind && id && !data) return <Page title={t('createOrder')}>{error ? <Banner tone="critical" title={error} /> : <div className="sw-card h-48 animate-pulse" />}</Page>;
  return <OrderEditor draft={data} sourceKind={kind || ''} sourceId={id || ''} initialPhone={params.get('phone') || ''} />;
}

/** Resume a draft order: same editor, saved without reserving stock. */
export function EditDraft() {
  const { id } = useParams();
  const { t } = useOps();
  const { data, error } = useRemote(`/drafts/${id}`);
  if (!data) return <Page title={t('draftOrder')}>{error ? <Banner tone="critical" title={error} /> : <div className="sw-card h-48 animate-pulse" />}</Page>;
  if (data.status !== 'OPEN') return <Page title={t('draftOrder')}><Banner tone="info" title={t('draftConverted')} action={data.convertedOrderId && <Link className="sw-btn sw-btn-sm" to={`${commerceRoutes.orders}/${data.convertedOrderId}`}>{t('viewOrder')}</Link>} /></Page>;
  return <OrderEditor key={`${id}:${data.revision}`} draftRecord={data} />;
}

export function EditOrder() {
  const { id } = useParams();
  const { t } = useOps();
  const { data, error } = useRemote(`/orders/${id}`);
  if (!data) return <Page title={t('editOrder')}>{error ? <Banner tone="critical" title={error} /> : <div className="sw-card h-48 animate-pulse" />}</Page>;
  if (data.commercialStatus !== 'NEW') return <Page title={t('editOrder')}><Banner tone="warning" title={t('editLocked')} action={<Link className="sw-btn sw-btn-sm" to={`${commerceRoutes.orders}/${id}`}>{t('viewOrder')}</Link>} /></Page>;
  return <OrderEditor key={`${id}:${data.revision}`} existing={data} />;
}

const emptyDelivery = { wilayaCode: '', communeCode: '', deliveryType: 'home', address: '', officeCode: '' };
const lineKey = (line) => `${line.productId}:${line.variantId}`;

function ProductPicker({ onPick }) {
  const { t } = useOps();
  const f = useFormat();
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  const debounced = useDebouncedValue(term.trim(), 250);
  const results = useRemote(open ? `/catalog?sellable=true&limit=20&search=${encodeURIComponent(debounced)}` : null);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => { if (!box.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);
  const products = results.data?.products || [];
  return (
    <div className="sw-combobox" ref={box}>
      <label className="sw-search">
        <Search size={16} aria-hidden="true" />
        <span className="sr-only">{t('searchProducts')}</span>
        <input type="search" role="combobox" aria-expanded={open} aria-controls="product-options" value={term} placeholder={t('searchProducts')}
          onFocus={() => setOpen(true)} onChange={(e) => { setTerm(e.target.value); setOpen(true); }}
          onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); if (e.key === 'Enter') { e.preventDefault(); if (products[0]) { onPick(products[0]); setTerm(''); setOpen(false); } } }} />
      </label>
      {open && (
        <div id="product-options" role="listbox" className="sw-popover">
          {results.loading && <p className="p-2 text-[13px] text-[var(--sw-muted)]">{t('loading')}</p>}
          {!results.loading && products.length === 0 && <p className="p-2 text-[13px] text-[var(--sw-muted)]">{t('noSellableProducts')}</p>}
          {products.map((p) => {
            const variants = (p.commerce?.variants || []).filter((v) => v.enabled);
            const prices = variants.map((v) => v.price ?? p.prices?.productPrice).filter((v) => v != null);
            return (
              <button key={p._id} type="button" role="option" aria-selected="false" className="sw-option" onClick={() => { onPick(p); setTerm(''); setOpen(false); }}>
                {p.gallery?.[0] ? <img src={p.gallery[0]} alt="" className="sw-thumb !h-9 !w-9" /> : <span className="sw-thumb !h-9 !w-9"><Package size={16} aria-hidden="true" /></span>}
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{p.name || p.productId}</span><span className="sw-sub">{t('variantsCount', { count: variants.length })} · <Ltr>{p.productId}</Ltr></span></span>
                <span className="sw-num text-[13px]">{prices.length ? f.money(Math.min(...prices)) : '—'}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function OrderEditor({ existing, draft, draftRecord, sourceKind = '', sourceId = '', initialPhone = '' }) {
  const { t, raw } = useOps();
  const f = useFormat();
  const { can } = usePermissions();
  const navigate = useNavigate();
  const seed = existing || draft || draftRecord;
  const seededDelivery = existing?.delivery || draftRecord?.delivery;
  const seedCatalog = useRemote(seed ? '/catalog?sellable=true&limit=100' : null);
  const [catalog, setCatalog] = useState(() => new Map());
  const [lines, setLines] = useState(() => (seed?.items || []).map((i) => ({ productId: i.productId ? String(i.productId) : '', variantId: i.variantId || '', quantity: i.quantity || 1, name: i.name, ...(draftRecord && i.overrideUnitPrice !== undefined ? { overrideUnitPrice: i.overrideUnitPrice, overrideReason: i.overrideReason } : {}) })));
  const [customer, setCustomer] = useState(() => ({ name: seed?.customer?.name || '', phone: seed?.customer?.phone || initialPhone, email: seed?.customer?.email || '' }));
  const [known, setKnown] = useState(null);
  const [delivery, setDelivery] = useState(() => (seededDelivery?.wilayaCode ? {
    wilayaCode: seededDelivery.wilayaCode, communeCode: seededDelivery.communeCode || '', deliveryType: seededDelivery.deliveryType || 'home',
    address: seededDelivery.address || '', officeCode: seededDelivery.office?.code || seededDelivery.officeCode || '',
  } : emptyDelivery));
  const [discountCode, setDiscountCode] = useState(() => draftRecord?.discountCode || (existing?.financials?.discounts || []).find((d) => d.code)?.code || '');
  const [wilayas, setWilayas] = useState([]);
  const [communes, setCommunes] = useState([]);
  const [offices, setOffices] = useState([]);
  const [note, setNote] = useState(draftRecord?.note || '');
  const [requiresProduction, setProduction] = useState(Boolean(existing?.fulfillment?.requiresProduction || draftRecord?.requiresProduction));
  const [conversion, setConversion] = useState({ kind: sourceKind, id: sourceId });
  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState('');
  const [quoting, setQuoting] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const key = useRef(crypto.randomUUID());
  const [dirty, setDirty] = useState(false);
  useAdminNavigationGuard(dirty && !busy, raw('design.leaveUnsaved'));

  useEffect(() => {
    if (!seedCatalog.data) return;
    setCatalog((current) => { const next = new Map(current); for (const p of seedCatalog.data.products) next.set(p._id, p); return next; });
  }, [seedCatalog.data]);
  useEffect(() => { getWilayas().then(setWilayas).catch((e) => setError(message(e))); }, []);
  useEffect(() => {
    if (!delivery.wilayaCode) return undefined;
    let active = true;
    getCommunes(delivery.wilayaCode).then((rows) => active && setCommunes(rows)).catch((e) => setError(message(e)));
    return () => { active = false; };
  }, [delivery.wilayaCode]);
  useEffect(() => {
    if (!delivery.wilayaCode || !delivery.communeCode || delivery.deliveryType !== 'stopDesk') return undefined;
    let active = true;
    getOffices(delivery.wilayaCode, delivery.communeCode).then((rows) => active && setOffices(rows)).catch((e) => setError(message(e)));
    return () => { active = false; };
  }, [delivery.wilayaCode, delivery.communeCode, delivery.deliveryType]);

  const payloadItems = lines.map(({ productId, variantId, quantity, overrideUnitPrice, overrideReason }) => ({
    productId, variantId, quantity: Number(quantity),
    ...(overrideUnitPrice !== undefined && overrideUnitPrice !== '' ? { overrideUnitPrice: Number(overrideUnitPrice), overrideReason } : {}),
  }));
  const payloadDelivery = {
    wilayaCode: delivery.wilayaCode, communeCode: delivery.communeCode, deliveryType: delivery.deliveryType,
    ...(delivery.deliveryType === 'home' ? { address: delivery.address.trim() } : { officeCode: delivery.officeCode }),
  };
  const linesReady = lines.length > 0 && lines.every((l) => l.productId && l.variantId && Number(l.quantity) >= 1 && (l.overrideUnitPrice === undefined || l.overrideUnitPrice === '' || (l.overrideReason || '').trim()));
  const deliveryReady = delivery.wilayaCode && delivery.communeCode && (delivery.deliveryType === 'home' ? delivery.address.trim().length >= 5 : delivery.officeCode);
  const code = discountCode.trim().toUpperCase();
  const signature = JSON.stringify({ payloadItems, payloadDelivery, code });
  const debouncedSignature = useDebouncedValue(signature, 400);

  useEffect(() => {
    if (!linesReady || !deliveryReady || debouncedSignature !== signature) return undefined;
    let active = true;
    setQuoting(true);
    setQuoteError('');
    commerce('/admin/quote', 'post', { items: payloadItems, delivery: payloadDelivery, ...(code ? { discountCode: code } : {}) })
      .then((data) => { if (active) setQuote({ signature, data }); })
      .catch((e) => { if (active) { setQuote(null); setQuoteError(message(e)); } })
      .finally(() => active && setQuoting(false));
    return () => { active = false; };
    // The debounced signature captures every input that affects pricing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSignature, linesReady, deliveryReady]);
  const currentQuote = quote?.signature === signature ? quote.data : null;

  function touch() { if (!dirty) setDirty(true); }
  function addProduct(product) {
    touch();
    setCatalog((current) => new Map(current).set(product._id, product));
    const variants = (product.commerce?.variants || []).filter((v) => v.enabled);
    const variantId = variants.length === 1 ? variants[0].id : '';
    setLines((current) => {
      const index = variantId ? current.findIndex((l) => l.productId === product._id && l.variantId === variantId) : -1;
      if (index >= 0) return current.map((l, i) => (i === index ? { ...l, quantity: Number(l.quantity) + 1 } : l));
      return [...current, { productId: product._id, variantId, quantity: 1, name: product.name }];
    });
  }
  const changeLine = (index, patch) => { touch(); setLines((current) => current.map((l, i) => (i === index ? { ...l, ...patch } : l))); };
  function changeDelivery(patch) {
    touch();
    setDelivery((current) => {
      const next = { ...current, ...patch };
      if ('wilayaCode' in patch) { next.communeCode = ''; next.officeCode = ''; setCommunes([]); setOffices([]); }
      if ('communeCode' in patch) { next.officeCode = ''; setOffices([]); }
      return next;
    });
  }
  async function lookup() {
    const digits = customer.phone.replace(/\D/g, '');
    if (digits.length < 9 || !can('ecommerce.customers')) return;
    try {
      const data = await commerce('/customers', 'get', { phone: customer.phone });
      const c = data.customers?.[0];
      setKnown(c || false);
      if (!c) return;
      setCustomer((cur) => ({ ...cur, name: cur.name || c.name, email: cur.email || c.email || '' }));
      if (!existing && !delivery.wilayaCode && c.delivery?.wilayaCode) {
        setDelivery({ wilayaCode: c.delivery.wilayaCode, communeCode: c.delivery.communeCode || '', deliveryType: c.delivery.deliveryType || 'home', address: c.delivery.address || '', officeCode: c.delivery.office?.code || '' });
      }
    } catch { setKnown(null); }
  }
  useEffect(() => { if (initialPhone) lookup(); /* prefill once from ?phone= */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A draft keeps whatever is filled in, complete or not.
  const draftBody = () => ({
    customer: { name: customer.name.trim(), phone: customer.phone.trim(), email: customer.email.trim() },
    items: payloadItems.filter((i) => i.productId && i.variantId),
    delivery: { wilayaCode: delivery.wilayaCode, communeCode: delivery.communeCode, deliveryType: delivery.deliveryType, address: delivery.address.trim(), officeCode: delivery.officeCode },
    discountCode: code, note: note.trim(), requiresProduction,
    ...(draftRecord ? { revision: draftRecord.revision } : {}),
  });
  async function saveDraft() {
    setBusy(true);
    setError('');
    try {
      const saved = draftRecord ? await commerce(`/drafts/${draftRecord._id}`, 'put', draftBody()) : await commerce('/drafts', 'post', draftBody());
      setDirty(false);
      toast.success(t('draftSaved', { number: saved.number }));
      navigate(`${commerceRoutes.drafts}/${saved._id}`, { replace: true });
    } catch (e) { setError(message(e)); } finally { setBusy(false); }
  }
  async function submit(event) {
    event.preventDefault();
    if (!currentQuote || busy) return;
    setBusy(true);
    setError('');
    const body = {
      customer: { name: customer.name.trim(), phone: customer.phone.trim(), email: customer.email.trim() },
      items: payloadItems, delivery: payloadDelivery, expectedQuote: currentQuote.quoteFingerprint,
      ...(code ? { discountCode: code } : {}),
      ...(note.trim() ? { internalNote: note.trim() } : {}),
      ...(requiresProduction ? { requiresProduction: true } : {}),
    };
    try {
      if (draftRecord) {
        await commerce(`/drafts/${draftRecord._id}`, 'put', draftBody());
        const order = await commerce(`/drafts/${draftRecord._id}/convert`, 'post', { expectedQuote: currentQuote.quoteFingerprint });
        setDirty(false);
        toast.success(t('toastOrderCreated', { number: order.orderNumber }));
        navigate(`${commerceRoutes.orders}/${order._id}`, { replace: true });
        return;
      }
      const result = existing
        ? await commerce(`/orders/${existing._id}/actions`, 'post', { action: 'edit', revision: existing.revision, requestId: key.current, order: body })
        : await commerce(conversion.kind && conversion.id ? `/conversions/${conversion.kind}/${conversion.id}` : '/orders', 'post', body, key.current);
      setDirty(false);
      toast.success(existing ? t('toastSaved') : t('toastOrderCreated', { number: result.orderNumber }));
      navigate(`${commerceRoutes.orders}/${result._id}`, { replace: true });
    } catch (e) {
      setError(message(e));
      if (e.response?.status === 409) setQuote(null);
    } finally {
      setBusy(false);
    }
  }

  const commune = communes.find((c) => c.code === delivery.communeCode);
  const quoteItems = currentQuote?.items || [];

  return (
    <Page title={existing ? t('editOrderNumber', { number: existing.orderNumber }) : draftRecord ? t('draftNumber', { number: draftRecord.number }) : t('createOrder')} width="wide"
      subtitle={draftRecord ? t('draftHint') : undefined}>
      <form onSubmit={submit} className="sw-columns" noValidate>
        <div>
          <Card title={t('products')}>
            <ProductPicker onPick={addProduct} />
            {lines.length === 0 && <p className="mt-3 text-[13px] text-[var(--sw-muted)]">{t('addProductHint')}</p>}
            <div className="mt-2">
              {lines.map((line, index) => {
                const product = catalog.get(line.productId);
                const variants = (product?.commerce?.variants || []).filter((v) => v.enabled);
                const variant = variants.find((v) => v.id === line.variantId);
                const priced = quoteItems[index];
                const image = variant?.image || product?.gallery?.[0];
                return (
                  <div key={`${lineKey(line)}:${index}`} className="sw-line-item !grid-cols-[44px_minmax(0,1fr)_auto]">
                    {image ? <img src={image} alt="" className="sw-thumb" /> : <span className="sw-thumb"><Package size={18} aria-hidden="true" /></span>}
                    <div className="grid min-w-0 gap-1.5">
                      <p className="truncate font-semibold text-[var(--sw-ink)]">{product?.name || line.name || line.productId}</p>
                      <div className="flex flex-wrap items-center gap-2">
                        {variants.length > 1 || (!variant && line.variantId) ? (
                          <select aria-label={t('variant')} className="sw-select w-auto max-w-full" value={line.variantId} onChange={(e) => changeLine(index, { variantId: e.target.value })} required>
                            <option value="">{t('chooseVariant')}</option>
                            {!variant && line.variantId && !variants.length && <option value={line.variantId}>{line.variantId}</option>}
                            {variants.map((v) => <option key={v.id} value={v.id} disabled={v.trackStock && v.quantity < 1}>{Object.values(v.options || {}).join(' / ') || v.sku}{v.trackStock ? ` · ${t('inStockCount', { count: v.quantity })}` : ''}</option>)}
                          </select>
                        ) : variant && Object.keys(variant.options || {}).length > 0 && <span className="sw-sub">{Object.values(variant.options).join(' / ')}</span>}
                        <div className="inline-flex items-center gap-1">
                          <button type="button" className="sw-btn sw-btn-icon sw-btn-sm !w-7" aria-label={t('decrease')} disabled={Number(line.quantity) <= 1} onClick={() => changeLine(index, { quantity: Number(line.quantity) - 1 })}><Minus aria-hidden="true" /></button>
                          <input aria-label={t('quantity')} type="number" min="1" max="1000" className="sw-input sw-qty !min-h-7" value={line.quantity} onChange={(e) => changeLine(index, { quantity: e.target.value })} />
                          <button type="button" className="sw-btn sw-btn-icon sw-btn-sm !w-7" aria-label={t('increase')} onClick={() => changeLine(index, { quantity: Number(line.quantity) + 1 })}><Plus aria-hidden="true" /></button>
                        </div>
                        {variant?.trackStock && <span className="sw-sub">{t('inStockCount', { count: variant.quantity })}</span>}
                      </div>
                      {can('ecommerce.overridePrice') && (
                        <details className="text-[12.5px]" open={line.overrideUnitPrice !== undefined && line.overrideUnitPrice !== ''}>
                          <summary className="sw-link w-fit">{t('overridePrice')}</summary>
                          <div className="mt-2 grid gap-2 sm:grid-cols-2">
                            <Field label={t('unitPrice')}><input type="number" min="0" step="0.01" dir="ltr" value={line.overrideUnitPrice ?? ''} onChange={(e) => changeLine(index, { overrideUnitPrice: e.target.value })} /></Field>
                            <Field label={t('reasonLabel')}><input value={line.overrideReason || ''} maxLength={1000} onChange={(e) => changeLine(index, { overrideReason: e.target.value })} /></Field>
                          </div>
                        </details>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="sw-num font-semibold">{priced ? f.money(priced.lineTotal) : '—'}</span>
                      {priced?.discount > 0 && <span className="sw-sub">−{f.money(priced.discount)}</span>}
                      <button type="button" className="sw-icon-btn" aria-label={t('removeLine')} onClick={() => { touch(); setLines((cur) => cur.filter((_, i) => i !== index)); }}><Trash2 size={15} aria-hidden="true" /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card title={t('customer')}>
            <div className="sw-form-grid">
              <Field label={t('phone')} help={known ? undefined : t('phoneHelp')}>
                <input type="tel" dir="ltr" autoComplete="off" value={customer.phone} required onBlur={lookup} onChange={(e) => { touch(); setKnown(null); setCustomer({ ...customer, phone: e.target.value }); }} />
              </Field>
              <Field label={t('fullName')}><input value={customer.name} required minLength={2} maxLength={120} onChange={(e) => { touch(); setCustomer({ ...customer, name: e.target.value }); }} /></Field>
              <Field label={t('email')} help={t('optional')} className="sw-span-2"><input type="email" value={customer.email} maxLength={254} onChange={(e) => { touch(); setCustomer({ ...customer, email: e.target.value }); }} /></Field>
            </div>
            {known && (
              <p className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-[var(--sw-success)]">
                <UserCheck size={16} aria-hidden="true" />{t('existingCustomer', { count: known.stats?.orderCount ?? 0 })}
                <Link className="sw-link" to={`${commerceRoutes.customers}/${known._id}`} target="_blank">{t('viewCustomer')}</Link>
              </p>
            )}
          </Card>

          <Card title={t('delivery')}>
            <div className="sw-form-grid">
              <Field label={t('wilaya')}>
                <select value={delivery.wilayaCode} required onChange={(e) => changeDelivery({ wilayaCode: e.target.value })}>
                  <option value="">{t('choose')}</option>
                  {wilayas.map((w) => <option key={w.code} value={w.code}>{w.code} · {w.name}</option>)}
                </select>
              </Field>
              <Field label={t('commune')}>
                <select value={delivery.communeCode} required disabled={!delivery.wilayaCode} onChange={(e) => changeDelivery({ communeCode: e.target.value })}>
                  <option value="">{t('choose')}</option>
                  {communes.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                </select>
              </Field>
              <div className="sw-span-2">
                <span className="sw-form-field-label mb-1 block">{t('deliveryMethod')}</span>
                <div className="sw-segmented" role="group" aria-label={t('deliveryMethod')}>
                  {['home', 'stopDesk'].map((type) => (
                    <button key={type} type="button" aria-pressed={delivery.deliveryType === type}
                      disabled={commune && !(type === 'home' ? commune.homeAvailable : commune.stopDeskAvailable)}
                      onClick={() => changeDelivery({ deliveryType: type })}>{raw(`commerce.${type}`)}</button>
                  ))}
                </div>
              </div>
              {delivery.deliveryType === 'home' ? (
                <Field label={t('address')} className="sw-span-2"><input value={delivery.address} required minLength={5} maxLength={300} onChange={(e) => changeDelivery({ address: e.target.value })} /></Field>
              ) : (
                <Field label={t('pickupOffice')} className="sw-span-2">
                  <select value={delivery.officeCode} required onChange={(e) => changeDelivery({ officeCode: e.target.value })}>
                    <option value="">{t('choose')}</option>
                    {offices.map((o) => <option key={o.code} value={o.code}>{o.name} · {o.address}</option>)}
                  </select>
                </Field>
              )}
            </div>
          </Card>

          <Card title={t('additionalDetails')}>
            <div className="grid gap-3">
              {!existing && <Field label={t('internalNote')} help={t('optional')}><textarea value={note} maxLength={3000} onChange={(e) => { touch(); setNote(e.target.value); }} /></Field>}
              <Field label={t('discountCode')} help={currentQuote?.discountError ? t(`discountError_${currentQuote.discountError}`) : t('discountCodeHelp')} error={currentQuote?.discountError ? t(`discountError_${currentQuote.discountError}`) : undefined}>
                <input dir="ltr" value={discountCode} maxLength={40} placeholder="PROMO10" onChange={(e) => { touch(); setDiscountCode(e.target.value); }} />
              </Field>
              <label className="sw-check"><input type="checkbox" checked={requiresProduction} onChange={(e) => { touch(); setProduction(e.target.checked); }} />{t('requiresProduction')}</label>
              {!existing && (
                <details open={Boolean(sourceKind)}>
                  <summary className="sw-link w-fit text-[13px]">{t('convertFrom')}</summary>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <Field label={t('filter_source')}>
                      <select value={conversion.kind} onChange={(e) => setConversion({ ...conversion, kind: e.target.value })}>
                        <option value="">—</option><option value="lead">{raw('commerce.lead')}</option><option value="quotation">{raw('commerce.quotation')}</option>
                      </select>
                    </Field>
                    <Field label={t('sourceReference')}><input dir="ltr" value={conversion.id} onChange={(e) => setConversion({ ...conversion, id: e.target.value })} /></Field>
                  </div>
                </details>
              )}
            </div>
          </Card>
        </div>

        <div className="sw-sticky">
          <Card title={t('summary')}>
            <dl className="sw-amounts">
              <div><dt>{t('subtotal')}</dt><dd>{currentQuote ? f.money(currentQuote.financials.subtotal) : '—'}</dd></div>
              {currentQuote?.financials.discount > 0 && <div><dt>{t('discount')}</dt><dd>−{f.money(currentQuote.financials.discount)}</dd></div>}
              {(currentQuote?.financials.discounts || []).map((d) => <div key={d.id} className="text-[12px]"><dt className="inline-flex items-center gap-1"><Tag size={12} aria-hidden="true" />{d.code ? <bdi dir="ltr">{d.code}</bdi> : d.title}</dt><dd>−{f.money(d.amount)}</dd></div>)}
              <div><dt>{t('shippingFee')}</dt><dd>{currentQuote ? f.money(currentQuote.financials.shippingFee) : '—'}</dd></div>
              <div className="sw-total-strong"><dt>{t('total')}</dt><dd>{currentQuote ? f.money(currentQuote.financials.total) : '—'}</dd></div>
            </dl>
            <p className="mt-2 text-[12px] text-[var(--sw-muted)]" role="status">
              {quoting ? t('calculating') : !linesReady ? t('needProducts') : !deliveryReady ? t('needDelivery') : currentQuote ? t('pricesFromServer') : ''}
            </p>
            {quoteError && <div className="mt-2"><Banner tone="critical" title={quoteError} /></div>}
            {error && <div className="mt-2"><Banner tone="critical" title={error} /></div>}
            <button type="submit" className="sw-btn sw-btn-primary mt-3 w-full" disabled={busy || !currentQuote || quoting || Boolean(currentQuote?.discountError) || customer.name.trim().length < 2 || !customer.phone.trim()}>
              {busy ? t('working') : existing ? t('saveChanges') : t('createOrder')}
            </button>
            {!existing && can('ecommerce.create') && (
              <button type="button" className="sw-btn mt-2 w-full" disabled={busy || (!lines.length && !customer.phone.trim())} onClick={saveDraft}>
                <FilePen aria-hidden="true" />{draftRecord ? t('saveDraft') : t('saveAsDraft')}
              </button>
            )}
            <p className="mt-2 text-center text-[12px] text-[var(--sw-muted)]">{t('codNote')}</p>
          </Card>
        </div>
      </form>
    </Page>
  );
}
