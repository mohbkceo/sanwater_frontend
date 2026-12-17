import { imageProps } from "@/lib/website";
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Banknote, ChevronDown, Globe2, PhoneCall, Plus, SlidersHorizontal, Truck } from 'lucide-react';
import { PRODUCTS } from '@/configs/routes/routesConfig';
import { useTranslation } from '@/lib/i18n';
import ArticleMetadata from '@/components/news/ArticleMetadata';
import { getLandingProduct } from '@/services/ecommerce';
import { trackCustomEvent } from '@/services/analytics/analytics';
import ProductGallery from '@/components/landing/ProductGallery';
import ProductOptions from '@/components/landing/ProductOptions';
import Checkout from '@/components/landing/Checkout';
import { displayPrice, exactVariant, initialSelection, maxQuantityForSelection, optionGroups, selectOption, validQuantity } from '@/components/landing/variants';
import '@/components/landing/landing.css';

// Minimal identity: the landing page is the product's only public page, so
// it does not lead visitors into a listing of other E-commerce products.
function ShopHeader() {
  const { lang, setLang, t, page, copy } = useTranslation();
  return <header className="sw-header"><div className="sw-wrap sw-header-inner">
    <Link to="/" className="sw-brand" aria-label="San Water"><img {...imageProps(page,"logo","/logo.svg",copy?.("logoAlt",copy("site.name","San Water"))||"San Water")} width="70" height="57" /></Link>
    <nav aria-label={t('landing.siteNavigation')}>
      <label className="sw-language"><Globe2 size={16} aria-hidden="true" />
        <select aria-label={t('commerce.language')} value={lang} onChange={e => setLang(e.target.value)}>
          <option value="fr" lang="fr">Français</option><option value="ar" lang="ar">العربية</option><option value="en" lang="en">English</option>
        </select><ChevronDown size={13} aria-hidden="true" />
      </label>
    </nav>
  </div></header>;
}

function Specifications({ product, variant }) {
  const { t } = useTranslation();
  const rows = [
    [t('commerce.reference'), product.productId],
    [t('commerce.sku'), variant?.sku],
    ...['material', 'finishes', 'dimensions', 'installation', 'applications'].map(key =>
      [t('landing.' + key), Array.isArray(product[key]) ? product[key].join(' · ') : product[key]]),
    ...(product.specifications || []).map(row => [row.label, row.value]),
  ].filter(([label, value]) => label && value);
  if (!rows.length && !product.description) return null;
  return <details className="sw-specs">
    <summary><SlidersHorizontal size={18} aria-hidden="true" />{t('landing.details')}<Plus size={18} aria-hidden="true" /></summary>
    {product.description && product.description !== product.shortDescription &&
      (product.shortDescription || product.description.length > 220) && <p>{product.description}</p>}
    <dl>{rows.map(([label, value], i) => <div key={label + i}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </details>;
}

// Facts that hold for every order placed here: both delivery methods are
// offered by the shipping configuration, payment is collected on delivery
// (order payment method COD) and staff confirm each new order by phone.
function Assurances() {
  const { t } = useTranslation();
  return <ul className="sw-assurances">
    <li><Truck size={16} aria-hidden="true" />{t('landing.assuranceDelivery')}</li>
    <li><Banknote size={16} aria-hidden="true" />{t('landing.assurancePayment')}</li>
    <li><PhoneCall size={16} aria-hidden="true" />{t('landing.assuranceCall')}</li>
  </ul>;
}

function MobileOrderBar({ amount, label, onNavigate, busy }) {
  const { t } = useTranslation();
  const [hide, setHide] = useState(false);
  useEffect(() => {
    let visible = false;
    const viewport = window.visualViewport;
    const update = () => setHide(visible || Boolean(document.activeElement?.matches('input,textarea,select'))
      || Boolean(viewport && window.innerHeight - viewport.height > 125));
    const observer = typeof IntersectionObserver !== 'undefined' && new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }, { threshold: 0.5 });
    const submit = document.getElementById('landing-submit');
    if (submit && observer) observer.observe(submit);
    // Focusout fires before the new element is focused.
    const afterFocus = () => queueMicrotask(update);
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', afterFocus);
    viewport?.addEventListener('resize', update);
    return () => {
      observer?.disconnect?.();
      document.removeEventListener('focusin', update);
      document.removeEventListener('focusout', afterFocus);
      viewport?.removeEventListener('resize', update);
    };
  }, []);
  return <div className="sw-mobile-bar" hidden={hide}>
    <div><small>{label}</small><strong>{amount}</strong></div>
    <button type="button" disabled={busy} onClick={onNavigate}>{t('landing.order')}<ArrowRight size={17} /></button>
  </div>;
}

