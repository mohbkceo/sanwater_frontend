import useDebouncedValue from "@/hooks/useDebouncedValue";
import { useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { useReport } from "@/components/dashboard/intelligence/useReport";
import { ErrorState } from "@/components/dashboard/intelligence/ui";
import { getProducts } from "@/services/products/productServices";

const idOf = (product) => product._id || product;
const labelOf = (product) => product.name || product.productId || idOf(product);

export default function RelatedProductsField({ value, currentId, onChange }) {
  const { t } = useTranslation();
  const [input, setInput] = useState("");
  const query = useDebouncedValue(input.trim());

  const report = useReport(
    (signal) => getProducts({ isAdmin: true, search: query, page: 1, limit: 12 }, { signal }).then(({ data }) => data?.products || []),
    query.length >= 2 ? query : null,
  );
  const selected = new Set(value.map(idOf));
  const options = report.data?.filter((product) => product._id !== currentId && !selected.has(product._id)) || [];
  return (
    <div className="space-y-2">
      <ul className="space-y-1">
        {value.map((product) => <li key={idOf(product)} className="flex min-w-0 items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1">
          <span className="min-w-0 break-words text-sm font-medium">{labelOf(product)}</span>
          <button type="button" onClick={() => onChange(value.filter((item) => idOf(item) !== idOf(product)))}
            className="min-h-10 rounded px-2 text-sm font-semibold text-rose-700 hover:bg-rose-50">{t("admin.products.remove")}</button>
        </li>)}
      </ul>
      <label className="block text-sm font-medium">
        <span className="mb-1 block">{t("admin.common.search")}</span>
        <input type="search" value={input} onChange={(event) => setInput(event.target.value)}
          placeholder={t("admin.families.search_by_name_id_or_serial")} className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" />
      </label>
      {input.trim() === query && query.length >= 2 && (
        report.loading ? <p role="status" className="text-sm">{t("commerce.loading")}</p> :
          report.error ? <ErrorState retry={report.retry} /> :
            options.length ? <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
              {options.map((product) => <li key={product._id}>
                <button type="button" onClick={() => { onChange([...value, product]); setInput(""); }} className="min-h-11 w-full px-3 text-start text-sm text-blue-800 hover:bg-blue-50">
                  {labelOf(product)}
                </button>
              </li>)}
            </ul> : <p className="text-sm text-slate-600">{t("admin.products.no_product_found")}</p>
      )}
    </div>
  );
}
