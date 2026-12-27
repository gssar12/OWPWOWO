import test from 'node:test';
import assert from 'node:assert/strict';
import { computeFloatingMenuPosition } from '../src/utils/floatingMenuPosition';
import { buildThermalLabelPreviewSpec, extractThermalMeasurementsSummary } from '../src/utils/thermalLabelPreview';
import type { Order } from '../src/types';

test('computeFloatingMenuPosition places below anchor when sufficient space exists', () => {
  const pos = computeFloatingMenuPosition({
    anchorRect: { top: 80, bottom: 124, left: 40, right: 160, width: 120, height: 44 },
    menuWidth: 256,
    menuHeight: 320,
    viewportWidth: 1440,
    viewportHeight: 900,
    align: 'left',
  });
  assert.equal(pos.placement, 'bottom');
  assert.equal(pos.top, 132);
  assert.equal(pos.left, 40);
  assert.equal(pos.maxHeight, 320);
});

test('computeFloatingMenuPosition flips upward and clamps horizontally near edges', () => {
  const pos = computeFloatingMenuPosition({
    anchorRect: { top: 760, bottom: 804, left: 4, right: 104, width: 100, height: 44 },
    menuWidth: 256,
    menuHeight: 320,
    viewportWidth: 390,
    viewportHeight: 844,
    margin: 12,
    gap: 8,
    align: 'left',
  });
  assert.equal(pos.placement, 'top');
  assert.equal(pos.left, 12);
  assert.ok(pos.top >= 12);
  assert.ok(pos.top < 760);
});

test('buildThermalLabelPreviewSpec scales aspect ratios and hides/shows fields by preset', () => {
  const sampleOrder: Order = {
    id: 'ord-1',
    clientId: 'cli-1',
    clientName: 'خالد الدوسري',
    clientPhone: '0501234567',
    orderNumber: 'ORD-105',
    garmentType: 'ثوب سعودي',
    fabricDetails: 'سميراميس ياباني أبيض',
    fabricMeters: 3.5,
    fabricLocation: 'A-2',
    category: 'thobe',
    isUrgent: false,
    totalPrice: 450,
    deposit: 200,
    remainingPrice: 250,
    receivedDate: '2026-12-20',
    deliveryDate: '2026-12-28',
    status: 'sewing',
    measurements: {
      unit: 'inch',
      category: 'thobe',
      thobeFrontLength: 58,
      shoulder: 18.5,
      sleeveLength: 24,
      chest: 22,
      neck: 15.5,
    },
  };

  const compact = buildThermalLabelPreviewSpec(sampleOrder, '50x30');
  assert.equal(compact.widthMm, 50);
  assert.equal(compact.heightMm, 30);
  assert.equal(compact.showDeliveryDate, false);
  assert.equal(compact.showMeasurements, false);
  assert.equal(compact.showCode128Bars, false);

  const medium = buildThermalLabelPreviewSpec(sampleOrder, '58x40');
  assert.equal(medium.showDeliveryDate, true);
  assert.equal(medium.showStatus, true);
  assert.equal(medium.showMeasurements, false);
  assert.equal(medium.showCode128Bars, true);

  const wide = buildThermalLabelPreviewSpec(sampleOrder, '80x50');
  assert.equal(wide.showMeasurements, true);
  assert.equal(wide.showFabricDetails, true);
  assert.match(wide.measurementsLine, /ط:58/);
  assert.match(wide.measurementsLine, /ك:18\.5/);
  assert.match(wide.fabricSummaryText, /رف A-2/);
});

test('extractThermalMeasurementsSummary falls back safely when optional fields are missing', () => {
  const minimalOrder = {
    id: 'ord-2',
    shopId: 'shop-1',
    clientId: 'cli-2',
    clientName: 'سعد',
    orderNumber: '109',
    garmentType: 'ثوب',
    fabricDetails: '',
    price: 300,
    deposit: 100,
    receivedDate: '2026-12-20',
    deliveryDate: '2026-12-25',
    status: 'received',
    measurements: { length: 56 },
  } as unknown as Order;
  assert.equal(extractThermalMeasurementsSummary(minimalOrder), 'ط:56');
});
