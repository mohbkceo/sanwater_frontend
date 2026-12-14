import { Link } from "react-router-dom";
import { usePermissions } from "@/hooks/usePermissions";
import { useTranslation } from "@/lib/i18n";
export default function ConversionLink({ kind, id }) {
  const { can } = usePermissions(),
    { t } = useTranslation();
  if (
    !can("ecommerce.create") ||
    !can(`${kind === "lead" ? "leads" : "quotations"}.manage`)
  )
    return null;
  return (
    <Link
      className="inline-flex min-h-11 items-center rounded-lg border border-slate-200 px-4 py-2 text-sm text-blue-700"
      to={`/sanwater/admins/secure/ecommerce/orders/new?conversion=${kind}&id=${id}`}
    >
      {t("commerce.newOrder")}
    </Link>
  );
}
