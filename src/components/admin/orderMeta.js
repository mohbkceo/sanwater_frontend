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

// Default workspace tabs (operational stages) vs. views kept in "More views".
// Every lifecycle status and operational view stays reachable.
export const PRIMARY_TABS = ['all', 'new', 'confirming', 'preparing', 'READY_TO_SHIP', 'inDelivery', 'DELIVERED', 'returns', 'CANCELLED'];
export const OVERFLOW_TABS = [
  'followUpDue', 'retryDue', 'overdueConfirmation', 'onHold', 'awaitingStock', 'fulfillmentDelay', 'attention', 'unassigned', 'mine',
  'paymentPending', 'refundPending', 'inspection', 'settlementDue', 'today',
  'NEW', 'CONFIRMED', 'PREPARING', 'SHIPPED', 'OUT_FOR_DELIVERY', 'FAILED_DELIVERY', 'RETURNING', 'RETURNED',
];
// Server-side views (order.service VIEWS).
export const VIEWS = [
  'new', 'confirming', 'preparing', 'inDelivery', 'returns',
  'processing', 'followUp', 'followUpDue', 'overdueConfirmation', 'retryDue', 'attention', 'onHold', 'awaitingStock',
  'fulfillmentDelay', 'unassigned', 'mine', 'paymentPending', 'refundPending', 'inspection', 'settlementDue', 'today',
];

