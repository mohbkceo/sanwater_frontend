import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { ArrowLeft, ChevronRight, X } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import { Topbar, Sidebar } from '@/components';
import AdminDialog from '@/components/shared_uis/AdminDialog';
import { isCommerceWorkspace, isRouteWithin, SANWATERGROUPROUTES as routes } from '@/configs/routes/routesConfig';
import { useTranslation } from '@/lib/i18n';
import { adminRoute, navigationMovement, safeParent, explorerReturn } from '@/components/dashboard/adminNavigation';
import '@/components/dashboard/admin.css';
import { ADMIN_LEAVE_EVENT } from '@/hooks/useAdminNavigationGuard';

const lastAdminRoute = 'sanwater.sidebar.lastAdminPath';
function readReturnPath() {
  try {
    const stored = sessionStorage.getItem(lastAdminRoute);
    const path = stored?.split(/[?#]/)[0];
    return path && isRouteWithin(path, routes.home.fullPath) && !isCommerceWorkspace(path) ? stored : routes.home.fullPath;
  } catch { return routes.home.fullPath; }
}

export default function DashboardLayout() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { direction, t } = useTranslation();
  const location = useLocation();
  const { pathname, search, hash } = location;
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const reduced = useReducedMotion();
  const content = useRef(null);
  const routeContent = useRef(null);
  const previous = useRef(location);
  const origins = useRef(new Map());
  const positions = useRef(new Map());
  const meta = adminRoute(pathname);
  const explorerPath = explorerReturn(location);
  if (explorerPath) {
    meta.trail = [meta.trail[0], { key: 'enhance.explorer', to: explorerPath }, meta.trail.at(-1)];
    meta.parent = meta.trail.at(-2);
  }
  const returnPath = isCommerceWorkspace(pathname) ? readReturnPath() : routes.home.fullPath;
  const url = pathname + search + hash;
  const close = () => setMobileNavOpen(false);

  useEffect(() => {
    if (isCommerceWorkspace(pathname)) return;
    try { sessionStorage.setItem(lastAdminRoute, url); } catch { /* Navigation also works without storage. */ }
  }, [pathname, url]);

  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = location;
    if (before.pathname === pathname) return;
    const beforeUrl = before.pathname + before.search + before.hash;
    if (navigationType === 'PUSH') origins.current.set(location.key, { key: before.key, url: beforeUrl, pathname: before.pathname });
    const movement = navigationMovement(before.pathname, pathname);
    const sign = direction === 'rtl' ? -1 : 1;
    const distance = movement === 'deeper' ? 14 * sign : movement === 'back' ? -14 * sign : 0;
    const animation = reduced ? null : routeContent.current?.animate?.(
      [{ opacity: .35, transform: `translateX(${distance}px)` }, { opacity: 1, transform: 'translateX(0)' }],
      { duration: 240, easing: 'cubic-bezier(.22,1,.36,1)' },
    );
    const snapshot = positions.current.get(url);
    content.current.scrollTop = snapshot?.top || 0;
    const heading = routeContent.current.querySelector('h1');
    const focus = snapshot?.href && Array.from(routeContent.current.querySelectorAll('a')).find(link => link.getAttribute('href') === snapshot.href);
    const target = focus || heading || content.current;
    if (target === heading) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    let focusObserver;
    if (!heading && !focus && typeof MutationObserver !== 'undefined') {
      focusObserver = new MutationObserver(() => {
        const readyHeading = routeContent.current?.querySelector('h1');
        if (readyHeading && document.activeElement === content.current) {
          readyHeading.tabIndex = -1;
          readyHeading.focus({ preventScroll: true });
          focusObserver.disconnect();
        } else if (document.activeElement !== content.current) focusObserver.disconnect();
      });
      focusObserver.observe(routeContent.current, { childList: true, subtree: true });
    }
    let observer;
    if (snapshot && (snapshot.top || snapshot.href) && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        content.current.scrollTop = snapshot.top;
        const restoredLink = snapshot.href && Array.from(routeContent.current.querySelectorAll('a')).find(link => link.getAttribute('href') === snapshot.href);
        restoredLink?.focus({ preventScroll: true });
        if (content.current.scrollTop >= snapshot.top - 1 && (!snapshot.href || restoredLink)) observer.disconnect();
      });
      observer.observe(routeContent.current);
    }
    const stopRestoration = () => observer?.disconnect();
    const main = content.current;
    for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown']) main.addEventListener(event, stopRestoration, { once: true, passive: true });
    return () => {
      animation?.cancel(); observer?.disconnect(); focusObserver?.disconnect();
      for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown']) main.removeEventListener(event, stopRestoration);
    };
  }, [pathname, location, url, navigationType, direction, reduced]);

  useEffect(() => {
    const desktop = window.matchMedia?.('(min-width: 1024px)');
    const closeOnDesktop = event => { if (event.matches) setMobileNavOpen(false); };
    desktop?.addEventListener('change', closeOnDesktop);
    return () => desktop?.removeEventListener('change', closeOnDesktop);
  }, []);

  function back() {
    if (!window.dispatchEvent(new Event(ADMIN_LEAVE_EVENT, { cancelable: true }))) return;
    const origin = origins.current.get(location.key);
    const related = origin && (meta.trail.slice(0, -1).some(({ to }) => to.split('?')[0] === origin.pathname) ||
      (isRouteWithin(pathname, routes.subjects.fullPath) && [routes.analytics.fullPath, routes.attention.fullPath, routes.explore.fullPath].some(path => isRouteWithin(origin.pathname, path))));
    if (related) navigate(-1);
    else navigate(safeParent(location));
  }
  function remember(event) {
    const href = event.target.closest?.('a')?.getAttribute('href');
    positions.current.set(url, { top: content.current.scrollTop, href: href || positions.current.get(url)?.href });
  }
  function guardLink(event) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.target === '_blank') return;
    const destination = new URL(link.href, window.location.href);
    if (destination.origin !== window.location.origin || (destination.pathname === pathname && destination.search === search)) return;
    if (!window.dispatchEvent(new Event(ADMIN_LEAVE_EVENT, { cancelable: true }))) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  return <div dir={direction} className="sw-admin flex h-dvh w-full overflow-hidden" onClickCapture={guardLink}>
    <a className="sw-skip" href="#admin-content" onClick={() => content.current?.focus()}>{t('design.skip')}</a>
    <aside className="sw-sidebar hidden shrink-0 overflow-y-auto lg:block"><Sidebar returnPath={returnPath} /></aside>
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <Topbar onMenu={() => setMobileNavOpen(true)} title={t(meta.title)} ecommerce={isCommerceWorkspace(pathname)} />
      <main id="admin-content" ref={content} tabIndex={-1} className="sw-main min-h-0 min-w-0 flex-1 overflow-y-auto" onScroll={remember} onClickCapture={remember}>
        <div ref={routeContent} className="sw-route">
          {meta.deep && <div className="sw-context">
            <button type="button" onClick={back} className="sw-back"><ArrowLeft size={16} className="rtl:rotate-180" aria-hidden="true" />{explorerPath ? t('enhance.backExplorer') : isRouteWithin(pathname, routes.subjects.fullPath) ? t('commerce.back') : t('design.back', { page: t(meta.parent.key) })}</button>
            <nav aria-label={t('design.breadcrumb')}><ol className="sw-breadcrumb">{meta.trail.map(({ key, to }, i) => <li key={`${key}:${i}`} className="flex items-center gap-1">
              {i > 0 && <ChevronRight size={12} className="rtl:rotate-180" aria-hidden="true" />}
              {i === meta.trail.length - 1 ? <span aria-current="page">{t(key)}</span> : <Link to={meta.deep && i === meta.trail.length - 2 ? safeParent(location) : to}>{t(key)}</Link>}
            </li>)}</ol></nav>
          </div>}
          <Outlet />
        </div>
      </main>
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">{t(meta.title)}</span>
    </div>
    {mobileNavOpen && <AdminDialog label={t('admin.shell.open_navigation')} onClose={close} className="sw-admin inset-y-0 start-0 end-auto m-0 h-dvh max-h-none w-[min(88vw,320px)] max-w-none overflow-y-auto">
      <div className="flex justify-end border-b border-slate-200 px-3 py-2"><button type="button" onClick={close} aria-label={t('admin.shell.close_navigation')} className="grid size-11 place-items-center rounded-lg hover:bg-slate-100"><X size={20} aria-hidden="true" /></button></div>
      <Sidebar returnPath={returnPath} onNavigate={close} />
    </AdminDialog>}
  </div>;
}
