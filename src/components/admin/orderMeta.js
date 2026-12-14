// Presentation rules for e-commerce orders. The backend state machine decides
// what is allowed (order.availableActions / availableOperations); this module
// only decides how allowed actions are labelled, ranked and coloured.

export const STATUSES = [
  'NEW', 'CONFIRMED', 'PREPARING', 'READY_TO_SHIP', 'SHIPPED', 'OUT_FOR_DELIVERY',
  'DELIVERED', 'FAILED_DELIVERY', 'RETURNING', 'RETURNED', 'CANCELLED',
];
export const PROCESSING = ['CONFIRMED', 'PREPARING', 'READY_TO_SHIP'];

export const STATUS_TONE = {
  NEW: 'attention', CONFIRMED: 'info', PREPARING: 'info', READY_TO_SHIP: 'info',
  SHIPPED: 'new', OUT_FOR_DELIVERY: 'new', DELIVERED: 'success', FAILED_DELIVERY: 'critical',
  RETURNING: 'warning', RETURNED: 'neutral', CANCELLED: 'neutral',
};
export const statusKey = (status) => `status_${status}`;

// Tabs always visible vs. kept in "More views". Every status stays reachable.
export const PRIMARY_TABS = ['all', 'NEW', 'processing', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'FAILED_DELIVERY'];
export const OVERFLOW_TABS = ['CONFIRMED', 'PREPARING', 'OUT_FOR_DELIVERY', 'RETURNING', 'RETURNED', 'CANCELLED', 'followUp', 'attention', 'unassigned', 'mine', 'paymentPending'];
export const VIEWS = ['processing', 'followUp', 'followUpDue', 'attention', 'unassigned', 'mine', 'paymentPending'];
export const isView = (key) => VIEWS.includes(key);

/** URL params for a tab key, and the tab key for URL params. */
export function tabParams(key) {
  if (key === 'all') return {};
  return isView(key) ? { view: key } : { commercialStatus: key };
}
export function tabFromParams(params) {
  if (params.get('view')) return params.get('view');
  const status = params.get('commercialStatus');
  return status && !status.includes(',') ? status : 'all';
}

export const received = (order) => (order.payment?.paid || 0) + (order.payment?.collected || 0) - (order.payment?.refunded || 0);

/** Payment is independent from fulfilment: delivered COD orders may be unpaid. */
export function paymentStatus(order) {
  const total = order.financials?.total || 0;
  const got = received(order);
  if (['CANCELLED', 'RETURNED'].includes(order.commercialStatus)) {
    if ((order.payment?.refunded || 0) > 0) return { key: 'refunded', tone: 'neutral' };
    return got > 0 ? { key: 'refundDue', tone: 'warning' } : { key: 'voided', tone: 'neutral' };
  }
  if (total > 0 && got >= total) return { key: 'paid', tone: 'success' };
  if (got > 0) return { key: 'partiallyPaid', tone: 'warning' };
  if (order.commercialStatus === 'DELIVERED') return { key: 'collectionPending', tone: 'critical' };
  return { key: 'unpaidCod', tone: 'neutral' };
}

// Action labels, keyed by the transition target.
export const ACTION_KEY = {
  CONFIRMED: 'actConfirm', PREPARING: 'actPrepare', READY_TO_SHIP: 'actReady', SHIPPED: 'actShipped',
  OUT_FOR_DELIVERY: 'actOutForDelivery', DELIVERED: 'actDelivered', FAILED_DELIVERY: 'actFailed',
  RETURNING: 'actReturning', RETURNED: 'actReturned', CANCELLED: 'actCancel',
};
// Exceptions are never the primary action and may need a reason.
export const EXCEPTION_TARGETS = ['CANCELLED', 'RETURNING', 'FAILED_DELIVERY'];
export const REASON_TARGETS = ['CANCELLED', 'RETURNING'];
const PRIMARY_ORDER = ['CONFIRMED', 'PREPARING', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'OUT_FOR_DELIVERY', 'RETURNED'];

/**
 * The single next step for an order, from what the backend allows:
 * a transition, a production step, or registering the shipment that must
 * exist before the order can be marked as shipped.
 */
export function nextStep(order, can) {
  const actions = order.availableActions || [];
  const ops = order.availableOperations || [];
  if (order.commercialStatus === 'FAILED_DELIVERY' && actions.includes('OUT_FOR_DELIVERY'))
    return { type: 'transition', target: 'OUT_FOR_DELIVERY', label: 'actRetryDelivery' };
  const production = ops.find((op) => op === 'productionStart' || op === 'productionFinish');
  if (production && !actions.includes('READY_TO_SHIP')) return { type: 'operation', action: production, label: production === 'productionStart' ? 'actProductionStart' : 'actProductionFinish' };
  if (order.commercialStatus === 'READY_TO_SHIP' && !actions.includes('SHIPPED') && ops.includes('shipment') && can('ecommerce.ship'))
    return { type: 'shipment', label: 'actRegisterShipment' };
  const target = PRIMARY_ORDER.find((s) => actions.includes(s));
  return target ? { type: 'transition', target, label: ACTION_KEY[target] } : null;
}

export const CONFIRMATION_OUTCOMES = ['NO_ANSWER', 'POSTPONED', 'FOLLOW_UP', 'INVALID_PHONE', 'REFUSED'];
export const OUTCOME_KEY = { NO_ANSWER: 'outNoAnswer', POSTPONED: 'outCallBack', FOLLOW_UP: 'outFollowUp', INVALID_PHONE: 'outInvalidPhone', REFUSED: 'outRefused' };

export const SOURCES = ['landing', 'storefront', 'manual', 'import', 'lead', 'quotation', 'migration'];
export const ORDERS_QUERY_KEY = 'sanwater.orders.query';
export function rememberOrdersQuery(search) {
  try { sessionStorage.setItem(ORDERS_QUERY_KEY, search.replace(/^\?/, '')); } catch { /* optional */ }
}
export function lastOrdersQuery() {
  try { return sessionStorage.getItem(ORDERS_QUERY_KEY) || ''; } catch { return ''; }
}
