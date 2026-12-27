import test from 'node:test';
import assert from 'node:assert/strict';
import { formatMoney, formatMoneyParts } from '../src/utils/currency';

test('formatMoneyParts separates formatted Western numerals and currency unit cleanly', () => {
  const sar = formatMoneyParts(1250, 'SAR');
  assert.equal(sar.formattedNumber, '1,250');
  assert.equal(sar.symbol, 'ر.س');

  const yer = formatMoneyParts(520.5, 'YER');
  assert.equal(yer.formattedNumber, '520.5');
  assert.equal(yer.symbol, 'ر.ي');

  const customSym = formatMoneyParts(800, 'ر.س');
  assert.equal(customSym.formattedNumber, '800');
  assert.equal(customSym.symbol, 'ر.س');
});

test('formatMoney uses non-breaking space between number and currency symbol', () => {
  const res = formatMoney(300, 'YER');
  assert.equal(res, '300\u00A0ر.ي');
  assert.ok(!res.includes('300ر.ي'), 'currency symbol must never stick directly to digits');
});
