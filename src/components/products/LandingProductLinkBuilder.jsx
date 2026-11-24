import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Check, ChevronDown, CircleAlert, CircleCheck, Copy, ExternalLink, Image as ImageIcon, LoaderCircle,
  Mail, Megaphone, MessageCircle, Pencil, QrCode, Search, Settings2, Sparkles, TriangleAlert, Users, X,
} from "lucide-react";
import AdminDialog from "@/components/shared_uis/AdminDialog";
import { useTranslation } from "@/lib/i18n";
import { usePermissions } from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/configs/permissions";
import { commerce, getLandingProduct } from "@/services/ecommerce";
import {
  CUSTOM_MEDIUMS, LIMITS, SHARE_PRESETS, buildLandingUrl, landingPageUrl, landingReadiness,
  presetById, trackingParameters,
} from "@/lib/landingLinks";

const ICONS = { ads: Megaphone, social: Users, search: Search, message: MessageCircle, qr: QrCode, email: Mail, creator: Sparkles, custom: Settings2 };
const quiet = (signal) => ({ publicStorefront: true, timeout: 15000, signal });
const input = "mt-1.5 block min-h-11 w-full rounded-[10px] border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:border-blue-600 aria-[invalid=true]:border-rose-600";

// Confirms the product against the server's own public contract: the landing
// lookup answers 404 whenever the product is not sellable.
function usePublicStatus(serialNumber, canReadSettings) {
  const [state, setState] = useState({ live: "checking", checkout: null });
  useEffect(() => {
    const controller = new AbortController();
    const update = (changes) => { if (!controller.signal.aborted) setState((previous) => ({ ...previous, ...changes })); };
    getLandingProduct(serialNumber, controller.signal)
      .then(() => update({ live: "live" }))
      .catch((error) => update({ live: (error?.response?.status ?? error?.status) === 404 ? "missing" : "unknown" }));
    if (canReadSettings)
      commerce("/settings", "get", undefined, undefined, quiet(controller.signal))
        .then((settings) => update({ checkout: settings?.checkoutEnabled === true }))
        .catch(() => {});
    return () => controller.abort();
  }, [serialNumber, canReadSettings]);
  return state;
}

