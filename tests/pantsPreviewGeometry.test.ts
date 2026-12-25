import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInteriorLiningGeometry,
  buildPantsBodyPath,
  buildPantsPalette,
  buildSideProfileGeometry,
  buildWaistbandPath,
  computeLoupeViewBox,
  computePantsDimensions,
  getFabricPhysicsProfile,
  getHotspotPins,
  getPantsLightingBackdropClass,
  getPantsSpecSummary,
  getRelativeLuminance,
  getZoomViewBox,
  toCm,
} from '../src/utils/pantsPreviewGeometry';
import { normalizePantsDesign } from '../src/data/pantsOptions';

test('pants palette adapts cleanly for jet black, navy, and ivory fabrics across lighting modes', () => {
  const blackNat = buildPantsPalette('#1B1E23', 'natural');
  const blackBright = buildPantsPalette('#1B1E23', 'bright');
  const ivoryNat = buildPantsPalette('#EFECE6', 'natural');
  const ivoryWarm = buildPantsPalette('#EFECE6', 'warm');
  const navyDim = buildPantsPalette('#1B2D48', 'dim');

  assert.equal(blackNat.isDark, true);
  assert.equal(blackNat.isVeryDark, true);
  assert.ok(blackBright.sheenIntensity > blackNat.sheenIntensity);
  assert.notEqual(blackNat.buttonRim, '#231A13', 'Dark fabrics must have bright enough horn button rim');
  assert.ok(blackNat.bounceFill.startsWith('#'));
  assert.ok(blackNat.opticalEdge.startsWith('#'));
  assert.ok(blackNat.silkLining.startsWith('#'));

  assert.equal(ivoryNat.isDark, false);
  assert.equal(ivoryNat.isVeryLight, true);
  assert.ok(getRelativeLuminance(ivoryNat.shadeColor) < getRelativeLuminance(ivoryNat.litBase));
  assert.notEqual(ivoryWarm.litBase, ivoryNat.litBase, 'Warm lighting should tint ivory warmer');

  assert.ok(navyDim.sheenIntensity < blackBright.sheenIntensity);
  assert.ok(getPantsLightingBackdropClass('warm').includes('#FCF3E2'));
  assert.ok(getPantsLightingBackdropClass('dim').includes('#0C171D'));
  assert.notEqual(getPantsLightingBackdropClass('natural'), getPantsLightingBackdropClass('bright'));
});

test('all 5 canonical cuts produce distinct widths and break profiles', () => {
  const base = normalizePantsDesign({});
  const slim = computePantsDimensions({ ...base, cutStyle: 'slim_fit' });
  const regular = computePantsDimensions({ ...base, cutStyle: 'regular_fit' });
  const straight = computePantsDimensions({ ...base, cutStyle: 'straight_fit' });
  const tapered = computePantsDimensions({ ...base, cutStyle: 'tapered_fit' });
  const wide = computePantsDimensions({ ...base, cutStyle: 'wide_fit' });

  assert.ok(slim.hemOuterX < regular.hemOuterX);
  assert.ok(regular.hemOuterX < straight.hemOuterX);
  assert.ok(straight.hemOuterX < wide.hemOuterX);
  assert.ok(tapered.thighOuterX > slim.thighOuterX);
  assert.ok(tapered.hemOuterX < straight.hemOuterX);

  assert.equal(slim.breakType, 'none');
  assert.equal(regular.breakType, 'half');
  assert.equal(wide.breakType, 'full');
  assert.equal(straight.isStraight, true);
});

test('rise, pleat, hem styles, and cm/inch measurements scale dimensions consistently', () => {
  const base = normalizePantsDesign({});
  const high = computePantsDimensions({ ...base, riseStyle: 'high_rise' });
  const mid = computePantsDimensions({ ...base, riseStyle: 'mid_rise' });
  const low = computePantsDimensions({ ...base, riseStyle: 'low_rise' });

  assert.ok(high.waistTopFront < mid.waistTopFront);
  assert.ok(mid.waistTopFront < low.waistTopFront);

  const flat = computePantsDimensions({ ...base, pleatStyle: 'no_pleats' });
  const single = computePantsDimensions({ ...base, pleatStyle: 'single_pleat' });
  const dbl = computePantsDimensions({ ...base, pleatStyle: 'double_pleats' });
  assert.equal(flat.pleatCount, 0);
  assert.equal(single.pleatCount, 1);
  assert.equal(dbl.pleatCount, 2);
  assert.ok(single.hipHalf > flat.hipHalf);

  const cropped = computePantsDimensions({ ...base, hemStyle: 'cropped_hem' });
  const elastic = computePantsDimensions({ ...base, hemStyle: 'elastic_hem' });
  assert.equal(cropped.hemY, 360);
  assert.equal(cropped.breakType, 'none');
  assert.ok(elastic.hemOuterX < mid.hemOuterX);
  assert.ok(elastic.elasticBlouse > 0);

  // cm vs inch equivalence
  const cmVal = toCm(34, 'inch');
  assert.ok(cmVal && Math.abs(cmVal - 86.36) < 0.01);
  const byCm = computePantsDimensions(base, { unit: 'cm', waist: 96, length: 108 });
  const byInch = computePantsDimensions(base, { unit: 'inch', waist: 96 / 2.54, length: 108 / 2.54 });
  assert.ok(Math.abs(byCm.waistHalf - byInch.waistHalf) < 0.01);
  assert.ok(Math.abs(byCm.hemY - byInch.hemY) < 0.01);
});

