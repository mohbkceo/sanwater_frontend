import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion as Motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, MapPin, Truck } from "lucide-react";
import { Link } from "react-router-dom";
import { PRODUCTS } from "@/configs/routes/routesConfig";
import { useTranslation } from "@/lib/i18n";
import { commerce, guestRequest } from "@/services/ecommerce";
import { checkoutIssue, normalizePhone, readAttempt, saveAttempt, useCheckoutResource } from "./checkoutState";
import "./checkout.css";

const emptyDelivery = { wilayaCode: "", communeCode: "", deliveryType: "", address: "", officeCode: "" };
const noop = () => {};

function Field({ name, label, issue, hint, children }) {
  return <div className="sw-field">
    <label htmlFor={name}>{label}</label>
    {children}
    {hint && <small id={name + "-hint"}>{hint}</small>}
    {issue && <small role="alert" className="sw-problem" id={name + "-error"}>{issue}</small>}
  </div>;
}

function Locations({ resource, id, disabled, value, change, label, issue, t, empty = "noLocations" }) {
  const options = resource.data || [];
  const prompt = resource.loading ? t("commerce.loading") : t("checkout.choose");
  const message = resource.error ? t("checkout.locationsFailed")
    : !disabled && resource.data && !options.length ? t("checkout." + empty) : issue;
  return <Field name={id} label={label} issue={message}>
    <select id={id} value={value} required disabled={disabled || !options.length}
      aria-invalid={Boolean(issue)} aria-describedby={message ? id + "-error" : undefined}
      onChange={e => change(e.target.value)}>
      <option value="">{id === "communeCode" && disabled ? t("checkout.chooseWilaya") : prompt}</option>
      {options.map(o => <option key={o.code} value={o.code}>{o.name}{o.address ? " · " + o.address : ""}</option>)}
    </select>
    {resource.error && <button type="button" className="sw-text-action" onClick={resource.retry}>{t("checkout.retry")}</button>}
  </Field>;
}

function SummaryLine({ label, children }) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}

