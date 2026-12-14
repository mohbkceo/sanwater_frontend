import { useTranslation } from "@/lib/i18n";
import { readiness, summary } from "@/lib/productVariants";
import { Check, Field, Select } from "./EditorControls";
export default function ProductPublishing({ form, gallery, onChange }) {
  const { t } = useTranslation();
  const c = (key) => t(`catalog.${key}`);
  const product = {
    ...form,
    gallery,
    prices: {
      productPrice:
        form.prices.productPrice === ""
          ? undefined
          : Number(form.prices.productPrice),
    },
  };
  const result = readiness(product);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("admin.products.publication_status")}>
          <Select
            name="status"
            value={form.status}
            onChange={(e) => onChange({ status: e.target.value })}
          >
            {["draft", "published", "archived"].map((key) => (
              <option key={key} value={key}>
                {t(`admin.products.${key}`)}
              </option>
            ))}
          </Select>
        </Field>
        <div className="rounded-lg bg-slate-50 p-3">
          <p className="text-sm font-semibold">{c(summary(product).state)}</p>
          <p className="text-xs text-slate-600">
            {form.isEcommerce ? c("ecommerce") : c("catalog")}
          </p>
        </div>
        <Check
          checked={form.isActive}
          onChange={(e) => onChange({ isActive: e.target.checked })}
          label={t("admin.products.active_product")}
        />
        <div>
          <Check
            checked={form.isEcommerce}
            onChange={(e) => onChange({ isEcommerce: e.target.checked })}
            label={c("salesChannel")}
          />
          <p className="mt-1 text-xs text-slate-600">{c("salesChannelHint")}</p>
        </div>
      </div>
      <div>
        <h3 className="text-sm font-semibold">{c("readiness")}</h3>
        <p className="my-2 text-xs text-slate-600">{c("required")}</p>
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {Object.entries(result.required).map(([key, valid]) => (
            <li key={key} className="flex gap-2">
              <span
                className={valid ? "text-emerald-800" : "text-amber-800"}
                aria-label={valid ? "✓" : "!"}
              >
                {valid ? "✓" : "!"}
              </span>
              {c(key)}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-600">
          {c("recommended")}: {c("description")}{" "}
          {result.recommended.description ? "✓" : "—"}
        </p>
      </div>
    </div>
  );
}
