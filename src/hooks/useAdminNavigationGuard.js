import { useEffect } from 'react';

export const ADMIN_LEAVE_EVENT = 'sanwater:before-admin-navigation';

// Declarative routers do not expose a navigation blocker. Protect new shell
// return controls and internal links; existing beforeunload guards remain active.
export default function useAdminNavigationGuard(dirty, message) {
  useEffect(() => {
    if (!dirty) return;
    const check = event => { if (!window.confirm(message)) event.preventDefault(); };
    window.addEventListener(ADMIN_LEAVE_EVENT, check);
    return () => window.removeEventListener(ADMIN_LEAVE_EVENT, check);
  }, [dirty, message]);
}