export default function Checkout({
  product, variant, quantity, onBusyChange = noop, onSuccess = noop, onQuoteChange = noop,
  onAvailabilityChange = noop, track = noop,
}) {
  const { t, lang } = useTranslation();
  const reduceMotion = useReducedMotion();
  const storageKey = "sanwater-landing-order:" + product._id;
  const [restored] = useState(() => readAttempt(storageKey));
  const [completed, setCompleted] = useState(restored?.receipt ? restored : null);
  const [pending, setPending] = useState(restored?.body ? restored : null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const last = useRef(null);
  const started = useRef(false);
  const receiptHeading = useRef(null);
  const form = useRef(null);
  const [issue, setIssue] = useState(restored?.body ? (restored.issue || "uncertain") : "");
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [customer, setCustomer] = useState(restored?.body?.customer || { name: "", phone: "" });
  const [delivery, setDelivery] = useState({ ...emptyDelivery, ...restored?.body?.delivery });
  const [website, setWebsite] = useState("");
  const [promo, setPromo] = useState(restored?.body?.discountCode || "");
  const [promoOpen, setPromoOpen] = useState(Boolean(restored?.body?.discountCode));
  const promoCode = promo.trim().toUpperCase();
  const active = !completed && !pending && product.variants.some(v => v.available);
  const wilayas = useCheckoutResource("wilayas", active ? [] : null);
  const communes = useCheckoutResource("communes", active && delivery.wilayaCode ? [delivery.wilayaCode] : null);
  const commune = communes.data?.find(c => c.code === delivery.communeCode);
  const offices = useCheckoutResource("offices", active && commune && delivery.deliveryType === "stopDesk"
    ? [delivery.wilayaCode, commune.code] : null);
  const methods = ["home", "stopDesk"].filter(method => commune?.[method + "Available"]);
  const office = offices.data?.find(o => o.code === delivery.officeCode);
  const phone = normalizePhone(customer.phone);
  const valid = {
    wilayaCode: Boolean(wilayas.data?.some(w => w.code === delivery.wilayaCode)),
    communeCode: Boolean(commune),
    deliveryType: methods.includes(delivery.deliveryType),
    address: delivery.deliveryType !== "home" || (delivery.address.trim().length >= 5 && delivery.address.trim().length <= 300),
    officeCode: delivery.deliveryType !== "stopDesk" || Boolean(office),
    name: customer.name.trim().length >= 2 && customer.name.trim().length <= 120,
    phone: Boolean(phone),
  };
  const sellable = variant?.available && Number.isInteger(quantity) && quantity >= 1 && quantity <= (variant.maxQuantity ?? 1000);
  const cart = active && sellable && valid.wilayaCode && valid.communeCode && valid.deliveryType && valid.address && valid.officeCode
    ? { items: [{ productId: product._id, variantId: variant.id, quantity }],
      delivery: { wilayaCode: delivery.wilayaCode, communeCode: delivery.communeCode, deliveryType: delivery.deliveryType,
        ...(delivery.deliveryType === "home" ? { address: delivery.address.trim() } : { officeCode: office.code }) },
      ...(promoCode ? { discountCode: promoCode } : {}) }
    : null;
  const quoted = useCheckoutResource("quote", cart);
  const quote = quoted.data;
  const promoInvalid = Boolean(promoCode && quote?.discountError);
  // Abandoned checkout: sent only once a valid phone number and a product are
  // chosen (never for anonymous visitors); the store may call back. Records
  // expire after 30 days on the server.
  useEffect(() => {
    if (!active || !phone || !variant?.id) return undefined;
    const timer = setTimeout(() => {
      let token;
      try {
        token = sessionStorage.getItem("sanwater-checkout-token") || crypto.randomUUID();
        sessionStorage.setItem("sanwater-checkout-token", token);
      } catch { token = crypto.randomUUID(); }
      commerce("/checkout/session", "post", {
        token, phone: customer.phone, name: customer.name.trim(),
        items: [{ productId: product._id, variantId: variant.id, quantity: quantity || 1, name: product.name || product.productId }],
        delivery: { wilayaCode: delivery.wilayaCode, communeCode: delivery.communeCode, deliveryType: delivery.deliveryType },
        ...(quote?.financials?.total ? { estimate: quote.financials.total } : {}),
        landingPage: window.location.pathname,
      }, undefined, guestRequest()).catch(() => {});
    }, 2500);
    return () => clearTimeout(timer);
  }, [active, phone, variant?.id, quantity, customer.name, customer.phone, delivery.wilayaCode, delivery.communeCode, delivery.deliveryType, quote?.financials?.total, product._id, product.name, product.productId]);
  useLayoutEffect(() => { onQuoteChange(quote || null); }, [quote, onQuoteChange]);
  useEffect(() => { onBusyChange(Boolean(pending) || busy); }, [pending, busy, onBusyChange]);
  useEffect(() => {
    if (completed) {
      onSuccess(completed.receipt);
      receiptHeading.current?.focus();
    }
  }, [completed, onSuccess]);
  useEffect(() => {
    if (quoted.error) {
      track("landing_quote_failed", { errorCategory: quoted.error });
      if (quoted.error === "stock") onAvailabilityChange();
    }
  }, [quoted.error, track, onAvailabilityChange]);
  const money = value => new Intl.NumberFormat(lang === "ar" ? "ar-DZ" : lang === "en" ? "en-DZ" : "fr-DZ",
    { style: "currency", currency: "DZD", minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value);
  const c = key => t("checkout." + key);
  const ec = key => t("commerce." + key);
  const mark = name => setTouched(s => ({ ...s, [name]: true }));
  function fieldIssue(name) {
    if (valid[name] || !(submitted || touched[name])) return "";
    return c(["name", "phone", "address"].includes(name) ? name + "Error" : "required");
  }
  function changeDelivery(name, value) {
    let next = { ...delivery, [name]: value };
    if (name === "wilayaCode") next = { ...emptyDelivery, wilayaCode: value };
    if (name === "communeCode") {
      const location = communes.data.find(item => item.code === value);
      const available = ["home", "stopDesk"].filter(method => location?.[method + "Available"]);
      next = { ...emptyDelivery, wilayaCode: delivery.wilayaCode, communeCode: value,
        deliveryType: available.length === 1 ? available[0] : "" };
    }
    if (name === "deliveryType") next = { ...next, officeCode: "", address: "" };
    setDelivery(next);
    setIssue("");
    if (next.deliveryType && ["communeCode", "deliveryType"].includes(name))
      track("landing_delivery_selected", { deliveryType: next.deliveryType });
  }
  function textField(name, label, settings) {
    const problem = fieldIssue(name);
    const isAddress = name === "address";
    const hint = name === "phone" ? c("phoneHint") : "";
    return <Field name={name} label={label} issue={problem} hint={hint}>
      <input id={name} required {...settings} value={isAddress ? delivery.address : customer[name]}
        aria-invalid={Boolean(problem)} aria-describedby={[hint && name + "-hint", problem && name + "-error"].filter(Boolean).join(" ") || undefined}
        onBlur={() => mark(name)} onChange={e => {
          if (isAddress) changeDelivery(name, e.target.value);
          else { setCustomer({ ...customer, [name]: e.target.value }); setIssue(""); }
        }} />
    </Field>;
  }
  async function send(attempt, replay = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setIssue("");
    saveAttempt(storageKey, attempt);
    track("landing_checkout_attempted", { variantId: attempt.body.items[0].variantId });
    try {
      const receipt = await commerce("/checkout", "post", attempt.body, attempt.key, guestRequest());
      if (!receipt?.orderNumber || !Number.isFinite(receipt.financials?.total)) throw new Error("Incomplete receipt");
      const confirmed = { receipt, summary: attempt.summary };
      saveAttempt(storageKey, confirmed);
      setCompleted(confirmed);
      setPending(null);
      track("landing_checkout_succeeded", { variantId: attempt.body.items[0].variantId });
    } catch (error) {
      const category = checkoutIssue(error, true);
      setIssue(category);
      track("landing_checkout_failed", { errorCategory: category, variantId: attempt.body.items[0].variantId });
      // A rate limiter or disabled flag may reject a replay before the service
      // can look up an earlier committed order. Keep that replay intact.
      if (category === "uncertain" || category === "conflict" || (replay && ["disabled", "limited", "invalid"].includes(category))) {
        const recovery = { ...attempt, issue: category };
        saveAttempt(storageKey, recovery);
        setPending(recovery);
      } else {
        saveAttempt(storageKey, null);
        setPending(null);
        if (category === "stock") onAvailabilityChange();
        if (["stale", "stock", "shippingError"].includes(category)) quoted.retry();
      }
    } finally { lock.current = false; setBusy(false); }
  }
  function submit(e) {
    e.preventDefault();
    if (lock.current || pending || completed) return;
    setSubmitted(true);
    const firstInvalid = Object.keys(valid).find(name => !valid[name]);
    if (firstInvalid) {
      form.current?.querySelector("#" + firstInvalid)?.focus();
      return;
    }
    if (!cart || !quote?.quoteFingerprint || quoted.loading || promoInvalid) return;
    const body = { ...cart, customer: { name: customer.name.trim(), phone },
      expectedQuote: quote.quoteFingerprint, source: "landing", website };
    const signature = JSON.stringify(body);
    if (last.current?.signature !== signature) last.current = { signature, key: crypto.randomUUID() };
    // The receipt summary is kept for a reload; it holds no contact details.
    const wilaya = wilayas.data?.find(w => w.code === delivery.wilayaCode);
    send({ key: last.current.key, body, summary: { name: product.name || product.productId, options: variant.options, sku: variant.sku,
      quantity, deliveryType: delivery.deliveryType,
      destination: [wilaya?.name, commune?.name, delivery.deliveryType === "stopDesk" ? office?.name : null].filter(Boolean).join(" · ") } });
  }
  if (completed) {
    const { receipt, summary } = completed;
    const options = Object.values(summary.options || {}).join(" / ");
    return <Motion.section className="sw-checkout sw-receipt" id="landing-checkout" aria-labelledby="receipt-title"
      initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}>
      <span className="sw-receipt-mark"><Check aria-hidden="true" size={24} /></span>
      <h2 id="receipt-title" tabIndex={-1} ref={receiptHeading}>{c("received")}</h2>
      <p className="sw-receipt-number">{c("reference")} <bdi>{receipt.orderNumber}</bdi></p>
      <p>{c("confirmation")}</p>
      <dl className="sw-totals">
        <SummaryLine label={ec("product")}>{summary.name}{options ? ` · ${options}` : ""}</SummaryLine>
        <SummaryLine label={ec("quantity")}>{summary.quantity}</SummaryLine>
        <SummaryLine label={c("delivery")}>{c(summary.deliveryType)}</SummaryLine>
        {summary.destination && <SummaryLine label={c("destination")}>{summary.destination}</SummaryLine>}
        <SummaryLine label={c("payment")}>{c("cod")}</SummaryLine>
        <SummaryLine label={ec("total")}>{money(receipt.financials.total)}</SummaryLine>
      </dl>
      <div className="sw-next">
        <h3>{c("nextTitle")}</h3>
        <ol>{["next1", "next2", "next3"].map(key => <li key={key}>{c(key)}</li>)}</ol>
      </div>
      <Link to={PRODUCTS}>{c("catalog")}</Link>
      <button className="sw-text-action" type="button" onClick={() => { saveAttempt(storageKey, null); window.location.reload(); }}>{c("reorder")}</button>
    </Motion.section>;
  }
  if (pending) return <section className="sw-checkout" id="landing-checkout" tabIndex={-1}>
    <h2>{c("summary")}</h2>
    <p role="alert">{c(issue || "uncertain")}</p>
    {pending.issue !== "conflict" && <button className="sw-place" id="landing-submit" disabled={busy}
      type="button" onClick={() => send(pending, true)}>{c(busy ? "submitting" : "recover")}</button>}
    <Link to={PRODUCTS}>{c("catalog")}</Link>
  </section>;
  if (!active) return null;
  const amount = quote?.items?.[0]?.unitPrice ?? (variant ? variant.price ?? product.prices?.productPrice : null);
  return <form noValidate ref={form} onSubmit={submit} className="sw-checkout" id="landing-checkout" tabIndex={-1}
    onFocus={() => { if (!started.current) { started.current = true; track("landing_checkout_started", {}); } }}>
    <fieldset disabled={busy} className="sw-form-body">
      <legend className="sw-sr">{c("summary")}</legend>
      <h2>{c("delivery")}</h2>
      <div className="sw-location-pair">
        <Locations id="wilayaCode" label={ec("wilaya")} resource={wilayas} value={delivery.wilayaCode}
          change={v => changeDelivery("wilayaCode", v)} issue={fieldIssue("wilayaCode")} t={t} />
        <Locations id="communeCode" label={ec("commune")} resource={communes} disabled={!delivery.wilayaCode} value={delivery.communeCode}
          change={v => changeDelivery("communeCode", v)} issue={fieldIssue("communeCode")} t={t} />
      </div>
      {commune && !methods.length && <p role="status" className="sw-note">{c("noService")}</p>}
      {methods.length > 0 && <fieldset className="sw-methods" aria-describedby={fieldIssue("deliveryType") ? "delivery-method-error" : undefined}>
        <legend>{ec("deliveryType")}</legend>
        <div>{methods.map((m, i) => <label key={m}>
          <input id={i === 0 ? "deliveryType" : undefined} type="radio" name="deliveryType" required value={m}
            checked={delivery.deliveryType === m} onChange={() => changeDelivery("deliveryType", m)} />
          {m === "home" ? <Truck size={17} aria-hidden="true" /> : <MapPin size={17} aria-hidden="true" />}{c(m)}
        </label>)}</div>
        {fieldIssue("deliveryType") && <small id="delivery-method-error" role="alert" className="sw-problem">{fieldIssue("deliveryType")}</small>}
      </fieldset>}
      {delivery.deliveryType === "home" && textField("address", c("addressLabel"), { autoComplete: "street-address", maxLength: 300 })}
      {delivery.deliveryType === "stopDesk" && <Locations id="officeCode" label={c("office")} resource={offices}
        value={delivery.officeCode} change={v => changeDelivery("officeCode", v)} issue={fieldIssue("officeCode")} t={t} empty="noOffices" />}
      <h2>{c("contact")}</h2>
      {textField("name", c("nameLabel"), { autoComplete: "name", maxLength: 120 })}
      {textField("phone", ec("phone"), { type: "tel", dir: "ltr", inputMode: "tel", autoComplete: "tel", maxLength: 30 })}
      <div className="sw-trap" aria-hidden="true"><input name="website" type="text" tabIndex={-1} autoComplete="off" aria-label="Website"
        value={website} onChange={e => setWebsite(e.target.value)} /></div>
      {promoOpen ? (
        <Field name="discountCode" label={c("promoLabel")} issue={promoInvalid ? c("promoInvalid") : ""} hint={promoCode && quote?.financials?.discounts?.length ? c("promoApplied") : ""}>
          <input id="discountCode" name="discountCode" type="text" dir="ltr" autoComplete="off" maxLength={40} value={promo}
            aria-invalid={promoInvalid || undefined} onChange={e => setPromo(e.target.value)} />
        </Field>
      ) : <button type="button" className="sw-text-action" onClick={() => setPromoOpen(true)}>{c("promoToggle")}</button>}
    </fieldset>
    <h2>{c("summary")}</h2>
    <dl className="sw-totals">
      <SummaryLine label={ec("price")}>{amount == null ? "—" : money(amount)}</SummaryLine>
      <SummaryLine label={ec("quantity")}>{quantity ?? "—"}</SummaryLine>
      <SummaryLine label={ec("subtotal")}>{quote ? money(quote.financials.subtotal) : "—"}</SummaryLine>
      {quote?.financials.discount > 0 && <SummaryLine label={ec("discount")}>−{money(quote.financials.discount)}</SummaryLine>}
      <SummaryLine label={c("delivery")}>{quote ? money(quote.financials.shippingFee) : c("pending")}</SummaryLine>
      <SummaryLine label={ec("total")}><output>{quote ? money(quote.financials.total) : "—"}</output></SummaryLine>
    </dl>
    {issue && <p className="sw-problem" role="alert">{c(issue)}</p>}
    {quoted.error && <div className="sw-note" role="alert">{c(quoted.error)} <button type="button" className="sw-text-action" onClick={quoted.retry}>{c("retry")}</button></div>}
    {!quote && !quoted.error && <p className="sw-note" role="status">{c(!sellable ? "variantError" : quoted.loading ? "quoting" : "awaitingDelivery")}</p>}
    <button type="submit" id="landing-submit" className="sw-place" disabled={busy || quoted.loading || !sellable || Boolean(quoted.error) || promoInvalid}>
      {c(busy ? "submitting" : "submit")} <ArrowRight size={18} aria-hidden="true" />
    </button>
  </form>;
}
