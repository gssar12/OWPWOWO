import {
  PantsDesignDetails,
  PantsMeasurements,
} from '../types';
import {
  CanonicalPantsCutId,
  getPantsCutOption,
  resolveCanonicalPantsCutId,
} from '../data/pantsOptions';

export type PantsPreviewViewSide = 'front' | 'side' | 'back';
export type PantsPreviewZoom = 'fit' | 'waist' | 'legs' | 'hem';
export type PantsPreviewLighting = 'natural' | 'warm' | 'bright' | 'dim';
export type PantsBreakType = 'none' | 'half' | 'full';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface PantsPalette {
  litBase: string;
  luminance: number;
  isDark: boolean;
  isVeryDark: boolean;
  isVeryLight: boolean;
  shadeColor: string;
  deepShadeColor: string;
  warmTintColor: string;
  cavityColor: string;
  highlightColor: string;
  seamStroke: string;
  subtleSeam: string;
  stitchStroke: string;
  foldShadow: string;
  foldHighlight: string;
  textureStroke: string;
  textureHighlight: string;
  liningLight: string;
  liningDark: string;
  buttonFill: string;
  buttonHighlight: string;
  buttonRim: string;
  buttonThread: string;
  sheenIntensity: number;
  innerHemEdge: string;
  rimHighlight: string;
  bounceFill: string;
  opticalEdge: string;
  silkLining: string;
  silkLiningAccent: string;
  innerWallShadow: string;
}

export interface PantsFabricPhysics {
  sheenMultiplier: number;
  weaveOpacity: number;
  grainSlope: number;
  drapeSoftness: number;
  creaseSharpness: number;
  specularWidth: number;
  labelAr: string;
}

export interface PantsInteriorLiningGeometry {
  waistCurtainPath: string;
  kneeLiningPaths: string[];
  pinkedEdgePaths: string[];
  crotchStayPath: string;
  heelGuardPaths: string[];
  callouts: Array<{
    id: 'curtain' | 'knee_lining' | 'crotch_stay' | 'heel_guard';
    anchorX: number;
    anchorY: number;
    labelX: number;
    labelY: number;
    text: string;
    align: 'start' | 'end';
  }>;
}

export interface PantsDimensions {
  canonicalCut: CanonicalPantsCutId;
  waistHalf: number;
  hipHalf: number;
  thighOuterX: number;
  kneeOuterX: number;
  calfOuterX: number;
  hemOuterX: number;
  kneeInnerX: number;
  calfInnerX: number;
  hemInnerX: number;
  crotchInnerHalf: number;
  hemY: number;
  breakType: PantsBreakType;
  isStraight: boolean;
  frontRiseShift: number;
  pleatCount: number;
  waistTopFront: number;
  waistTopBack: number;
  waistHeight: number;
  hipY: number;
  crotchY: number;
  kneeY: number;
  calfY: number;
  outerKneeCtl: number;
  outerCalfCtl: number;
  innerLegCtl: number;
  breakFlare: number;
  hemDip: number;
  elasticBlouse: number;
}

export interface PantsHotspotPin {
  id: 'waist' | 'pocket' | 'crease' | 'hem';
  zoom: PantsPreviewZoom;
  x: number;
  y: number;
  label: string;
}

export interface PantsSideProfileGeometry {
  bodyPath: string;
  waistbandPath: string;
  centerX: number;
  waistTop: number;
  waistBottom: number;
  hipY: number;
  crotchY: number;
  kneeY: number;
  hemY: number;
  frontWaistX: number;
  backWaistX: number;
  frontHipX: number;
  backSeatX: number;
  frontThighX: number;
  backThighX: number;
  frontKneeX: number;
  backKneeX: number;
  frontHemX: number;
  backHemX: number;
  sideSeamTopX: number;
  sideSeamHipX: number;
  sideSeamKneeX: number;
  sideSeamHemX: number;
  hemWidth: number;
  pocketTopX: number;
  pocketTopY: number;
  pocketBotX: number;
  pocketBotY: number;
  cargoRect: { x: number; y: number; width: number; height: number };
  backPocketY: number;
  riseHeightPx: number;
  breakFoldDepth: number;
  shoeAnkleX: number;
  shoeToeX: number;
  shoeBaseY: number;
}

export const PANTS_CANVAS_WIDTH = 280;
export const PANTS_CANVAS_HEIGHT = 420;
export const PANTS_CENTER_X = 140;

export const VIEWBOX_PRESETS: Record<
  PantsPreviewZoom,
  { box: [number, number, number, number]; label: string }
> = {
  fit: { box: [0, -14, 280, 434], label: 'كامل' },
  waist: { box: [28, -14, 224, 204], label: 'الخصر' },
  legs: { box: [26, 132, 228, 196], label: 'الساق' },
  hem: { box: [32, 268, 216, 148], label: 'الحافة' },
};

export function getZoomViewBox(
  zoom: PantsPreviewZoom,
  pocketStyle?: string,
  viewSide: PantsPreviewViewSide = 'front'
): [number, number, number, number] {
  if (zoom === 'fit') {
    return [0, -14, 280, 434];
  }
  if (viewSide === 'side') {
    if (zoom === 'waist') {
      return pocketStyle === 'side_cargo' ? [52, -14, 176, 254] : [56, -14, 168, 204];
    }
    if (zoom === 'legs') {
      return [56, 132, 168, 196];
    }
    return [46, 270, 196, 148];
  }
  if (zoom === 'waist' && pocketStyle === 'side_cargo') {
    return [20, -14, 240, 258];
  }
  return VIEWBOX_PRESETS[zoom].box;
}

export function getPantsLightingBackdropClass(lighting: PantsPreviewLighting): string {
  switch (lighting) {
    case 'warm':
      return 'bg-[radial-gradient(ellipse_at_50%_14%,rgba(255,220,162,0.38)_0%,rgba(218,162,92,0.1)_48%,rgba(34,20,10,0.06)_100%)] dark:bg-[radial-gradient(ellipse_at_50%_14%,rgba(214,158,86,0.24)_0%,rgba(120,76,34,0.1)_50%,rgba(8,10,14,0.35)_100%)]';
    case 'bright':
      return 'bg-[radial-gradient(ellipse_at_50%_10%,rgba(255,255,255,0.68)_0%,rgba(244,248,252,0.24)_52%,rgba(20,60,66,0.02)_100%)] dark:bg-[radial-gradient(ellipse_at_50%_10%,rgba(220,238,244,0.22)_0%,rgba(44,78,90,0.1)_52%,rgba(8,16,22,0.12)_100%)]';
    case 'dim':
      return 'bg-[radial-gradient(ellipse_at_50%_30%,rgba(255,244,224,0.06)_0%,rgba(16,30,36,0.18)_62%,rgba(8,16,22,0.32)_100%)] dark:bg-[radial-gradient(ellipse_at_50%_28%,rgba(197,160,89,0.08)_0%,rgba(5,10,15,0.42)_65%,rgba(2,5,8,0.68)_100%)]';
    case 'natural':
    default:
      return 'bg-[radial-gradient(ellipse_at_50%_12%,rgba(255,252,244,0.32)_0%,rgba(232,220,198,0.08)_55%,rgba(21,74,82,0.03)_100%)] dark:bg-[radial-gradient(ellipse_at_50%_12%,rgba(120,211,220,0.06)_0%,rgba(21,74,82,0.08)_55%,rgba(5,11,16,0.22)_100%)]';
  }
}