// Independent dimensions (server: services/ecommerce/dimensions.js).
export const DIMENSIONS = {
  commercial: ['NEW', 'ON_HOLD', 'CONFIRMED', 'PROCESSING', 'COMPLETED', 'CANCELLED'],
  confirmation: ['PENDING', 'IN_PROGRESS', 'NO_ANSWER', 'CALLBACK', 'CONFIRMED', 'REJECTED', 'INVALID_CONTACT', 'CLOSED'],
  fulfillment: ['UNFULFILLED', 'AWAITING_STOCK', 'AWAITING_PRODUCTION', 'IN_PRODUCTION', 'PREPARING', 'PACKED', 'READY_TO_SHIP', 'FULFILLED', 'CANCELLED'],
  delivery: ['NOT_SHIPPED', 'AWAITING_PICKUP', 'PICKED_UP', 'IN_TRANSIT', 'AT_AGENCY', 'AVAILABLE_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'RESCHEDULED', 'ATTEMPTED', 'REFUSED', 'FAILED', 'DELIVERED', 'RETURNING', 'RETURNED', 'LOST', 'DAMAGED'],
  payment: ['UNPAID', 'COD_PENDING', 'PARTIALLY_PAID', 'PAID', 'COD_COLLECTED', 'REFUND_PENDING', 'PARTIALLY_REFUNDED', 'REFUNDED', 'VOIDED'],
  return: ['NONE', 'REQUESTED', 'APPROVED', 'REJECTED', 'RETURNING', 'RECEIVED', 'INSPECTING', 'COMPLETED', 'PARTIAL'],
  settlement: ['NOT_APPLICABLE', 'AWAITING', 'PARTIAL', 'SETTLED', 'DISCREPANCY'],
};
// Query parameter used to filter the list by each dimension.
export const DIMENSION_PARAM = {
  commercial: 'commercial', confirmation: 'confirmationStatus', fulfillment: 'fulfillmentStatus', delivery: 'deliveryStatus',
  payment: 'paymentStatus', return: 'returnStatus', settlement: 'settlementStatus',
};
export const dimKey = (dimension, value) => `d_${dimension}_${value}`;
const T = (map) => (value) => map[value] || 'neutral';
export const DIMENSION_TONE = {
  commercial: T({ NEW: 'attention', ON_HOLD: 'warning', CONFIRMED: 'info', PROCESSING: 'info', COMPLETED: 'success', CANCELLED: 'neutral' }),
  confirmation: T({ PENDING: 'attention', IN_PROGRESS: 'info', NO_ANSWER: 'warning', CALLBACK: 'warning', CONFIRMED: 'success', REJECTED: 'critical', INVALID_CONTACT: 'critical' }),
  fulfillment: T({ UNFULFILLED: 'attention', AWAITING_STOCK: 'warning', AWAITING_PRODUCTION: 'warning', IN_PRODUCTION: 'info', PREPARING: 'info', PACKED: 'info', READY_TO_SHIP: 'info', FULFILLED: 'success' }),
  delivery: T({ AWAITING_PICKUP: 'info', PICKED_UP: 'new', IN_TRANSIT: 'new', AT_AGENCY: 'new', AVAILABLE_FOR_PICKUP: 'attention', OUT_FOR_DELIVERY: 'new', RESCHEDULED: 'warning', ATTEMPTED: 'warning', REFUSED: 'critical', FAILED: 'critical', DELIVERED: 'success', RETURNING: 'warning', LOST: 'critical', DAMAGED: 'critical' }),
  payment: T({ UNPAID: 'neutral', COD_PENDING: 'critical', PARTIALLY_PAID: 'warning', PAID: 'success', COD_COLLECTED: 'success', REFUND_PENDING: 'warning', PARTIALLY_REFUNDED: 'neutral', REFUNDED: 'neutral' }),
  return: T({ REQUESTED: 'attention', APPROVED: 'info', REJECTED: 'neutral', RETURNING: 'warning', RECEIVED: 'warning', INSPECTING: 'warning', COMPLETED: 'success', PARTIAL: 'success' }),
  settlement: T({ AWAITING: 'attention', PARTIAL: 'warning', SETTLED: 'success', DISCREPANCY: 'critical' }),
};

// Detailed delivery updates offered per lifecycle stage (the server moves
// the lifecycle when a state implies it).
export const DELIVERY_OPTIONS = {
  READY_TO_SHIP: ['PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'],
  SHIPPED: ['IN_TRANSIT', 'AT_AGENCY', 'AVAILABLE_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'ATTEMPTED', 'REFUSED', 'FAILED', 'RETURNING', 'LOST', 'DAMAGED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'ATTEMPTED', 'RESCHEDULED', 'REFUSED', 'FAILED', 'RETURNING', 'LOST', 'DAMAGED'],
  FAILED_DELIVERY: ['OUT_FOR_DELIVERY', 'RESCHEDULED', 'AVAILABLE_FOR_PICKUP', 'ATTEMPTED', 'REFUSED', 'DELIVERED', 'RETURNING', 'LOST', 'DAMAGED'],
  RETURNING: ['RETURNED', 'LOST', 'DAMAGED'],
};
export const DELIVERY_EXCEPTIONS = ['ATTEMPTED', 'RESCHEDULED', 'REFUSED', 'FAILED', 'RETURNING', 'LOST', 'DAMAGED'];
// Fulfilment stages staff can set by hand (server MANUAL_STAGES).
export const MANUAL_STAGES = { CONFIRMED: ['CONFIRMED', 'AWAITING_STOCK'], PREPARING: ['PREPARING', 'AWAITING_STOCK', 'AWAITING_PRODUCTION', 'PACKED'] };
export const ISSUE_TYPES = ['STOCK_SHORTAGE', 'PRODUCTION_DELAY', 'ADDRESS_PROBLEM', 'CUSTOMER_UNREACHABLE', 'CANCELLATION_REQUESTED', 'LOST_SHIPMENT', 'DAMAGED_SHIPMENT', 'DELIVERY_DISPUTE', 'PAYMENT_PROBLEM', 'OTHER'];
// Starting points for saved views (examples from daily operations).
export const VIEW_TEMPLATES = [
  ['tplTodayNew', 'view=today'],
  ['tplUnconfirmed', 'view=new&sort=oldest'],
  ['tplSecondCall', 'confirmationStatus=NO_ANSWER&sort=oldest'],
  ['tplAlgiersReady', 'commercialStatus=READY_TO_SHIP&wilaya=16'],
  ['tplFailed', 'commercialStatus=FAILED_DELIVERY'],
  ['tplInspection', 'view=inspection'],
  ['tplSettlement', 'settlementStatus=AWAITING'],
];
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
  if (order.dimensions?.payment) return { key: order.dimensions.payment, tone: DIMENSION_TONE.payment(order.dimensions.payment) };
  const total = order.financials?.total || 0;
  const got = received(order);
  const closed = ['CANCELLED', 'RETURNED'].includes(order.commercialStatus);
  const key = closed && got > 0 ? 'REFUND_PENDING'
    : (order.payment?.refunded || 0) > 0 ? (got > 0 ? 'PARTIALLY_REFUNDED' : 'REFUNDED')
      : closed ? 'VOIDED'
        : total > 0 && got >= total ? 'PAID'
          : got > 0 ? 'PARTIALLY_PAID'
            : order.commercialStatus === 'DELIVERED' ? 'COD_PENDING' : 'UNPAID';
  return { key, tone: DIMENSION_TONE.payment(key) };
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
  const s = order.commercialStatus;
  const stage = order.fulfillment?.stage;
  const d = order.dimensions || {};
  if (order.hold?.active) return ops.includes('release') ? { type: 'operation', action: 'release', label: 'actReleaseHold' } : null;
  if (s === 'NEW') return actions.includes('CONFIRMED') ? { type: 'transition', target: 'CONFIRMED', label: 'actConfirm' } : null;
  if (s === 'CONFIRMED' && stage === 'AWAITING_STOCK' && ops.includes('fulfillmentStage')) return { type: 'stage', stage: 'CONFIRMED', label: 'actStockAvailable' };
  if (s === 'PREPARING' && stage === 'AWAITING_STOCK' && ops.includes('fulfillmentStage')) return { type: 'stage', stage: 'PREPARING', label: 'actStockAvailable' };
  const production = ops.find((op) => op === 'productionStart' || op === 'productionFinish');
  if (production && !actions.includes('READY_TO_SHIP')) return { type: 'operation', action: production, label: production === 'productionStart' ? 'actProductionStart' : 'actProductionFinish' };
  if (s === 'READY_TO_SHIP' && !order.shipment?.trackingNumber && ops.includes('shipment') && can('ecommerce.ship'))
    return { type: 'shipment', label: 'actRegisterShipment' };
  if (['SHIPPED', 'OUT_FOR_DELIVERY', 'FAILED_DELIVERY'].includes(s) && ops.includes('delivery'))
    return { type: 'delivery', label: s === 'FAILED_DELIVERY' ? 'actFollowUpDelivery' : 'actUpdateDelivery' };
  if (s === 'DELIVERED' && d.payment === 'COD_PENDING' && ops.includes('payment')) return { type: 'payment', label: 'actRecordCollection' };
  if (d.payment === 'REFUND_PENDING' && ops.includes('payment')) return { type: 'refund', label: 'refund' };
  if (['RECEIVED', 'INSPECTING'].includes(d.return) && order.returnIds?.length && can('ecommerce.returns')) return { type: 'inspect', label: 'actInspectReturn' };
  if (s === 'RETURNING' && ops.includes('delivery')) return { type: 'delivery', label: 'actReceiveReturn', status: 'RETURNED' };
  const target = PRIMARY_ORDER.find((x) => actions.includes(x));
  return target ? { type: 'transition', target, label: ACTION_KEY[target] } : null;
}

