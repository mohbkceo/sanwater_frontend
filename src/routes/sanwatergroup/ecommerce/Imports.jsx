import { useState } from "react";
import { commerce } from "@/services/ecommerce";
import { ecommerceAPI } from "@/services/baseAPIs";
import {
  Field,
  ErrorBox,
  Frame,
  money,
  formatDate,
  message,
  useCommerceCopy,
  useRemote,
} from "@/components/ecommerce/shared";
export default function Imports() {
  const { t } = useCommerceCopy(),
    [preview, setPreview] = useState(null),
    [selected, setSelected] = useState([]),
    [mappings, setMappings] = useState({
      columns: {},
      products: {},
      wilayas: {},
      communes: {},
    });
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [results, setResults] = useState(null),
    [historyPage, setHistoryPage] = useState(1),
    history = useRemote(`/imports?page=${historyPage}`);
  const rawValue = (row, key) => row.raw[mappings.columns[key] || key] || "";
  const productValues = preview
    ? [
        ...new Set(
          preview.rows.map((r) => rawValue(r, "product")).filter(Boolean),
        ),
      ]
    : [];
  const locationValues = preview
    ? [
        ...new Map(
          preview.rows.map((r) => [
            [rawValue(r, "wilaya"), rawValue(r, "commune")].join("/"),
            { wilaya: rawValue(r, "wilaya"), commune: rawValue(r, "commune") },
          ]),
        ).entries(),
      ]
    : [];
  function mapped(section, key, value) {
    setMappings((m) => ({ ...m, [section]: { ...m[section], [key]: value } }));
    setSelected([]);
  }
  async function upload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError("");
    setResults(null);
    try {
      const response = await ecommerceAPI.post("/imports", file, {
        headers: {
          "Content-Type": "application/octet-stream",
          "X-File-Name": encodeURIComponent(file.name),
        },
      });
      const data = response.data.data;
      setPreview(data);
      setSelected(data.rows.filter((r) => r.eligible).map((r) => r.rowNumber));
      setMappings({ columns: {}, products: {}, wilayas: {}, communes: {} });
      history.reload();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  }
  async function repreview() {
    setBusy(true);
    setError("");
    try {
      const data = await commerce(
        `/imports/${preview._id}/preview`,
        "post",
        mappings,
      );
      setPreview(data);
      setSelected(data.rows.filter((r) => r.eligible).map((r) => r.rowNumber));
      setResults(null);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function commit() {
    setBusy(true);
    setError("");
    try {
      const result = await commerce(`/imports/${preview._id}/commit`, "post", {
        selected,
        previewRevision: preview.previewRevision,
      });
      setResults(result);
      setSelected([]);
      history.reload();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function template() {
    try {
      const response = await ecommerceAPI.get("/imports/template", {
        responseType: "blob",
      });
      const url = URL.createObjectURL(response.data),
        link = document.createElement("a");
      link.href = url;
      link.download = "sanwater-orders.csv";
      link.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(message(e));
    }
  }
  return (
    <Frame
      title={t("imports")}
      actions={<button onClick={template}>{t("template")}</button>}
    >
      <p className="ec-muted">{t("partial")}</p>
      <section className="ec-section">
        <h2>{t("upload")}</h2>
        <input
          aria-label={t("upload")}
          type="file"
          accept=".csv,.xls,.xlsx"
          disabled={busy}
          onChange={upload}
        />
      </section>
      <ErrorBox error={error} />
      {preview && (
        <>
          <section className="ec-section">
            <h2>{t("mapping")}</h2>
            <label className="ec-checkbox">
              <input
                type="checkbox"
                checked={Boolean(mappings.updateNew)}
                onChange={(e) => {
                  setMappings({ ...mappings, updateNew: e.target.checked });
                  setSelected([]);
                }}
              />
              {t("updateNewImports")}
            </label>
            <details>
              <summary>{t("columns")}</summary>
              <div className="ec-grid">
                {preview.fields.map((f) => (
                  <Field key={f} label={t(f === "variant" ? "variant" : f)}>
                    <select
                      value={mappings.columns[f] || f}
                      onChange={(e) => mapped("columns", f, e.target.value)}
                    >
                      <option value={f}>{f}</option>
                      {preview.columns
                        .filter((c) => c !== f)
                        .map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                    </select>
                  </Field>
                ))}
              </div>
            </details>
            <details>
              <summary>{t("productMapping")}</summary>
              {productValues.map((value) => {
                const p = preview.products.find(
                  (p) => p._id === mappings.products[value]?.productId,
                );
                return (
                  <div className="ec-grid ec-panel" key={value}>
                    <b>{value}</b>
                    <Field label={t("product")}>
                      <select
                        value={p?._id || ""}
                        onChange={(e) =>
                          mapped("products", value, {
                            productId: e.target.value,
                            variantId: "",
                          })
                        }
                      >
                        <option value="">—</option>
                        {preview.products.map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.name || p.productId}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label={t("variant")}>
                      <select
                        value={mappings.products[value]?.variantId || ""}
                        onChange={(e) =>
                          mapped("products", value, {
                            ...mappings.products[value],
                            variantId: e.target.value,
                          })
                        }
                      >
                        <option value="">—</option>
                        {p?.commerce.variants.map((v) => (
                          <option key={v.id} value={v.id}>
                            {Object.values(v.options || {}).join(" / ")} ·{" "}
                            {v.sku}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                );
              })}
            </details>
            <details>
              <summary>{t("locationMapping")}</summary>
              {locationValues.map(([key, raw]) => {
                const wilaya = preview.wilayas.find(
                  (w) =>
                    w.code === (mappings.wilayas[raw.wilaya] || raw.wilaya),
                );
                return (
                  <div className="ec-grid ec-panel" key={key}>
                    <b>{key}</b>
                    <Field label={t("wilaya")}>
                      <select
                        value={mappings.wilayas[raw.wilaya] || raw.wilaya}
                        onChange={(e) =>
                          mapped("wilayas", raw.wilaya, e.target.value)
                        }
                      >
                        <option value="">—</option>
                        {preview.wilayas.map((w) => (
                          <option key={w.code} value={w.code}>
                            {w.name} ({w.code})
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label={t("commune")}>
                      <select
                        value={mappings.communes[key] || raw.commune}
                        onChange={(e) =>
                          mapped("communes", key, e.target.value)
                        }
                      >
                        <option value="">—</option>
                        {wilaya?.communes.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.name} ({c.code})
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                );
              })}
            </details>
            <button disabled={busy} onClick={repreview}>
              {t("preview")}
            </button>
            <div className="ec-table-wrap" style={{ maxHeight: 600 }}>
              <table>
                <thead>
                  <tr>
                    <th>{t("commit")}</th>
                    <th>#</th>
                    <th>{t("customer")}</th>
                    <th>{t("product")}</th>
                    <th>{t("status")}</th>
                    <th>{t("total")}</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((row) => (
                    <tr key={row.rowNumber}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={String(row.rowNumber)}
                          disabled={!row.eligible || busy}
                          checked={selected.includes(row.rowNumber)}
                          onChange={(e) =>
                            setSelected(
                              e.target.checked
                                ? [...selected, row.rowNumber]
                                : selected.filter((n) => n !== row.rowNumber),
                            )
                          }
                        />
                      </td>
                      <td>{row.rowNumber}</td>
                      <td>
                        {rawValue(row, "name")}
                        <p dir="ltr">{rawValue(row, "phone")}</p>
                      </td>
                      <td>{rawValue(row, "product")}</td>
                      <td>
                        {row.eligible
                          ? row.action === "UPDATE_NEW"
                            ? t("updateNew")
                            : t("eligible")
                          : message(row.error)}
                      </td>
                      <td>{row.total != null ? money(row.total) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <button
            className="ec-primary"
            disabled={busy || !selected.length}
            onClick={commit}
          >
            {t("commit")} ({selected.length})
          </button>
        </>
      )}
      {results && (
        <section className="ec-section" role="status">
          <h2>{t("results")}</h2>
          {results.map((r) => (
            <p key={r.rowNumber}>
              #{r.rowNumber} · {r.orderNumber || message(r.error)}
            </p>
          ))}
        </section>
      )}
      <section className="ec-section">
        <h2>{t("history")}</h2>
        {history.data?.batches.map((b) => (
          <details key={b._id}>
            <summary>
              {b.filename} · {formatDate(b.createdAt)}
            </summary>
            {b.results.map((r, i) => (
              <p key={i}>
                #{r.rowNumber} · {r.orderNumber || message(r.error)}
              </p>
            ))}
          </details>
        ))}
        <div className="ec-toolbar">
          <button
            disabled={historyPage === 1}
            onClick={() => setHistoryPage(historyPage - 1)}
          >
            {t("previous")}
          </button>
          <button
            disabled={historyPage * 20 >= (history.data?.count || 0)}
            onClick={() => setHistoryPage(historyPage + 1)}
          >
            {t("next")}
          </button>
        </div>
      </section>
    </Frame>
  );
}
