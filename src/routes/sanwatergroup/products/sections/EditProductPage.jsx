import { Link, useSearchParams } from "react-router-dom";
import ProductForm from "@/components/products/ProductForm";
import { useTranslation } from "@/lib/i18n";
import { SANWATERGROUPROUTES as routes } from "@/configs/routes/routesConfig";
import { useReport } from "@/components/dashboard/intelligence/useReport";
import { ErrorState } from "@/components/dashboard/intelligence/ui";
import { getProduct } from "@/services/products/productServices";

function ProductEditor({ serialNumber }) {
  const { t } = useTranslation();
  const report = useReport(() => getProduct(serialNumber, { isAdmin: true }).then((result) => result.data), serialNumber);
  if (report.loading) return <p role="status">{t("commerce.loading")}</p>;
  if (report.error && (report.error.response?.status ?? report.error.status) !== 404) return <ErrorState retry={report.retry} />;
  return report.data ? <ProductForm product={report.data} /> : <MissingProduct />;
}

function MissingProduct() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const listParams = new URLSearchParams(params);
  listParams.delete("serialNumber");
  return (
    <div className="space-y-2">
      <h1 className="text-xl font-semibold">{t("admin.products.no_product_found")}</h1>
      <Link className="inline-flex min-h-11 items-center font-semibold text-blue-800 underline" to={{ pathname: routes.products.list.fullPath, search: listParams.toString() }}>
        {t("admin.products.products")}
      </Link>
    </div>
  );
}

export default function EditProductPage() {
  const [params] = useSearchParams();
  const serialNumber = params.get("serialNumber")?.trim();
  return serialNumber ? <ProductEditor key={serialNumber} serialNumber={serialNumber} /> : <MissingProduct />;
}
