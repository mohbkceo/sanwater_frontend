import { usePermissions } from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/configs/permissions";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { commerce } from "@/services/ecommerce";
import { commerceRoutes } from "@/configs/routes/routesConfig";
import {
  Field,
  ErrorBox,
  Frame,
  Pager,
  money,
  formatDate,
  toLocalDateTime,
  message,
  useCommerceCopy,
  useRemote,
} from "@/components/ecommerce/shared";
const base = "/sanwater/admins/secure/ecommerce";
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
    <Frame title={t("settings")}>
      <ErrorBox error={error} />
      {settings && (
        <div className="ec-settings">
          <p className="ec-muted">{t("settingsIntro")}</p>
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
      {can(PERMISSIONS.PRODUCTS.MANAGE) && <Link className="ec-link" to={commerceRoutes.shipping}>{t("shippingSettings")}</Link>}
    </Frame>
  );
}
export function Customers() {
  const { t } = useCommerceCopy(),
    [phone, setPhone] = useState(""),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(1),
    { data, error } = useRemote(
      `/customers?page=${page}&phone=${encodeURIComponent(search)}`,
    );
  return (
    <Frame title={t("customers")}>
      <form
        className="ec-toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          setSearch(phone);
          setPage(1);
        }}
      >
        <Field label={t("phone")}>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </Field>
        <button>{t("search")}</button>
      </form>
      <ErrorBox error={error} />
      <div className="ec-table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t("name")}</th>
              <th>{t("phone")}</th>
              <th>{t("followUp")}</th>
            </tr>
          </thead>
          <tbody>
            {data?.customers.map((c) => (
              <tr key={c._id}>
                <td>
                  <Link to={`${base}/customers/${c._id}`}>{c.name}</Link>
                </td>
                <td dir="ltr">{c.phone}</td>
                <td>{c.nextFollowUpAt && formatDate(c.nextFollowUpAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={page} count={data?.count || 0} onChange={setPage} />
    </Frame>
  );
}
export function CustomerDetail() {
  const { id } = useParams(),
    { t } = useCommerceCopy(),
    [page, setPage] = useState(1),
    { data, error, reload } = useRemote(`/customers/${id}?page=${page}`),
    [notes, setNotes] = useState(null),
    [followUp, setFollowUp] = useState(null),
    [secondaryPhone, setSecondary] = useState(null),
    [saveError, setError] = useState("");
  async function save(e) {
    e.preventDefault();
    try {
      await commerce(`/customers/${id}`, "patch", {
        revision: data.customer.revision,
        notes: notes ?? data.customer.notes,
        secondaryPhone: secondaryPhone ?? data.customer.secondaryPhone ?? "",
        nextFollowUpAt:
          followUp === null
            ? data.customer.nextFollowUpAt || null
            : followUp
              ? new Date(followUp).toISOString()
              : null,
      });
      reload();
    } catch (e) {
      setError(message(e));
    }
  }
  return (
    <Frame title={data?.customer.name || t("customer")}>
      <ErrorBox error={error || saveError} />
      {data && (
        <>
          <p dir="ltr">{data.customer.phone}</p>
          <p>
            {t("totalOrders")}: {data.stats.orderCount} ·{" "}
            {t("realizedPurchases")}: {money(data.stats.realizedPurchases)}
          </p>
          <form onSubmit={save} className="ec-section">
            <div className="ec-grid">
              <Field label={t("notes")}>
                <textarea
                  value={notes ?? data.customer.notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </Field>
              <Field label={t("phone")}>
                <input
                  type="tel"
                  value={secondaryPhone ?? data.customer.secondaryPhone ?? ""}
                  onChange={(e) => setSecondary(e.target.value)}
                />
              </Field>
              <Field label={t("followUp")}>
                <input
                  type="datetime-local"
                  value={
                    followUp ??
                    toLocalDateTime(data.customer.nextFollowUpAt) ??
                    ""
                  }
                  onChange={(e) => setFollowUp(e.target.value)}
                />
              </Field>
            </div>
            <button>{t("save")}</button>
          </form>
          <h2>{t("orders")}</h2>
          {data.orders.map((o) => (
            <p key={o._id}>
              <Link to={`${base}/orders/${o._id}`}>{o.orderNumber}</Link> ·{" "}
              {t(o.commercialStatus)} · {money(o.financials.total)}
            </p>
          ))}
          <Pager page={page} count={data.count} onChange={setPage} />
        </>
      )}
    </Frame>
  );
}