export function parseHexRgb(hex: string): RgbColor {
  const clean = (hex || '#1B2D48').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 27, g: 45, b: 72 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clampVal = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clampVal(r), clampVal(g), clampVal(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function mixColors(hexA: string, hexB: string, ratioB: number): string {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  const t = Math.max(0, Math.min(1, ratioB));
  return rgbToHex(
    a.r * (1 - t) + b.r * t,
    a.g * (1 - t) + b.g * t,
    a.b * (1 - t) + b.b * t
  );
}

export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = parseHexRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function toCm(value: number | undefined, unit?: string): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return undefined;
  return unit === 'inch' ? value * 2.54 : value;
}

export function buildPantsPalette(
  fabricColor: string,
  lighting: PantsPreviewLighting
): PantsPalette {
  const rawColor = fabricColor || '#1B2D48';
  const litBase =
    lighting === 'warm'
      ? mixColors(rawColor, '#FFF1D6', 0.09)
      : lighting === 'bright'
      ? mixColors(rawColor, '#FFFFFF', 0.07)
      : lighting === 'dim'
      ? mixColors(rawColor, '#0A101D', 0.16)
      : rawColor;

  const lum = getRelativeLuminance(litBase);
  const isDark = lum < 0.38;
  const isVeryDark = lum < 0.14;
  const isVeryLight = lum > 0.84;

  // Use warm umber shadow targets for ivory/beige/cream fabrics so they stay luxurious, never muddy gray
  const shadowTarget =
    lighting === 'warm'
      ? '#2B1B11'
      : isVeryLight
      ? '#6B5D4D'
      : '#0B1220';
  const highlightTarget = lighting === 'warm' ? '#FFF6E2' : '#FFFFFF';

  const shadeColor = isDark
    ? mixColors(litBase, '#020617', isVeryDark ? 0.36 : 0.44)
    : mixColors(litBase, shadowTarget, isVeryLight ? 0.22 : 0.24);

  const deepShadeColor = isDark
    ? mixColors(litBase, '#000000', isVeryDark ? 0.56 : 0.66)
    : mixColors(litBase, shadowTarget, isVeryLight ? 0.35 : 0.4);

  const warmTintColor = isVeryLight
    ? mixColors(litBase, '#E8DAC2', 0.22)
    : isDark
    ? mixColors(litBase, '#334155', 0.14)
    : mixColors(litBase, '#F5EFE3', 0.08);

  const cavityColor = isDark
    ? mixColors(litBase, '#000000', 0.8)
    : mixColors(litBase, isVeryLight ? '#4A3F33' : '#09111E', isVeryLight ? 0.45 : 0.54);

  const highlightColor = isDark
    ? mixColors(litBase, highlightTarget, isVeryDark ? 0.25 : 0.2)
    : mixColors(litBase, highlightTarget, lighting === 'bright' ? 0.58 : 0.45);

  const seamStroke = isDark
    ? mixColors(litBase, '#DCE6EE', isVeryDark ? 0.28 : 0.26)
    : mixColors(litBase, isVeryLight ? '#5C4F41' : '#0F172A', isVeryLight ? 0.44 : 0.42);

  const subtleSeam = isDark
    ? mixColors(litBase, '#E2E8F0', 0.16)
    : mixColors(litBase, isVeryLight ? '#6B5D4D' : '#0F172A', isVeryLight ? 0.24 : 0.24);

  const stitchStroke = isDark
    ? isVeryDark
      ? 'rgba(226, 232, 240, 0.32)'
      : 'rgba(226, 232, 240, 0.25)'
    : isVeryLight
    ? 'rgba(92, 79, 65, 0.42)'
    : 'rgba(15, 23, 42, 0.27)';

  const foldShadow = isDark
    ? 'rgba(0, 0, 0, 0.48)'
    : isVeryLight
    ? 'rgba(92, 75, 56, 0.26)'
    : 'rgba(15, 23, 42, 0.21)';

  const foldHighlight = isDark
    ? isVeryDark
      ? 'rgba(226, 234, 244, 0.14)'
      : 'rgba(255, 255, 255, 0.11)'
    : 'rgba(255, 255, 255, 0.48)';

  const textureStroke = isDark
    ? 'rgba(255, 255, 255, 0.085)'
    : isVeryLight
    ? 'rgba(92, 79, 65, 0.11)'
    : 'rgba(15, 23, 42, 0.065)';

  const textureHighlight = isDark
    ? 'rgba(255, 255, 255, 0.055)'
    : 'rgba(255, 255, 255, 0.28)';

  const liningLight = isDark
    ? mixColors(litBase, '#ECE7DC', 0.28)
    : mixColors(litBase, '#FBF7F0', 0.8);

  const liningDark = isDark
    ? mixColors(litBase, '#101820', 0.45)
    : mixColors(litBase, '#D8CCB8', 0.36);

  // Micro-contrast horn buttons readable even on jet black and midnight navy
  const buttonFill = isDark ? (isVeryDark ? '#324150' : '#263445') : '#3D3025';
  const buttonHighlight = isDark ? '#CBD5E1' : '#967C64';
  const buttonRim = isDark ? '#94A3B8' : '#231A13';
  const buttonThread = isDark ? '#E2E8F0' : '#F5EFE6';

  const sheenIntensity =
    lighting === 'bright'
      ? isDark
        ? 0.31
        : 0.33
      : lighting === 'warm'
      ? isDark
        ? 0.23
        : 0.26
      : lighting === 'dim'
      ? isDark
        ? 0.18
        : 0.19
      : isDark
      ? 0.25
      : 0.27;

  const innerHemEdge = isDark
    ? 'rgba(255, 255, 255, 0.16)'
    : 'rgba(255, 255, 255, 0.56)';

  const rimHighlight = isDark
    ? isVeryDark
      ? 'rgba(226, 234, 244, 0.24)'
      : 'rgba(226, 232, 240, 0.18)'
    : 'rgba(255, 255, 255, 0.42)';

  // Warm ambient bounce fill on shadowed leg flank for realistic 3D studio lighting
  const bounceFill = isDark
    ? mixColors(litBase, lighting === 'warm' ? '#D6B88C' : '#9EB4C2', isVeryDark ? 0.16 : 0.12)
    : mixColors(litBase, lighting === 'warm' ? '#F5E4C8' : '#E7DFD1', 0.24);

  // Soft optical silhouette edge (eliminates harsh cartoon outlines while preserving crisp read)
  const opticalEdge = isDark
    ? mixColors(litBase, '#CBD5E1', isVeryDark ? 0.2 : 0.16)
    : mixColors(litBase, isVeryLight ? '#786856' : '#1E293B', isVeryLight ? 0.34 : 0.3);

  // Savile-Row champagne Bemberg cupro silk lining tokens
  const silkLining = isDark ? '#E9D9BE' : '#F4E8D4';
  const silkLiningAccent = isDark ? '#C8A562' : '#A68344';

  // Shadowed interior rear cloth wall peeking through open cylindrical hems
  const innerWallShadow = isDark
    ? mixColors(litBase, '#000000', 0.68)
    : mixColors(litBase, isVeryLight ? '#5A4D3E' : '#0F172A', isVeryLight ? 0.38 : 0.46);

  return {
    litBase,
    luminance: lum,
    isDark,
    isVeryDark,
    isVeryLight,
    shadeColor,
    deepShadeColor,
    warmTintColor,
    cavityColor,
    highlightColor,
    seamStroke,
    subtleSeam,
    stitchStroke,
    foldShadow,
    foldHighlight,
    textureStroke,
    textureHighlight,
    liningLight,
    liningDark,
    buttonFill,
    buttonHighlight,
    buttonRim,
    buttonThread,
    sheenIntensity,
    innerHemEdge,
    rimHighlight,
    bounceFill,
    opticalEdge,
    silkLining,
    silkLiningAccent,
    innerWallShadow,
  };
}

export function getFabricPhysicsProfile(fabricType?: string): PantsFabricPhysics {
  switch (fabricType) {
    case 'cotton_twill':
      return {
        sheenMultiplier: 0.72,
        weaveOpacity: 0.94,
        grainSlope: 0.08,
        drapeSoftness: 0.62,
        creaseSharpness: 0.92,
        specularWidth: 0.44,
        labelAr: 'قطن تويل مصقول',
      };
    case 'linen_summer':
      return {
        sheenMultiplier: 0.56,
        weaveOpacity: 1.0,
        grainSlope: 0.105,
        drapeSoftness: 1.18,
        creaseSharpness: 0.6,
        specularWidth: 0.52,
        labelAr: 'كتان طبيعي صيفي',
      };
    case 'gabardine_stretch':
      return {
        sheenMultiplier: 1.26,
        weaveOpacity: 0.84,
        grainSlope: 0.052,
        drapeSoftness: 0.84,
        creaseSharpness: 1.2,
        specularWidth: 0.28,
        labelAr: 'جابردين حريري مرن',
      };
    case 'tropical_light':
      return {
        sheenMultiplier: 0.84,
        weaveOpacity: 0.92,
        grainSlope: 0.072,
        drapeSoftness: 0.94,
        creaseSharpness: 0.96,
        specularWidth: 0.4,
        labelAr: 'تروبيكال صيفي خفيف',
      };
    case 'wool_suiting':
    default:
      return {
        sheenMultiplier: 1.08,
        weaveOpacity: 0.88,
        grainSlope: 0.066,
        drapeSoftness: 0.76,
        creaseSharpness: 1.1,
        specularWidth: 0.34,
        labelAr: 'صوف إيطالي فاخر',
      };
  }
}

interface CutBaseFit {
  waistHalf: number;
  hipHalf: number;
  thighOuterX: number;
  kneeOuterX: number;
  calfOuterX: number;
  hemOuterX: number;
  kneeInnerX: number;
  calfInnerX: number;
  hemInnerX: number;
  crotchInnerHalf: number;
  hemY: number;
  breakType: PantsBreakType;
  isStraight: boolean;
}

const CUT_BASE_FITS: Record<CanonicalPantsCutId, CutBaseFit> = {
  slim_fit: {
    waistHalf: 65,
    hipHalf: 74,
    thighOuterX: 72.5,
    kneeOuterX: 57,
    calfOuterX: 51.5,
    hemOuterX: 47,
    kneeInnerX: 10,
    calfInnerX: 11.5,
    hemInnerX: 13,
    crotchInnerHalf: 2.6,
    hemY: 386,
    breakType: 'none',
    isStraight: false,
  },
  straight_fit: {
    waistHalf: 68,
    hipHalf: 79,
    thighOuterX: 78,
    kneeOuterX: 69.5,
    calfOuterX: 68.5,
    hemOuterX: 67.5,
    kneeInnerX: 8,
    calfInnerX: 8.5,
    hemInnerX: 9,
    crotchInnerHalf: 2.6,
    hemY: 388,
    breakType: 'half',
    isStraight: true,
  },
  tapered_fit: {
    waistHalf: 68,
    hipHalf: 83,
    thighOuterX: 82,
    kneeOuterX: 64.5,
    calfOuterX: 55.5,
    hemOuterX: 48.5,
    kneeInnerX: 9.5,
    calfInnerX: 11,
    hemInnerX: 12.5,
    crotchInnerHalf: 2.5,
    hemY: 386,
    breakType: 'none',
    isStraight: false,
  },
  wide_fit: {
    waistHalf: 71,
    hipHalf: 86,
    thighOuterX: 85.5,
    kneeOuterX: 78,
    calfOuterX: 76.5,
    hemOuterX: 75,
    kneeInnerX: 6.5,
    calfInnerX: 7,
    hemInnerX: 7.5,
    crotchInnerHalf: 2.4,
    hemY: 390,
    breakType: 'full',
    isStraight: true,
  },
  regular_fit: {
    waistHalf: 68,
    hipHalf: 79,
    thighOuterX: 78,
    kneeOuterX: 66,
    calfOuterX: 61.5,
    hemOuterX: 57.5,
    kneeInnerX: 8.5,
    calfInnerX: 10,
    hemInnerX: 11,
    crotchInnerHalf: 2.6,
    hemY: 388,
    breakType: 'half',
    isStraight: false,
  },
};

export function computePantsDimensions(
  design: Pick<PantsDesignDetails, 'cutStyle' | 'riseStyle' | 'pleatStyle' | 'hemStyle'>,
  measurements?: Partial<PantsMeasurements> | null,
  overrideCut?: CanonicalPantsCutId
): PantsDimensions {
  const canonicalCut = overrideCut || resolveCanonicalPantsCutId(design.cutStyle);
  const baseFit = CUT_BASE_FITS[canonicalCut];

  const unit = measurements?.unit;
  const waistCm = toCm(measurements?.waist, unit);
  const hipCm = toCm(measurements?.hips, unit);
  const thighCm = toCm(measurements?.thigh, unit);
  const kneeCm = toCm(measurements?.knee, unit);
  const hemCm = toCm(measurements?.hemWidth, unit);
  const lengthCm = toCm(measurements?.length, unit);

  const waistDelta = waistCm ? clamp((waistCm - 88) * 0.22, -6, 7) : 0;
  const hipDelta = hipCm ? clamp((hipCm - 102) * 0.22, -6, 7) : 0;
  const thighDelta = thighCm ? clamp((thighCm - 60) * 0.26, -5, 6) : 0;
  const kneeDelta = kneeCm ? clamp((kneeCm - 44) * 0.24, -4, 5) : 0;
  const hemDelta = hemCm ? clamp((hemCm - 20.5) * 0.9, -6, 7) : 0;
  const lengthDelta = lengthCm ? clamp((lengthCm - 103) * 0.7, -14, 7) : 0;

  const frontRiseShift =
    design.riseStyle === 'high_rise' ? -7 : design.riseStyle === 'low_rise' ? 8 : 0;

  const pleatCount =
    design.pleatStyle === 'double_pleats'
      ? 2
      : design.pleatStyle === 'single_pleat'
      ? 1
      : 0;

  const waistHalf = clamp(baseFit.waistHalf + waistDelta, 58, 78);
  const hipHalf = clamp(
    Math.max(waistHalf + 6, baseFit.hipHalf + hipDelta + (pleatCount > 0 ? 1.8 : 0)),
    66,
    92
  );
  const thighOuterX = clamp(
    Math.max(hipHalf - 1.5, baseFit.thighOuterX + thighDelta + (pleatCount > 0 ? 2 : 0)),
    65,
    91
  );
  const kneeOuterX = clamp(baseFit.kneeOuterX + kneeDelta, 50, 84);
  const calfOuterX = clamp(baseFit.calfOuterX + (kneeDelta + hemDelta) * 0.45, 45, 82);
  let hemOuterX = clamp(baseFit.hemOuterX + hemDelta, 42, 80);
  let hemInnerX = baseFit.hemInnerX;
  let hemY = clamp(baseFit.hemY + lengthDelta, 354, 394);
  let breakType: PantsBreakType = baseFit.breakType;

  if (design.hemStyle === 'cropped_hem') {
    hemY = 360;
    breakType = 'none';
  } else if (design.hemStyle === 'elastic_hem') {
    hemY = 382;
    hemOuterX = Math.max(41, hemOuterX - 8);
    hemInnerX = Math.min(16, hemInnerX + 2.5);
    breakType = 'none';
  }

  const waistHeight = 22;
  const waistTopFront = 45 + frontRiseShift;
  const waistTopBack = 42 + frontRiseShift;
  const hipY = 136 + frontRiseShift * 0.35;
  const crotchY = 166 + frontRiseShift * 0.35;
  const kneeY = 278;
  const calfY = 336;

  return {
    canonicalCut,
    waistHalf,
    hipHalf,
    thighOuterX,
    kneeOuterX,
    calfOuterX,
    hemOuterX,
    kneeInnerX: baseFit.kneeInnerX,
    calfInnerX: baseFit.calfInnerX,
    hemInnerX,
    crotchInnerHalf: baseFit.crotchInnerHalf,
    hemY,
    breakType,
    isStraight: baseFit.isStraight,
    frontRiseShift,
    pleatCount,
    waistTopFront,
    waistTopBack,
    waistHeight,
    hipY,
    crotchY,
    kneeY,
    calfY,
    outerKneeCtl: baseFit.isStraight ? 0.6 : 2.6,
    outerCalfCtl: baseFit.isStraight ? 0.4 : 1.3,
    innerLegCtl: baseFit.isStraight ? 0.3 : 1.0,
    breakFlare: breakType === 'full' ? 2.6 : breakType === 'half' ? 1.2 : 0,
    hemDip: breakType === 'full' ? 4.4 : breakType === 'half' ? 3.0 : 2.2,
    elasticBlouse: design.hemStyle === 'elastic_hem' ? 5.2 : 0,
  };
}

export function buildPantsBodyPath(
  dims: PantsDimensions,
  viewSide: 'front' | 'back' = 'front',
  cx: number = PANTS_CENTER_X
): string {
  const waistTop = viewSide === 'back' ? dims.waistTopBack : dims.waistTopFront;
  const waistBottom = waistTop + dims.waistHeight;
  const { hipY, crotchY, kneeY, calfY, hemY } = dims;
  const wL = cx - dims.waistHalf;
  const wR = cx + dims.waistHalf;
  const hL = cx - dims.hipHalf;
  const hR = cx + dims.hipHalf;
  const leftLegMidBot = cx - (dims.hemOuterX + dims.hemInnerX) / 2;
  const rightLegMidBot = cx + (dims.hemOuterX + dims.hemInnerX) / 2;

  return `
    M ${wL} ${waistBottom}
    C ${wL - 3.5} ${waistBottom + 22}, ${hL - 0.6} ${hipY - 26}, ${hL} ${hipY}
    C ${cx - dims.thighOuterX} ${hipY + 34}, ${cx - dims.kneeOuterX - dims.outerKneeCtl} ${kneeY - 40}, ${cx - dims.kneeOuterX} ${kneeY}
    C ${cx - dims.kneeOuterX + dims.outerCalfCtl * 0.5} ${kneeY + 24}, ${cx - dims.calfOuterX - dims.outerCalfCtl} ${calfY - 18}, ${cx - dims.calfOuterX} ${calfY}
    C ${cx - dims.calfOuterX - dims.elasticBlouse * 0.4} ${calfY + 20}, ${cx - dims.hemOuterX - dims.breakFlare - dims.elasticBlouse} ${hemY - 16}, ${cx - dims.hemOuterX - dims.breakFlare * 0.5} ${hemY}
    Q ${leftLegMidBot} ${hemY + dims.hemDip}, ${cx - dims.hemInnerX} ${hemY - 0.8}
    C ${cx - dims.hemInnerX} ${hemY - 18}, ${cx - dims.calfInnerX + dims.innerLegCtl * 0.5} ${calfY + 20}, ${cx - dims.calfInnerX} ${calfY}
    C ${cx - dims.calfInnerX} ${calfY - 18}, ${cx - dims.kneeInnerX + dims.innerLegCtl} ${kneeY + 24}, ${cx - dims.kneeInnerX} ${kneeY}
    C ${cx - dims.kneeInnerX - 1.2} ${kneeY - 38}, ${cx - dims.crotchInnerHalf - 2.6} ${crotchY + 32}, ${cx - dims.crotchInnerHalf} ${crotchY + 6}
    Q ${cx} ${crotchY - 1.5}, ${cx + dims.crotchInnerHalf} ${crotchY + 6}
    C ${cx + dims.crotchInnerHalf + 2.6} ${crotchY + 32}, ${cx + dims.kneeInnerX + 1.2} ${kneeY - 38}, ${cx + dims.kneeInnerX} ${kneeY}
    C ${cx + dims.kneeInnerX - dims.innerLegCtl} ${kneeY + 24}, ${cx + dims.calfInnerX} ${calfY - 18}, ${cx + dims.calfInnerX} ${calfY}
    C ${cx + dims.calfInnerX - dims.innerLegCtl * 0.5} ${calfY + 20}, ${cx + dims.hemInnerX} ${hemY - 18}, ${cx + dims.hemInnerX} ${hemY - 0.8}
    Q ${rightLegMidBot} ${hemY + dims.hemDip}, ${cx + dims.hemOuterX + dims.breakFlare * 0.5} ${hemY}
    C ${cx + dims.hemOuterX + dims.breakFlare + dims.elasticBlouse} ${hemY - 16}, ${cx + dims.calfOuterX + dims.elasticBlouse * 0.4} ${calfY + 20}, ${cx + dims.calfOuterX} ${calfY}
    C ${cx + dims.calfOuterX + dims.outerCalfCtl} ${calfY - 18}, ${cx + dims.kneeOuterX - dims.outerCalfCtl * 0.5} ${kneeY + 24}, ${cx + dims.kneeOuterX} ${kneeY}
    C ${cx + dims.kneeOuterX + dims.outerKneeCtl} ${kneeY - 40}, ${cx + dims.thighOuterX} ${hipY + 34}, ${hR} ${hipY}
    C ${hR + 0.6} ${hipY - 26}, ${wR + 3.5} ${waistBottom + 22}, ${wR} ${waistBottom}
    Z
  `;
}

export function buildWaistbandPath(
  dims: PantsDimensions,
  viewSide: 'front' | 'back' = 'front',
  cx: number = PANTS_CENTER_X
): string {
  const waistTop = viewSide === 'back' ? dims.waistTopBack : dims.waistTopFront;
  const waistBottom = waistTop + dims.waistHeight;
  const wL = cx - dims.waistHalf;
  const wR = cx + dims.waistHalf;

  if (viewSide === 'back') {
    return `
      M ${wL + 1} ${waistTop + 2.6}
      Q ${cx - dims.waistHalf * 0.45} ${waistTop + 1.2}, ${cx - 5.2} ${waistTop}
      L ${cx} ${waistTop + 8.5}
      L ${cx + 5.2} ${waistTop}
      Q ${cx + dims.waistHalf * 0.45} ${waistTop + 1.2}, ${wR - 1} ${waistTop + 2.6}
      L ${wR} ${waistBottom}
      Q ${cx} ${waistBottom + 3.2}, ${wL} ${waistBottom}
      Z
    `;
  }

  return `
    M ${wL + 1} ${waistTop + 2.4}
    Q ${cx} ${waistTop - 0.8}, ${wR - 1} ${waistTop + 2.4}
    L ${wR} ${waistBottom}
    Q ${cx} ${waistBottom + 3.2}, ${wL} ${waistBottom}
    Z
  `;
}

/**
 * True anatomical side profile (facing RIGHT: front on +X, seat/back on -X)
 * Exposes rise height, seat contour, pocket slant/cargo gusset depth, hem thickness & shoe break.
 */
export function buildSideProfileGeometry(
  dims: PantsDimensions,
  design: Pick<PantsDesignDetails, 'hemStyle' | 'pocketStyle' | 'pleatStyle'>
): PantsSideProfileGeometry {
  const centerX = 140;
  const waistTop = dims.waistTopFront;
  const waistBottom = waistTop + dims.waistHeight;
  const hipY = dims.hipY;
  const crotchY = dims.crotchY;
  const kneeY = dims.kneeY;
  const hemY = dims.hemY;

  // Balanced Savile-Row menswear side profile (natural seat curve + clean vertical drape plumb line)
  const waistProfileHalf = clamp(dims.waistHalf * 0.54, 34, 42);
  const frontHipX = centerX + waistProfileHalf + 3.5 + (dims.pleatCount > 0 ? 1.8 : 0);
  const backSeatX = centerX - waistProfileHalf - clamp(7.5 + (dims.hipHalf - dims.waistHalf) * 0.32, 7.5, 12.5);

  const legWidthKnee = clamp((dims.kneeOuterX - dims.kneeInnerX) * 0.86, 40, 66);
  const legWidthHem = clamp((dims.hemOuterX - dims.hemInnerX) * 0.92, 30, 58);

  const frontWaistX = centerX + waistProfileHalf;
  const backWaistX = centerX - waistProfileHalf;
  const frontThighX = frontHipX - 1;
  const backThighX = backSeatX + 4.5;

  // Plumb line aligned subtly forward of waist center for crisp tailored drape
  const legCenterX = centerX + 2;
  const frontKneeX = legCenterX + legWidthKnee * 0.5;
  const backKneeX = legCenterX - legWidthKnee * 0.5;

  const elasticTaper = design.hemStyle === 'elastic_hem' ? 4.5 : 0;
  const frontHemX = legCenterX + (legWidthHem - elasticTaper) * 0.5 + 1;
  const backHemX = legCenterX - (legWidthHem - elasticTaper) * 0.5;

  const sideSeamTopX = centerX + 1.5;
  const sideSeamHipX = centerX + 3.0;
  const sideSeamKneeX = legCenterX + 1.5;
  const sideSeamHemX = legCenterX + 1.0;

  const breakFoldDepth =
    dims.breakType === 'full' ? 6.0 : dims.breakType === 'half' ? 3.5 : 0;
  const blouseX = design.hemStyle === 'elastic_hem' ? 3.6 : 0;

  const bodyPath = `
    M ${backWaistX} ${waistBottom - 3}
    C ${backWaistX - 4.5} ${waistBottom + 20}, ${backSeatX - 1.5} ${hipY - 22}, ${backSeatX} ${hipY + 2}
    C ${backSeatX + 1.5} ${hipY + 34}, ${backThighX - 1} ${crotchY + 38}, ${backKneeX - 1} ${kneeY}
    C ${backKneeX - 0.8} ${kneeY + 38}, ${backHemX - blouseX * 0.7} ${hemY - 24}, ${backHemX} ${hemY + 1.5}
    Q ${legCenterX + 1} ${hemY + 4.2}, ${frontHemX + (breakFoldDepth > 0 ? 4.0 : 0)} ${hemY - 0.5}
    C ${frontHemX + breakFoldDepth * 0.65 + blouseX} ${hemY - 20}, ${frontKneeX + 1.0} ${kneeY + 38}, ${frontKneeX} ${kneeY}
    C ${frontKneeX + 1.5} ${kneeY - 40}, ${frontThighX + 1} ${hipY + 32}, ${frontHipX} ${hipY}
    C ${frontHipX + 1.2} ${hipY - 24}, ${frontWaistX + 2.0} ${waistBottom + 20}, ${frontWaistX} ${waistBottom + 1.5}
    Z
  `;

  // Slight angled Savile-Row waistband rising gently higher at the back seat
  const waistbandPath = `
    M ${backWaistX + 1.0} ${waistTop - 4.2}
    Q ${centerX} ${waistTop - 1.2}, ${frontWaistX - 0.8} ${waistTop + 2.2}
    L ${frontWaistX} ${waistBottom + 1.5}
    Q ${centerX} ${waistBottom + 0.5}, ${backWaistX} ${waistBottom - 3}
    Z
  `;

  const cargoHeight = 64;
  const cargoWidth = clamp(legWidthKnee * 0.66, 32, 44);
  const cargoRect = {
    x: sideSeamHipX - cargoWidth * 0.45,
    y: hipY + 18,
    width: cargoWidth,
    height: cargoHeight,
  };

  return {
    bodyPath,
    waistbandPath,
    centerX,
    waistTop,
    waistBottom,
    hipY,
    crotchY,
    kneeY,
    hemY,
    frontWaistX,
    backWaistX,
    frontHipX,
    backSeatX,
    frontThighX,
    backThighX,
    frontKneeX,
    backKneeX,
    frontHemX,
    backHemX,
    sideSeamTopX,
    sideSeamHipX,
    sideSeamKneeX,
    sideSeamHemX,
    hemWidth: frontHemX - backHemX,
    pocketTopX: sideSeamTopX + 2.5,
    pocketTopY: waistBottom + 5,
    pocketBotX: design.pocketStyle === 'straight_besom' ? sideSeamHipX + 2.5 : sideSeamHipX + 12.5,
    pocketBotY: waistBottom + 54,
    cargoRect,
    backPocketY: waistBottom + 42,
    riseHeightPx: Math.round(crotchY - waistTop),
    breakFoldDepth,
    shoeAnkleX: backHemX + 2,
    shoeToeX: frontHemX + 36,
    shoeBaseY: Math.min(402, Math.max(hemY + 14, 396)),
  };
}

export function getHotspotPins(
  viewSide: PantsPreviewViewSide,
  dims: PantsDimensions,
  design: Pick<PantsDesignDetails, 'pocketStyle'>,
  sideGeo: PantsSideProfileGeometry,
  cx: number = PANTS_CENTER_X
): PantsHotspotPin[] {
  if (viewSide === 'side') {
    return [
      {
        id: 'waist',
        zoom: 'waist',
        x: sideGeo.sideSeamTopX,
        y: sideGeo.waistTop + dims.waistHeight * 0.55,
        label: 'الارتفاع والكمر',
      },
      {
        id: 'pocket',
        zoom: 'waist',
        x:
          design.pocketStyle === 'side_cargo'
            ? sideGeo.cargoRect.x + sideGeo.cargoRect.width * 0.5
            : sideGeo.pocketBotX - 4,
        y:
          design.pocketStyle === 'side_cargo'
            ? sideGeo.cargoRect.y + sideGeo.cargoRect.height * 0.45
            : sideGeo.pocketBotY - 14,
        label: 'الجيب الجانبي',
      },
      {
        id: 'hem',
        zoom: 'hem',
        x: sideGeo.frontHemX + 2,
        y: sideGeo.hemY - 14,
        label: 'الوقفة والحافة',
      },
    ];
  }

  const waistTop = viewSide === 'back' ? dims.waistTopBack : dims.waistTopFront;
  const waistBottom = waistTop + dims.waistHeight;

  if (viewSide === 'back') {
    return [
      {
        id: 'waist',
        zoom: 'waist',
        x: cx,
        y: waistTop + dims.waistHeight * 0.5,
        label: 'الكمر الخلفي',
      },
      {
        id: 'pocket',
        zoom: 'waist',
        x: cx + dims.hipHalf * 0.46,
        y: waistBottom + 44,
        label: 'الجيب الخلفي',
      },
      {
        id: 'hem',
        zoom: 'hem',
        x: cx - (dims.hemOuterX + dims.hemInnerX) * 0.5,
        y: dims.hemY - 14,
        label: 'الحافة السفلية',
      },
    ];
  }

  return [
    {
      id: 'waist',
      zoom: 'waist',
      x: cx,
      y: waistTop + dims.waistHeight * 0.5,
      label: 'الكمر والإغلاق',
    },
    {
      id: 'pocket',
      zoom: 'waist',
      x:
        design.pocketStyle === 'side_cargo'
          ? cx - dims.thighOuterX + 6
          : cx - dims.hipHalf * 0.72,
      y: design.pocketStyle === 'side_cargo' ? dims.hipY + 42 : waistBottom + 34,
      label: design.pocketStyle === 'side_cargo' ? 'الجيب الجانبي' : 'الجيب الأمامي',
    },
    {
      id: 'crease',
      zoom: 'legs',
      x: cx + (dims.kneeOuterX + dims.kneeInnerX) * 0.48,
      y: dims.kneeY - 22,
      label: 'القصة والساق',
    },
    {
      id: 'hem',
      zoom: 'hem',
      x: cx - (dims.hemOuterX + dims.hemInnerX) * 0.5,
      y: dims.hemY - 14,
      label: 'الحافة السفلية',
    },
  ];
}

export function getPantsSpecSummary(
  design: PantsDesignDetails,
  measurements?: Partial<PantsMeasurements> | null
): {
  cutEnglish: string;
  cutArabic: string;
  breakLabel: string;
  riseLabel: string;
  fabricLabel: string;
  hasAnyMeasurement: boolean;
  unitLabel: string;
} {
  const cut = getPantsCutOption(design.cutStyle);
  const unitLabel = measurements?.unit === 'inch' ? 'إنش' : 'سم';
  const hasAnyMeasurement = Boolean(
    measurements?.waist ||
      measurements?.hips ||
      measurements?.thigh ||
      measurements?.knee ||
      measurements?.length ||
      measurements?.hemWidth
  );
  const breakLabel =
    design.hemStyle === 'cropped_hem'
      ? 'قصيرة فوق الكاحل (No Break)'
      : design.hemStyle === 'elastic_hem'
      ? 'أسورة مطاطية محكمة'
      : cut.fitProfile.breakOnShoe;
  const riseLabel =
    design.riseStyle === 'high_rise'
      ? 'خصر مرتفع'
      : design.riseStyle === 'low_rise'
      ? 'خصر منخفض'
      : 'خصر متوسط';
  return {
    cutEnglish: cut.englishName,
    cutArabic: cut.shortName,
    breakLabel,
    riseLabel,
    fabricLabel: design.fabricTypeName,
    hasAnyMeasurement,
    unitLabel,
  };
}

/**
 * Generates serrated pinking-shear zigzag path along a horizontal span (authentic Savile-Row lining finish)
 */
function buildPinkedZigzag(xStart: number, xEnd: number, y: number, toothW = 4.2, toothH = 2.6): string {
  const dir = xEnd >= xStart ? 1 : -1;
  const dist = Math.abs(xEnd - xStart);
  const steps = Math.max(4, Math.floor(dist / toothW));
  const stepX = (xEnd - xStart) / steps;
  let d = `M ${xStart.toFixed(1)} ${y.toFixed(1)}`;
  for (let i = 0; i < steps; i++) {
    const midX = xStart + stepX * (i + 0.5);
    const nextX = xStart + stepX * (i + 1);
    d += ` L ${midX.toFixed(1)} ${(y + toothH * (dir > 0 ? 1 : 1)).toFixed(1)} L ${nextX.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

/**
 * Computes anatomical Savile-Row interior construction cutaway geometry:
 * Waistband French-bearer curtain, Bemberg silk half-knee lining, crotch stay, and heel-guard tape.
 */
export function buildInteriorLiningGeometry(
  dims: PantsDimensions,
  viewSide: PantsPreviewViewSide,
  sideGeo: PantsSideProfileGeometry,
  cx: number = PANTS_CENTER_X
): PantsInteriorLiningGeometry {
  if (viewSide === 'side') {
    const liningEndY = Math.min(dims.hemY - 34, dims.kneeY + 28);
    const frontKneeX = sideGeo.frontKneeX - 2.5;
    const midKneeX = sideGeo.sideSeamKneeX + 1.5;
    const frontWaistX = sideGeo.frontWaistX - 2;
    const sideWaistX = sideGeo.sideSeamTopX - 1;

    const waistCurtainPath = `
      M ${sideGeo.backWaistX + 2.5} ${sideGeo.waistTop - 1}
      Q ${sideGeo.centerX} ${sideGeo.waistTop + 1.5}, ${sideGeo.frontWaistX - 2} ${sideGeo.waistTop + 4.5}
      L ${sideGeo.frontWaistX - 1.5} ${sideGeo.waistBottom + 1.5}
      Q ${sideGeo.centerX} ${sideGeo.waistBottom + 0.5}, ${sideGeo.backWaistX + 2} ${sideGeo.waistBottom - 1.8}
      Z
    `;

    const sideKneeLining = `
      M ${sideWaistX} ${sideGeo.waistBottom + 2}
      L ${frontWaistX} ${sideGeo.waistBottom + 3}
      C ${sideGeo.frontHipX - 1.5} ${sideGeo.hipY}, ${frontKneeX + 0.5} ${sideGeo.kneeY - 12}, ${frontKneeX - 0.5} ${liningEndY}
      L ${midKneeX} ${liningEndY}
      C ${sideGeo.sideSeamKneeX + 1} ${sideGeo.kneeY - 16}, ${sideGeo.sideSeamHipX} ${sideGeo.hipY}, ${sideWaistX} ${sideGeo.waistBottom + 2}
      Z
    `;

    const heelGuard = `
      M ${sideGeo.backHemX + 1.5} ${sideGeo.hemY - 9}
      L ${sideGeo.sideSeamHemX + 3} ${sideGeo.hemY - 8}
      L ${sideGeo.sideSeamHemX + 2.5} ${sideGeo.hemY + 0.6}
      L ${sideGeo.backHemX + 1.5} ${sideGeo.hemY + 0.8}
      Z
    `;

    return {
      waistCurtainPath,
      kneeLiningPaths: [sideKneeLining],
      pinkedEdgePaths: [buildPinkedZigzag(midKneeX, frontKneeX - 0.5, liningEndY, 4.2, 2.5)],
      crotchStayPath: `M ${sideGeo.centerX - 8} ${sideGeo.crotchY - 8} Q ${sideGeo.centerX + 4} ${sideGeo.crotchY - 14}, ${sideGeo.centerX + 14} ${sideGeo.crotchY - 2} Q ${sideGeo.centerX + 2} ${sideGeo.crotchY + 8}, ${sideGeo.centerX - 8} ${sideGeo.crotchY - 8} Z`,
      heelGuardPaths: [heelGuard],
      callouts: [
        {
          id: 'curtain',
          anchorX: sideGeo.frontWaistX - 8,
          anchorY: sideGeo.waistTop + 12,
          labelX: sideGeo.frontWaistX + 26,
          labelY: sideGeo.waistTop + 6,
          text: 'بطانة الكمر',
          align: 'start',
        },
        {
          id: 'knee_lining',
          anchorX: frontKneeX - 6,
          anchorY: dims.kneeY - 14,
          labelX: frontKneeX + 24,
          labelY: dims.kneeY - 18,
          text: 'بطانة حريرية للركبة',
          align: 'start',
        },
        {
          id: 'heel_guard',
          anchorX: sideGeo.backHemX + 6,
          anchorY: sideGeo.hemY - 4,
          labelX: sideGeo.backHemX - 24,
          labelY: sideGeo.hemY - 14,
          text: 'شريط الكعب',
          align: 'end',
        },
      ],
    };
  }

  const waistTop = viewSide === 'back' ? dims.waistTopBack : dims.waistTopFront;
  const waistBottom = waistTop + dims.waistHeight;
  const liningEndY = Math.min(dims.hemY - 34, dims.kneeY + 26);
  const wL = cx - dims.waistHalf + 3;
  const wR = cx + dims.waistHalf - 3;

  const waistCurtainPath = `
    M ${wL} ${waistTop + 4}
    Q ${cx} ${waistTop + 1.5}, ${wR} ${waistTop + 4}
    L ${wR + 0.5} ${waistBottom - 1}
    Q ${cx} ${waistBottom + 2.5}, ${wL - 0.5} ${waistBottom - 1}
    Z
  `;

  // Left & Right Bemberg silk knee lining panels (front half-lining standard in bespoke menswear)
  const lOuterTop = cx - dims.waistHalf + 5;
  const lOuterHip = cx - dims.hipHalf + 5;
  const lOuterEnd = cx - dims.kneeOuterX + 4.5;
  const lInnerEnd = cx - dims.kneeInnerX - 3.5;

  const rOuterTop = cx + dims.waistHalf - 5;
  const rOuterHip = cx + dims.hipHalf - 5;
  const rOuterEnd = cx + dims.kneeOuterX - 4.5;
  const rInnerEnd = cx + dims.kneeInnerX + 3.5;

  const leftKneeLining = `
    M ${lOuterTop} ${waistBottom + 2}
    L ${cx - 2.5} ${waistBottom + 3}
    L ${cx - dims.crotchInnerHalf - 1.5} ${dims.crotchY + 4}
    C ${cx - dims.crotchInnerHalf - 4} ${dims.crotchY + 34}, ${lInnerEnd - 1} ${dims.kneeY - 28}, ${lInnerEnd} ${liningEndY}
    L ${lOuterEnd} ${liningEndY}
    C ${lOuterEnd - 1} ${dims.kneeY - 34}, ${lOuterHip - 1} ${dims.hipY + 28}, ${lOuterHip} ${dims.hipY}
    C ${lOuterHip} ${dims.hipY - 24}, ${lOuterTop - 2} ${waistBottom + 18}, ${lOuterTop} ${waistBottom + 2}
    Z
  `;

  const rightKneeLining = `
    M ${cx + 2.5} ${waistBottom + 3}
    L ${rOuterTop} ${waistBottom + 2}
    C ${rOuterTop + 2} ${waistBottom + 18}, ${rOuterHip} ${dims.hipY - 24}, ${rOuterHip} ${dims.hipY}
    C ${rOuterHip + 1} ${dims.hipY + 28}, ${rOuterEnd + 1} ${dims.kneeY - 34}, ${rOuterEnd} ${liningEndY}
    L ${rInnerEnd} ${liningEndY}
    C ${rInnerEnd + 1} ${dims.kneeY - 28}, ${cx + dims.crotchInnerHalf + 4} ${dims.crotchY + 34}, ${cx + dims.crotchInnerHalf + 1.5} ${dims.crotchY + 4}
    Z
  `;

  // Reinforced bespoke crotch stay / saddle shield
  const crotchStayPath = `
    M ${cx} ${dims.crotchY - 16}
    C ${cx + 15} ${dims.crotchY - 12}, ${cx + 21} ${dims.crotchY + 6}, ${cx + 12} ${dims.crotchY + 20}
    Q ${cx} ${dims.crotchY + 4}, ${cx - 12} ${dims.crotchY + 20}
    C ${cx - 21} ${dims.crotchY + 6}, ${cx - 15} ${dims.crotchY - 12}, ${cx} ${dims.crotchY - 16}
    Z
  `;

  // Protective heel-guard tape inside hem
  const lHeelGuard = `
    M ${cx - dims.hemOuterX + 3.5} ${dims.hemY - 9}
    Q ${cx - (dims.hemOuterX + dims.hemInnerX) * 0.5} ${dims.hemY - 6.5}, ${cx - dims.hemInnerX - 3.5} ${dims.hemY - 9.2}
    L ${cx - dims.hemInnerX - 3.5} ${dims.hemY - 1.5}
    Q ${cx - (dims.hemOuterX + dims.hemInnerX) * 0.5} ${dims.hemY + 1.2}, ${cx - dims.hemOuterX + 3.5} ${dims.hemY - 1.5}
    Z
  `;
  const rHeelGuard = `
    M ${cx + dims.hemInnerX + 3.5} ${dims.hemY - 9.2}
    Q ${cx + (dims.hemOuterX + dims.hemInnerX) * 0.5} ${dims.hemY - 6.5}, ${cx + dims.hemOuterX - 3.5} ${dims.hemY - 9}
    L ${cx + dims.hemOuterX - 3.5} ${dims.hemY - 1.5}
    Q ${cx + (dims.hemOuterX + dims.hemInnerX) * 0.5} ${dims.hemY + 1.2}, ${cx + dims.hemInnerX + 3.5} ${dims.hemY - 1.5}
    Z
  `;

  return {
    waistCurtainPath,
    kneeLiningPaths: [leftKneeLining, rightKneeLining],
    pinkedEdgePaths: [
      buildPinkedZigzag(lOuterEnd, lInnerEnd, liningEndY, 4.4, 2.6),
      buildPinkedZigzag(rInnerEnd, rOuterEnd, liningEndY, 4.4, 2.6),
    ],
    crotchStayPath,
    heelGuardPaths: [lHeelGuard, rHeelGuard],
    callouts: [
      {
        id: 'curtain',
        anchorX: cx + dims.waistHalf * 0.65,
        anchorY: waistTop + dims.waistHeight * 0.52,
        labelX: cx + dims.waistHalf + 18,
        labelY: waistTop + 8,
        text: 'بطانة الكمر',
        align: 'start',
      },
      {
        id: 'crotch_stay',
        anchorX: cx - 8,
        anchorY: dims.crotchY - 2,
        labelX: cx - dims.hipHalf - 8,
        labelY: dims.crotchY - 16,
        text: 'دعامة الحجر',
        align: 'end',
      },
      {
        id: 'knee_lining',
        anchorX: cx + (dims.kneeOuterX + dims.kneeInnerX) * 0.5,
        anchorY: dims.kneeY - 8,
        labelX: cx + dims.kneeOuterX + 18,
        labelY: dims.kneeY - 10,
        text: 'بطانة حريرية',
        align: 'start',
      },
      {
        id: 'heel_guard',
        anchorX: cx - (dims.hemOuterX + dims.hemInnerX) * 0.5,
        anchorY: dims.hemY - 5,
        labelX: cx - dims.hemOuterX - 10,
        labelY: dims.hemY - 16,
        text: 'شريط الكعب',
        align: 'end',
      },
    ],
  };
}

/**
 * Computes a tightly magnified SVG viewBox centered at (svgX, svgY) for the 2.6× Tailoring Fabric Loupe.
 */
export function computeLoupeViewBox(
  svgX: number,
  svgY: number,
  currentViewBox: [number, number, number, number],
  zoomFactor = 2.65
): [number, number, number, number] {
  const safeZoom = Math.max(1.4, Math.min(5, zoomFactor));
  const baseSpan = Math.min(currentViewBox[2], currentViewBox[3]);
  const span = clamp(baseSpan / safeZoom, 38, 125);
  const half = span * 0.5;
  const x = clamp(svgX - half, -12, PANTS_CANVAS_WIDTH - span + 12);
  const y = clamp(svgY - half, -24, PANTS_CANVAS_HEIGHT - span + 14);
  return [x, y, span, span];
}
