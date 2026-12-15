// The contextual primary action on an order follows its independent states.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextStep, paymentStatus } from '../src/components/admin/orderMeta.js';

const can = () => true;
const order = (over) => ({ commercialStatus: 'NEW', availableActions: [], availableOperations: [], fulfillment: {}, shipment: {}, dimensions: {}, ...over });

test('hold comes first, then confirmation', () => {
  assert.equal(nextStep(order({ hold: { active: true }, availableOperations: ['release'] }), can).label, 'actReleaseHold');
  assert.equal(nextStep(order({ availableActions: ['CONFIRMED', 'CANCELLED'] }), can).target, 'CONFIRMED');
});

test('stock, shipment, delivery and money steps', () => {
  assert.equal(nextStep(order({ commercialStatus: 'CONFIRMED', fulfillment: { stage: 'AWAITING_STOCK' }, availableOperations: ['fulfillmentStage'] }), can).label, 'actStockAvailable');
  assert.equal(nextStep(order({ commercialStatus: 'READY_TO_SHIP', availableOperations: ['shipment'] }), can).type, 'shipment');
  assert.equal(nextStep(order({ commercialStatus: 'READY_TO_SHIP', shipment: { trackingNumber: 'T' }, availableActions: ['SHIPPED'] }), can).target, 'SHIPPED');
  assert.equal(nextStep(order({ commercialStatus: 'FAILED_DELIVERY', availableOperations: ['delivery'] }), can).label, 'actFollowUpDelivery');
  assert.equal(nextStep(order({ commercialStatus: 'DELIVERED', dimensions: { payment: 'COD_PENDING' }, availableOperations: ['payment'] }), can).type, 'payment');
  assert.equal(nextStep(order({ commercialStatus: 'RETURNED', dimensions: { payment: 'REFUND_PENDING' }, availableOperations: ['payment'] }), can).type, 'refund');
  assert.equal(nextStep(order({ commercialStatus: 'RETURNED', dimensions: { return: 'RECEIVED' }, returnIds: ['x'] }), can).type, 'inspect');
});

test('payment status prefers the server dimension and falls back for older payloads', () => {
  assert.equal(paymentStatus({ dimensions: { payment: 'COD_COLLECTED' } }).key, 'COD_COLLECTED');
  assert.equal(paymentStatus({ commercialStatus: 'DELIVERED', financials: { total: 100 }, payment: {} }).key, 'COD_PENDING');
  assert.equal(paymentStatus({ commercialStatus: 'CANCELLED', financials: { total: 100 }, payment: { paid: 50 } }).key, 'REFUND_PENDING');
});
