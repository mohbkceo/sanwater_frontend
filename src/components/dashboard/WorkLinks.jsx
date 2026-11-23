import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { usePermissions } from "@/hooks/usePermissions";

export default function WorkLinks({ items }) {
  const { can } = usePermissions();
  const allowed = items.filter(([, , permission]) => !permission || can(permission));
  return allowed.length > 0 && (
    <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
      {allowed.map(([label, to]) => (
        <li key={to}>
          <Link to={to} className="flex min-h-12 items-center justify-between gap-3 px-4 text-sm font-semibold text-slate-800 hover:bg-blue-50">
            {label}
            <ChevronRight className="size-4 shrink-0 text-slate-500 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

