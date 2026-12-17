import { imageProps } from "@/lib/website";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ChevronDown } from "lucide-react";
import { useLocation, Link, Navigate } from "react-router-dom";
import { isRouteWithin } from "@/configs/routes/routesConfig";
import { PERMISSIONS } from "@/configs/permissions";
import { usePermissions } from "@/hooks/usePermissions";
import { useTranslation } from "@/lib/i18n";
import { SAN_WATER_GROUP_NAME } from "@/configs/brand";
import PermissionGuard from "@/components/shared_uis/PermissionGuard";
import { navigationSections, newOrderCount, refreshNewOrderCount, subscribeNewOrders } from "./navigation";

/** `/ecommerce` lands on the first commerce page the user may open. */
export function CommerceEntry() {
  const { can, loading } = usePermissions();
  const { search } = useLocation();
  if (loading) return null;
  const items = navigationSections.find((s) => s.key === "store").items;
  const destination = items.find(([, , permission]) => can(permission))?.[1];
  const all = [...new Set(items.flatMap(([, , permission]) => permission))];
  return destination ? (
    <Navigate to={destination.includes("?") ? destination : destination + search} replace />
  ) : <PermissionGuard permission={all} />;
}

const collapsedKey = "sanwater.nav.collapsed";
function readCollapsed() {
  try { return new Set(JSON.parse(localStorage.getItem(collapsedKey) || "[]")); } catch { return new Set(); }
}

// New-order count for the Orders badge; refreshed on navigation, at most every 30s.
function useNewOrderCount(enabled, pathname) {
  const value = useSyncExternalStore(subscribeNewOrders, newOrderCount);
  useEffect(() => { if (enabled) refreshNewOrderCount(); }, [enabled, pathname]);
  return enabled ? value : null;
}

export default function Sidebar({ onNavigate }) {
  const { can } = usePermissions();
  const { t, lang,page,copy } = useTranslation();
  const { pathname, search } = useLocation();
  const path = pathname.replace(/\/$/, "");
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const count = useNewOrderCount(can(PERMISSIONS.ECOMMERCE.VIEW), pathname);
  const allowed = (permission) => !permission || can(permission);
  const isActive = ([, to, , , matches]) => (matches ? matches(path, search) : isRouteWithin(path, to.split("?")[0]));
  function toggle(key) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key); else next.add(key);
      try { localStorage.setItem(collapsedKey, JSON.stringify([...next])); } catch { /* optional */ }
      return next;
    });
  }
  const link = (item, sub = false) => {
    const [label, to, , Icon] = item;
    const active = isActive(item);
    const badge = label === "ops.navOrders" && count > 0 ? <span className="sw-nav-badge" aria-label={t("ops.newOrdersCount", { count })}>{new Intl.NumberFormat(lang).format(count)}</span> : null;
    return (
      <Link to={to} onClick={onNavigate} aria-current={active ? "page" : undefined} className="sw-nav-link">
        {!sub && <Icon aria-hidden="true" />}
        <span className="truncate">{t(label)}</span>
        {badge}
      </Link>
    );
  };

  return (
    <nav aria-label={t("ops.mainNavigation")} className="sw-nav">
      <div className="sw-brand"><img {...imageProps(page,"logo","/logo.svg",copy?.("logoAlt","San Water")||"San Water")} /><div><strong>{copy?.("site.name",SAN_WATER_GROUP_NAME)||SAN_WATER_GROUP_NAME}</strong><span>{t("design.administration")}</span></div></div>
      {navigationSections.map((section) => {
        const items = section.items.filter(([, , permission]) => allowed(permission));
        if (!items.length) return null;
        const hasActive = items.some((item) => isActive(item) || item[5]?.some(isActive));
        const open = !section.label || hasActive || !collapsed.has(section.key);
        const listId = `sw-nav-${section.key}`;
        return (
          <div key={section.key} className="sw-nav-section">
            {section.label && (
              <button type="button" className="sw-nav-label flex w-full items-center justify-between rounded-md py-1 hover:text-[var(--sw-ink)]" aria-expanded={open} aria-controls={listId} onClick={() => toggle(section.key)} disabled={hasActive}>
                {t(section.label)}{!hasActive && <ChevronDown size={14} aria-hidden="true" className={open ? "" : "-rotate-90 rtl:rotate-90"} />}
              </button>
            )}
            {open && (
              <ul id={listId}>
                {items.map((item) => {
                  const children = (item[5] || []).filter(([, , permission]) => allowed(permission));
                  const expanded = isActive(item) || children.some(isActive);
                  return (
                    <li key={item[0]}>
                      {link(item)}
                      {expanded && children.length > 0 && <ul className="sw-nav-sub">{children.map((child) => <li key={child[0]}>{link(child, true)}</li>)}</ul>}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
      <div className="sw-nav-footer">{SAN_WATER_GROUP_NAME}</div>
    </nav>
  );
}
