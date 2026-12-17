import { useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { effectivePrice, imageFor } from "@/lib/productVariants";
import { Action, Check, Field, Input, Select } from "./EditorControls";
function variantLabel(variant, options) {
  return variant.selections
    .map(
      (s) =>
        options
          .find((o) => o.id === s.optionId)
          ?.values.find((v) => v.id === s.valueId)?.label || "—",
    )
    .join(" / ");
}
export default function VariantCombinationTable({
  options,
  variants,
  basePrice,
  showPrices = true,
  gallery,
  onChange,
}) {
  const { t, lang } = useTranslation();
  const c = (key) => t(`catalog.${key}`);
  const [selected, setSelected] = useState([]);
  const [operation, setOperation] = useState(
    showPrices ? "setPrice" : "setStock",
  );
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const patch = (id, data) =>
    onChange(variants.map((v) => (v.id === id ? { ...v, ...data } : v)));
  const ids = selected.filter((id) => variants.some((v) => v.id === id));
  function bulk() {
    const numeric = Number(value);
    if (
      ["setPrice", "setStock"].includes(operation) &&
      (value === "" ||
        !Number.isFinite(numeric) ||
        numeric < 0 ||
        (operation === "setStock" && !Number.isSafeInteger(numeric)))
    )
      return setError(c("failed"));
    const changes = {
      setPrice: { priceOverride: numeric },
      clearPrice: { priceOverride: null },
      setStock: { stockQuantity: numeric },
      trackOn: { trackInventory: true },
      trackOff: { trackInventory: false },
      enable: { isAvailable: true },
      disable: { isAvailable: false },
      assignImage: { imageUrl: value || null },
    }[operation];
    onChange(
      variants.map((v) => (ids.includes(v.id) ? { ...v, ...changes } : v)),
    );
    setError("");
  }
  const imageSelect = (current, onChangeImage) => (
    <Select
      aria-label={c("image")}
      value={current || ""}
      onChange={(e) => onChangeImage(e.target.value || null)}
    >
      <option value="">{c("primary")}</option>
      {gallery.map((url, i) => (
        <option key={url} value={url}>
          {c("image")} {i + 1}
        </option>
      ))}
    </Select>
  );
  return (
    <div className="space-y-3">
      <Check
        label={c("all")}
        checked={Boolean(variants.length && ids.length === variants.length)}
        onChange={(e) =>
          setSelected(e.target.checked ? variants.map((v) => v.id) : [])
        }
      />
      {ids.length > 0 && (
        <div className="flex flex-wrap items-end gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3">
          <span role="status" className="py-3 text-sm">
            {ids.length} {c("selected")}
          </span>
          <Field label={c("bulk")}>
            <Select
              value={operation}
              onChange={(e) => {
                setOperation(e.target.value);
                setValue("");
              }}
            >
              {[
                ...(showPrices ? ["setPrice", "clearPrice"] : []),
                "setStock",
                "trackOn",
                "trackOff",
                "enable",
                "disable",
                "assignImage",
              ].map((key) => (
                <option key={key} value={key}>
                  {c(key)}
                </option>
              ))}
            </Select>
          </Field>
          {["setPrice", "setStock"].includes(operation) && (
            <Field label={c("value")}>
              <Input
                type="number"
                min="0"
                step={operation === "setStock" ? "1" : "0.01"}
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </Field>
          )}
          {operation === "assignImage" &&
            imageSelect(value, (v) => setValue(v || ""))}
          <Action onClick={bulk}>{c("apply")}</Action>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
      <div role="table" aria-label={c("variants")} className="space-y-2">
        <div
          role="row"
          className="hidden grid-cols-[2fr_2fr_1.5fr_1.5fr_1.5fr] gap-3 px-3 text-xs font-semibold text-slate-600 xl:grid"
        >
          {[
            "variants",
            "sku",
            ...(showPrices ? ["price"] : []),
            "stock",
            "image",
          ].map((key) => (
            <span role="columnheader" key={key}>
              {c(key)}
            </span>
          ))}
        </div>
        {variants.map((v) => (
          <div
            role="row"
            key={v.id}
            className="grid min-w-0 gap-3 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-2 xl:grid-cols-[2fr_2fr_1.5fr_1.5fr_1.5fr]"
          >
            <div role="cell">
              <Check
                label={variantLabel(v, options) || c("pricing")}
                checked={ids.includes(v.id)}
                onChange={(e) =>
                  setSelected((prev) =>
                    e.target.checked
                      ? [...prev, v.id]
                      : prev.filter((id) => id !== v.id),
                  )
                }
              />
              <Check
                label={c("available")}
                checked={v.isAvailable}
                onChange={(e) => patch(v.id, { isAvailable: e.target.checked })}
              />
            </div>
            <div role="cell">
              <Field label={c("sku")}>
                <Input
                  value={v.sku}
                  maxLength={100}
                  onChange={(e) => patch(v.id, { sku: e.target.value })}
                />
              </Field>
            </div>
            {showPrices && (
              <div role="cell">
                <Field label={c("price")}>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder={c("inherit")}
                    value={v.priceOverride ?? ""}
                    onChange={(e) =>
                      patch(v.id, {
                        priceOverride:
                          e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                  />
                </Field>
                {(v.priceOverride !== null || basePrice !== "") && (
                  <p className="mt-1 text-xs text-slate-600">
                    {v.priceOverride === null && `${c("inherit")}: `}
                    {new Intl.NumberFormat(lang, {
                      style: "currency",
                      currency: "DZD",
                    }).format(effectivePrice(v, Number(basePrice)))}
                  </p>
                )}
              </div>
            )}
            <div role="cell">
              <Check
                label={c("tracking")}
                checked={v.trackInventory}
                onChange={(e) =>
                  patch(v.id, { trackInventory: e.target.checked })
                }
              />
              <Field label={c("stock")}>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  disabled={!v.trackInventory}
                  value={v.stockQuantity}
                  onChange={(e) =>
                    patch(v.id, { stockQuantity: Number(e.target.value) })
                  }
                />
              </Field>
            </div>
            <div role="cell" className="flex min-w-0 items-end gap-2">
              {imageFor(v, gallery) && (
                <img
                  src={imageFor(v, gallery)}
                  alt=""
                  loading="lazy"
                  className="size-12 shrink-0 rounded object-contain"
                />
              )}
              <div className="min-w-0 flex-1">
                {imageSelect(v.imageUrl, (imageUrl) =>
                  patch(v.id, { imageUrl }),
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-600">{c("stockHelp")}</p>
    </div>
  );
}
