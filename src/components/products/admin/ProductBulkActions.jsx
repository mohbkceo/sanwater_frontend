import { useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { bulkUpdateProducts } from "@/services/products/productServices";
import { Action, Field, Select } from "./EditorControls";
export default function ProductBulkActions({ products, families, onDone }) {
  const { t } = useTranslation();
  const c = (key) => t(`catalog.${key}`);
  const [operation, setOperation] = useState("deactivate");
  const [subFamily, setSubFamily] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState(null);
  async function apply() {
    if (busy || !window.confirm(c("bulkConfirm"))) return;
    setBusy(true);
    setError("");
    const changes = {
      activate: { isActive: true },
      deactivate: { isActive: false },
      // Explicit sales channel: "both" is never produced by these actions.
      enableCommerce: { isEcommerce: true, salesMode: "ecommerce" },
      disableCommerce: { isEcommerce: false, salesMode: "catalog" },
      archive: { status: "archived", isActive: false },
      assignFamily: { subFamily },
    }[operation];
    try {
      const response = await bulkUpdateProducts(
        products.map((p) => ({
          serialNumber: p.serialNumber,
          catalogRevision: p.catalogRevision || 0,
        })),
        changes,
      );
      setResults(response.data);
      onDone();
    } catch (err) {
      setError(err.response?.data?.message || c("failed"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2">
      {products.length > 0 && (
        <div className="flex flex-wrap items-end gap-3 rounded-lg border border-blue-200 bg-blue-50 p-3">
          <strong className="py-3 text-sm">
            {products.length} {c("selected")}
          </strong>
          <Field label={c("bulk")}>
            <Select
              value={operation}
              onChange={(e) => setOperation(e.target.value)}
            >
              {[
                "activate",
                "deactivate",
                "enableCommerce",
                "disableCommerce",
                "assignFamily",
                "archive",
              ].map((key) => (
                <option key={key} value={key}>
                  {c(key)}
                </option>
              ))}
            </Select>
          </Field>
          {operation === "assignFamily" && (
            <Field label={c("classification")}>
              <Select
                value={subFamily}
                onChange={(e) => setSubFamily(e.target.value)}
              >
                <option value="">—</option>
                {families.map((f) => (
                  <optgroup key={f._id} label={f.name}>
                    {f.subFamilies.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </Select>
            </Field>
          )}
          <Action
            disabled={busy || (operation === "assignFamily" && !subFamily)}
            onClick={apply}
          >
            {c("apply")}
          </Action>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
      {results && (
        <div
          role="status"
          className="rounded-lg border border-slate-200 p-3 text-sm"
        >
          <p>
            {results.failed ? c("partial") : c("bulkResult")} · ✓{" "}
            {results.succeeded} · ! {results.failed}
          </p>
          {results.results
            .filter((r) => !r.success)
            .map((row) => (
              <p key={row.serialNumber} className="text-rose-700">
                {row.serialNumber}: {row.message}
              </p>
            ))}
        </div>
      )}
    </div>
  );
}
