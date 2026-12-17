import { useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { convertLegacy, generateCombinations } from "@/lib/productVariants";
import VariantOptionSelector from "./VariantOptionSelector";
import VariantCombinationTable from "./VariantCombinationTable";
import { Action } from "./EditorControls";
export default function ProductVariantBuilder({
  form,
  product,
  gallery,
  onChange,
  onPendingChange,
}) {
  const { t } = useTranslation();
  const c = (key) => t(`catalog.${key}`);
  const [options, setOptions] = useState(form.variantOptions || []);
  const [error, setError] = useState("");
  const [review, setReview] = useState(null);
  const pending =
    JSON.stringify(options) !== JSON.stringify(form.variantOptions || []);
  const count = options.length
    ? options.reduce((n, o) => n * o.values.length, 1)
    : 0;
  function changeOptions(next) {
    setOptions(next);
    setReview(null);
    setError("");
    onPendingChange(
      JSON.stringify(next) !== JSON.stringify(form.variantOptions || []),
    );
  }
  function apply(generated) {
    onChange({
      variantSchemaVersion: 2,
      variantOptions: options,
      variantsV2: generated.variants,
    });
    onPendingChange(false);
    setReview(null);
    setError("");
  }
  function generate() {
    try {
      const generated = generateCombinations(options, form.variantsV2 || []);
      if (generated.removed.length) setReview(generated);
      else apply(generated);
    } catch {
      setError(c("optionError"));
    }
  }
  const legacy =
    form.variantSchemaVersion !== 2 &&
    (product?.productVariants?.length || product?.commerce?.variants?.length);
  return (
    <div className="space-y-4">
      {legacy ? (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">{c("legacy")}</p>
          <ul className="space-y-1 text-sm">
            {(product.productVariants || []).map((group, i) => (
              <li key={i}>
                <strong>{group.variantType}</strong>:{" "}
                {(group.variants || []).map((v) => v.variantData).join(", ")}
              </li>
            ))}
          </ul>
          <Action
            onClick={() => {
              try {
                const converted = convertLegacy({ ...product, gallery });
                setOptions(converted.variantOptions);
                onChange({ ...converted, variantSchemaVersion: 2 });
                onPendingChange(false);
              } catch {
                setError(c("optionError"));
              }
            }}
          >
            {c("convert")}
          </Action>
        </div>
      ) : (
        <>
          {!options.length && (
            <p className="text-sm text-slate-600">{c("noVariants")}</p>
          )}
          <VariantOptionSelector options={options} onChange={changeOptions} />
          <div className="flex flex-wrap items-center gap-3">
            <span role="status" className="text-sm font-semibold tabular-nums">
              {count} {c("combinations")}
            </span>
            <span className="text-xs text-slate-600">{c("limit")}</span>
            {pending && (
              <>
                <Action primary onClick={generate}>
                  {c("generate")}
                </Action>
                <Action
                  onClick={() => changeOptions(form.variantOptions || [])}
                >
                  {c("cancel")}
                </Action>
              </>
            )}
          </div>
          {review && (
            <section
              role="alert"
              className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-3"
            >
              <p className="text-sm font-medium">{c("removed")}</p>
              <ul className="max-h-40 overflow-y-auto text-sm">
                {review.removed.map((v) => (
                  <li key={v.id}>
                    {v.sku} · {v.stockQuantity} {c("stock")}
                  </li>
                ))}
              </ul>
              <Action danger onClick={() => apply(review)}>
                {c("apply")} ({review.removed.length})
              </Action>
              <Action onClick={() => setReview(null)}>{c("cancel")}</Action>
            </section>
          )}
          {!pending && form.variantsV2?.length > 0 && (
            <VariantCombinationTable
              options={form.variantOptions}
              variants={form.variantsV2}
              key={String(form.isEcommerce)} showPrices={form.isEcommerce} basePrice={form.prices.productPrice}
              gallery={gallery}
              onChange={(variantsV2) => onChange({ variantsV2 })}
            />
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}