function Product({ product, refresh }) {
  const { t, lang } = useTranslation();
  const variants = product.variants || [];
  const groups = optionGroups(product);
  const [choices, setChoices] = useState(() => initialSelection(variants));
  const [notice, setNotice] = useState(false);
  const [quantityText, setQuantity] = useState('1');
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [quote, setQuote] = useState(null);
  const variant = exactVariant(groups, variants, choices);
  const sellable = variants.some(v => v.available);
  const selectionComplete = groups.every(({ name }) => Object.hasOwn(choices, name));
  const unavailable = selectionComplete && !variant && sellable;
  const max = maxQuantityForSelection(groups, variants, choices);
  const quantity = validQuantity(quantityText, max);
  const price = displayPrice(product, variant, choices);
  const quoted = quote?.items?.[0]?.variantId === variant?.id && quote?.items?.[0]?.quantity === quantity ? quote : null;
  const format = value => new Intl.NumberFormat(lang + '-DZ', { style: 'currency', currency: 'DZD', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value);
  const displayed = quoted?.items?.[0]?.unitPrice ?? price.value;
  const viewed = useRef(false);
  const panel = useRef(null);
  const category = product.subFamily?.slug || product.family?.slug;
  const track = useCallback((name, context = {}) => trackCustomEvent(name, { ...context, product_id: product._id, category }), [product._id, category]);
  useEffect(() => {
    if (!viewed.current) { viewed.current = true; track('landing_product_viewed'); }
  }, [track]);
  useEffect(() => {
    const el = panel.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => el.classList.toggle('sw-panel-fits', el.offsetHeight + 48 <= window.innerHeight);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener('resize', measure);
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
  }, []);

  function choose(name, value) {
    const next = selectOption(groups, variants, choices, name, value);
    const exact = exactVariant(groups, variants, next);
    setNotice(Object.keys(choices).some(key => !Object.hasOwn(next, key)));
    setChoices(next);
    setQuote(null);
    track('landing_variant_selected', { variantId: exact?.id, complete: Boolean(exact) });
  }
  function changeQuantity(value) {
    setQuantity(value);
    setQuote(null);
    const parsed = validQuantity(value, max);
    if (parsed && parsed !== quantity) track('landing_quantity_changed', { quantity: parsed, variantId: variant?.id });
  }
  function navigate() {
    const incomplete = document.querySelector('.sw-group[data-incomplete] input:enabled, .sw-group[data-incomplete] select:enabled');
    const target = unavailable ? document.getElementById('sw-options-title')
      : incomplete || (!quantity && document.getElementById('sw-quantity')) || document.getElementById('landing-checkout');
    target?.scrollIntoView({ block: 'center' });
    target?.focus({ preventScroll: true });
  }
  const title = product.name || product.productId;
  const intro = product.shortDescription || (product.description?.length <= 220 ? product.description : '');
  const family = product.family?.name;
  return <>
    <ArticleMetadata metadata={product.metadata} />
    <main className="sw-wrap sw-layout">
      <div className="sw-showroom">
        <ProductGallery key={variant?.id ?? 'gallery'} product={product} variant={variant} />
        <div className="sw-desktop-specs"><Specifications product={product} variant={variant} /></div>
      </div>
      <div ref={panel} className="sw-panel">
        <div className="sw-intro">
          <div className="sw-kicker"><i aria-hidden="true" />{family || [t('landing.ref'), product.productId].join(' ')}</div>
          <h1>{title}</h1>
          {intro && <p className="sw-description">{intro}</p>}
          {!receipt && <div className="sw-pricing">
            {Number.isFinite(displayed) && <p className="sw-price" aria-live="polite">
              {price.from && <small>{t('landing.from')}</small>}<bdi key={displayed} className="sw-price-value">{format(displayed)}</bdi>
            </p>}
            {(variant || !sellable) && <span className={'sw-availability' + (!sellable ? ' sw-unavailable' : '')}>{t(sellable ? 'landing.available' : 'landing.soldOut')}</span>}
          </div>}
        </div>
        {sellable && !receipt && <Assurances />}
        {sellable && !receipt && <ProductOptions groups={groups} variants={variants} choices={choices} onSelect={choose}
          quantityText={quantityText} quantity={quantity} onQuantity={changeQuantity} max={max} busy={busy} notice={notice} unavailable={unavailable} />}
        <Checkout product={product} variant={variant} quantity={quantity} onBusyChange={setBusy}
          onSuccess={setReceipt} onQuoteChange={setQuote} onAvailabilityChange={refresh} track={track} />
        {!sellable && !receipt && <Link to={PRODUCTS} className="sw-text-link">{t('landing.visitCatalog')}<ArrowRight size={16} aria-hidden="true" /></Link>}
      </div>
      <div className="sw-mobile-specs"><Specifications product={product} variant={variant} /></div>
    </main>
    {sellable && !receipt && <MobileOrderBar busy={busy} onNavigate={navigate}
      amount={quoted ? format(quoted.financials.total) : Number.isFinite(displayed) ? format(displayed) : title}
      label={t(quoted ? 'commerce.total' : price.from ? 'landing.from' : 'landing.unitPrice')} />}
  </>;
}

function ProductResource({ serialNumber }) {
  const { t } = useTranslation();
  const [state, setState] = useState({});
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion(v => v + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    getLandingProduct(serialNumber, controller.signal).then(product => {
      if (!controller.signal.aborted) setState({ product });
    }).catch(error => {
      if (!controller.signal.aborted) setState(previous => {
        const status = error.response?.status ?? error.status;
        // Preserve a filled checkout when a background stock refresh is interrupted.
        return previous.product && status !== 404 ? previous : { error: true, missing: status === 404 };
      });
    });
    return () => controller.abort();
  }, [serialNumber, version]);
  if (state.product) return <Product key={state.product._id} product={state.product} refresh={refresh} />;
  if (state.error) return <main className="sw-wrap sw-state">
    <h1>{t(state.missing ? 'landing.missing' : 'landing.network')}</h1>
    {state.missing && <p>{t('landing.missingHelp')}</p>}
    {!state.missing && <button onClick={() => { setState({}); refresh(); }}>{t('landing.retry')}</button>}
    <Link className="sw-text-link" to={PRODUCTS}>{t('landing.visitCatalog')}<ArrowRight size={16} aria-hidden="true" /></Link>
  </main>;
  return <main className="sw-wrap sw-layout sw-loading" aria-busy="true" aria-label={t('commerce.loading')}>
    <div className="sw-stage" /><div className="sw-skeleton-lines"><i /><i /><i /></div>
  </main>;
}

export default function LandingProduct() {
  const { serialNumber } = useParams();
  return <div className="sw-landing"><ShopHeader /><ProductResource key={serialNumber} serialNumber={serialNumber} /></div>;
}
