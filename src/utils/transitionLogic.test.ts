import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEclipseMaxRadius,
  resolveSectionTransitionVariant,
} from './transitionLogic';

test('resolveSectionTransitionVariant selects studio_spotlight when entering customizer', () => {
  assert.equal(resolveSectionTransitionVariant('dashboard', 'customizer', false), 'studio_spotlight');
  assert.equal(resolveSectionTransitionVariant('orders', 'customizer', false), 'studio_spotlight');
});

test('resolveSectionTransitionVariant selects silk_sweep for standard tab changes', () => {
  assert.equal(resolveSectionTransitionVariant('dashboard', 'orders', false), 'silk_sweep');
  assert.equal(resolveSectionTransitionVariant('orders', 'clients', false), 'silk_sweep');
  assert.equal(resolveSectionTransitionVariant('yalak', 'inventory', false), 'silk_sweep');
});

test('resolveSectionTransitionVariant returns none for identical tabs, missing tabs, or reduced motion', () => {
  assert.equal(resolveSectionTransitionVariant('dashboard', 'dashboard', false), 'none');
  assert.equal(resolveSectionTransitionVariant(null, 'orders', false), 'none');
  assert.equal(resolveSectionTransitionVariant('dashboard', 'customizer', true), 'none');
  assert.equal(resolveSectionTransitionVariant('dashboard', 'orders', true), 'none');
});

test('computeEclipseMaxRadius covers the farthest corner accurately', () => {
  // Corner (0, 0) to (300, 400) has exact hypotenuse 500
  assert.equal(computeEclipseMaxRadius(0, 0, 300, 400), 500);
  // Center of 600x800 has half-diagonals (300, 400) -> 500
  assert.equal(computeEclipseMaxRadius(300, 400, 600, 800), 500);
  // Clamps out-of-bounds coordinates safely
  assert.equal(computeEclipseMaxRadius(-50, 9999, 300, 400), 500);
});
