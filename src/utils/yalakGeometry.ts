import {
  ThobeLightingMode,
  YalakButtonType,
  YalakCollarStyle,
  YalakDesignDetails,
  YalakEdgeTrimStyle,
  YalakFabricType,
  YalakFrontOpeningStyle,
  YalakMeasurements,
  YalakPocketStyle,
} from '../types';
import {
  BASE_YALAK_MODELS,
  YALAK_BUTTON_TYPES,
  YALAK_COLLAR_STYLES,
  YALAK_EDGE_TRIM_STYLES,
  YALAK_FABRIC_TYPES,
  YALAK_FRONT_OPENING_STYLES,
  YALAK_POCKET_STYLES,
} from '../data/yalakModels';
import { GarmentLandmarks, getSleeveCurveParams } from './thobeGeometry';

export const DEFAULT_YALAK_DESIGN: YalakDesignDetails = {
  modelId: 'classic_single',
  modelName: BASE_YALAK_MODELS[0].name,
  isReversible: false,
  faceOneColor: '#18181b',
  faceOneColorName: 'أسود فحمي',
  faceTwoColor: '#c8b294',
  faceTwoColorName: 'بيج رملي',
  fabricType: 'wool_joookh',
  fabricTypeName: YALAK_FABRIC_TYPES[0].name,
  collarStyle: 'v_neck_classic',
  collarName: YALAK_COLLAR_STYLES[0].name,
  frontOpeningStyle: 'standard_buttons',
  frontOpeningName: YALAK_FRONT_OPENING_STYLES[0].name,
  buttonType: 'fabric_covered',
  buttonTypeName: YALAK_BUTTON_TYPES[0].name,
  buttonCount: 5,
  edgeTrimStyle: 'self_piping',
  edgeTrimName: YALAK_EDGE_TRIM_STYLES[0].name,
  edgeTrimColor: '#c8a96e',
  pocketStyle: 'welt_slit',
  pocketName: YALAK_POCKET_STYLES[0].name,
  lighting: 'natural',
  additionalNotes: '',
};

export function normalizeYalakDesign(
  raw?: Partial<YalakDesignDetails> | null
): YalakDesignDetails {
  const safe = raw || {};
  const modelId = safe.modelId || DEFAULT_YALAK_DESIGN.modelId;
  const knownModel = BASE_YALAK_MODELS.find((m) => m.id === modelId);
  const isReversible =
    safe.isReversible !== undefined
      ? Boolean(safe.isReversible)
      : Boolean(knownModel?.isReversible);

  const fabricType = (safe.fabricType || DEFAULT_YALAK_DESIGN.fabricType) as YalakFabricType;
  const fabricItem = YALAK_FABRIC_TYPES.find((f) => f.id === fabricType);

  const collarStyle = (safe.collarStyle || DEFAULT_YALAK_DESIGN.collarStyle) as YalakCollarStyle;
  const collarItem = YALAK_COLLAR_STYLES.find((c) => c.id === collarStyle);

  const frontOpeningStyle = (safe.frontOpeningStyle ||
    DEFAULT_YALAK_DESIGN.frontOpeningStyle) as YalakFrontOpeningStyle;
  const frontOpeningItem = YALAK_FRONT_OPENING_STYLES.find((o) => o.id === frontOpeningStyle);

  const buttonType = (safe.buttonType || DEFAULT_YALAK_DESIGN.buttonType) as YalakButtonType;
  const buttonItem = YALAK_BUTTON_TYPES.find((b) => b.id === buttonType);

  const edgeTrimStyle = (safe.edgeTrimStyle ||
    DEFAULT_YALAK_DESIGN.edgeTrimStyle) as YalakEdgeTrimStyle;
  const trimItem = YALAK_EDGE_TRIM_STYLES.find((t) => t.id === edgeTrimStyle);

  const pocketStyle = (safe.pocketStyle || DEFAULT_YALAK_DESIGN.pocketStyle) as YalakPocketStyle;
  const pocketItem = YALAK_POCKET_STYLES.find((p) => p.id === pocketStyle);

  const buttonCountRaw = Number(safe.buttonCount);
  const buttonCount =
    Number.isFinite(buttonCountRaw) && buttonCountRaw >= 3 && buttonCountRaw <= 7
      ? Math.round(buttonCountRaw)
      : DEFAULT_YALAK_DESIGN.buttonCount!;

  return {
    ...DEFAULT_YALAK_DESIGN,
    ...safe,
    modelId,
    modelName: safe.modelName || knownModel?.name || DEFAULT_YALAK_DESIGN.modelName,
    isReversible,
    faceOneColor: safe.faceOneColor || DEFAULT_YALAK_DESIGN.faceOneColor,
    faceOneColorName: safe.faceOneColorName || DEFAULT_YALAK_DESIGN.faceOneColorName,
    faceTwoColor: safe.faceTwoColor || DEFAULT_YALAK_DESIGN.faceTwoColor,
    faceTwoColorName: safe.faceTwoColorName || DEFAULT_YALAK_DESIGN.faceTwoColorName,
    fabricType,
    fabricTypeName: safe.fabricTypeName || fabricItem?.name || DEFAULT_YALAK_DESIGN.fabricTypeName,
    collarStyle,
    collarName: safe.collarName || collarItem?.name || DEFAULT_YALAK_DESIGN.collarName,
    frontOpeningStyle: frontOpeningItem?.id || DEFAULT_YALAK_DESIGN.frontOpeningStyle,
    frontOpeningName:
      safe.frontOpeningName || frontOpeningItem?.name || DEFAULT_YALAK_DESIGN.frontOpeningName,
    buttonType,
    buttonTypeName: safe.buttonTypeName || buttonItem?.name || DEFAULT_YALAK_DESIGN.buttonTypeName,
    buttonCount,
    edgeTrimStyle,
    edgeTrimName: safe.edgeTrimName || trimItem?.name || DEFAULT_YALAK_DESIGN.edgeTrimName,
    edgeTrimColor: safe.edgeTrimColor || DEFAULT_YALAK_DESIGN.edgeTrimColor,
    pocketStyle,
    pocketName: safe.pocketName || pocketItem?.name || DEFAULT_YALAK_DESIGN.pocketName,
    lighting: safe.lighting || DEFAULT_YALAK_DESIGN.lighting,
  };
}

