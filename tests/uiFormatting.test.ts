import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCount,
  formatMoney,
  formatMoneyParts,
  formatNumber,
} from '../src/utils/currency';
import { resolveBackToTopVisibility } from '../src/utils/scrollVisibility';

test('formatCount formats integer counts in Western numerals and handles invalid inputs', () => {
  assert.equal(formatCount(0), '0');
  assert.equal(formatCount(1250), '1,250');
  assert.equal(formatCount(19.6), '20');
  assert.equal(formatCount(undefined), '0');
  assert.equal(formatCount(null), '0');
  assert.equal(formatCount(Number.NaN), '0');
});

test('formatNumber respects Western numerals and precision limits', () => {
  assert.equal(formatNumber(12.345), '12.35');
  assert.equal(formatNumber(12.345, 1), '12.3');
  assert.equal(formatNumber(1000, 2), '1,000');
  assert.equal(formatNumber(3.5, 0), '4');
  assert.equal(formatNumber(Number.POSITIVE_INFINITY), '0');
});

test('formatMoneyParts and formatMoney use NBSP and currency symbols consistently', () => {
  const sarParts = formatMoneyParts(1520.5, 'SAR');
  assert.deepEqual(sarParts, { formattedNumber: '1,520.5', symbol: 'ر.س' });
  assert.equal(formatMoney(1520.5, 'SAR'), '1,520.5\u00A0ر.س');

  const yerFormatted = formatMoney(300, 'YER');
  assert.equal(yerFormatted, '300\u00A0ر.ي');

  const usdFormatted = formatMoney(89.991, 'USD');
  assert.equal(usdFormatted, '89.99\u00A0$');
});

test('resolveBackToTopVisibility enforces viewport threshold and scroll direction', () => {
  // Desktop threshold = 360px
  assert.equal(
    resolveBackToTopVisibility({
      scrollY: 360,
      prevScrollY: 420,
      viewportWidth: 1440,
      currentlyVisible: true,
    }),
    false
  );

  // Scrolling down hides button even below fold
  assert.equal(
    resolveBackToTopVisibility({
      scrollY: 600,
      prevScrollY: 500,
      viewportWidth: 1440,
      currentlyVisible: true,
    }),
    false
  );

  // Scrolling upward while past threshold reveals button
  assert.equal(
    resolveBackToTopVisibility({
      scrollY: 540,
      prevScrollY: 600,
      viewportWidth: 1440,
      currentlyVisible: false,
    }),
    true
  );

  // Tiny jitter preserves current visibility
  assert.equal(
    resolveBackToTopVisibility({
      scrollY: 542,
      prevScrollY: 540,
      viewportWidth: 1440,
      currentlyVisible: true,
    }),
    true
  );

  // Mobile threshold = 520px
  assert.equal(
    resolveBackToTopVisibility({
      scrollY: 480,
      prevScrollY: 540,
      viewportWidth: 390,
      currentlyVisible: true,
    }),
    false
  );
  assert.equal(
    resolveBackToTopVisibility({
      scrollY: 620,
      prevScrollY: 700,
      viewportWidth: 390,
      currentlyVisible: false,
    }),
    true
  );
});
