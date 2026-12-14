import { useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { useIntelligenceCopy } from "@/lib/intelligenceCopy";
import { Action, Check, Field, Input } from "./EditorControls";
export default function ShippingCommunes({ wilaya, onChange }) {
  const { t, lang } = useTranslation();
  const tx = useIntelligenceCopy();
  const [search, setSearch] = useState("");
  const [commune, setCommune] = useState({ code: "", name: "" });
  const [offices, setOffices] = useState({});
  const [error, setError] = useState("");
  function patch(code, changes) {
    onChange((w) => ({
      ...w,
      communes: w.communes.map((c) =>
        c.code === code ? { ...c, ...changes } : c,
      ),
    }));
  }
  function effective(commune, method) {
    if (!wilaya[`${method}Enabled`] || !commune[`${method}Enabled`])
      return t("catalog.unavailable");
    const value = commune[`${method}Price`] ?? wilaya[`${method}Price`];
    if (value == null) return t("catalog.unavailable");
    return `${new Intl.NumberFormat(lang, { style: "currency", currency: "DZD" }).format(value)}${commune[`${method}Price`] == null ? ` · ${t("catalog.inherited")}` : ""}`;
  }
  return (
    <details className="space-y-3" open>
      <summary className="min-h-11 cursor-pointer py-2 font-semibold">
        {tx("Communes and overrides")} ({wilaya.communes.length})
      </summary>
      <Field label={t("catalog.communeSearch")}>
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </Field>
      <div className="space-y-3">
        {wilaya.communes
          .filter((c) =>
            `${c.code} ${c.name}`
              .toLocaleLowerCase()
              .includes(search.toLocaleLowerCase()),
          )
          .map((c) => (
            <section
              key={c.code}
              className="space-y-3 rounded-lg border border-slate-200 p-3"
            >
              <h3 className="font-semibold">
                {c.code} — {c.name}
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {["home", "stopDesk"].map((method) => (
                  <div key={method}>
                    <Field
                      label={tx(
                        method === "home"
                          ? "Home override (DA)"
                          : "Stop Desk override (DA)",
                      )}
                    >
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="—"
                        value={c[`${method}Price`] ?? ""}
                        onChange={(e) =>
                          patch(c.code, {
                            [`${method}Price`]:
                              e.target.value === ""
                                ? null
                                : Number(e.target.value),
                          })
                        }
                      />
                    </Field>
                    <Check
                      label={tx(
                        method === "home"
                          ? "Home available"
                          : "Stop Desk available",
                      )}
                      checked={c[`${method}Enabled`]}
                      onChange={(e) =>
                        patch(c.code, {
                          [`${method}Enabled`]: e.target.checked,
                        })
                      }
                    />
                    <p className="text-xs text-slate-600">
                      {t("catalog.effective")}: {effective(c, method)}
                    </p>
                  </div>
                ))}
              </div>
              <details>
                <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">
                  {tx("Pickup offices")} ({c.offices.length})
                </summary>
                <div className="space-y-2">
                  {c.offices.map((o) => (
                    <div
                      key={o.code}
                      className="grid gap-2 rounded-lg bg-slate-50 p-2 sm:grid-cols-2"
                    >
                      <Field label={`${tx("Office name")} · ${o.code}`}>
                        <Input
                          value={o.name}
                          onChange={(e) =>
                            patch(c.code, {
                              offices: c.offices.map((row) =>
                                row.code === o.code
                                  ? { ...row, name: e.target.value }
                                  : row,
                              ),
                            })
                          }
                        />
                      </Field>
                      <Field label={tx("Address")}>
                        <Input
                          value={o.address}
                          onChange={(e) =>
                            patch(c.code, {
                              offices: c.offices.map((row) =>
                                row.code === o.code
                                  ? { ...row, address: e.target.value }
                                  : row,
                              ),
                            })
                          }
                        />
                      </Field>
                      <Check
                        label={tx("Available")}
                        checked={o.enabled}
                        onChange={(e) =>
                          patch(c.code, {
                            offices: c.offices.map((row) =>
                              row.code === o.code
                                ? { ...row, enabled: e.target.checked }
                                : row,
                            ),
                          })
                        }
                      />
                      <Action
                        danger
                        onClick={() => {
                          if (
                            window.confirm(`${t("catalog.remove")} ${o.name}?`)
                          )
                            patch(c.code, {
                              offices: c.offices.filter(
                                (row) => row.code !== o.code,
                              ),
                            });
                        }}
                      >
                        {t("catalog.remove")}
                      </Action>
                    </div>
                  ))}
                  <div className="grid gap-2 sm:grid-cols-3">
                    {["code", "name", "address"].map((key) => (
                      <Field
                        key={key}
                        label={tx(
                          {
                            code: "Office code",
                            name: "Office name",
                            address: "Address",
                          }[key],
                        )}
                      >
                        <Input
                          value={offices[c.code]?.[key] || ""}
                          onChange={(e) =>
                            setOffices((previous) => ({
                              ...previous,
                              [c.code]: {
                                ...previous[c.code],
                                [key]: e.target.value,
                              },
                            }))
                          }
                        />
                      </Field>
                    ))}
                  </div>
                  <Action
                    onClick={() => {
                      const o = offices[c.code] || {};
                      if (
                        !o.code?.trim() ||
                        !o.name?.trim() ||
                        c.offices.some((row) => row.code === o.code.trim())
                      ) {
                        setError(tx("Enter a unique office code and name."));
                        return;
                      }
                      patch(c.code, {
                        offices: [
                          ...c.offices,
                          {
                            code: o.code.trim(),
                            name: o.name.trim(),
                            address: o.address?.trim() || "",
                            enabled: true,
                          },
                        ],
                      });
                      setOffices((previous) => ({ ...previous, [c.code]: {} }));
                      setError("");
                    }}
                  >
                    {tx("Add office")}
                  </Action>
                </div>
              </details>
            </section>
          ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <Field label={tx("Commune code")}>
          <Input
            value={commune.code}
            onChange={(e) =>
              setCommune((previous) => ({ ...previous, code: e.target.value }))
            }
          />
        </Field>
        <Field label={tx("Commune name")}>
          <Input
            value={commune.name}
            onChange={(e) =>
              setCommune((previous) => ({ ...previous, name: e.target.value }))
            }
          />
        </Field>
        <Action
          className="self-end"
          onClick={() => {
            const code = commune.code.trim(),
              name = commune.name.trim();
            if (
              !code ||
              !name ||
              wilaya.communes.some((c) => c.code === code)
            ) {
              setError(tx("Enter a unique commune code and name."));
              return;
            }
            onChange((w) => ({
              ...w,
              communes: [
                ...w.communes,
                {
                  code,
                  name,
                  homePrice: null,
                  stopDeskPrice: null,
                  homeEnabled: true,
                  stopDeskEnabled: true,
                  offices: [],
                },
              ],
            }));
            setCommune({ code: "", name: "" });
            setError("");
          }}
        >
          {tx("Add commune")}
        </Action>
      </div>
      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
    </details>
  );
}
