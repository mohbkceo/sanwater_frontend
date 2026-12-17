import { imageProps } from "@/lib/website";
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, Menu, Globe, Search, UserRound } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { logout_API } from '@/services/auth/sanwater_group.auth';
import { SANWATERGROUPROUTES, commerceRoutes } from '@/configs/routes/routesConfig';
import { SUPPORTED_LANGUAGES, useTranslation } from '@/lib/i18n';
import { SAN_WATER_GROUP_NAME } from '@/configs/brand';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/configs/permissions';

const languageLabels = { fr: 'Français', ar: 'العربية', en: 'English' };
function LanguageSelector() {
  const { lang, setLang, t } = useTranslation();
  return <label className="relative flex h-9 items-center rounded-lg border border-[var(--sw-line)] bg-white text-[var(--sw-muted)] hover:border-[var(--sw-line-strong)]">
    <Globe aria-hidden="true" className="pointer-events-none absolute start-2.5 size-4" />
    <span className="sr-only">{t('admin.shell.language')}</span>
    <select value={lang} onChange={event => setLang(event.target.value)} aria-label={t('admin.shell.language')} className="h-full w-[112px] cursor-pointer appearance-none rounded-lg bg-transparent ps-8 pe-6 text-xs font-semibold text-[var(--sw-ink-2)]">
      {SUPPORTED_LANGUAGES.map(language => <option key={language} value={language}>{languageLabels[language]}</option>)}
    </select><ChevronDown aria-hidden="true" className="pointer-events-none absolute end-2 size-3.5" />
  </label>;
}

/** One field to find an order (number, customer, phone, tracking) or a product. */
function GlobalSearch() {
  const { t } = useTranslation();
  const { can } = usePermissions();
  const navigate = useNavigate();
  const input = useRef(null);
  const orders = can(PERMISSIONS.ECOMMERCE.VIEW);
  const products = can([PERMISSIONS.PRODUCTS.VIEW, PERMISSIONS.PRODUCTS.MANAGE]);
  useEffect(() => {
    const focus = (event) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      input.current?.focus();
    };
    document.addEventListener('keydown', focus);
    return () => document.removeEventListener('keydown', focus);
  }, []);
  if (!orders && !products) return <div className="flex-1" />;
  function submit(event) {
    event.preventDefault();
    const term = input.current.value.trim();
    if (!term) return;
    const params = new URLSearchParams({ search: term });
    navigate(orders ? `${commerceRoutes.orders}?${params}` : `${SANWATERGROUPROUTES.products.list.fullPath}?${params}`);
    input.current.value = '';
    input.current.blur();
  }
  return (
    <form role="search" onSubmit={submit} className="sw-topbar-search hidden sm:block">
      <Search size={16} aria-hidden="true" />
      <input ref={input} type="search" aria-label={t(orders ? 'ops.globalSearchOrders' : 'ops.globalSearchProducts')} placeholder={t(orders ? 'ops.globalSearchOrders' : 'ops.globalSearchProducts')} />
      <kbd aria-hidden="true">/</kbd>
    </form>
  );
}

export default function Topbar({ onMenu }) {
  const navigate = useNavigate();
  const { t,page,copy } = useTranslation();
  const [loggingOut, setLoggingOut] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const menu = useRef(null);
  const trigger = useRef(null);
  useEffect(() => {
    if (!userMenuOpen) return;
    const outside = event => { if (!menu.current?.contains(event.target)) setUserMenuOpen(false); };
    const escape = event => { if (event.key === 'Escape') { setUserMenuOpen(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [userMenuOpen]);
  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout_API();
      ['role', 'permissions', 'authKey', 'public_id'].forEach(key => localStorage.removeItem(key));
      setUserMenuOpen(false);
      navigate(SANWATERGROUPROUTES.auth.login.fullPath, { replace: true });
    } catch { /* Shared API error feedback. */ }
    finally { setLoggingOut(false); }
  }
  return <header className="sw-topbar">
    <div className="sw-topbar-context lg:hidden">
      <button type="button" onClick={onMenu} aria-label={t('admin.shell.open_navigation')} className="grid size-10 shrink-0 place-items-center rounded-lg text-[var(--sw-ink-2)] hover:bg-[var(--sw-hover)]"><Menu size={20} aria-hidden="true" /></button>
      <img {...imageProps(page,"logo","/logo.svg",copy?.("logoAlt","San Water")||"San Water")} className="h-7 w-9 object-contain" />
    </div>
    <GlobalSearch />
    <div className="flex items-center gap-2 sm:gap-3"><LanguageSelector />
      <div ref={menu} className="relative" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setUserMenuOpen(false); }}>
        <button ref={trigger} type="button" onClick={() => setUserMenuOpen(open => !open)} aria-label={t('design.account')} aria-expanded={userMenuOpen} aria-controls="admin-profile-options" className="flex min-h-9 items-center gap-2 rounded-lg px-1.5 hover:bg-[var(--sw-hover)]">
          <span className="sw-avatar">SW</span>
          <span className="hidden text-start md:block"><span className="block text-xs font-semibold text-[var(--sw-ink)]">{t('admin.shell.admin')}</span><span className="block text-[11px] text-[var(--sw-muted)]">{SAN_WATER_GROUP_NAME}</span></span>
          <ChevronDown size={14} aria-hidden="true" className="text-[var(--sw-muted)]" />
        </button>
        {userMenuOpen && <div id="admin-profile-options" className="sw-popover sw-popover-end w-56">
          <Link to={SANWATERGROUPROUTES.profile.fullPath} onClick={() => setUserMenuOpen(false)} className="sw-menu-item"><UserRound size={16} aria-hidden="true" />{t('design.profile')}</Link>
          <div className="sw-menu-sep" />
          <button type="button" onClick={handleLogout} disabled={loggingOut} className="sw-menu-item sw-menu-item-critical disabled:opacity-60"><LogOut size={16} aria-hidden="true" />{t(loggingOut ? 'admin.shell.logging_out' : 'admin.shell.logout')}</button>
        </div>}
      </div>
    </div>
  </header>;
}
