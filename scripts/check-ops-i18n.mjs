// Verifies every ops.* key used by the redesigned admin exists in en/fr/ar.
import fs from 'node:fs';
import path from 'node:path';
import { opsTranslations } from '../src/lib/i18n_ops.js';
import { STATUSES, VIEWS, ACTION_KEY, OUTCOME_KEY, DIMENSIONS, ISSUE_TYPES, RETURN_REASONS, RETURN_STATUSES, INSPECTION_DECISIONS, ITEM_CONDITIONS, VIEW_TEMPLATES, MANUAL_STAGES } from '../src/components/admin/orderMeta.js';
import { ROLE_TEMPLATES } from '../src/configs/roleTemplates.js';

const root = path.resolve('src');
const files = [];
const walk = (dir) => { for (const name of fs.readdirSync(dir)) { const full = path.join(dir, name); if (fs.statSync(full).isDirectory()) walk(full); else if (/\.(jsx?|mjs)$/.test(name)) files.push(full); } };
walk(root);
const used = new Set();
for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  const usesOps = /useOps\(/.test(source);
  for (const m of source.matchAll(/['"`]ops\.([A-Za-z0-9_]+)['"`]/g)) used.add(m[1]);
  if (usesOps) {
    const names = new Set([...source.matchAll(/\{\s*t(?:\s*:\s*(\w+))?[^}]*\}\s*=\s*useOps\(/g)].map((m) => m[1] || 't'));
    for (const name of names) for (const m of source.matchAll(new RegExp(`\\b${name}\\(\\s*['"]([A-Za-z0-9_]+)['"]`, 'g'))) used.add(m[1]);
  }
}
const dynamic = [
  ...STATUSES.map((s) => `status_${s}`), ...VIEWS.map((v) => `view_${v}`), ...Object.values(ACTION_KEY), ...Object.values(OUTCOME_KEY),
  ...['paid', 'partiallyPaid', 'collectionPending', 'unpaidCod', 'refunded', 'refundDue', 'voided'].map((k) => `pay_${k}`),
  ...['unpaid', 'partial', 'paid', 'pending', 'refunded'].map((k) => `payFilter_${k}`),
  ...['paymentStatus', 'deliveryType', 'wilaya', 'commune', 'product', 'source', 'channel', 'campaign', 'acquisitionSource', 'from', 'to', 'assignment'].map((k) => `filter_${k}`),
  ...['newest', 'oldest', 'totalDesc', 'totalAsc'].map((k) => `sort_${k}`),
  ...['payment', 'assigned', 'source', 'acquisition', 'deliveryType', 'tracking'].map((k) => `col_${k}`),
  ...['PENDING', 'CONFIRMED', 'PREPARING', 'IN_PRODUCTION', 'PREPARED', 'READY_TO_SHIP', 'RETURNED_AWAITING_INSPECTION', 'LEGACY_UNINITIALIZED'].map((k) => `stage_${k}`),
  ...['NONE', 'RESERVED', 'CONSUMED', 'RELEASED', 'RESTOCKED'].map((k) => `inv_${k}`),
  ...['INFO', 'WARNING', 'CRITICAL'].map((k) => `sev_${k}`),
  ...['CANCELLED', 'RETURNING', 'FAILED_DELIVERY'].map((k) => `confirm_${k}`),
  ...['paid', 'collected', 'refunded'].map((k) => `evPayment_${k}`), 'evImportant', 'evNotImportant',
  ...['created', 'confirmed', 'shipped', 'delivered'].map((k) => `funnel_${k}`),
  ...['sales', 'confirmation', 'fulfillment', 'products', 'acquisition'].map((k) => `atab_${k}`),
  ...['defOrderValue', 'defCollected', 'defDelivered', 'defConfirmation', 'defDelivery', 'defReturn', 'defPeriod'],
  ...['attNew', 'attFollowUp', 'attPreparing', 'attReady', 'attFailed', 'attIssues', 'attReturns', 'attCollect'],
  ...['addProduct', 'viewNewOrders', 'manageStock', 'manageShipping', 'createOrder'],
  ...['editShipment', 'addTracking', 'markImportant', 'unmarkImportant', 'in2h', 'tomorrow', 'in3days', 'confirmRefund', 'refusedBody', 'refusedNoCancelBody'],
];
// Operations V2 keys built at runtime.
dynamic.push(
  ...Object.entries(DIMENSIONS).flatMap(([dimension, values]) => values.map((v) => `d_${dimension}_${v}`)),
  ...Object.keys(DIMENSIONS).map((d) => `dim_${d}`),
  ...['confirmationStatus', 'fulfillmentStatus', 'deliveryStatus', 'paymentStatus', 'returnStatus', 'settlementStatus', 'hold', 'agency'].map((k) => `filter_${k}`),
  ...['confirmation', 'fulfillment', 'delivery', 'return', 'settlement'].map((k) => `col_${k}`),
  ...ISSUE_TYPES.map((k) => `issue_${k}`), ...RETURN_REASONS.map((k) => `rreason_${k}`), 'rreason_REFUSED_DELIVERY', 'rreason_FAILED_DELIVERY',
  ...RETURN_STATUSES.map((k) => `rstatus_${k}`), ...['RETURN', 'EXCHANGE', 'DELIVERY_RETURN'].map((k) => `rtype_${k}`),
  ...INSPECTION_DECISIONS.map((k) => `decision_${k}`), 'decision_PENDING', ...ITEM_CONDITIONS.map((k) => `cond_${k}`), 'cond_UNKNOWN',
  ...['CREATED', 'APPROVE', 'APPROVED', 'REJECT', 'SHIP', 'RECEIVE', 'STARTINSPECTION', 'INSPECT', 'CANCEL', 'REPLACEMENT_CREATED'].map((k) => `rev_${k}`),
  ...['ACCEPTED', 'PARTIAL', 'REJECTED', 'PENDING'].map((k) => `inspect_${k}`), ...['STORE', 'CUSTOMER', 'AGENCY'].map((k) => `paidBy_${k}`),
  ...VIEW_TEMPLATES.map(([key]) => key), ...[...new Set(Object.values(MANUAL_STAGES).flat())].map((k) => `setStage_${k}`),
  ...['AWAITING_STOCK', 'AWAITING_PRODUCTION', 'PACKED'].map((k) => `stage_${k}`),
  ...['callbacksDue', 'overdueConfirmation', 'awaitingConfirmation', 'retryDue', 'onHold', 'awaitingStock', 'fulfillmentDelay', 'toPrepare', 'readyToShip', 'failedDeliveries', 'deliveryExceptions', 'openIssues', 'returnRequests', 'returnInspection', 'legacyInspection', 'returnsInTransit', 'refundPending', 'collectionPending', 'settlementDue', 'settlementDiscrepancies', 'outOfStock', 'lowStock', 'abandonedCheckouts', 'unassigned'].flatMap((k) => [`task_${k}`, `taskHint_${k}`]),
  'priority_critical', ...['ready', 'inDelivery', 'failed', 'returning', 'manifests'].map((k) => `ship_${k}`), ...['ready', 'inDelivery', 'failed', 'returning'].map((k) => `shipEmpty_${k}`),
  ...['requested', 'progress', 'inspect', 'completed', 'closed'].map((k) => `rgroup_${k}`), ...['outstanding', 'history', 'discrepancies'].map((k) => `settle_${k}`),
  ...['BALANCED', 'DISCREPANCY'].map((k) => `settleStatus_${k}`), ...['BANK_TRANSFER', 'CASH', 'CHEQUE', 'OTHER'].map((k) => `method_${k}`),
  ...['OPEN', 'CONTACTED', 'RECOVERED', 'DISMISSED'].map((k) => `abandoned_${k}`),
  ...['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK', 'UNTRACKED'].map((k) => `stock_${k}`), ...['RECEIVED', 'COUNT', 'CORRECTION', 'DAMAGED', 'LOST', 'THEFT', 'PRODUCTION', 'RETURN', 'OTHER'].map((k) => `adjust_${k}`),
  ...['RESERVE', 'RELEASE', 'RESTOCK', 'ADJUST', 'INITIAL', 'QUARANTINE', 'DAMAGED', 'DISCARD'].map((k) => `mv_${k}`), 'quarantined', 'damaged', 'discarded',
  ...['PERCENTAGE', 'FIXED', 'FREE_SHIPPING', 'SHIPPING_FIXED'].map((k) => `dtype_${k}`), ...['ALL', 'PRODUCTS', 'FAMILIES'].map((k) => `applies_${k}`),
  ...['ACTIVE', 'SCHEDULED', 'EXPIRED', 'EXHAUSTED', 'DISABLED'].map((k) => `dstatus_${k}`), ...['online', 'admin'].map((k) => `channel_${k}`),
  ...['campaigns', 'sources', 'landing', 'spend'].map((k) => `mkt_${k}`),
  ...['all', 'new', 'returning', 'highValue', 'inactive', 'unresolved', 'followUp'].map((k) => `seg_${k}`), ...['new', 'returning', 'highValue', 'inactive', 'unresolved', 'followUp'].map((k) => `segHint_${k}`),
  ...['confirmationHours', 'retryHours', 'maxAttempts', 'fulfillmentDays', 'settlementDays', 'inspectionDays', 'lowStock', 'highValueCustomer', 'inactiveCustomerDays'].flatMap((k) => [`th_${k}`, `thHint_${k}`]),
  ...['h', 'd', 'DZD'].map((k) => `unit_${k}`), ...['overdueConfirmation', 'callbacks', 'fulfillmentDelays', 'failedDeliveries', 'returnInspection', 'settlements', 'lowStock', 'abandonedCheckouts'].map((k) => `rem_${k}`),
  ...Object.keys(ROLE_TEMPLATES).map((k) => `role_${k}`), 'roleTemplate', 'roleTemplateCustom', 'roleTemplateHint',
  ...['customers', 'finance'].map((k) => `atab_${k}`), 'defNetRevenue', 'defProfit', 'defRemitted',
  ...['DISCOUNT_CODE_INVALID', 'DISCOUNT_CODE_NOT_ELIGIBLE'].map((k) => `discountError_${k}`),
  'actReleaseHold', 'actStockAvailable', 'actUpdateDelivery', 'actFollowUpDelivery', 'actRecordCollection', 'actInspectReturn', 'actReceiveReturn', 'refund',
);
for (const key of dynamic) used.add(key);
let missing = 0;
for (const lang of ['en', 'fr', 'ar']) for (const key of used) if (typeof opsTranslations[lang][key] !== 'string') { missing++; console.log(`missing ${lang}.${key}`); }
const unused = Object.keys(opsTranslations.en).filter((key) => !used.has(key));
console.log(`${used.size} keys used, ${missing} missing, ${unused.length} defined but unused${unused.length ? `: ${unused.join(', ')}` : ''}`);
process.exitCode = missing ? 1 : 0;