export function applyYalakOptionChange(
  current: YalakDesignDetails,
  patch: Partial<YalakDesignDetails>
): YalakDesignDetails {
  const merged: YalakDesignDetails = { ...current, ...patch };

  if (patch.fabricType) {
    const item = YALAK_FABRIC_TYPES.find((f) => f.id === patch.fabricType);
    if (item && !patch.fabricTypeName) merged.fabricTypeName = item.name;
  }
  if (patch.collarStyle) {
    const item = YALAK_COLLAR_STYLES.find((c) => c.id === patch.collarStyle);
    if (item && !patch.collarName) merged.collarName = item.name;
  }
  if (patch.frontOpeningStyle) {
    const item = YALAK_FRONT_OPENING_STYLES.find((o) => o.id === patch.frontOpeningStyle);
    if (item && !patch.frontOpeningName) merged.frontOpeningName = item.name;
  }
  if (patch.buttonType) {
    const item = YALAK_BUTTON_TYPES.find((b) => b.id === patch.buttonType);
    if (item && !patch.buttonTypeName) merged.buttonTypeName = item.name;
  }
  if (patch.edgeTrimStyle) {
    const item = YALAK_EDGE_TRIM_STYLES.find((e) => e.id === patch.edgeTrimStyle);
    if (item && !patch.edgeTrimName) merged.edgeTrimName = item.name;
  }
  if (patch.pocketStyle) {
    const item = YALAK_POCKET_STYLES.find((p) => p.id === patch.pocketStyle);
    if (item && !patch.pocketName) merged.pocketName = item.name;
  }

  return normalizeYalakDesign(merged);
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function toCm(val: number | undefined, unit: 'cm' | 'inch'): number | undefined {
  if (val === undefined || !Number.isFinite(val) || val <= 0) return undefined;
  return unit === 'inch' ? val * 2.54 : val;
}

export interface YalakProportions {
  /** Neck edge near collar stand on left/right */
  neckLeftX: number;
  neckRightX: number;
  neckTopY: number;
  backNeckY: number;
  /** Shoulder outer point (ergonomic tailored curve hugging Thobe shoulder) */
  shoulderLeftX: number;
  shoulderRightX: number;
  shoulderY: number;
  /** Armhole inward curve & base */
  armholeInwardLeftX: number;
  armholeInwardRightX: number;
  armpitLeftX: number;
  armpitRightX: number;
  armpitY: number;
  /** Waist contour */
  waistLeftX: number;
  waistRightX: number;
  waistY: number;
  /** Bottom hem */
  hemLeftX: number;
  hemRightX: number;
  hemSideY: number;
  hemPeakY: number;
  hemNotchY: number;
  /** Front opening & placket */
  closureStartY: number;
  closureEndY: number;
  placketHalfWidth: number;
  buttonPositionsY: number[];
  /** Effective measurements in cm for display */
  resolvedCm: {
    length: number;
    chest: number;
    waist: number;
    shoulder: number;
    neckOpening: number;
    armhole: number;
    frontClosureLength: number;
  };
}

/**
 * Computes anatomically proportioned Yalak (Sudairi) geometry aligned 1:1
 * on the 400x560 atelier SVG coordinate space so it drapes smoothly over the Thobe.
 */
export function computeYalakProportions(
  measurements?: Partial<YalakMeasurements> | null,
  collarStyle: YalakCollarStyle | string = 'v_neck_classic',
  buttonCount: number = 5
): YalakProportions {
  const unit = measurements?.unit === 'inch' ? 'inch' : 'cm';

  const rawLength = toCm(measurements?.length, unit) ?? 68;
  const rawChest = toCm(measurements?.chest, unit) ?? 56;
  const rawWaist = toCm(measurements?.waist, unit) ?? 54;
  const rawShoulder = toCm(measurements?.shoulder, unit) ?? 44;
  const rawNeck = toCm(measurements?.neckOpening, unit) ?? 18;
  const rawArmhole = toCm(measurements?.armhole, unit) ?? 24;
  const rawFrontClosure = toCm(measurements?.frontClosureLength, unit) ?? 48;

  // Bounded proportional deltas relative to adult baseline (prevents distortion)
  const dLength = clamp((rawLength - 68) * 1.15, -15, 22);
  const dChest = clamp((rawChest - 56) * 0.85, -9, 13);
  const dWaist = clamp((rawWaist - 54) * 0.8, -9, 13);
  const dShoulder = clamp((rawShoulder - 44) * 0.65, -5, 7);
  const dNeck = clamp((rawNeck - 18) * 1.0, -4.5, 6.5);
  const dArmhole = clamp((rawArmhole - 24) * 1.25, -7, 10);
  const dClosure = clamp((rawFrontClosure - 48) * 0.85, -10, 12);

  // Frames the Thobe collar cleanly with natural collar-stand clearance
  const neckLeftX = Math.round(clamp(166 - dNeck * 0.35, 161, 171));
  const neckRightX = 400 - neckLeftX;
  const neckTopY = 44.5;
  const backNeckY = 38;

  // Tailored sleeveless waistcoat shoulder strap hugging the exact adult Thobe shoulder slope
  // (Thobe shoulder cubic descends smoothly from (165, 45.5) through ~(135, 56.1) to (123, 62))
  const shoulderLeftX = Math.round(clamp(135 - dShoulder * 0.55, 128, 142));
  const shoulderRightX = 400 - shoulderLeftX;
  const shoulderSlopeT = clamp((165 - shoulderLeftX) / (165 - 123), 0, 1);
  const shoulderY = Math.round((44.5 + shoulderSlopeT * 15.6) * 2) / 2;

  // Deep sculpted sleeveless armhole scye revealing Thobe upper sleeve cleanly
  const armpitY = Math.round(clamp(145 + dArmhole, 136, 158));
  const armholeInwardLeftX = Math.round(clamp(155 - dChest * 0.22, 148, 161));
  const armholeInwardRightX = 400 - armholeInwardLeftX;

  // Chest wraps gently proud of underlying torso
  const armpitLeftX = Math.round(clamp(135 - dChest * 0.45, 125, 143));
  const armpitRightX = 400 - armpitLeftX;

  // Tailored chest-to-waist taper
  const waistLeftX = Math.round(clamp(142 - dWaist * 0.48, 131, 151));
  const waistRightX = 400 - waistLeftX;

  // Authentic Sudairi hip/waist-skimming length (~55% of full Thobe height, not a long coat)
  const hemSideY = Math.round(clamp(297 + dLength, 276, 325));
  const waistY = Math.round(armpitY + (hemSideY - armpitY) * 0.54);

  // Subtle lower sweep over hips + crisp inverted V front cutaway notch
  const hemLeftX = Math.round(clamp(136 - dWaist * 0.42, 126, 146));
  const hemRightX = 400 - hemLeftX;
  const hemPeakY = hemSideY + 12.5;
  const hemNotchY = hemSideY - 3;

  let baseClosureY = 128;
  if (collarStyle === 'mandarin_stand') baseClosureY = 72;
  else if (collarStyle === 'round_open') baseClosureY = 104;

  const closureStartY = Math.round(
    clamp(baseClosureY - dClosure * 0.35 + dNeck * 0.7, 66, hemPeakY - 105)
  );
  const closureEndY = hemNotchY;

  const safeButtonCount = clamp(Math.round(buttonCount || 5), 3, 7);
  const firstBtnY = collarStyle === 'mandarin_stand' ? closureStartY + 15 : closureStartY + 16;
  const lastBtnY = hemNotchY - 17;
  const btnSpan = Math.max(38, lastBtnY - firstBtnY);
  const step = safeButtonCount > 1 ? btnSpan / (safeButtonCount - 1) : 0;
  const buttonPositionsY: number[] = [];
  for (let i = 0; i < safeButtonCount; i++) {
    buttonPositionsY.push(Math.round(firstBtnY + i * step));
  }

  return {
    neckLeftX,
    neckRightX,
    neckTopY,
    backNeckY,
    shoulderLeftX,
    shoulderRightX,
    shoulderY,
    armholeInwardLeftX,
    armholeInwardRightX,
    armpitLeftX,
    armpitRightX,
    armpitY,
    waistLeftX,
    waistRightX,
    waistY,
    hemLeftX,
    hemRightX,
    hemSideY,
    hemPeakY,
    hemNotchY,
    closureStartY,
    closureEndY,
    placketHalfWidth: 6.5,
    buttonPositionsY,
    resolvedCm: {
      length: Math.round(rawLength * 10) / 10,
      chest: Math.round(rawChest * 10) / 10,
      waist: Math.round(rawWaist * 10) / 10,
      shoulder: Math.round(rawShoulder * 10) / 10,
      neckOpening: Math.round(rawNeck * 10) / 10,
      armhole: Math.round(rawArmhole * 10) / 10,
      frontClosureLength: Math.round(rawFrontClosure * 10) / 10,
    },
  };
}

export interface YalakSvgPaths {
  /** Full smooth silhouette for fill, texture, and volume gradient */
  vestSilhouettePath: string;
  /** Inner neck/collar cutout contour */
  neckOpeningPath: string;
  /** Back inner neck lining curve visible behind neck opening */
  backNeckLiningPath: string;
  /** Inner back yoke crescent for quilted/satin lining contrast */
  backYokeLiningPath: string;
  /** Full inner back panel visible through open_drape front gap when yalak_only */
  openDrapeBackPanelPath: string | null;
  /** Reversible / satin inner lapel turnback strips visible in open_drape */
  openDrapeLeftFacingPath: string | null;
  openDrapeRightFacingPath: string | null;
  /** Inner back-panel crescents visible inside sleeveless armholes in yalak_only mode */
  leftArmholeBackCavityPath: string;
  rightArmholeBackCavityPath: string;
  /** Tailored armhole inner binding bevel / depth rim */
  leftArmholeInnerRimPath: string;
  rightArmholeInnerRimPath: string;
  /** Mandarin stand collar band path (only used when collarStyle === 'mandarin_stand') */
  mandarinCollarPath: string | null;
  /** Back inner collar stand rim for 3D depth on Mandarin collar */
  mandarinBackRimPath: string | null;
  /** Inner stand collar topstitch seam curve for Mandarin style */
  mandarinInnerSeamPath: string | null;
  /** True overlapping left-over-right front edge path */
  frontOverlapEdgePath: string;
  /** Soft shadow cast by overlapping front panel onto right panel */
  frontOverlapShadowPath: string;
  /** Subtle specular edge highlight along overlapping edge */
  frontOverlapHighlightPath: string;
  /** Continuous piping / trim path around neck, front overlap, and lower V-notch hem */
  frontTrimPath: string;
  /** Delicate tailored topstitching inset along neckline, overlap & hem */
  innerTopstitchPath: string;
  /** Concealed placket strip path for hidden_placket opening */
  concealedPlacketPath: string | null;
  /** Open drape gap edges when frontOpeningStyle === 'open_drape' */
  openDrapeGapPath: string | null;
  /** Armhole piping / binding paths */
  leftArmholeTrimPath: string;
  rightArmholeTrimPath: string;
  /** Soft ambient occlusion shadow cast by armholes onto under-Thobe sleeves */
  leftArmholeSleeveShadow: string;
  rightArmholeSleeveShadow: string;
  /** Soft crescent drop shadow directly below the Sudairi hem onto the Thobe */
  hemUnderShadowPath: string;
  /** Shoulder seam stitch lines & collarbone highlights */
  leftShoulderSeam: string;
  rightShoulderSeam: string;
  leftShoulderHighlight: string;
  rightShoulderHighlight: string;
  /** Tailored princess / side-body panel seams */
  leftSidePanelSeam: string;
  rightSidePanelSeam: string;
  /** Soft organic fabric drape highlight & shadow curves */
  leftDrapeFoldPath: string;
  rightDrapeFoldPath: string;
  leftChestHighlightPath: string;
  rightChestHighlightPath: string;
  /** Tailored front shaping darts */
  leftDartPath: string;
  rightDartPath: string;
}

export function generateYalakPaths(
  p: YalakProportions,
  collarStyle: YalakCollarStyle | string = 'v_neck_classic',
  frontOpeningStyle: YalakFrontOpeningStyle | string = 'standard_buttons'
): YalakSvgPaths {
  const cx = 200;

  const isV = collarStyle === 'v_neck_classic';
  const isStand = collarStyle === 'mandarin_stand';
  const isOpenDrape = frontOpeningStyle === 'open_drape';
  const isHiddenPlacket = frontOpeningStyle === 'hidden_placket';
  const isStraightCut = frontOpeningStyle === 'straight_cutaway';

  // Tailored neckline curves: clean diagonal-to-gentle-scoop V, sculpted stand, or open round U
  const neckCurveCtrlY = isV
    ? Math.round(p.neckTopY + (p.closureStartY - p.neckTopY) * 0.56)
    : isStand
    ? Math.round(p.neckTopY + 13)
    : Math.round(p.neckTopY + (p.closureStartY - p.neckTopY) * 0.88);

  const neckLeftCtrlX = isV ? cx - 21 : isStand ? cx - 24 : cx - 28;
  const neckRightCtrlX = isV ? cx + 21 : isStand ? cx + 24 : cx + 28;

  // Rounded ergonomic shoulder tip coordinates hugging the natural sloped deltoid line
  const shTipInsetX = 4.2;
  const shTipDropY = 3.0;

  // Smooth waistcoat hem peaks & tailored center cutaway notch (straight_cutaway flattens center hem)
  const hemCornerRadius = 6.5;
  const hemPeakOffsetX = 27;
  const effectiveHemPeakY = isStraightCut ? p.hemSideY + 5 : p.hemPeakY;
  const effectiveHemNotchY = isStraightCut ? p.hemSideY + 4 : p.hemNotchY;
  const overlapX = cx + p.placketHalfWidth;

  // Open drape front panels sweep slightly wider toward lower hem for natural unfastened drape
  const openTopGapHalf = 5.5;
  const openMidGapHalf = 10.5;
  const openBotGapHalf = 15.5;
  const openMidY = Math.round((p.closureStartY + p.hemSideY) * 0.55);

  // Graceful shoulder & sculpted teardrop armhole scye control points
  const shCurveTopY = p.neckTopY + 3.2;
  const shCurveEndY = p.shoulderY - 4.4;
  const scyeCp1X = p.shoulderLeftX + 10.5;
  const scyeCp1Y = p.shoulderY + 26;
  const scyeCp2X = p.armholeInwardLeftX + 1.5;
  const scyeCp2Y = p.armpitY - 32;

  // Bottom hem path segment adjusted by frontOpeningStyle
  const bottomHemSegment = isOpenDrape
    ? [
        `Q ${p.hemRightX} ${p.hemSideY + 2}, ${p.hemRightX - 9} ${p.hemSideY + 4}`,
        `C ${p.hemRightX - 24} ${p.hemSideY + 6.5}, ${cx + openBotGapHalf + 18} ${p.hemSideY + 8.5}, ${cx + openBotGapHalf} ${p.hemSideY + 7}`,
        `C ${cx + openMidGapHalf + 2} ${openMidY + 20}, ${cx + openTopGapHalf + 1} ${p.closureStartY + 34}, ${cx + openTopGapHalf} ${p.closureStartY + 11}`,
        `Q ${cx} ${p.closureStartY + 2}, ${cx - openTopGapHalf} ${p.closureStartY + 11}`,
        `C ${cx - openTopGapHalf - 1} ${p.closureStartY + 34}, ${cx - openMidGapHalf - 2} ${openMidY + 20}, ${cx - openBotGapHalf} ${p.hemSideY + 7}`,
        `C ${cx - openBotGapHalf - 18} ${p.hemSideY + 8.5}, ${p.hemLeftX + 24} ${p.hemSideY + 6.5}, ${p.hemLeftX + 9} ${p.hemSideY + 4}`,
        `Q ${p.hemLeftX} ${p.hemSideY + 2}, ${p.hemLeftX} ${p.hemSideY - hemCornerRadius}`,
      ].join(' ')
    : [
        `Q ${p.hemRightX} ${p.hemSideY + 2}, ${p.hemRightX - 9} ${p.hemSideY + 4}`,
        `C ${p.hemRightX - 24} ${p.hemSideY + 7}, ${cx + hemPeakOffsetX + 12} ${effectiveHemPeakY}, ${cx + hemPeakOffsetX} ${effectiveHemPeakY}`,
        `Q ${cx + 12.5} ${effectiveHemPeakY - 1}, ${cx} ${effectiveHemNotchY}`,
        `Q ${cx - 12.5} ${effectiveHemPeakY - 1}, ${cx - hemPeakOffsetX} ${effectiveHemPeakY}`,
        `C ${cx - hemPeakOffsetX - 12} ${effectiveHemPeakY}, ${p.hemLeftX + 24} ${p.hemSideY + 7}, ${p.hemLeftX + 9} ${p.hemSideY + 4}`,
        `Q ${p.hemLeftX} ${p.hemSideY + 2}, ${p.hemLeftX} ${p.hemSideY - hemCornerRadius}`,
      ].join(' ');

  // Full Vest Silhouette (G1-smooth anatomical curves with natural sloped shoulders & teardrop scye)
  const vestSilhouettePath = [
    `M ${p.neckLeftX} ${p.neckTopY}`,
    `Q ${neckLeftCtrlX} ${neckCurveCtrlY}, ${cx} ${p.closureStartY}`,
    `Q ${neckRightCtrlX} ${neckCurveCtrlY}, ${p.neckRightX} ${p.neckTopY}`,
    `C ${p.neckRightX + 10.5} ${shCurveTopY}, ${p.shoulderRightX - 12} ${shCurveEndY}, ${p.shoulderRightX - shTipInsetX} ${p.shoulderY}`,
    `Q ${p.shoulderRightX + 1.1} ${p.shoulderY + 1.0}, ${p.shoulderRightX} ${p.shoulderY + shTipDropY}`,
    `C ${400 - scyeCp1X} ${scyeCp1Y}, ${400 - scyeCp2X} ${scyeCp2Y}, ${p.armpitRightX} ${p.armpitY}`,
    `C ${p.armpitRightX + 1.2} ${p.armpitY + 28}, ${p.waistRightX + 1.2} ${p.waistY - 26}, ${p.waistRightX} ${p.waistY}`,
    `C ${p.waistRightX - 0.6} ${p.waistY + 28}, ${p.hemRightX - 1.2} ${p.hemSideY - 26}, ${p.hemRightX} ${p.hemSideY - hemCornerRadius}`,
    bottomHemSegment,
    `C ${p.hemLeftX + 1.2} ${p.hemSideY - 26}, ${p.waistLeftX + 0.6} ${p.waistY + 28}, ${p.waistLeftX} ${p.waistY}`,
    `C ${p.waistLeftX - 1.2} ${p.waistY - 26}, ${p.armpitLeftX - 1.2} ${p.armpitY + 28}, ${p.armpitLeftX} ${p.armpitY}`,
    `C ${scyeCp2X} ${scyeCp2Y}, ${scyeCp1X} ${scyeCp1Y}, ${p.shoulderLeftX} ${p.shoulderY + shTipDropY}`,
    `Q ${p.shoulderLeftX - 1.1} ${p.shoulderY + 1.0}, ${p.shoulderLeftX + shTipInsetX} ${p.shoulderY}`,
    `C ${p.shoulderLeftX + 12} ${shCurveEndY}, ${p.neckLeftX - 10.5} ${shCurveTopY}, ${p.neckLeftX} ${p.neckTopY}`,
    `Z`,
  ].join(' ');

  const neckOpeningPath = [
    `M ${p.neckLeftX} ${p.neckTopY}`,
    `Q ${neckLeftCtrlX} ${neckCurveCtrlY}, ${cx} ${p.closureStartY}`,
    `Q ${neckRightCtrlX} ${neckCurveCtrlY}, ${p.neckRightX} ${p.neckTopY}`,
  ].join(' ');

  // Smooth inner back collar lining (visible inside neckline opening)
  const backNeckLiningPath = [
    `M ${p.neckLeftX} ${p.neckTopY}`,
    `Q ${cx} ${p.backNeckY - 4}, ${p.neckRightX} ${p.neckTopY}`,
    `Q ${neckRightCtrlX} ${neckCurveCtrlY}, ${cx} ${p.closureStartY}`,
    `Q ${neckLeftCtrlX} ${neckCurveCtrlY}, ${p.neckLeftX} ${p.neckTopY}`,
    `Z`,
  ].join(' ');

  // Upper back yoke facing band inside the vest (for realistic atelier label placement)
  const backYokeLiningPath = [
    `M ${p.neckLeftX} ${p.neckTopY}`,
    `Q ${cx} ${p.backNeckY - 4}, ${p.neckRightX} ${p.neckTopY}`,
    `L ${p.neckRightX + 4} ${p.neckTopY + 34}`,
    `Q ${cx} ${p.neckTopY + 42}, ${p.neckLeftX - 4} ${p.neckTopY + 34}`,
    `Z`,
  ].join(' ');

  // Full inner back panel revealed down the center gap in open_drape mode when viewed standalone
  const openDrapeBackPanelPath = isOpenDrape
    ? [
        `M ${cx - openTopGapHalf - 2} ${p.closureStartY + 4}`,
        `L ${cx + openTopGapHalf + 2} ${p.closureStartY + 4}`,
        `L ${cx + openBotGapHalf + 3} ${p.hemSideY + 5}`,
        `Q ${cx} ${p.hemSideY + 8}, ${cx - openBotGapHalf - 3} ${p.hemSideY + 5}`,
        `Z`,
      ].join(' ')
    : null;

  // Subtle folded reversible inner facing strips turning out along the open_drape front edges
  const openDrapeLeftFacingPath = isOpenDrape
    ? [
        `M ${cx - openTopGapHalf} ${p.closureStartY + 11}`,
        `C ${cx - openTopGapHalf - 1} ${p.closureStartY + 34}, ${cx - openMidGapHalf - 2} ${openMidY + 20}, ${cx - openBotGapHalf} ${p.hemSideY + 7}`,
        `L ${cx - openBotGapHalf - 5.5} ${p.hemSideY + 6}`,
        `C ${cx - openMidGapHalf - 6.5} ${openMidY + 18}, ${cx - openTopGapHalf - 4.5} ${p.closureStartY + 32}, ${cx - openTopGapHalf - 1.5} ${p.closureStartY + 9}`,
        `Z`,
      ].join(' ')
    : null;

  const openDrapeRightFacingPath = isOpenDrape
    ? [
        `M ${cx + openTopGapHalf} ${p.closureStartY + 11}`,
        `C ${cx + openTopGapHalf + 1} ${p.closureStartY + 34}, ${cx + openMidGapHalf + 2} ${openMidY + 20}, ${cx + openBotGapHalf} ${p.hemSideY + 7}`,
        `L ${cx + openBotGapHalf + 5.5} ${p.hemSideY + 6}`,
        `C ${cx + openMidGapHalf + 6.5} ${openMidY + 18}, ${cx + openTopGapHalf + 4.5} ${p.closureStartY + 32}, ${cx + openTopGapHalf + 1.5} ${p.closureStartY + 9}`,
        `Z`,
      ].join(' ')
    : null;

  // Inner back-body crescents subtly visible inside the sleeveless armholes in yalak_only mode
  const leftArmholeBackCavityPath = [
    `M ${p.shoulderLeftX} ${p.shoulderY + shTipDropY}`,
    `C ${scyeCp1X} ${scyeCp1Y}, ${scyeCp2X} ${scyeCp2Y}, ${p.armpitLeftX} ${p.armpitY}`,
    `C ${scyeCp2X - 5.5} ${scyeCp2Y + 2}, ${scyeCp1X - 6.5} ${scyeCp1Y}, ${p.shoulderLeftX} ${p.shoulderY + shTipDropY}`,
    `Z`,
  ].join(' ');

  const rightArmholeBackCavityPath = [
    `M ${p.shoulderRightX} ${p.shoulderY + shTipDropY}`,
    `C ${400 - scyeCp1X} ${scyeCp1Y}, ${400 - scyeCp2X} ${scyeCp2Y}, ${p.armpitRightX} ${p.armpitY}`,
    `C ${400 - (scyeCp2X - 5.5)} ${scyeCp2Y + 2}, ${400 - (scyeCp1X - 6.5)} ${scyeCp1Y}, ${p.shoulderRightX} ${p.shoulderY + shTipDropY}`,
    `Z`,
  ].join(' ');

  const leftArmholeInnerRimPath = `M ${p.shoulderLeftX + 3.2} ${p.shoulderY + shTipDropY + 2.2} C ${scyeCp1X + 3} ${scyeCp1Y + 1}, ${scyeCp2X + 3} ${scyeCp2Y + 1}, ${p.armpitLeftX + 3.2} ${p.armpitY - 1}`;
  const rightArmholeInnerRimPath = `M ${p.shoulderRightX - 3.2} ${p.shoulderY + shTipDropY + 2.2} C ${400 - (scyeCp1X + 3)} ${scyeCp1Y + 1}, ${400 - (scyeCp2X + 3)} ${scyeCp2Y + 1}, ${p.armpitRightX - 3.2} ${p.armpitY - 1}`;

  // Anatomically wrapped 3D Mandarin Stand Collar + Rear Collar Stand Rim
  const mandarinBackRimPath = isStand
    ? `M ${p.neckLeftX + 1} ${p.neckTopY - 8.5} Q ${cx} ${p.backNeckY - 12}, ${p.neckRightX - 1} ${p.neckTopY - 8.5} Q ${cx} ${p.neckTopY - 1}, ${p.neckLeftX + 1} ${p.neckTopY - 8.5} Z`
    : null;

  const mandarinCollarPath = isStand
    ? [
        `M ${p.neckLeftX - 1} ${p.neckTopY + 2}`,
        `C ${p.neckLeftX - 1.5} ${p.neckTopY - 3}, ${p.neckLeftX - 0.5} ${p.neckTopY - 8}, ${p.neckLeftX + 2} ${p.neckTopY - 9.5}`,
        `Q ${cx} ${p.neckTopY + 1}, ${p.neckRightX - 2} ${p.neckTopY - 9.5}`,
        `C ${p.neckRightX + 0.5} ${p.neckTopY - 8}, ${p.neckRightX + 1.5} ${p.neckTopY - 3}, ${p.neckRightX + 1} ${p.neckTopY + 2}`,
        `Q ${cx + 21} ${p.neckTopY + 16}, ${cx + 4} ${p.closureStartY - 1}`,
        `Q ${cx} ${p.closureStartY + 1.5}, ${cx - 4} ${p.closureStartY - 1}`,
        `Q ${cx - 21} ${p.neckTopY + 16}, ${p.neckLeftX - 1} ${p.neckTopY + 2}`,
        `Z`,
      ].join(' ')
    : null;

  const mandarinInnerSeamPath = isStand
    ? `M ${p.neckLeftX + 1.5} ${p.neckTopY - 5.5} Q ${cx} ${p.neckTopY + 5}, ${p.neckRightX - 1.5} ${p.neckTopY - 5.5}`
    : null;

  // Clean single-edge front overlap (left panel resting cleanly atop right panel)
  const frontOverlapEdgePath = isOpenDrape
    ? [
        `M ${cx - openTopGapHalf} ${p.closureStartY + 11}`,
        `C ${cx - openTopGapHalf - 1} ${p.closureStartY + 34}, ${cx - openMidGapHalf - 2} ${openMidY + 20}, ${cx - openBotGapHalf} ${p.hemSideY + 7}`,
        `M ${cx + openTopGapHalf} ${p.closureStartY + 11}`,
        `C ${cx + openTopGapHalf + 1} ${p.closureStartY + 34}, ${cx + openMidGapHalf + 2} ${openMidY + 20}, ${cx + openBotGapHalf} ${p.hemSideY + 7}`,
      ].join(' ')
    : `M ${overlapX} ${p.closureStartY + 3} L ${overlapX} ${effectiveHemNotchY + 1.5}`;

  const frontOverlapShadowPath = isOpenDrape
    ? `M ${cx - openTopGapHalf + 1.5} ${p.closureStartY + 13} C ${cx - openTopGapHalf + 0.5} ${p.closureStartY + 35}, ${cx - openMidGapHalf - 0.5} ${openMidY + 20}, ${cx - openBotGapHalf + 1.5} ${p.hemSideY + 6}`
    : `M ${overlapX + 1.4} ${p.closureStartY + 4} L ${overlapX + 1.4} ${effectiveHemNotchY + 1.5}`;

  const frontOverlapHighlightPath = isOpenDrape
    ? `M ${cx - openTopGapHalf - 1.2} ${p.closureStartY + 12} C ${cx - openTopGapHalf - 2.2} ${p.closureStartY + 34}, ${cx - openMidGapHalf - 3.2} ${openMidY + 20}, ${cx - openBotGapHalf - 1.2} ${p.hemSideY + 6}`
    : `M ${overlapX - 1.1} ${p.closureStartY + 4} L ${overlapX - 1.1} ${effectiveHemNotchY + 1}`;

  const concealedPlacketPath = isHiddenPlacket
    ? `M ${cx - 7.5} ${p.closureStartY + 3} L ${cx + 7.5} ${p.closureStartY + 3} L ${cx + 7.5} ${effectiveHemNotchY - 1} L ${cx - 7.5} ${effectiveHemNotchY - 1} Z`
    : null;

  const openDrapeGapPath = isOpenDrape
    ? [
        `M ${cx - openTopGapHalf} ${p.closureStartY + 11}`,
        `Q ${cx} ${p.closureStartY + 2}, ${cx + openTopGapHalf} ${p.closureStartY + 11}`,
        `C ${cx + openTopGapHalf + 1} ${p.closureStartY + 34}, ${cx + openMidGapHalf + 2} ${openMidY + 20}, ${cx + openBotGapHalf} ${p.hemSideY + 7}`,
        `L ${cx - openBotGapHalf} ${p.hemSideY + 7}`,
        `C ${cx - openMidGapHalf - 2} ${openMidY + 20}, ${cx - openTopGapHalf - 1} ${p.closureStartY + 34}, ${cx - openTopGapHalf} ${p.closureStartY + 11}`,
        `Z`,
      ].join(' ')
    : null;

  // Clean continuous piping / trim tracing neckline, front overlap edge, and bottom peaks/notch
  const frontTrimPath = [
    `M ${p.neckLeftX + 1} ${p.neckTopY + 0.5}`,
    `Q ${neckLeftCtrlX} ${neckCurveCtrlY}, ${cx} ${p.closureStartY}`,
    `M ${p.neckRightX - 1} ${p.neckTopY + 0.5}`,
    `Q ${neckRightCtrlX} ${neckCurveCtrlY}, ${cx} ${p.closureStartY}`,
    isOpenDrape
      ? [
          `M ${cx} ${p.closureStartY}`,
          `Q ${cx - openTopGapHalf * 0.5} ${p.closureStartY + 2}, ${cx - openTopGapHalf} ${p.closureStartY + 11}`,
          `C ${cx - openTopGapHalf - 1} ${p.closureStartY + 34}, ${cx - openMidGapHalf - 2} ${openMidY + 20}, ${cx - openBotGapHalf} ${p.hemSideY + 7}`,
          `C ${cx - openBotGapHalf - 18} ${p.hemSideY + 8.5}, ${p.hemLeftX + 24} ${p.hemSideY + 6.5}, ${p.hemLeftX + 8} ${p.hemSideY + 3}`,
          `M ${cx} ${p.closureStartY}`,
          `Q ${cx + openTopGapHalf * 0.5} ${p.closureStartY + 2}, ${cx + openTopGapHalf} ${p.closureStartY + 11}`,
          `C ${cx + openTopGapHalf + 1} ${p.closureStartY + 34}, ${cx + openMidGapHalf + 2} ${openMidY + 20}, ${cx + openBotGapHalf} ${p.hemSideY + 7}`,
          `C ${cx + openBotGapHalf + 18} ${p.hemSideY + 8.5}, ${p.hemRightX - 24} ${p.hemSideY + 6.5}, ${p.hemRightX - 8} ${p.hemSideY + 3}`,
        ].join(' ')
      : [
          `M ${overlapX - 0.3} ${p.closureStartY + 2.5}`,
          `L ${overlapX - 0.3} ${effectiveHemNotchY}`,
          `M ${p.hemLeftX + 8} ${p.hemSideY + 3}`,
          `C ${p.hemLeftX + 24} ${p.hemSideY + 6}, ${cx - hemPeakOffsetX - 12} ${effectiveHemPeakY - 0.8}, ${cx - hemPeakOffsetX} ${effectiveHemPeakY - 0.8}`,
          `Q ${cx - 13} ${effectiveHemPeakY - 1.5}, ${cx} ${effectiveHemNotchY - 0.5}`,
          `Q ${cx + 13} ${effectiveHemPeakY - 1.5}, ${cx + hemPeakOffsetX} ${effectiveHemPeakY - 0.8}`,
          `C ${cx + hemPeakOffsetX + 12} ${effectiveHemPeakY - 0.8}, ${p.hemRightX - 24} ${p.hemSideY + 6}, ${p.hemRightX - 8} ${p.hemSideY + 3}`,
        ].join(' '),
  ].join(' ');

  // 4px inset tailoring topstitching tracing neckline & bottom hem
  const innerTopstitchPath = [
    `M ${p.neckLeftX - 2.5} ${p.neckTopY + 3.5}`,
    `Q ${neckLeftCtrlX - 3.5} ${neckCurveCtrlY + 2}, ${cx - 4} ${p.closureStartY + 2.5}`,
    `M ${p.neckRightX + 2.5} ${p.neckTopY + 3.5}`,
    `Q ${neckRightCtrlX + 3.5} ${neckCurveCtrlY + 2}, ${cx + 4} ${p.closureStartY + 2.5}`,
    isOpenDrape
      ? `M ${p.hemLeftX + 10} ${p.hemSideY - 0.5} Q ${cx - 38} ${p.hemSideY + 4}, ${cx - openBotGapHalf - 4} ${p.hemSideY + 3} M ${p.hemRightX - 10} ${p.hemSideY - 0.5} Q ${cx + 38} ${p.hemSideY + 4}, ${cx + openBotGapHalf + 4} ${p.hemSideY + 3}`
      : [
          `M ${p.hemLeftX + 10} ${p.hemSideY - 0.5}`,
          `C ${p.hemLeftX + 25} ${p.hemSideY + 2.5}, ${cx - hemPeakOffsetX - 10} ${effectiveHemPeakY - 4.2}, ${cx - hemPeakOffsetX} ${effectiveHemPeakY - 4.2}`,
          `Q ${cx - 12} ${effectiveHemPeakY - 5}, ${cx - 4} ${effectiveHemNotchY - 4.2}`,
          `M ${p.hemRightX - 10} ${p.hemSideY - 0.5}`,
          `C ${p.hemRightX - 25} ${p.hemSideY + 2.5}, ${cx + hemPeakOffsetX + 10} ${effectiveHemPeakY - 4.2}, ${cx + hemPeakOffsetX} ${effectiveHemPeakY - 4.2}`,
          `Q ${cx + 12} ${effectiveHemPeakY - 5}, ${cx + 4} ${effectiveHemNotchY - 4.2}`,
        ].join(' '),
  ].join(' ');

  const leftArmholeTrimPath = `M ${p.shoulderLeftX} ${p.shoulderY + shTipDropY} C ${scyeCp1X} ${scyeCp1Y}, ${scyeCp2X} ${scyeCp2Y}, ${p.armpitLeftX} ${p.armpitY}`;
  const rightArmholeTrimPath = `M ${p.shoulderRightX} ${p.shoulderY + shTipDropY} C ${400 - scyeCp1X} ${scyeCp1Y}, ${400 - scyeCp2X} ${scyeCp2Y}, ${p.armpitRightX} ${p.armpitY}`;

  // Ambient shadow cast immediately outside armhole scye onto Thobe sleeves
  const leftArmholeSleeveShadow = `M ${p.shoulderLeftX - 1.2} ${p.shoulderY + shTipDropY + 2.5} C ${scyeCp1X - 2} ${scyeCp1Y + 2}, ${scyeCp2X - 2.8} ${scyeCp2Y + 2}, ${p.armpitLeftX - 2} ${p.armpitY + 2}`;
  const rightArmholeSleeveShadow = `M ${p.shoulderRightX + 1.2} ${p.shoulderY + shTipDropY + 2.5} C ${400 - (scyeCp1X - 2)} ${scyeCp1Y + 2}, ${400 - (scyeCp2X - 2.8)} ${scyeCp2Y + 2}, ${p.armpitRightX + 2} ${p.armpitY + 2}`;

  // Subtle shadow directly underneath Sudairi bottom hem onto Thobe skirt
  const hemUnderShadowPath = isOpenDrape
    ? [
        `M ${p.hemLeftX + 5} ${p.hemSideY + 5}`,
        `C ${p.hemLeftX + 22} ${p.hemSideY + 8}, ${cx - openBotGapHalf - 12} ${p.hemSideY + 10}, ${cx - openBotGapHalf} ${p.hemSideY + 9}`,
        `M ${cx + openBotGapHalf} ${p.hemSideY + 9}`,
        `C ${cx + openBotGapHalf + 12} ${p.hemSideY + 10}, ${p.hemRightX - 22} ${p.hemSideY + 8}, ${p.hemRightX - 5} ${p.hemSideY + 5}`,
      ].join(' ')
    : [
        `M ${p.hemLeftX + 5} ${p.hemSideY + 5}`,
        `C ${p.hemLeftX + 22} ${p.hemSideY + 8.5}, ${cx - hemPeakOffsetX - 12} ${effectiveHemPeakY + 3}, ${cx - hemPeakOffsetX} ${effectiveHemPeakY + 3}`,
        `Q ${cx - 12} ${effectiveHemPeakY + 2.5}, ${cx} ${effectiveHemNotchY + 3}`,
        `Q ${cx + 12} ${effectiveHemPeakY + 2.5}, ${cx + hemPeakOffsetX} ${effectiveHemPeakY + 3}`,
        `C ${cx + hemPeakOffsetX + 12} ${effectiveHemPeakY + 3}, ${p.hemRightX - 22} ${p.hemSideY + 8.5}, ${p.hemRightX - 5} ${p.hemSideY + 5}`,
      ].join(' ');

  const leftShoulderSeam = `M ${p.neckLeftX - 1.5} ${p.neckTopY + 3.0} C ${p.neckLeftX - 10} ${shCurveTopY + 1.8}, ${p.shoulderLeftX + 12} ${shCurveEndY + 2.0}, ${p.shoulderLeftX + 3.8} ${p.shoulderY + 2.2}`;
  const rightShoulderSeam = `M ${p.neckRightX + 1.5} ${p.neckTopY + 3.0} C ${p.neckRightX + 10} ${shCurveTopY + 1.8}, ${p.shoulderRightX - 12} ${shCurveEndY + 2.0}, ${p.shoulderRightX - 3.8} ${p.shoulderY + 2.2}`;

  const leftShoulderHighlight = `M ${p.neckLeftX - 3} ${p.neckTopY + 2.0} C ${p.neckLeftX - 11} ${shCurveTopY + 0.8}, ${p.shoulderLeftX + 13} ${shCurveEndY + 1.0}, ${p.shoulderLeftX + 5} ${p.shoulderY + 1.0}`;
  const rightShoulderHighlight = `M ${p.neckRightX + 3} ${p.neckTopY + 2.0} C ${p.neckRightX + 11} ${shCurveTopY + 0.8}, ${p.shoulderRightX - 13} ${shCurveEndY + 1.0}, ${p.shoulderRightX - 5} ${p.shoulderY + 1.0}`;

  // Bespoke Tailored Side-Body Panel Seams (from mid-armhole scye gracefully past waist)
  const leftSidePanelSeam = `M ${p.armholeInwardLeftX - 1} ${p.armpitY - 12} Q ${p.waistLeftX + 16} ${p.waistY - 6}, ${p.hemLeftX + 22} ${p.hemSideY - 4}`;
  const rightSidePanelSeam = `M ${p.armholeInwardRightX + 1} ${p.armpitY - 12} Q ${p.waistRightX - 16} ${p.waistY - 6}, ${p.hemRightX - 22} ${p.hemSideY - 4}`;

  // Soft natural drape shading & sculpted pectoral highlights
  const leftDrapeFoldPath = `M ${p.armholeInwardLeftX + 4} ${p.armpitY - 18} C ${p.armholeInwardLeftX + 10} ${p.armpitY + 20}, ${p.waistLeftX + 18} ${p.waistY + 6}, ${p.hemLeftX + 24} ${p.hemSideY - 10}`;
  const rightDrapeFoldPath = `M ${p.armholeInwardRightX - 4} ${p.armpitY - 18} C ${p.armholeInwardRightX - 10} ${p.armpitY + 20}, ${p.waistRightX - 18} ${p.waistY + 6}, ${p.hemRightX - 24} ${p.hemSideY - 10}`;

  const leftChestHighlightPath = `M ${p.neckLeftX - 5} ${p.shoulderY + 14} Q 168 ${p.armpitY - 10}, 172 ${p.waistY - 10}`;
  const rightChestHighlightPath = `M ${p.neckRightX + 5} ${p.shoulderY + 14} Q 232 ${p.armpitY - 10}, 228 ${p.waistY - 10}`;

  const leftDartPath = `M 167 ${p.armpitY + 4} Q 164 ${p.waistY - 4}, 167 ${p.hemSideY - 42}`;
  const rightDartPath = `M 233 ${p.armpitY + 4} Q 236 ${p.waistY - 4}, 233 ${p.hemSideY - 42}`;

  return {
    vestSilhouettePath,
    neckOpeningPath,
    backNeckLiningPath,
    backYokeLiningPath,
    openDrapeBackPanelPath,
    openDrapeLeftFacingPath,
    openDrapeRightFacingPath,
    leftArmholeBackCavityPath,
    rightArmholeBackCavityPath,
    leftArmholeInnerRimPath,
    rightArmholeInnerRimPath,
    mandarinCollarPath,
    mandarinBackRimPath,
    mandarinInnerSeamPath,
    frontOverlapEdgePath,
    frontOverlapShadowPath,
    frontOverlapHighlightPath,
    frontTrimPath,
    innerTopstitchPath,
    concealedPlacketPath,
    openDrapeGapPath,
    leftArmholeTrimPath,
    rightArmholeTrimPath,
    leftArmholeSleeveShadow,
    rightArmholeSleeveShadow,
    hemUnderShadowPath,
    leftShoulderSeam,
    rightShoulderSeam,
    leftShoulderHighlight,
    rightShoulderHighlight,
    leftSidePanelSeam,
    rightSidePanelSeam,
    leftDrapeFoldPath,
    rightDrapeFoldPath,
    leftChestHighlightPath,
    rightChestHighlightPath,
    leftDartPath,
    rightDartPath,
  };
}

/**
 * Evaluates the natural adult Thobe shoulder Y coordinate along the canonical cubic
 * from neckLeft (165, 45.5) -> C(151, 49.0, 136, 55.2) -> shoulderLeft (123, 62.0).
 */
export function evaluateThobeShoulderY(x: number): number {
  const x0 = 165, y0 = 45.5;
  const x1 = 151, y1 = 49.0;
  const x2 = 136, y2 = 55.2;
  const x3 = 123, y3 = 62.0;

  if (x >= x0) return y0;
  if (x <= x3) return y3;

  // Binary search t in [0, 1] for monotonically decreasing X
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 16; i++) {
    const t = (lo + hi) / 2;
    const u = 1 - t;
    const bx = u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3;
    if (bx > x) lo = t;
    else hi = t;
  }
  const t = (lo + hi) / 2;
  const u = 1 - t;
  return u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
}