export const CONFIRMATION_OUTCOMES = ['NO_ANSWER', 'POSTPONED', 'FOLLOW_UP', 'INVALID_PHONE', 'REFUSED'];
export const RETURN_REASONS = ['CHANGED_MIND', 'DAMAGED', 'DEFECTIVE', 'WRONG_ITEM', 'NOT_AS_DESCRIBED', 'SIZE_OR_FIT', 'LATE_DELIVERY', 'OTHER'];
export const RETURN_STATUSES = ['REQUESTED', 'APPROVED', 'REJECTED', 'RETURNING', 'RECEIVED', 'INSPECTING', 'COMPLETED', 'CANCELLED'];
export const RETURN_TONE = (status) => ({ REQUESTED: 'attention', APPROVED: 'info', RETURNING: 'warning', RECEIVED: 'warning', INSPECTING: 'warning', COMPLETED: 'success', REJECTED: 'neutral', CANCELLED: 'neutral' }[status] || 'neutral');
export const INSPECTION_DECISIONS = ['RESTOCK', 'QUARANTINE', 'DAMAGED', 'DISCARD'];
export const ITEM_CONDITIONS = ['NEW', 'GOOD', 'OPENED', 'DAMAGED', 'DEFECTIVE', 'WRONG_ITEM', 'MISSING'];
export const OUTCOME_KEY = { NO_ANSWER: 'outNoAnswer', POSTPONED: 'outCallBack', FOLLOW_UP: 'outFollowUp', INVALID_PHONE: 'outInvalidPhone', REFUSED: 'outRefused' };

export const SOURCES = ['landing', 'storefront', 'manual', 'import', 'lead', 'quotation', 'migration', 'exchange'];
export const ORDERS_QUERY_KEY = 'sanwater.orders.query';
export function rememberOrdersQuery(search) {
  try { sessionStorage.setItem(ORDERS_QUERY_KEY, search.replace(/^\?/, '')); } catch { /* optional */ }
}
export function lastOrdersQuery() {
  try { return sessionStorage.getItem(ORDERS_QUERY_KEY) || ''; } catch { return ''; }
}
