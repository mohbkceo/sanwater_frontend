import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useTranslation } from "@/lib/i18n";
import {
  createFamily,
  createSubFamily,
  getFamilies,
} from "@/services/products/familyServices";
import { Action, Field, Input, Select } from "./EditorControls";
export default function ProductClassification({
  form,
  onChange,
  onBusy,
  errors = {},
}) {
  const { t } = useTranslation();
  const tx = useRef(t);
  tx.current = t;
  const [families, setFamilies] = useState([]);
  const [name, setName] = useState("");
  const [subName, setSubName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = () =>
    getFamilies({ isAdmin: true }).then((response) => {
      setFamilies(response?.data?.families || []);
      setError("");
    });
  useEffect(() => {
    let active = true;
    getFamilies({ isAdmin: true })
      .then((response) => {
        if (active) setFamilies(response?.data?.families || []);
      })
      .catch(() => {
        if (active)
          setError(tx.current("admin.families.could_not_load_products"));
      });
    return () => {
      active = false;
    };
  }, []);
  async function create(sub = false) {
    if (busy || !(sub ? subName : name).trim()) return;
    setBusy(true);
    onBusy(true);
    try {
      const result = sub
        ? await createSubFamily(form.family, { name: subName.trim() })
        : await createFamily({ name: name.trim() });
      await load();
      if (sub) {
        onChange({ subFamily: result.data.subFamily._id });
        setSubName("");
      } else {
        onChange({ family: result.data.family._id, subFamily: "" });
        setName("");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || tx.current("catalog.failed"));
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }
  const subs = families.find((f) => f._id === form.family)?.subFamilies || [];
  return (
    <div className="space-y-2 sm:col-span-2">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("admin.products.family")} error={errors.family}>
          <Select
            name="family"
            value={form.family}
            aria-invalid={!!errors.family}
            onChange={(e) =>
              onChange({ family: e.target.value, subFamily: "" })
            }
          >
            <option value="">{t("admin.products.unassigned")}</option>
            {families.map((f) => (
              <option key={f._id} value={f._id}>
                {f.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("admin.products.sub_family")} error={errors.subFamily}>
          <Select
            name="subFamily"
            value={form.subFamily}
            aria-invalid={!!errors.subFamily}
            disabled={!form.family}
            onChange={(e) => onChange({ subFamily: e.target.value })}
          >
            <option value="">{t("admin.products.unassigned")}</option>
            {subs.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 text-sm text-rose-700"
        >
          {error}
          <Action onClick={() => load().catch(() => {})}>
            {t("catalog.retry")}
          </Action>
        </div>
      )}
      <details>
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-blue-800">
          {t("admin.products.manage_assignment")}
        </summary>
        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <Field label={t("admin.families.create_family")}>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Action
            disabled={busy || !name.trim()}
            onClick={() => create()}
            className="self-end"
          >
            {t("admin.families.create_family")}
          </Action>
          {form.family && (
            <>
              <Field label={t("admin.families.add_sub_family")}>
                <Input
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                />
              </Field>
              <Action
                disabled={busy || !subName.trim()}
                onClick={() => create(true)}
                className="self-end"
              >
                {t("admin.families.add_sub_family")}
              </Action>
            </>
          )}
        </div>
      </details>
    </div>
  );
}