/**
 * Computes a fitted under-Thobe torso + sleeve silhouette using the exact natural
 * Gulf Thobe sleeve curves (getSleeveCurveParams) and a strictly downward-sloping
 * shoulder transition beneath the Yalak strap — zero shoulder hump or bulge.
 */
export function generateTailoredUnderThobePath(
  lm: GarmentLandmarks,
  p: YalakProportions,
  sleeveStyle: string = 'classic_straight'
): string {
  const {
    capEndX,
    capEndY,
    capCp1X,
    capCp1Y,
    capCp2X,
    capCp2Y,
    sleeveCp1X,
    sleeveCp1Y,
    sleeveCp2X,
    sleeveCp2Y,
    innerCp1X,
    innerCp1Y,
    innerCp2X,
    innerCp2Y,
  } = getSleeveCurveParams(false, sleeveStyle);

  // Keep under-Thobe neck tucked cleanly beneath the Yalak collar opening,
  // emerging seamlessly along the exact natural Thobe shoulder slope onto the deltoid cap.
  const underNeckL = p.neckLeftX + 3.2;
  const underNeckR = 400 - underNeckL;
  const underNeckY = Math.max(lm.neckLeft.y, p.neckTopY + 1.8);

  // Follow the exact canonical Thobe shoulder slope strictly below the Yalak shoulder strap
  const vestExitL = p.shoulderLeftX + 3.0;
  const vestExitR = 400 - vestExitL;
  const naturalExitY = evaluateThobeShoulderY(vestExitL);
  const vestExitY = Math.max(p.shoulderY + 1.6, naturalExitY);
  const safeExitY = Math.min(vestExitY, lm.shoulderLeft.y - 1.2);

  const hasExposedThobeShoulder = lm.shoulderLeft.x < p.shoulderLeftX - 1.5;

  const leftShoulderSegment = hasExposedThobeShoulder
    ? [
        `C ${Math.round((underNeckL + vestExitL) * 0.56)} ${Math.round((underNeckY + safeExitY) * 0.48 * 10) / 10}, ${Math.round((vestExitL + 9) * 10) / 10} ${Math.round((safeExitY - 2.6) * 10) / 10}, ${vestExitL.toFixed(1)} ${safeExitY.toFixed(1)}`,
        `Q ${((vestExitL + lm.shoulderLeft.x) / 2).toFixed(1)} ${((safeExitY + lm.shoulderLeft.y) / 2 - 0.15).toFixed(1)}, ${lm.shoulderLeft.x} ${lm.shoulderLeft.y}`,
        `C ${capCp1X} ${capCp1Y}, ${capCp2X} ${capCp2Y}, ${capEndX} ${capEndY}`,
      ].join(' ')
    : `C ${p.shoulderLeftX + 8} ${(safeExitY - 2).toFixed(1)}, ${capCp1X} ${capCp1Y}, ${capEndX} ${capEndY}`;

  const rightShoulderSegment = hasExposedThobeShoulder
    ? [
        `C ${400 - capCp2X} ${capCp2Y}, ${400 - capCp1X} ${capCp1Y}, ${lm.shoulderRight.x} ${lm.shoulderRight.y}`,
        `Q ${((vestExitR + lm.shoulderRight.x) / 2).toFixed(1)} ${((safeExitY + lm.shoulderRight.y) / 2 - 0.15).toFixed(1)}, ${vestExitR.toFixed(1)} ${safeExitY.toFixed(1)}`,
        `C ${Math.round((vestExitR - 9) * 10) / 10} ${Math.round((safeExitY - 2.6) * 10) / 10}, ${Math.round((underNeckR + vestExitR) * 0.44)} ${Math.round((underNeckY + safeExitY) * 0.48 * 10) / 10}, ${underNeckR} ${underNeckY}`,
      ].join(' ')
    : `C ${400 - capCp1X} ${capCp1Y}, ${p.shoulderRightX - 8} ${(safeExitY - 2).toFixed(1)}, ${underNeckR} ${underNeckY}`;

  // Tucked gently inside the Yalak torso from armpit to hemSideY,
  // then releasing smoothly into a natural Gulf Thobe skirt drape
  const tuckedArmpitL = Math.max(lm.armpitLeft.x, p.armpitLeftX + 2.5);
  const tuckedArmpitR = 400 - tuckedArmpitL;
  const tuckedWaistL = p.waistLeftX + 2.5;
  const tuckedWaistR = 400 - tuckedWaistL;
  const tuckedHemTopL = p.hemLeftX + 2;
  const tuckedHemTopR = 400 - tuckedHemTopL;

  return [
    `M ${lm.neckCenter.x} ${underNeckY - 0.4}`,
    `Q ${(lm.neckCenter.x + underNeckL) / 2} ${underNeckY - 1.2}, ${underNeckL} ${underNeckY}`,
    leftShoulderSegment,
    `C ${sleeveCp1X} ${sleeveCp1Y}, ${sleeveCp2X} ${sleeveCp2Y}, ${lm.wristLeft.x1} ${lm.wristLeft.y1}`,
    `L ${lm.wristLeft.x2} ${lm.wristLeft.y2}`,
    `C ${innerCp1X} ${innerCp1Y}, ${innerCp2X} ${innerCp2Y}, ${tuckedArmpitL} ${lm.armpitLeft.y}`,
    `C ${tuckedArmpitL + 1} ${p.armpitY + 26}, ${tuckedWaistL + 0.8} ${p.waistY - 26}, ${tuckedWaistL} ${p.waistY}`,
    `C ${tuckedWaistL - 1} ${p.waistY + 28}, ${tuckedHemTopL + 0.5} ${p.hemSideY - 24}, ${tuckedHemTopL} ${p.hemSideY}`,
    `C ${tuckedHemTopL - 8} ${p.hemSideY + 46}, ${lm.hemBottom.leftX + 14} 436, ${lm.hemBottom.leftX} ${lm.hemBottom.leftY}`,
    `Q ${lm.hemBottom.centerX} ${lm.hemBottom.centerY}, ${lm.hemBottom.rightX} ${lm.hemBottom.rightY}`,
    `C ${lm.hemBottom.rightX - 14} 436, ${tuckedHemTopR + 8} ${p.hemSideY + 46}, ${tuckedHemTopR} ${p.hemSideY}`,
    `C ${tuckedHemTopR - 0.5} ${p.hemSideY - 24}, ${tuckedWaistR + 1} ${p.waistY + 28}, ${tuckedWaistR} ${p.waistY}`,
    `C ${tuckedWaistR - 0.8} ${p.waistY - 26}, ${tuckedArmpitR - 1} ${p.armpitY + 26}, ${tuckedArmpitR} ${lm.armpitRight.y}`,
    `C ${400 - innerCp2X} ${innerCp2Y}, ${400 - innerCp1X} ${innerCp1Y}, ${lm.wristRight.x1} ${lm.wristRight.y1}`,
    `L ${lm.wristRight.x2} ${lm.wristRight.y2}`,
    `C ${400 - sleeveCp2X} ${sleeveCp2Y}, ${400 - sleeveCp1X} ${sleeveCp1Y}, ${400 - capEndX} ${capEndY}`,
    rightShoulderSegment,
    `Q ${(lm.neckCenter.x + underNeckR) / 2} ${underNeckY - 1.2}, ${lm.neckCenter.x} ${underNeckY - 0.4} Z`,
  ].join(' ');
}

