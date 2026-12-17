import { useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { bulkUpdateProducts } from "@/services/products/productServices";
import { Action, Field, Select } from "./EditorControls";
export default function ProductBulkActions({ products, families, onDone }) {
  const { t, lang } = useTranslation();
  const c = (key) => t(`catalog.${key}`);
  const [operation, setOperation] = useState("deactivate");
  const [destination, setDestination] = useState("");
  const [search, setSearch] = useState("");
  const destinations = [
    {
      label: t("groups.unassigned"),
      changes: { family: null, subFamily: null },
    },
    { label: t("groups.detach"), changes: { subFamily: null } },
    ...families.flatMap((f) => [
      { label: f.name, changes: { family: f._id, subFamily: null } },
      ...f.subFamilies.map((sub) => ({
        label: f.name + " / " + sub.name,
        changes: { subFamily: sub._id },
      })),
    ]),
  ].filter((d) =>
    d.label.toLocaleLowerCase(lang).includes(search.toLocaleLowerCase(lang)),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState(null);
  async function apply() {
    if (
      busy ||
      (operation !== "assignFamily" && !window.confirm(c("bulkConfirm")))
    )
      return;
    setBusy(true);
    setError("");
    const changes = {
      activate: { isActive: true },
      deactivate: { isActive: false },
      // Explicit sales channel: "both" is never produced by these actions.
      enableCommerce: { isEcommerce: true, salesMode: "ecommerce" },
      disableCommerce: { isEcommerce: false, salesMode: "catalog" },
      archive: { status: "archived", isActive: false },
      assignFamily: destination && JSON.parse(destination),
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
              <input
                className="block rounded border bg-white p-2"
                type="search"
                value={search}
                placeholder={t("admin.common.search")}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setDestination("");
                }}
              />
              <Select
                aria-label={c("classification")}
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
              >
                <option value="">—</option>
                {destinations.map((d) => (
                  <option
                    key={JSON.stringify(d.changes)}
                    value={JSON.stringify(d.changes)}
                  >
                    {d.label}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Action
            disabled={busy || (operation === "assignFamily" && !destination)}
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
