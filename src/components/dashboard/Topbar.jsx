import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, Menu, Globe, UserRound } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { logout_API } from '@/services/auth/sanwater_group.auth';
import { SANWATERGROUPROUTES } from '@/configs/routes/routesConfig';
import { SUPPORTED_LANGUAGES, useTranslation } from '@/lib/i18n';
import { SAN_WATER_GROUP_NAME } from '@/configs/brand';

const languageLabels = { fr: 'Français', ar: 'العربية', en: 'English' };
function LanguageSelector() {
  const { lang, setLang, t } = useTranslation();
  return <label className="relative flex h-10 items-center rounded-lg border border-slate-200 bg-white text-slate-600">
    <Globe aria-hidden="true" className="pointer-events-none absolute start-3 size-4 text-slate-500" />
    <span className="sr-only">{t('admin.shell.language')}</span>
    <select value={lang} onChange={event => setLang(event.target.value)} aria-label={t('admin.shell.language')} dir="ltr" className="h-full w-[120px] cursor-pointer appearance-none rounded-lg bg-transparent ps-9 pe-7 text-xs font-medium">
      {SUPPORTED_LANGUAGES.map(language => <option key={language} value={language}>{languageLabels[language]}</option>)}
    </select><ChevronDown aria-hidden="true" className="pointer-events-none absolute end-2.5 size-3.5 text-slate-400" />
  </label>;
}
export default function Topbar({ onMenu, title, ecommerce }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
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
    <div className="sw-topbar-context">
      <button type="button" onClick={onMenu} aria-label={t('admin.shell.open_navigation')} className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden"><Menu size={20} aria-hidden="true" /></button>
      <span className="hidden sm:inline">{t(ecommerce ? 'commerce.ecommerce' : 'design.administration')}</span>
      <span className="sw-topbar-divider hidden sm:block" aria-hidden="true" />
      <strong className="hidden truncate md:block">{title}</strong>
      <img src="/logo.svg" alt={SAN_WATER_GROUP_NAME} className="h-8 w-10 object-contain sm:hidden" />
    </div>
    <div className="flex items-center gap-2 sm:gap-4"><LanguageSelector />
      <div ref={menu} className="relative border-s border-slate-200 ps-2 sm:ps-4" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setUserMenuOpen(false); }}>
        <button ref={trigger} type="button" onClick={() => setUserMenuOpen(open => !open)} aria-label={t('design.account')} aria-expanded={userMenuOpen} aria-controls="admin-profile-options" className="flex min-h-10 items-center gap-2.5 rounded-lg px-1.5 hover:bg-slate-50">
          <span className="grid size-9 place-items-center rounded-full border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-800">SW</span>
          <span className="hidden text-start md:block"><span className="block text-xs font-semibold text-slate-800">{t('admin.shell.admin')}</span><span className="block text-xs text-slate-500">{SAN_WATER_GROUP_NAME}</span></span>
          <ChevronDown size={14} aria-hidden="true" className="text-slate-500" />
        </button>
        {userMenuOpen && <div id="admin-profile-options" className="absolute end-0 top-[calc(100%+12px)] z-50 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
          <Link to={SANWATERGROUPROUTES.profile.fullPath} onClick={() => setUserMenuOpen(false)} className="flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm text-slate-700 hover:bg-slate-50"><UserRound size={16} aria-hidden="true" />{t('design.profile')}</Link>
          <button type="button" onClick={handleLogout} disabled={loggingOut} className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-start text-sm text-rose-700 hover:bg-rose-50 disabled:opacity-60"><LogOut size={16} aria-hidden="true" />{t(loggingOut ? 'admin.shell.logging_out' : 'admin.shell.logout')}</button>
        </div>}
      </div>
    </div>
  </header>;
}