export interface FabricShadeTokens {
  baseHex: string;
  isDark: boolean;
  isWhite: boolean;
  lightHex: string;
  highlightHex: string;
  midDarkHex: string;
  deepShadeHex: string;
  mainStroke: string;
  stitchStroke: string;
  foldShadow: string;
  sheenColor: string;
  sheenOpacity: number;
}

export function computeFabricShadeTokens(
  hex: string,
  lighting: ThobeLightingMode = 'natural'
): FabricShadeTokens {
  let r = 24;
  let g = 24;
  let b = 27;

  const clean = (hex || '#18181b').trim();
  if (clean.startsWith('#')) {
    const raw = clean.slice(1);
    const expanded = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
    const num = parseInt(expanded, 16);
    if (!Number.isNaN(num)) {
      r = (num >> 16) & 0xff;
      g = (num >> 8) & 0xff;
      b = num & 0xff;
    }
  }

  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const isDark = luma < 130;
  const isWhite = luma > 235;

  const toHex = (nr: number, ng: number, nb: number) =>
    `#${((1 << 24) + (clamp(Math.round(nr), 0, 255) << 16) + (clamp(Math.round(ng), 0, 255) << 8) + clamp(Math.round(nb), 0, 255)).toString(16).slice(1)}`;

  // Gentle organic tonal steps avoid harsh plastic contrast
  const lightFactor = isDark ? 0.14 : isWhite ? 0 : 0.16;
  const highlightFactor = isDark ? 0.22 : isWhite ? 0 : 0.26;
  const lightHex = toHex(
    r + (255 - r) * lightFactor,
    g + (255 - g) * lightFactor,
    b + (255 - b) * lightFactor
  );
  const highlightHex = toHex(
    r + (255 - r) * highlightFactor,
    g + (255 - g) * highlightFactor,
    b + (255 - b) * highlightFactor
  );
  const midDarkHex = toHex(r * 0.85, g * 0.85, b * 0.85);
  const deepShadeHex = toHex(r * 0.68, g * 0.68, b * 0.68);

  let sheenOpacity = isDark ? 0.22 : 0.36;
  let sheenColor = isDark ? 'rgba(255,255,255,0.38)' : 'rgba(255,255,255,0.72)';

  if (lighting === 'warm') {
    sheenColor = isDark ? 'rgba(253,230,138,0.24)' : 'rgba(254,243,199,0.82)';
    sheenOpacity = isDark ? 0.24 : 0.42;
  } else if (lighting === 'bright') {
    sheenColor = '#FFFFFF';
    sheenOpacity = isDark ? 0.32 : 0.56;
  } else if (lighting === 'dim') {
    sheenColor = 'rgba(255,255,255,0.22)';
    sheenOpacity = 0.16;
  }

  return {
    baseHex: clean,
    isDark,
    isWhite,
    lightHex,
    highlightHex,
    midDarkHex,
    deepShadeHex,
    mainStroke: isDark ? toHex(r + 24, g + 24, b + 28) : isWhite ? '#cbd5e1' : toHex(r * 0.68, g * 0.68, b * 0.68),
    stitchStroke: isDark ? toHex(r + 52, g + 52, b + 58) : isWhite ? '#94a3b8' : toHex(r * 0.62, g * 0.62, b * 0.62),
    foldShadow: isDark ? 'rgba(0,0,0,0.44)' : 'rgba(120,108,92,0.09)',
    sheenColor,
    sheenOpacity,
  };
}
