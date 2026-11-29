'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');
const reports = require('../lib/reports');

function orderFromBilling(items, coupon) {
  const totals = pricing.computeTotals(items, coupon || '');
  return {
    id: 7,
    date: '2026-11-29',
    customer: 'In-memory customer',
    status: 'completed',
    coupon: coupon || '',
    items: items,
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    total: totals.total
  };
}

test('invoice matches billed HSN tax and total', function () {
  const items = [{ id: 1, sku: 'RICE-1', name: 'Rice', hsn: '1006', price: 1000, qty: 1 }];
  const billed = pricing.computeTotals(items, '');
  const invoiced = invoice.computeInvoiceFigures(orderFromBilling(items, ''));

  assert.equal(billed.tax, 50);
  assert.equal(billed.total, 1050);
  assert.equal(invoiced.rows[0].gstPercent, 5);
  assert.equal(invoiced.tax, billed.tax);
  assert.equal(invoiced.total, billed.total);
});

test('invoice matches billed coupon discount, tax, and total', function () {
  const items = [{ id: 2, sku: 'RICE-1', name: 'Rice', hsn: '1006', price: 500, qty: 1 }];
  const billedOrder = orderFromBilling(items, 'WELCOME');
  const invoiced = invoice.computeInvoiceFigures(billedOrder);

  assert.deepEqual(
    { subtotal: billedOrder.subtotal, discount: billedOrder.discount, tax: billedOrder.tax, total: billedOrder.total },
    { subtotal: 500, discount: 25, tax: 23.75, total: 498.75 }
  );
  assert.equal(invoiced.discount, billedOrder.discount);
  assert.equal(invoiced.tax, billedOrder.tax);
  assert.equal(invoiced.total, billedOrder.total);
});

test('reconciliation reports matching billed and invoice values and excludes cancelled orders', function () {
  const items = [{ id: 3, sku: 'RICE-1', name: 'Rice', hsn: '1006', price: 1000, qty: 1 }];
  const billedOrder = orderFromBilling(items, '');
  const db = { orders: [billedOrder, { ...billedOrder, id: 8, status: 'cancelled' }] };
  const result = reports.getGstReconciliation(db);

  assert.equal(result.totalChecked, 1);
  assert.equal(result.mismatchCount, 0);
  assert.equal(result.rows[0].orderId, 7);
  assert.equal(result.rows[0].ledgerTax, 50);
  assert.equal(result.rows[0].invoiceTax, 50);
  assert.equal(result.rows[0].delta, 0);
  assert.equal(result.totalDelta, 0);
});