function Step({ number, title, children, t }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="border-t border-slate-200 px-5 py-5 sm:px-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">{t("landingLinks.step", { number })}</p>
      <h3 id={id} className="mt-0.5 text-base font-semibold text-slate-950">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function TextField({ id, label, hint, error, value, onChange, maxLength, placeholder, normalized, t }) {
  const describedBy = [hint && `${id}-hint`, normalized && `${id}-normalized`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-slate-800">{label}</label>
      <input id={id} className={input} value={value} maxLength={maxLength} placeholder={placeholder} autoComplete="off" spellCheck="false"
        aria-invalid={Boolean(error)} aria-describedby={describedBy} onChange={(event) => onChange(event.target.value)} />
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs leading-5 text-slate-600">{hint}</p>}
      {normalized && <p id={`${id}-normalized`} className="mt-1 text-xs text-slate-600">{t("landingLinks.savedAs", { value: "" })}<code dir="ltr" className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-800">{normalized}</code></p>}
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-xs font-medium text-rose-700">{error}</p>}
    </div>
  );
}

export default function LandingProductLinkBuilder({ product, onClose, editTo }) {
  const { t } = useTranslation();
  const l = (key, vars) => t(`landingLinks.${key}`, vars);
  const { can } = usePermissions();
  const titleId = useId();
  const urlField = useRef(null);
  const status = usePublicStatus(product.serialNumber, can(PERMISSIONS.ECOMMERCE.VIEW));
  const readiness = landingReadiness(product);
  const [form, setForm] = useState({ presetId: "", customSource: "", customMedium: CUSTOM_MEDIUMS[0], campaign: "", content: "", term: "", utmId: "" });
  const [touched, setTouched] = useState({});
  const [copy, setCopy] = useState("idle");
  const tracking = trackingParameters(form);
  const preset = presetById(form.presetId);
  const ready = readiness.ready && status.live !== "missing";
  const url = ready && tracking.valid ? buildLandingUrl(product.serialNumber, tracking.params) : "";
  const previewUrl = ready ? landingPageUrl(product.serialNumber) : "";
  const change = (key, value) => { setForm((previous) => ({ ...previous, [key]: value })); setCopy("idle"); };
  const fieldError = (key, message) => (touched[key] && tracking.errors.includes(key) ? message : "");
  const image = product.gallery?.[0];
  const name = product.name || l("unnamed");
  const required = readiness.checks.filter((check) => !check.advisory);
  const stock = readiness.checks.find((check) => check.id === "stock");
  const badge = status.live === "checking" && readiness.ready
    ? { tone: "bg-slate-100 text-slate-700", icon: LoaderCircle, text: l("checking"), spin: true }
    : ready ? { tone: "bg-emerald-50 text-emerald-800", icon: CircleCheck, text: l("ready") }
      : { tone: "bg-amber-50 text-amber-900", icon: CircleAlert, text: l("notReady") };

  useEffect(() => {
    if (copy !== "copied") return undefined;
    const timer = setTimeout(() => setCopy("idle"), 2600);
    return () => clearTimeout(timer);
  }, [copy]);

  async function copyUrl() {
    if (!url) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(url);
      setCopy("copied");
    } catch {
      // Older or restricted browsers: select the visible link and try the
      // legacy copy command; report failure honestly when it is refused.
      const field = urlField.current;
      field?.focus();
      field?.select();
      let copied = false;
      try { copied = Boolean(document.execCommand?.("copy")); } catch { copied = false; }
      setCopy(copied ? "copied" : "failed");
    }
  }

  return (
    <AdminDialog labelledBy={titleId} onClose={onClose}
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden p-0 sm:m-auto sm:h-auto sm:max-h-[92dvh] sm:w-[44rem] sm:max-w-[calc(100%_-_2rem)] sm:rounded-2xl sm:shadow-2xl">
      <div className="flex h-full max-h-[inherit] flex-col">
        <header className="flex items-start gap-3 px-5 pb-4 pt-5 sm:px-6">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-semibold tracking-tight text-slate-950">{l("title")}</h2>
            <p className="mt-0.5 text-sm text-slate-600">{l("subtitle")}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={l("close")}
            className="grid size-10 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"><X size={18} aria-hidden="true" /></button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-5 mb-5 flex gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:mx-6">
            {image ? <img src={image} alt="" className="size-16 shrink-0 rounded-lg border border-slate-200 bg-white object-cover" />
              : <span className="grid size-16 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-400"><ImageIcon size={22} aria-hidden="true" /></span>}
            <div className="min-w-0 flex-1">
              <p className="break-words font-semibold text-slate-950">{name}</p>
              <p className="mt-0.5 text-xs text-slate-600">{l("serial")} <bdi dir="ltr" className="font-mono">{product.serialNumber}</bdi></p>
              <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-medium">
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${product.commerce?.published ? "bg-blue-50 text-blue-800" : "bg-slate-200/70 text-slate-700"}`}>
                  {l(product.commerce?.published ? "published" : "unpublished")}
                </span>
                <span role="status" className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${badge.tone}`}>
                  <badge.icon size={13} aria-hidden="true" className={badge.spin ? "animate-spin motion-reduce:animate-none" : undefined} />{badge.text}
                </span>
              </div>
            </div>
          </div>

          {(!ready || stock?.ok === false || status.checkout === false || status.live === "unknown") && (
            <div className="mx-5 mb-5 rounded-xl border border-amber-200 bg-amber-50/60 p-4 sm:mx-6">
              {!readiness.ready && <>
                <p className="text-sm font-semibold text-amber-950">{l("checklist")}</p>
                <ul className="mt-2 space-y-2">
                  {required.map((check) => (
                    <li key={check.id} className="flex gap-2 text-sm">
                      {check.ok ? <CircleCheck size={17} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden="true" />
                        : <CircleAlert size={17} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />}
                      <span className="sr-only">{check.ok ? "✓" : "!"}</span>
                      <span><span className={check.ok ? "text-slate-700" : "font-medium text-slate-950"}>{l(`check_${check.id}`)}</span>
                        {!check.ok && <span className="block text-xs text-slate-700">{l(`check_${check.id}_hint`)}</span>}</span>
                    </li>
                  ))}
                </ul>
              </>}
              {readiness.ready && status.live === "missing" && <p className="flex gap-2 text-sm text-amber-950"><CircleAlert size={17} className="mt-0.5 shrink-0" aria-hidden="true" />{l("notLive")}</p>}
              {status.live === "unknown" && <p className="mt-2 flex gap-2 text-sm text-slate-700 first:mt-0"><TriangleAlert size={17} className="mt-0.5 shrink-0" aria-hidden="true" />{l("liveUnknown")}</p>}
              {readiness.ready && stock?.ok === false && <p className="mt-2 flex gap-2 text-sm text-amber-950 first:mt-0"><TriangleAlert size={17} className="mt-0.5 shrink-0" aria-hidden="true" />{l("check_stock_hint")}</p>}
              {status.checkout === false && <p className="mt-2 flex gap-2 text-sm text-amber-950 first:mt-0"><TriangleAlert size={17} className="mt-0.5 shrink-0" aria-hidden="true" />{l("checkoutOff")}</p>}
              {!ready && editTo && <Link to={editTo} className="sw-button sw-button-secondary mt-3"><Pencil size={15} aria-hidden="true" />{l("editProduct")}</Link>}
            </div>
          )}
          {ready && status.live === "live" && status.checkout !== false && stock?.ok !== false && (
            <p className="mx-5 mb-5 flex items-center gap-2 text-sm text-emerald-800 sm:mx-6"><CircleCheck size={17} aria-hidden="true" />{l("live")}</p>
          )}

          <Step number={1} title={l("where")} t={t}>
            <fieldset>
              <legend className="sr-only">{l("where")}</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {SHARE_PRESETS.map((option) => {
                  const Icon = ICONS[option.icon];
                  const selected = form.presetId === option.id;
                  return (
                    <label key={option.id} className={`relative flex min-h-[4.25rem] cursor-pointer items-start gap-2 rounded-xl border p-2.5 pe-6 transition-colors sm:gap-2.5 sm:p-3 has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue-600 ${selected ? "border-blue-600 bg-blue-50/70 shadow-[inset_0_0_0_1px_var(--sw-blue)]" : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"}`}>
                      <input type="radio" name="landing-share-preset" value={option.id} checked={selected} className="sr-only"
                        onChange={() => { change("presetId", option.id); setTouched((previous) => ({ ...previous, preset: true })); }} />
                      <Icon size={18} aria-hidden="true" className={`mt-0.5 shrink-0 ${selected ? "text-blue-700" : "text-slate-500"}`} />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold leading-5 text-slate-900">{l(`preset_${option.id}`)}</span>
                        <span className="block text-xs leading-4 text-slate-600">{l(`preset_${option.id}_hint`)}</span>
                      </span>
                      {selected && <Check size={15} aria-hidden="true" className="absolute end-2.5 top-2.5 text-blue-700" />}
                    </label>
                  );
                })}
              </div>
            </fieldset>
            {preset?.custom && (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <TextField id="landing-custom-source" t={t} label={l("customSource")} hint={l("customSourceHint")} value={form.customSource} maxLength={LIMITS.source * 2}
                  onChange={(value) => { change("customSource", value); setTouched((previous) => ({ ...previous, customSource: true })); }}
                  normalized={tracking.values.utm_source} error={fieldError("customSource", l("customSourceError"))} />
                <div>
                  <label htmlFor="landing-custom-medium" className="text-sm font-medium text-slate-800">{l("customMedium")}</label>
                  <select id="landing-custom-medium" className={input} value={form.customMedium} onChange={(event) => change("customMedium", event.target.value)}>
                    {CUSTOM_MEDIUMS.map((medium) => <option key={medium} value={medium}>{l(`medium_${medium}`)}</option>)}
                  </select>
                </div>
              </div>
            )}
          </Step>

          <Step number={2} title={l("campaignStep")} t={t}>
            <div className="grid gap-4">
              <TextField id="landing-campaign" t={t} label={l("campaign")} placeholder={l("campaignPlaceholder")} value={form.campaign} maxLength={LIMITS.campaign * 2}
                onChange={(value) => { change("campaign", value); setTouched((previous) => ({ ...previous, campaign: true })); }}
                normalized={tracking.values.utm_campaign} error={fieldError("campaign", l("campaignError"))} />
              <TextField id="landing-content" t={t} label={l("content")} hint={l("contentHint")} value={form.content} maxLength={LIMITS.content * 2}
                onChange={(value) => change("content", value)} normalized={tracking.values.utm_content} />
              {preset?.search && (
                <TextField id="landing-term" t={t} label={l("term")} hint={l("termHint")} value={form.term} maxLength={LIMITS.term * 2}
                  onChange={(value) => change("term", value)} normalized={tracking.values.utm_term} />
              )}
              <details className="group rounded-xl border border-slate-200 px-3">
                <summary className="flex min-h-11 list-none items-center justify-between gap-2 text-sm font-medium text-slate-800 [&::-webkit-details-marker]:hidden">
                  {l("more")}<ChevronDown size={16} aria-hidden="true" className="transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                </summary>
                <div className="grid gap-4 pb-4 pt-1">
                  <TextField id="landing-utm-id" t={t} label={l("utmId")} hint={l("utmIdHint")} value={form.utmId} maxLength={LIMITS.utmId * 2}
                    onChange={(value) => change("utmId", value)} normalized={tracking.values.utm_id} />
                  {!preset?.search && (
                    <TextField id="landing-term" t={t} label={l("term")} hint={l("termHint")} value={form.term} maxLength={LIMITS.term * 2}
                      onChange={(value) => change("term", value)} normalized={tracking.values.utm_term} />
                  )}
                </div>
              </details>
            </div>
          </Step>

          <Step number={3} title={l("linkStep")} t={t}>
            <label htmlFor="landing-url" className="text-sm font-medium text-slate-800">{l("urlLabel")}</label>
            {url ? (
              <textarea id="landing-url" ref={urlField} readOnly dir="ltr" rows={3} value={url} onFocus={(event) => event.target.select()}
                className="mt-1.5 block w-full resize-none rounded-[10px] border border-slate-300 bg-slate-50 px-3 py-2.5 font-mono text-[13px] leading-5 text-slate-900 [overflow-wrap:anywhere]" />
            ) : (
              <p id="landing-url" className="mt-1.5 rounded-[10px] border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-sm text-slate-600">
                {ready ? l("waiting") : l("blocked")}
              </p>
            )}
            {previewUrl && (
              <div className="mt-3">
                <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-blue-800 underline-offset-4 hover:underline">
                  <ExternalLink size={15} aria-hidden="true" />{l("preview")}
                </a>
                <p className="text-xs leading-5 text-slate-600">{l("previewHint")}</p>
              </div>
            )}
            <p className="mt-3 text-xs leading-5 text-slate-500">{l("nothingSaved")}</p>
          </Step>
        </div>

        <footer className="border-t border-slate-200 bg-white px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
          <button type="button" onClick={copyUrl} disabled={!url} aria-describedby="landing-copy-status"
            className="sw-button sw-button-primary min-h-12 w-full text-sm disabled:cursor-not-allowed disabled:opacity-45">
            {copy === "copied" ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
            {copy === "copied" ? l("copied") : l("copy")}
          </button>
          <p id="landing-copy-status" role="status" aria-live="polite" className={`text-center text-xs ${copy === "failed" ? "mt-2 font-medium text-rose-700" : "sr-only"}`}>
            {copy === "copied" ? l("copied") : copy === "failed" ? l("copyFailed") : ""}
          </p>
        </footer>
      </div>
    </AdminDialog>
  );
}
