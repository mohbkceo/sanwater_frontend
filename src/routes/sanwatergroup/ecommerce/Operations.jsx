import { usePermissions } from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/configs/permissions";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Truck } from "lucide-react";
import { Page, useOps } from "@/components/admin/ui";
import OperationsSettings from "./OperationsSettings";
import { commerce } from "@/services/ecommerce";
import { commerceRoutes } from "@/configs/routes/routesConfig";
import {
  ErrorBox,
  formatDate,
  useCommerceCopy,
  useRemote,
} from "@/components/ecommerce/shared";
export { Customers, CustomerDetail } from "./Customers";
// Store-wide switches. Checkout and partial payments are saved on the server
// (revision-checked and logged); database transactions are a capability of
// the MongoDB deployment and are only reported.
function SettingSwitch({ id, title, help, checked, disabled, onToggle, t, children }) {
  return (
    <section className="ec-setting" aria-labelledby={`${id}-title`}>
      <div className="ec-setting-text">
        <h2 id={`${id}-title`}>{title}</h2>
        <p id={`${id}-help`} className="ec-muted">{help}</p>
        {children}
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-labelledby={`${id}-title`} aria-describedby={`${id}-help`}
        className="ec-switch" disabled={disabled} onClick={onToggle}>
        <span aria-hidden="true" className="ec-switch-track"><span className="ec-switch-thumb" /></span>
        <span className="ec-switch-label">{t(checked ? "on" : "off")}</span>
      </button>
    </section>
  );
}

function SettingSource({ settings, field }) {
  const { t } = useCommerceCopy();
  if (settings.sources?.[field] !== "admin")
    return <p className="ec-muted ec-setting-source">{t("sourceEnvironment")}</p>;
  return (
    <p className="ec-muted ec-setting-source">
      {t("changedBy")} {settings.updatedBy?.fullName || "—"}
      {settings.updatedAt && <> · <time dateTime={settings.updatedAt}>{formatDate(settings.updatedAt)}</time></>}
    </p>
  );
}

export function Settings() {
  const { t } = useCommerceCopy();
  const { t: tx } = useOps();
  const { can } = usePermissions();
  const { data, error, reload } = useRemote("/settings");
  const [saved, setSaved] = useState(null);
  const [pending, setPending] = useState(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [failure, setFailure] = useState("");
  const settings = saved && (!data || saved.revision >= data.revision) ? saved : data;
  const canEdit = can(PERMISSIONS.ECOMMERCE.SETTINGS);
  const blockedCheckout = settings && !settings.checkoutEnabled && !settings.transactionsAvailable;
  const confirmCopy = {
    true: { question: "confirmEnable", action: "confirmOn" },
    false: { question: "confirmDisable", action: "confirmOff" },
  }[String(pending?.value)];

  async function save(field, value) {
    setSaving(true);
    setStatus("");
    setFailure("");
    try {
      setSaved(await commerce("/settings", "patch", { revision: settings.revision, [field]: value }));
      setStatus(t("settingSaved"));
    } catch (e) {
      const code = e?.status ?? e?.response?.status;
      setFailure(t(code === 409 ? "staleSettings" : code === 403 ? "settingsPermissionDenied" : "settingsFailed"));
      if (code === 409) {
        setSaved(null);
        reload();
      }
    } finally {
      setSaving(false);
      setPending(null);
    }
  }
  function toggle(field) {
    const value = !settings[field];
    setStatus("");
    setFailure("");
    // Checkout changes affect customers immediately, so they are confirmed.
    if (field === "checkoutEnabled") setPending({ field, value });
    else save(field, value);
  }

  return (
    <Page width="narrow" title={tx("navStoreSettings")} subtitle={t("settingsIntro")}>
      <section className="commerce">
      <ErrorBox error={error} />
      {settings && (
        <div className="ec-settings">
          {!canEdit && <p className="ec-note" role="note">{t("noSettingsPermission")}</p>}
          <SettingSwitch id="checkout" t={t} title={t("checkoutTitle")} help={t("checkoutHelp")} checked={settings.checkoutEnabled}
            disabled={!canEdit || saving || Boolean(pending) || blockedCheckout} onToggle={() => toggle("checkoutEnabled")}>
            <SettingSource settings={settings} field="checkoutEnabled" />
            {blockedCheckout && <p className="ec-muted">{t("transactionsMissing")}</p>}
            {pending?.field === "checkoutEnabled" && (
              <div className="ec-confirm" role="alertdialog" aria-labelledby="checkout-confirm">
                <p id="checkout-confirm">{t(confirmCopy.question)}</p>
                <div className="ec-toolbar">
                  <button type="button" className="ec-primary" disabled={saving} onClick={() => save(pending.field, pending.value)}>
                    {t(confirmCopy.action)}
                  </button>
                  <button type="button" disabled={saving} onClick={() => setPending(null)}>{t("keepCurrent")}</button>
                </div>
              </div>
            )}
          </SettingSwitch>
          <SettingSwitch id="partial-payments" t={t} title={t("partialTitle")} help={t("partialHelp")} checked={settings.partialPaymentsEnabled}
            disabled={!canEdit || saving || Boolean(pending)} onToggle={() => toggle("partialPaymentsEnabled")}>
            <SettingSource settings={settings} field="partialPaymentsEnabled" />
          </SettingSwitch>
          <section className="ec-setting" aria-labelledby="transactions-title">
            <div className="ec-setting-text">
              <h2 id="transactions-title">{t("transactionsTitle")}</h2>
              <p className="ec-muted">{t("transactionsHelp")}</p>
            </div>
            <span className={`ec-badge ${settings.transactionsAvailable ? "" : "ec-badge-warning"}`}>
              {t(settings.transactionsAvailable ? "available" : "unavailable")}
            </span>
          </section>
          <p role="status" aria-live="polite" className="ec-muted">{status}</p>
          {failure && <p role="alert" className="ec-error">{failure}</p>}
        </div>
      )}
      {can(PERMISSIONS.PRODUCTS.MANAGE) && <Link className="sw-settings-links sw-settings-link max-w-[760px]" to={commerceRoutes.shipping}><Truck aria-hidden="true" /><div><strong>{t("shippingSettings")}</strong><p>{tx("shippingSettingsHint")}</p></div><ChevronRight className="rtl:rotate-180" aria-hidden="true" /></Link>}
      </section>
      <OperationsSettings canEdit={canEdit} />
    </Page>
  );
}

