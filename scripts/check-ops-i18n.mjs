// Verifies every ops.* key used by the redesigned admin exists in en/fr/ar.
import fs from 'node:fs';
import path from 'node:path';
import { opsTranslations } from '../src/lib/i18n_ops.js';
import { STATUSES, VIEWS, ACTION_KEY, OUTCOME_KEY } from '../src/components/admin/orderMeta.js';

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
for (const key of dynamic) used.add(key);
let missing = 0;
for (const lang of ['en', 'fr', 'ar']) for (const key of used) if (typeof opsTranslations[lang][key] !== 'string') { missing++; console.log(`missing ${lang}.${key}`); }
const unused = Object.keys(opsTranslations.en).filter((key) => !used.has(key));
console.log(`${used.size} keys used, ${missing} missing, ${unused.length} defined but unused${unused.length ? `: ${unused.join(', ')}` : ''}`);
process.exitCode = missing ? 1 : 0;
