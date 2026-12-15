/* eslint-disable react-refresh/only-export-components */
// Action Center: one prioritised list of the work waiting right now. Each row
// is a count and the filtered list (or workspace) where it gets resolved.
import { Link } from 'react-router-dom';
import {
  AlertTriangle, Boxes, CalendarClock, ChevronRight, CircleDollarSign, Clock, Factory, Hand, Inbox, ListChecks, Package, PackageX,
  PhoneCall, PhoneMissed, RotateCcw, SearchCheck, ShoppingCart, Truck, TruckIcon, UserX, Wallet,
} from 'lucide-react';
import { commerceRoutes } from '@/configs/routes/routesConfig';
import { useRemote } from '@/components/ecommerce/shared';
import { Badge, Banner, Card, EmptyState, Page, useFormat, useOps } from '@/components/admin/ui';

const ICONS = {
  callbacksDue: CalendarClock, overdueConfirmation: Clock, awaitingConfirmation: PhoneCall, retryDue: PhoneMissed, onHold: Hand,
  awaitingStock: PackageX, fulfillmentDelay: Factory, toPrepare: Package, readyToShip: Truck, failedDeliveries: TruckIcon,
  deliveryExceptions: AlertTriangle, openIssues: AlertTriangle, returnRequests: Inbox, returnInspection: SearchCheck, legacyInspection: SearchCheck,
  returnsInTransit: RotateCcw, refundPending: CircleDollarSign, collectionPending: CircleDollarSign, settlementDue: Wallet,
  settlementDiscrepancies: Wallet, outOfStock: Boxes, lowStock: Boxes, abandonedCheckouts: ShoppingCart, unassigned: UserX,
};
const AREA = {
  orders: commerceRoutes.orders, shipping: commerceRoutes.logistics, returns: commerceRoutes.returns, settlements: commerceRoutes.settlements,
  inventory: commerceRoutes.inventory, abandoned: commerceRoutes.abandoned,
};
export const taskHref = (task) => `${AREA[task.to.area] || commerceRoutes.orders}${task.to.query ? `?${task.to.query}` : ''}`;

/** The task list itself; `limit` shows only the most urgent rows (Home). */
export function ActionList({ limit, compact = false }) {
  const { t } = useOps();
  const f = useFormat();
  const { data, error, loading, reload } = useRemote('/action-center');
  if (error) return <div className="p-3"><Banner tone="critical" title={error} action={<button type="button" className="sw-btn sw-btn-sm" onClick={reload}>{t('retry')}</button>} /></div>;
  if (loading && !data) return <div className="grid gap-2 p-4" aria-busy="true">{[0, 1, 2].map((i) => <span key={i} className="sw-skeleton h-8" />)}</div>;
  const tasks = data || [];
  if (!tasks.length) return <EmptyState icon={ListChecks} title={t('allCaughtUp')} description={t('allCaughtUpHint')} />;
  const shown = limit ? tasks.slice(0, limit) : tasks;
  return (
    <div>
      {shown.map((task) => {
        const Icon = ICONS[task.key] || ListChecks;
        return (
          <Link key={task.key} to={taskHref(task)} className="sw-task" data-priority={task.priority}>
            <span className="sw-task-icon"><Icon aria-hidden="true" /></span>
            <span className="min-w-0">
              <span className="sw-task-title block truncate">{t(`task_${task.key}`)}</span>
              {!compact && <span className="sw-sub block truncate">{t(`taskHint_${task.key}`, { hours: task.hours, days: task.days })}</span>}
            </span>
            <span className="flex items-center gap-2">
              {task.priority === 'critical' && <Badge tone="critical" dot={false}>{t('priority_critical')}</Badge>}
              <span className="sw-task-count">{f.number(task.count)}</span>
            </span>
            <ChevronRight size={16} className="text-[var(--sw-faint)] rtl:rotate-180" aria-hidden="true" />
          </Link>
        );
      })}
      {limit && tasks.length > limit && (
        <Link to={commerceRoutes.actions} className="sw-task justify-center !grid-cols-1 text-center text-[13px] font-semibold text-[var(--sw-blue)]">{t('seeAllTasks', { count: tasks.length })}</Link>
      )}
    </div>
  );
}

export default function ActionCenter() {
  const { t } = useOps();
  return (
    <Page title={t('navActionCenter')} subtitle={t('actionCenterSubtitle')}>
      <Card flush><ActionList /></Card>
    </Page>
  );
}
