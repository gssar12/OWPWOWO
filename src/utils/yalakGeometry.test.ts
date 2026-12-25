import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyYalakOptionChange,
  computeFabricShadeTokens,
  computeYalakProportions,
  DEFAULT_YALAK_DESIGN,
  evaluateThobeShoulderY,
  generateTailoredUnderThobePath,
  generateYalakPaths,
  normalizeYalakDesign,
} from './yalakGeometry';
import { getSleeveCurveParams, getThobeLandmarks } from './thobeGeometry';
import { YALAK_STYLE_PRESETS } from '../data/yalakModels';

function assertCleanPath(d: string | null, label: string) {
  assert.ok(typeof d === 'string' && d.length > 0, `${label} should be a non-empty string`);
  assert.ok(!/NaN|undefined|Infinity/i.test(d), `${label} must not contain invalid tokens: ${d.slice(0, 120)}`);
}

describe('yalakGeometry', () => {
  it('maintains horizontal symmetry around x=200 across proportions', () => {
    const cases = [
      undefined,
      { length: 62, chest: 50, waist: 48, shoulder: 39, neckOpening: 16, armhole: 21, unit: 'cm' as const },
      { length: 76, chest: 64, waist: 62, shoulder: 50, neckOpening: 21, armhole: 28, unit: 'cm' as const },
      { length: 27, chest: 22, waist: 21, shoulder: 17.5, neckOpening: 7.2, armhole: 9.5, unit: 'inch' as const },
    ];

    for (const m of cases) {
      const p = computeYalakProportions(m, 'v_neck_classic', 5);
      assert.equal(p.neckLeftX + p.neckRightX, 400);
      assert.equal(p.shoulderLeftX + p.shoulderRightX, 400);
      assert.equal(p.armholeInwardLeftX + p.armholeInwardRightX, 400);
      assert.equal(p.armpitLeftX + p.armpitRightX, 400);
      assert.equal(p.waistLeftX + p.waistRightX, 400);
      assert.equal(p.hemLeftX + p.hemRightX, 400);
    }
  });

  it('evaluates canonical adult Thobe shoulder curve monotonically downward', () => {
    assert.equal(evaluateThobeShoulderY(165), 45.5);
    assert.equal(evaluateThobeShoulderY(123), 62.0);
    assert.equal(evaluateThobeShoulderY(170), 45.5);
    assert.equal(evaluateThobeShoulderY(115), 62.0);

    let prevY = evaluateThobeShoulderY(165);
    for (let x = 162; x >= 123; x -= 3) {
      const y = evaluateThobeShoulderY(x);
      assert.ok(y >= prevY, `Expected shoulder Y to descend from x=${x + 3} (${prevY}) to x=${x} (${y})`);
      prevY = y;
    }

    const midY = evaluateThobeShoulderY(135);
    assert.ok(midY > 55 && midY < 57.5, `Expected Thobe shoulder at x=135 near 56.1, got ${midY}`);
  });

  it('eliminates shoulder upward protrusion across all shoulder widths and sleeve styles', () => {
    const shoulders = [36, 40, 44, 48, 54];
    const sleeves = ['classic_straight', 'loose_wide', 'slim_tapered'];

    for (const sleeveStyle of sleeves) {
      const lm = getThobeLandmarks(false, sleeveStyle, 'saudi_classic');
      const sp = getSleeveCurveParams(false, sleeveStyle);

      for (const shoulder of shoulders) {
        const p = computeYalakProportions({ shoulder, unit: 'cm' }, 'v_neck_classic', 5);
        assert.ok(
          p.neckTopY < p.shoulderY,
          `Yalak shoulder (${p.shoulderY}) must sit below neckTopY (${p.neckTopY})`
        );
        assert.ok(
          p.shoulderY < lm.shoulderLeft.y,
          `Yalak shoulder (${p.shoulderY}) must slope above/into Thobe shoulder (${lm.shoulderLeft.y}) without sinking below it`
        );

        const d = generateTailoredUnderThobePath(lm, p, sleeveStyle);
        assertCleanPath(d, `underThobe(${sleeveStyle}, sh=${shoulder})`);
        assert.ok(d.trim().endsWith('Z'), 'underThobe path must be closed');

        // Confirm upgraded canonical sleeve curve coordinates are used (no legacy puffy capEndX=121)
        assert.ok(
          d.includes(`${sp.capEndX} ${sp.capEndY}`),
          `Expected canonical capEnd (${sp.capEndX} ${sp.capEndY}) in ${sleeveStyle} underThobe path`
        );
        assert.ok(
          d.includes(`${sp.sleeveCp1X} ${sp.sleeveCp1Y}`),
          `Expected canonical sleeveCp1 (${sp.sleeveCp1X} ${sp.sleeveCp1Y}) in ${sleeveStyle} underThobe path`
        );

        // Parse numeric coordinates of the left shoulder transition and verify no upward jump to lm.shoulderLeft
        const shoulderAnchor = `${lm.shoulderLeft.x} ${lm.shoulderLeft.y}`;
        const idx = d.indexOf(shoulderAnchor);
        assert.ok(idx > 0, `Expected thobe shoulder landmark ${shoulderAnchor} in path`);
        const before = d.slice(0, idx).trim();
        const nums = before.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
        const prevY = nums[nums.length - 1];
        assert.ok(
          prevY <= lm.shoulderLeft.y + 0.01,
          `Under-thobe shoulder control Y (${prevY}) before ${shoulderAnchor} must not dip below shoulder (would bulge upward)`
        );
      }
    }
  });

  it('generates clean valid SVG paths across all collar and opening combinations', () => {
    const collars = ['v_neck_classic', 'mandarin_stand', 'round_open'] as const;
    const openings = ['standard_buttons', 'hidden_placket', 'straight_cutaway', 'open_drape'] as const;

    for (const collar of collars) {
      for (const opening of openings) {
        const p = computeYalakProportions(undefined, collar, 5);
        const paths = generateYalakPaths(p, collar, opening);

        assertCleanPath(paths.vestSilhouettePath, `vest(${collar},${opening})`);
        assert.ok(paths.vestSilhouettePath.trim().endsWith('Z'));
        assertCleanPath(paths.neckOpeningPath, `neck(${collar},${opening})`);
        assertCleanPath(paths.frontTrimPath, `trim(${collar},${opening})`);
        assertCleanPath(paths.innerTopstitchPath, `topstitch(${collar},${opening})`);
        assertCleanPath(paths.leftArmholeTrimPath, `armL(${collar},${opening})`);
        assertCleanPath(paths.rightArmholeTrimPath, `armR(${collar},${opening})`);
        assertCleanPath(paths.hemUnderShadowPath, `hemShadow(${collar},${opening})`);

        if (collar === 'mandarin_stand') {
          assertCleanPath(paths.mandarinCollarPath, 'mandarinCollarPath');
        }
        if (opening === 'hidden_placket') {
          assertCleanPath(paths.concealedPlacketPath, 'concealedPlacketPath');
        }
        if (opening === 'open_drape') {
          assertCleanPath(paths.openDrapeBackPanelPath, 'openDrapeBackPanelPath');
        }
      }
    }
  });

  it('produces refined, non-chalky edge strokes for dark fabrics', () => {
    const black = computeFabricShadeTokens('#18181b', 'natural');
    assert.equal(black.isDark, true);
    const strokeR = parseInt(black.mainStroke.slice(1, 3), 16);
    assert.ok(strokeR <= 58, `Expected restrained dark-fabric mainStroke red channel <= 58, got ${black.mainStroke} (${strokeR})`);

    const white = computeFabricShadeTokens('#FFFFFF', 'natural');
    assert.equal(white.isWhite, true);
    assert.equal(white.isDark, false);
  });

  it('normalizes every curated Yalaq style preset cleanly into valid SVG geometry', () => {
    assert.ok(YALAK_STYLE_PRESETS.length >= 4);
    for (const preset of YALAK_STYLE_PRESETS) {
      const updated = applyYalakOptionChange(DEFAULT_YALAK_DESIGN, preset.patch);
      const normalized = normalizeYalakDesign(updated);
      assert.equal(normalized.fabricType, preset.patch.fabricType);
      assert.equal(normalized.collarStyle, preset.patch.collarStyle);
      assert.equal(normalized.frontOpeningStyle, preset.patch.frontOpeningStyle);
      assert.equal(normalized.edgeTrimStyle, preset.patch.edgeTrimStyle);
      assert.equal(normalized.pocketStyle, preset.patch.pocketStyle);

      if (preset.patch.isReversible) {
        assert.equal(normalized.isReversible, true);
        assert.ok(normalized.faceTwoColor && normalized.faceTwoColor.startsWith('#'));
      }

      const props = computeYalakProportions(undefined, normalized.collarStyle, normalized.buttonCount);
      const paths = generateYalakPaths(props, normalized.collarStyle, normalized.frontOpeningStyle);
      assertCleanPath(paths.vestSilhouettePath, `preset(${preset.id}).vest`);
      assertCleanPath(paths.frontTrimPath, `preset(${preset.id}).trim`);
    }
  });
});
