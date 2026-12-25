import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_THOBE_DESIGN,
  generateTorsoPath,
  getPlacketVerticalSpan,
  getSleeveCurveParams,
  getThobeLandmarks,
  normalizeThobeDesign,
} from './thobeGeometry.ts';

describe('thobeGeometry — classic Saudi thobe proportions & symmetry', () => {
  const adultSleeves = ['classic_straight', 'loose_wide', 'slim_tapered'];
  const adultCuts = ['saudi_classic', 'slim_fit', 'kuwaiti_loose'];
  const kidCuts = ['kids_classic', 'kids_kuwaiti', 'kids_festive'];

  it('maintains classic proportions with smooth sloped shoulders and strict symmetry around x=200', () => {
    for (const sleeve of adultSleeves) {
      for (const cut of adultCuts) {
        const lm = getThobeLandmarks(false, sleeve, cut);
        assert.equal(lm.shoulderLeft.x, 123);
        assert.equal(lm.shoulderLeft.y, 62);
        assert.equal(lm.shoulderLeft.x + lm.shoulderRight.x, 400);
        assert.equal(lm.shoulderLeft.y, lm.shoulderRight.y);
        assert.equal(lm.neckLeft.x + lm.neckRight.x, 400);
        assert.equal(lm.armpitLeft.x + lm.armpitRight.x, 400);
        assert.equal(lm.wristLeft.x1 + lm.wristRight.x2, 400);
        assert.equal(lm.wristLeft.x2 + lm.wristRight.x1, 400);
        assert.equal(lm.hemBottom.leftX + lm.hemBottom.rightX, 400);
        assert.ok(lm.wristLeft.x2 > lm.wristLeft.x1, 'left wrist width must be positive');
        assert.ok(lm.wristLeft.y1 >= 282 && lm.wristLeft.y1 <= 292, 'adult sleeves must reach natural hip level');
        if (sleeve === 'classic_straight') {
          assert.ok(lm.wristLeft.width >= 39 && lm.wristLeft.width <= 45, 'classic adult sleeve must have full proportional cuff width');
        }
      }
    }
  });

  it('keeps shoulder-to-deltoid-to-sleeve curve parameters strictly monotonic with subtle natural curvature', () => {
    for (const isKid of [false, true]) {
      for (const sleeve of adultSleeves) {
        const lm = getThobeLandmarks(isKid, sleeve, isKid ? 'kids_classic' : 'saudi_classic');
        const sc = getSleeveCurveParams(isKid, sleeve);
        assert.ok(lm.neckLeft.x > lm.shoulderLeft.x);
        assert.ok(lm.shoulderLeft.x > sc.capCp1X && sc.capCp1X > sc.capCp2X && sc.capCp2X > sc.capEndX);
        assert.ok(sc.capEndX > sc.sleeveCp1X && sc.sleeveCp1X > sc.sleeveCp2X && sc.sleeveCp2X > lm.wristLeft.x1);
        assert.ok(lm.shoulderLeft.y < sc.capCp1Y && sc.capCp1Y < sc.capCp2Y && sc.capCp2Y < sc.capEndY);
        // Verify subtle tailored outward fullness at mid-sleeve (t = 0.5): neither ruler-straight nor banana-bowed
        const chordMidX = (sc.capEndX + lm.wristLeft.x1) / 2;
        const bezierMidX =
          0.125 * sc.capEndX + 0.375 * sc.sleeveCp1X + 0.375 * sc.sleeveCp2X + 0.125 * lm.wristLeft.x1;
        const bow = chordMidX - bezierMidX;
        assert.ok(
          bow >= 1.5 && bow <= 3.5,
          `sleeve (${isKid ? 'kid' : 'adult'} ${sleeve}) bow=${bow.toFixed(2)} must be naturally draped (1.5..3.5px)`
        );
      }
    }
  });

  it('keeps kids landmarks strictly symmetrical around x=200', () => {
    for (const sleeve of adultSleeves) {
      for (const cut of kidCuts) {
        const lm = getThobeLandmarks(true, sleeve, cut);
        assert.equal(lm.shoulderLeft.x, 130);
        assert.equal(lm.shoulderLeft.y, 69);
        assert.equal(lm.shoulderLeft.x + lm.shoulderRight.x, 400);
        assert.equal(lm.neckLeft.x + lm.neckRight.x, 400);
        assert.equal(lm.wristLeft.x1 + lm.wristRight.x2, 400);
        assert.equal(lm.wristLeft.x2 + lm.wristRight.x1, 400);
        assert.equal(lm.hemBottom.leftX + lm.hemBottom.rightX, 400);
      }
    }
  });

  it('generates clean closed SVG paths without NaN or undefined across all cuts', () => {
    for (const isKid of [false, true]) {
      const cuts = isKid ? kidCuts : adultCuts;
      for (const sleeve of adultSleeves) {
        for (const cut of cuts) {
          const path = generateTorsoPath(cut, isKid, sleeve);
          assert.ok(path.startsWith('M '));
          assert.ok(path.endsWith(' Z'));
          assert.equal(path.includes('NaN'), false);
          assert.equal(path.includes('undefined'), false);
        }
      }
    }
  });

  it('computes valid placket vertical spans and normalizes default design cleanly', () => {
    const spanAdult = getPlacketVerticalSpan('collar_classic', false);
    assert.ok(spanAdult.endY > spanAdult.startY);
    assert.equal(spanAdult.buttonYPositions.length, spanAdult.buttonCount);

    const normalized = normalizeThobeDesign(DEFAULT_THOBE_DESIGN);
    assert.equal(normalized.ageCategory, 'adult');
    assert.ok(normalized.thobeColor?.startsWith('#'));
  });

  it('places the chest pocket on the standard Saudi side (wearer left / screen right) cleanly clear of placket and armhole', () => {
    for (const isKid of [false, true]) {
      const lm = getThobeLandmarks(isKid, 'classic_straight', isKid ? 'kids_classic' : 'saudi_classic');
      assert.ok(lm.pocketBounds.x >= 216, 'pocket must sit clear of center placket on screen right');
      assert.ok(
        lm.pocketBounds.x + lm.pocketBounds.width <= lm.armpitRight.x - 4,
        'pocket must sit cleanly inside the torso without touching the right armhole'
      );
      assert.equal(lm.pocketBounds.centerX, lm.pocketBounds.x + lm.pocketBounds.width / 2);
    }
  });
});
