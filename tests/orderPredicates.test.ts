import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isYalakOrder,
  isShirtOrder,
  isPantsOrder,
  isSuitOrder,
  isNecktieFabric,
  findMatchingClient,
  normalizePhoneDigits,
} from '../src/utils/orderPredicates.ts';

describe('Order Predicates & Client Matcher', () => {
  it('classifies yalak, shirt, pants, and suit orders accurately without collisions', () => {
    assert.equal(isYalakOrder(null), false);
    assert.equal(isYalakOrder({ type: 'yalak' }), true);
    assert.equal(isYalakOrder({ garmentType: 'يلق تراثي' }), true);
    assert.equal(isYalakOrder({ type: 'thobe' }), false);

    assert.equal(isShirtOrder({ type: 'shirt' }), true);
    assert.equal(isShirtOrder({ category: 'shirt' }), true);
    assert.equal(isShirtOrder({ type: 'thobe' }), false);

    assert.equal(isPantsOrder({ type: 'pants' }), true);
    assert.equal(isPantsOrder({ type: 'suit', pantsDetails: {} as never }), false);
    assert.equal(isPantsOrder({ category: 'suit', type: 'pants' }), false);

    assert.equal(isSuitOrder({ type: 'suit' }), true);
    assert.equal(isSuitOrder({ suitDetails: {} as never }), true);
    assert.equal(isSuitOrder({ type: 'pants' }), false);
  });

  it('detects necktie fabrics by exact or prefixed category', () => {
    assert.equal(isNecktieFabric({ category: 'necktie' }), true);
    assert.equal(isNecktieFabric({ category: 'NECKTIE:silk' }), true);
    assert.equal(isNecktieFabric({ category: 'thobe' }), false);
    assert.equal(isNecktieFabric(undefined), false);
  });

  it('normalizes Arabic-Indic digits and matches clients inside workshop scope', () => {
    assert.equal(normalizePhoneDigits('٠٥٥-١٢٣-٤٥٦٧'), '0551234567');
    const clients = [
      { id: 'c1', workshopId: 'shop-1', name: 'Ahmed', phone: '+966551234567' },
      { id: 'c2', workshopId: 'shop-2', name: 'Other', phone: '0551234567' },
    ] as never[];

    assert.equal(findMatchingClient(clients, 'shop-1', 'c1')?.id, 'c1');
    assert.equal(findMatchingClient(clients, 'shop-1', undefined, '٠٥٥١٢٣٤٥٦٧')?.id, 'c1');
    assert.equal(findMatchingClient(clients, 'shop-1', 'c2'), undefined);
    assert.equal(findMatchingClient(clients, 'shop-2', undefined, '0551234567')?.id, 'c2');
  });
});
