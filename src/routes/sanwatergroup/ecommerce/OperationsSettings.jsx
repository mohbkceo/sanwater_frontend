import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { commerce } from "@/services/ecommerce";
import { message, useRemote } from "@/components/ecommerce/shared";
import { Banner, Card, Field, useOps } from "@/components/admin/ui";

// Order configuration, delivery agencies, alert thresholds, light automation
// and Action Center reminders. Saved together, revision-checked and logged.
const THRESHOLDS = [
  ["confirmationHours", "h"], ["retryHours", "h"], ["maxAttempts", ""], ["fulfillmentDays", "d"],
  ["settlementDays", "d"], ["inspectionDays", "d"], ["lowStock", ""], ["highValueCustomer", "DZD"], ["inactiveCustomerDays", "d"],
];
const REMINDERS = ["overdueConfirmation", "callbacks", "fulfillmentDelays", "failedDeliveries", "returnInspection", "settlements", "lowStock", "abandonedCheckouts"];
export default function OperationsSettings({ canEdit }) {
  const { t } = useOps();
  const { data, error, reload } = useRemote("/settings/operations");
  const staff = useRemote("/staff");
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  // Missing sections fall back to empty values so a partial answer never
  // breaks the page (the server always sends complete defaults).
  const base = data && {
    revision: data.revision || 0,
    agencies: Array.isArray(data.agencies) ? data.agencies : [],
    thresholds: { ...(data.thresholds || {}) },
    automation: { autoAssign: false, assignees: [], ...(data.automation || {}), reminders: { ...(data.automation?.reminders || {}) } },
    orders: { inspectionRequired: true, abandonedCheckouts: true, ...(data.orders || {}) },
  };
  const baseKey = JSON.stringify(base);
  useEffect(() => { if (baseKey !== 'null' && baseKey) setForm(JSON.parse(baseKey)); }, [baseKey]);
  if (error) return <Banner tone="critical" title={error} />;
  if (!form) return <div className="sw-card h-40 animate-pulse" />;
  const dirty = JSON.stringify(form) !== baseKey;
  const set = (path, value) => setForm((cur) => {
    const next = structuredClone(cur);
    const keys = path.split(".");
    keys.slice(0, -1).reduce((o, k) => o[k], next)[keys.at(-1)] = value;
    return next;
  });
  async function save() {
    setSaving(true);
    try {
      const { revision, ...rest } = form;
      await commerce("/settings/operations", "patch", {
        revision,
        agencies: rest.agencies.filter((a) => a.name.trim()).map((a) => ({ name: a.name.trim(), active: a.active })),
        thresholds: Object.fromEntries(THRESHOLDS.map(([key]) => [key, Number(rest.thresholds[key]) || 0])),
        automation: { autoAssign: rest.automation.autoAssign, assignees: rest.automation.assignees, reminders: rest.automation.reminders },
        orders: rest.orders,
      });
      toast.success(t("toastSaved"));
      reload();
    } catch (e) { toast.error(message(e)); if (e.response?.status === 409) reload(); } finally { setSaving(false); }
  }
  const disabled = !canEdit || saving;
  return (
    <div className="grid max-w-[760px] gap-4">
      <Card title={t("deliveryAgencies")} actions={canEdit && <button type="button" className="sw-btn sw-btn-sm" onClick={() => set("agencies", [...form.agencies, { name: "", active: true }])}><Plus aria-hidden="true" />{t("add")}</button>}>
        <p className="sw-sub mb-3">{t("deliveryAgenciesHint")}</p>
        <ul className="grid gap-2">{form.agencies.map((a, i) => (
          <li key={i} className="flex items-center gap-2">
            <input className="sw-input flex-1" aria-label={t("agency")} value={a.name} maxLength={100} disabled={disabled} onChange={(e) => set(`agencies.${i}.name`, e.target.value)} />
            <label className="sw-check text-[13px]"><input type="checkbox" checked={a.active} disabled={disabled} onChange={(e) => set(`agencies.${i}.active`, e.target.checked)} />{t("activeLabel")}</label>
            {canEdit && <button type="button" className="sw-icon-btn" aria-label={t("delete")} onClick={() => set("agencies", form.agencies.filter((_, j) => j !== i))}><Trash2 size={15} aria-hidden="true" /></button>}
          </li>
        ))}</ul>
      </Card>
      <Card title={t("orderConfiguration")}>
        <div className="sw-form-grid">
          {THRESHOLDS.map(([key, unit]) => (
            <Field key={key} label={t(`th_${key}`)} help={t(`thHint_${key}`)}>
              <span className="flex items-center gap-2"><input type="number" min="0" dir="ltr" value={form.thresholds[key] ?? ""} disabled={disabled} onChange={(e) => set(`thresholds.${key}`, e.target.value)} />{unit && <span className="sw-sub">{t(`unit_${unit}`)}</span>}</span>
            </Field>
          ))}
        </div>
        <div className="sw-card-section grid gap-2">
          <label className="sw-check"><input type="checkbox" checked={form.orders.inspectionRequired} disabled={disabled} onChange={(e) => set("orders.inspectionRequired", e.target.checked)} />{t("inspectionRequiredLabel")}</label>
          <label className="sw-check"><input type="checkbox" checked={form.orders.abandonedCheckouts} disabled={disabled} onChange={(e) => set("orders.abandonedCheckouts", e.target.checked)} />{t("abandonedCheckoutsLabel")}</label>
        </div>
      </Card>
      <Card title={t("automation")}>
        <label className="sw-check"><input type="checkbox" checked={form.automation.autoAssign} disabled={disabled} onChange={(e) => set("automation.autoAssign", e.target.checked)} />{t("autoAssignLabel")}</label>
        <p className="sw-sub mt-1">{t("autoAssignHint")}</p>
        {form.automation.autoAssign && (
          <div className="mt-3 grid gap-1 rounded-lg border border-[var(--sw-line)] p-3">
            {(staff.data || []).map((u) => (
              <label key={u._id} className="sw-check"><input type="checkbox" checked={form.automation.assignees.includes(String(u._id))} disabled={disabled}
                onChange={(e) => set("automation.assignees", e.target.checked ? [...form.automation.assignees, String(u._id)] : form.automation.assignees.filter((x) => x !== String(u._id)))} />{u.fullName}</label>
            ))}
          </div>
        )}
      </Card>
      <Card title={t("notificationsReminders")}>
        <p className="sw-sub mb-3">{t("remindersHint")}</p>
        <div className="grid gap-2 sm:grid-cols-2">{REMINDERS.map((key) => (
          <label key={key} className="sw-check"><input type="checkbox" checked={form.automation.reminders[key] !== false} disabled={disabled} onChange={(e) => set(`automation.reminders.${key}`, e.target.checked)} />{t(`rem_${key}`)}</label>
        ))}</div>
      </Card>
      <Card title={t("paymentMethods")}>
        <p className="text-[13px]"><strong>{t("cod")}</strong> — {t("codMethodHint")}</p>
      </Card>
      {canEdit && (
        <div className="sw-sticky flex justify-end gap-2">
          {dirty && <button type="button" className="sw-btn" onClick={() => setForm(JSON.parse(baseKey))}>{t("discard")}</button>}
          <button type="button" className="sw-btn sw-btn-primary" disabled={!dirty || saving} onClick={save}>{saving ? t("working") : t("saveChanges")}</button>
        </div>
      )}
    </div>
  );
}