test('front, back, and side geometry paths and zoom boxes are valid and non-empty', () => {
  const d = normalizePantsDesign({ cutStyle: 'wide_fit', pocketStyle: 'side_cargo', hemStyle: 'turn_up_cuff' });
  const dims = computePantsDimensions(d);
  const frontPath = buildPantsBodyPath(dims, 'front');
  const backPath = buildPantsBodyPath(dims, 'back');
  const waistFront = buildWaistbandPath(dims, 'front');
  const waistBack = buildWaistbandPath(dims, 'back');
  const sideGeo = buildSideProfileGeometry(dims, d);

  assert.ok(frontPath.includes('M ') && frontPath.includes('Z'));
  assert.ok(backPath.includes('M ') && backPath.includes('Z'));
  assert.notEqual(waistFront, waistBack, 'Back waistband must render V-split notch');
  assert.ok(sideGeo.bodyPath.includes('M ') && sideGeo.bodyPath.includes('Z'));
  assert.ok(sideGeo.frontHipX > sideGeo.backSeatX);
  assert.ok(sideGeo.breakFoldDepth > 0);
  assert.ok(sideGeo.cargoRect.width > 30);

  const cargoWaistBox = getZoomViewBox('waist', 'side_cargo', 'front');
  const normalWaistBox = getZoomViewBox('waist', 'slant_side', 'front');
  const sideWaistBox = getZoomViewBox('waist', 'slant_side', 'side');
  assert.ok(cargoWaistBox[3] > normalWaistBox[3]);
  assert.ok(sideWaistBox[2] < normalWaistBox[2]);

  const frontPins = getHotspotPins('front', dims, d, sideGeo);
  const sidePins = getHotspotPins('side', dims, d, sideGeo);
  assert.equal(frontPins.length, 4);
  assert.equal(sidePins.length, 3);

  const summary = getPantsSpecSummary(d, { unit: 'cm', waist: 88 });
  assert.equal(summary.cutEnglish, 'Wide Fit');
  assert.equal(summary.hasAnyMeasurement, true);
  assert.equal(summary.unitLabel, 'سم');
});

test('fabric physics profiles, interior lining cutaway geometry, and optical loupe viewBox behave accurately', () => {
  const wool = getFabricPhysicsProfile('wool_suiting');
  const linen = getFabricPhysicsProfile('linen_summer');
  const gabardine = getFabricPhysicsProfile('gabardine_stretch');

  assert.ok(gabardine.sheenMultiplier > wool.sheenMultiplier);
  assert.ok(wool.sheenMultiplier > linen.sheenMultiplier);
  assert.ok(linen.drapeSoftness > wool.drapeSoftness);
  assert.ok(wool.creaseSharpness > linen.creaseSharpness);

  const d = normalizePantsDesign({ cutStyle: 'regular_fit' });
  const dims = computePantsDimensions(d);
  const sideGeo = buildSideProfileGeometry(dims, d);

  const frontLining = buildInteriorLiningGeometry(dims, 'front', sideGeo);
  const sideLining = buildInteriorLiningGeometry(dims, 'side', sideGeo);

  assert.equal(frontLining.kneeLiningPaths.length, 2);
  assert.equal(frontLining.pinkedEdgePaths.length, 2);
  assert.equal(frontLining.heelGuardPaths.length, 2);
  assert.equal(frontLining.callouts.length, 4);
  assert.ok(frontLining.crotchStayPath.includes('M ') && frontLining.crotchStayPath.includes('Z'));

  assert.equal(sideLining.kneeLiningPaths.length, 1);
  assert.equal(sideLining.pinkedEdgePaths.length, 1);
  assert.equal(sideLining.callouts.length, 3);

  const fitBox = getZoomViewBox('fit', d.pocketStyle, 'front');
  const loupeCenter = computeLoupeViewBox(140, 120, fitBox, 2.65);
  assert.ok(loupeCenter[2] < fitBox[2] / 2);
  assert.equal(loupeCenter[2], loupeCenter[3], 'Optical loupe viewBox must stay square');
  const loupeEdge = computeLoupeViewBox(-999, 999, fitBox, 2.65);
  assert.ok(loupeEdge[0] >= -12 && loupeEdge[1] <= 434);
});
