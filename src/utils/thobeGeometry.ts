/**
 * Unified Thobe Geometry & Architectural Reference
 * Central coordinate systems, layer ordering, and spatial landmarks
 * for 2D SVG rendering (400x560 canvas).
 * 
 * Symmetrically balanced, fully parametric for Adult & Kids,
 * all Sleeve styles, Cuff types, Plackets, Pockets, and Regional Cuts.
 */

import { ThobeDesignOptions } from '../types';
import {
  THOBE_CUT_STYLES,
  COLLAR_STYLES,
  THOBE_SLEEVE_STYLES,
  CUFF_STYLES,
  PLACKET_STYLES,
  POCKET_STYLES,
  FABRIC_TEXTURES,
  BUTTON_MATERIALS,
  THOBE_COLORS,
  THOBE_LIGHTING_MODES,
  getThobeColorName
} from '../data/thobeDesignOptions';

/**
 * Standard Canonical Default Thobe Design (Saudi Classic baseline)
 */
export const DEFAULT_THOBE_DESIGN: ThobeDesignOptions = {
  ageCategory: 'adult',
  cutStyle: 'saudi_classic',
  cutName: 'سعودي كلاسيك أصيل',
  collarStyle: 'collar_turn_down',
  collarName: 'قلاب سعودي تقليدي',
  collarButtons: 'double',
  sleeveStyle: 'classic_straight',
  sleeveName: 'كم سعودي كلاسيك مستقيم',
  cuffStyle: 'plain',
  cuffName: 'كف عادي (سادة بدون كبك)',
  placketStyle: 'hidden_zip',
  placketName: 'سحاب مخفي فاخر',
  pocketStyle: 'external_pointed',
  pocketName: 'جيب صدر مدبب سداسي',
  thobeColor: '#FFFFFF',
  thobeColorName: 'أبيض ناصع كلاسيك',
  fabricTexture: 'semi_crisp',
  fabricTextureName: 'نصف واقف (متوازن)',
  buttonType: 'pearl',
  buttonTypeName: 'صدف طبيعي أبيض لامع',
  buttonCount: 5,
  backPleatStyle: 'straight_plain',
  lighting: 'natural',
  lightingName: 'طبيعية',
  hasEmbroidery: false,
  embroideryInitial: '',
  embroideryPlacement: 'none'
};

/**
 * Normalizes any legacy or shorthand IDs to standard catalog IDs
 */
export function resolveThobeCatalogAliases(raw: Partial<ThobeDesignOptions>): Partial<ThobeDesignOptions> {
  const patch: Partial<ThobeDesignOptions> = { ...raw };

  // Collar aliases
  if (patch.collarStyle === 'collar_kuwaiti_v') {
    patch.collarStyle = 'collar_kuwaiti';
  }

  // Pocket aliases
  if (patch.pocketStyle === 'pointed') {
    patch.pocketStyle = 'external_pointed';
  } else if (patch.pocketStyle === 'hidden_internal') {
    patch.pocketStyle = 'hidden';
  }

  // Cuff aliases
  if (patch.cuffStyle === 'plain_hem') {
    patch.cuffStyle = 'plain';
  } else if (patch.cuffStyle === 'pointed') {
    patch.cuffStyle = 'pointed_cut';
  }

  // Placket aliases
  if (patch.placketStyle === 'hidden_zipper') {
    patch.placketStyle = 'hidden_zip';
  }

  // Button material aliases
  if (patch.buttonType === 'mother_of_pearl') {
    patch.buttonType = 'pearl';
  }

  return patch;
}

/**
 * Pure Normalizer: guarantees complete, valid, non-colliding ThobeDesignOptions.
 * Resolves missing names from catalog and guarantees backward/forward compatibility with legacy orders.
 */
export function normalizeThobeDesign(
  raw?: Partial<ThobeDesignOptions> | null,
  fallbackGarmentType?: string,
  fallbackMeasurements?: { collarType?: string; cuffType?: string; pocketType?: string }
): ThobeDesignOptions {
  const sanitized = raw ? resolveThobeCatalogAliases(raw) : {};

  // 1. Infer cutStyle if missing in legacy records
  let derivedCut = sanitized.cutStyle;
  if (!derivedCut && fallbackGarmentType) {
    const gt = fallbackGarmentType.toLowerCase();
    if (gt.includes('كويتي')) derivedCut = 'kuwaiti_loose';
    else if (gt.includes('قطري')) derivedCut = 'qatari_royal';
    else if (gt.includes('إماراتي') || gt.includes('اماراتي')) derivedCut = 'emirati_clean';
    else if (gt.includes('مغربي')) derivedCut = 'moroccan_heritage';
    else if (gt.includes('مخصر') || gt.includes('سليم') || gt.includes('slim')) derivedCut = 'slim_fit';
    else if (gt.includes('أطفال') || gt.includes('اطفال') || gt.includes('ولادي')) derivedCut = 'kids_classic';
  }
  const cutStyle = derivedCut || DEFAULT_THOBE_DESIGN.cutStyle;
  const isKid = sanitized.ageCategory === 'kids' || Boolean(cutStyle?.startsWith('kids'));

  // 2. Infer collarStyle if missing in legacy records
  let derivedCollar = sanitized.collarStyle;
  if (!derivedCollar && fallbackMeasurements?.collarType) {
    const ct = fallbackMeasurements.collarType;
    if (ct.includes('كويتي')) derivedCollar = 'collar_kuwaiti';
    else if (ct.includes('صيني')) derivedCollar = 'collar_mandarin';
    else if (ct.includes('ملكي')) derivedCollar = 'collar_royal';
    else if (ct.includes('قطري')) derivedCollar = 'collar_qatari';
    else if (ct.includes('إماراتي') || ct.includes('اماراتي') || ct.includes('دائري') || ct.includes('فروخة')) derivedCollar = 'collar_emirati_round';
    else if (ct.includes('زرارين')) derivedCollar = 'collar_double_button';
    else if (ct.includes('قلاب') || ct.includes('سعودي')) derivedCollar = 'collar_turn_down';
  }
  const collarStyle = derivedCollar || DEFAULT_THOBE_DESIGN.collarStyle;

  // 3. Infer cuffStyle if missing in legacy records
  let derivedCuff = sanitized.cuffStyle;
  if (!derivedCuff && fallbackMeasurements?.cuffType) {
    const cuf = fallbackMeasurements.cuffType;
    if (cuf.includes('مربع')) derivedCuff = 'french_square';
    else if (cuf.includes('دائري')) derivedCuff = 'french_round';
    else if (cuf.includes('مدبب') || cuf.includes('مثلث')) derivedCuff = 'pointed_cut';
    else if (cuf.includes('مطاط')) derivedCuff = 'elastic';
    else if (cuf.includes('سادة') || cuf.includes('عادي')) derivedCuff = 'plain';
  }
  const cuffStyle = derivedCuff || (isKid ? 'elastic' : DEFAULT_THOBE_DESIGN.cuffStyle);

  // 4. Infer pocketStyle if missing in legacy records
  let derivedPocket = sanitized.pocketStyle;
  if (!derivedPocket && fallbackMeasurements?.pocketType) {
    const pt = fallbackMeasurements.pocketType;
    if (pt.includes('مربع')) derivedPocket = 'external_square';
    else if (pt.includes('قلم')) derivedPocket = 'pen_partition';
    else if (pt.includes('مخفي')) derivedPocket = 'hidden';
    else if (pt.includes('مدبب') || pt.includes('سداسي') || pt.includes('مشطوف')) derivedPocket = 'external_pointed';
  }
  const pocketStyle = derivedPocket || DEFAULT_THOBE_DESIGN.pocketStyle;

  const sleeveStyle = sanitized.sleeveStyle || DEFAULT_THOBE_DESIGN.sleeveStyle;
  const placketStyle = sanitized.placketStyle || DEFAULT_THOBE_DESIGN.placketStyle;
  const color = sanitized.thobeColor || DEFAULT_THOBE_DESIGN.thobeColor;
  const texture = sanitized.fabricTexture || DEFAULT_THOBE_DESIGN.fabricTexture;
  const buttonType = sanitized.buttonType || DEFAULT_THOBE_DESIGN.buttonType;
  const lighting = sanitized.lighting || DEFAULT_THOBE_DESIGN.lighting;
  const buttonCount = isKid ? 4 : (sanitized.buttonCount || 5);

  // Resolve localized display names cleanly
  const cutItem = THOBE_CUT_STYLES.find(c => c.id === cutStyle);
  const collarItem = COLLAR_STYLES.find(c => c.id === collarStyle);
  const sleeveItem = THOBE_SLEEVE_STYLES.find(s => s.id === sleeveStyle);
  const cuffItem = CUFF_STYLES.find(c => c.id === cuffStyle);
  const placketItem = PLACKET_STYLES.find(p => p.id === placketStyle);
  const pocketItem = POCKET_STYLES.find(p => p.id === pocketStyle);
  const colorItem = THOBE_COLORS.find(c => c.id.toLowerCase() === color?.toLowerCase());
  const textureItem = FABRIC_TEXTURES.find(t => t.id === texture);
  const buttonItem = BUTTON_MATERIALS.find(b => b.id === buttonType);
  const lightItem = THOBE_LIGHTING_MODES.find(l => l.id === lighting);

  return {
    ...DEFAULT_THOBE_DESIGN,
    ...sanitized,
    ageCategory: isKid ? 'kids' : 'adult',
    cutStyle,
    cutName: sanitized.cutName || cutItem?.name || DEFAULT_THOBE_DESIGN.cutName,
    collarStyle,
    collarName: sanitized.collarName || collarItem?.name || DEFAULT_THOBE_DESIGN.collarName,
    collarButtons: sanitized.collarButtons || (collarStyle === 'collar_turn_down' ? 'double' : collarStyle === 'collar_mandarin' ? 'single' : 'hidden'),
    sleeveStyle,
    sleeveName: sanitized.sleeveName || sleeveItem?.name || DEFAULT_THOBE_DESIGN.sleeveName,
    cuffStyle,
    cuffName: sanitized.cuffName || cuffItem?.name || DEFAULT_THOBE_DESIGN.cuffName,
    placketStyle,
    placketName: sanitized.placketName || placketItem?.name || DEFAULT_THOBE_DESIGN.placketName,
    pocketStyle,
    pocketName: sanitized.pocketName || pocketItem?.name || DEFAULT_THOBE_DESIGN.pocketName,
    thobeColor: color,
    thobeColorName: sanitized.thobeColorName || colorItem?.name || getThobeColorName(color),
    fabricTexture: texture,
    fabricTextureName: sanitized.fabricTextureName || textureItem?.name || DEFAULT_THOBE_DESIGN.fabricTextureName,
    buttonType,
    buttonTypeName: sanitized.buttonTypeName || buttonItem?.name || DEFAULT_THOBE_DESIGN.buttonTypeName,
    buttonCount,
    lighting,
    lightingName: sanitized.lightingName || lightItem?.name || DEFAULT_THOBE_DESIGN.lightingName,
    hasEmbroidery: Boolean(sanitized.hasEmbroidery),
    embroideryInitial: sanitized.hasEmbroidery ? (sanitized.embroideryInitial || '') : '',
    embroideryPlacement: sanitized.hasEmbroidery ? (sanitized.embroideryPlacement || 'pocket') : 'none',
    backPleatStyle: sanitized.backPleatStyle || 'straight_plain'
  };
}

/**
 * Pure State Transition: Applies a patch cleanly to current design options.
 * Guarantees that:
 * 1. Changing one property NEVER resets unrelated properties.
 * 2. Display names are kept in lockstep with option IDs.
 * 3. Associated companion updates (e.g., kids cut switching ageCategory) are predictable.
 */
export function applyThobeOptionChange(
  current: ThobeDesignOptions = DEFAULT_THOBE_DESIGN,
  change: Partial<ThobeDesignOptions> = {}
): ThobeDesignOptions {
  const safeCurrent = current || DEFAULT_THOBE_DESIGN;
  const safeChange = resolveThobeCatalogAliases(change || {});
  const merged: ThobeDesignOptions = { ...safeCurrent, ...safeChange };

  // If cutStyle changed, update cutName and coordinate ageCategory
  if (safeChange.cutStyle && safeChange.cutStyle !== safeCurrent.cutStyle) {
    const cutItem = THOBE_CUT_STYLES.find(c => c.id === safeChange.cutStyle);
    if (cutItem) {
      merged.cutName = cutItem.name;
    }
    if (safeChange.cutStyle.startsWith('kids')) {
      merged.ageCategory = 'kids';
      merged.buttonCount = 4;
      // If cuff was heavy french square, gracefully switch to elastic
      if (merged.cuffStyle === 'french_square') {
        merged.cuffStyle = 'elastic';
        merged.cuffName = 'مطاط مرن للأطفال (أكمام عملية)';
      }
    } else if (safeCurrent.ageCategory === 'kids') {
      merged.ageCategory = 'adult';
      merged.buttonCount = 5;
      if (merged.cuffStyle === 'elastic') {
        merged.cuffStyle = 'plain';
        merged.cuffName = 'كف عادي (سادة بدون كبك)';
      }
    }
  }

  // If ageCategory was explicitly switched
  if (safeChange.ageCategory && safeChange.ageCategory !== safeCurrent.ageCategory) {
    if (safeChange.ageCategory === 'kids') {
      merged.buttonCount = 4;
      if (!merged.cutStyle?.startsWith('kids')) {
        merged.cutStyle = 'kids_classic';
        merged.cutName = 'تفصيل أطفال كلاسيك مريح';
      }
      if (merged.cuffStyle === 'french_square') {
        merged.cuffStyle = 'elastic';
        merged.cuffName = 'مطاط مرن للأطفال (أكمام عملية)';
      }
    } else if (safeChange.ageCategory === 'adult') {
      merged.buttonCount = 5;
      if (merged.cutStyle?.startsWith('kids')) {
        merged.cutStyle = 'saudi_classic';
        merged.cutName = 'سعودي كلاسيك أصيل';
      }
      if (merged.cuffStyle === 'elastic') {
        merged.cuffStyle = 'plain';
        merged.cuffName = 'كف عادي (سادة بدون كبك)';
      }
    }
  }

  // If collarStyle changed, update collarName and collarButtons
  if (safeChange.collarStyle && safeChange.collarStyle !== safeCurrent.collarStyle) {
    const collarItem = COLLAR_STYLES.find(c => c.id === safeChange.collarStyle);
    if (collarItem) {
      merged.collarName = collarItem.name;
    }
    if (safeChange.collarStyle === 'collar_turn_down') {
      merged.collarButtons = 'double';
    } else if (safeChange.collarStyle === 'collar_mandarin') {
      merged.collarButtons = 'single';
    } else if (safeChange.collarStyle === 'collar_emirati_round') {
      merged.collarButtons = 'hidden';
    }
  }

  // If sleeveStyle changed, update sleeveName
  if (safeChange.sleeveStyle && safeChange.sleeveStyle !== safeCurrent.sleeveStyle) {
    const sleeveItem = THOBE_SLEEVE_STYLES.find(s => s.id === safeChange.sleeveStyle);
    if (sleeveItem) {
      merged.sleeveName = sleeveItem.name;
    }
  }

  // If cuffStyle changed, update cuffName
  if (safeChange.cuffStyle && safeChange.cuffStyle !== safeCurrent.cuffStyle) {
    const cuffItem = CUFF_STYLES.find(c => c.id === safeChange.cuffStyle);
    if (cuffItem) {
      merged.cuffName = cuffItem.name;
    }
  }

  // If placketStyle changed, update placketName
  if (safeChange.placketStyle && safeChange.placketStyle !== safeCurrent.placketStyle) {
    const placketItem = PLACKET_STYLES.find(p => p.id === safeChange.placketStyle);
    if (placketItem) {
      merged.placketName = placketItem.name;
    }
  }

  // If pocketStyle changed, update pocketName
  if (safeChange.pocketStyle && safeChange.pocketStyle !== safeCurrent.pocketStyle) {
    const pocketItem = POCKET_STYLES.find(p => p.id === safeChange.pocketStyle);
    if (pocketItem) {
      merged.pocketName = pocketItem.name;
    }
  }

  // If thobeColor changed or was specified, update thobeColorName
  if (safeChange.thobeColor) {
    const colorItem = THOBE_COLORS.find(c => c.id.toLowerCase() === safeChange.thobeColor?.toLowerCase());
    merged.thobeColorName = safeChange.thobeColorName || colorItem?.name || getThobeColorName(safeChange.thobeColor);
  }

  // If fabricTexture changed, update fabricTextureName
  if (safeChange.fabricTexture && safeChange.fabricTexture !== safeCurrent.fabricTexture) {
    const texItem = FABRIC_TEXTURES.find(t => t.id === safeChange.fabricTexture);
    if (texItem) {
      merged.fabricTextureName = texItem.name;
    }
  }

  // If buttonType changed, update buttonTypeName
  if (safeChange.buttonType && safeChange.buttonType !== safeCurrent.buttonType) {
    const btnItem = BUTTON_MATERIALS.find(b => b.id === safeChange.buttonType);
    if (btnItem) {
      merged.buttonTypeName = btnItem.name;
    }
  }

  // If lighting changed, update lightingName
  if (safeChange.lighting && safeChange.lighting !== safeCurrent.lighting) {
    const lightItem = THOBE_LIGHTING_MODES.find(l => l.id === safeChange.lighting);
    if (lightItem) {
      merged.lightingName = lightItem.name;
    }
  }

  return normalizeThobeDesign(merged);
}

export interface GarmentLandmarks {
  isKid: boolean;
  neckCenter: { x: number; y: number };
  neckLeft: { x: number; y: number };
  neckRight: { x: number; y: number };
  shoulderLeft: { x: number; y: number };
  shoulderRight: { x: number; y: number };
  armpitLeft: { x: number; y: number };
  armpitRight: { x: number; y: number };
  waistLeft: { x: number; y: number };
  waistRight: { x: number; y: number };
  wristLeft: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    centerX: number;
    centerY: number;
    width: number;
  };
  wristRight: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    centerX: number;
    centerY: number;
    width: number;
  };
  elbowLeft: {
    outerX: number;
    outerY: number;
    innerX: number;
    innerY: number;
    centerX: number;
    centerY: number;
  };
  elbowRight: {
    outerX: number;
    outerY: number;
    innerX: number;
    innerY: number;
    centerX: number;
    centerY: number;
  };
  hemBottom: {
    leftX: number;
    leftY: number;
    centerX: number;
    centerY: number;
    rightX: number;
    rightY: number;
  };
  placketTop: { x: number; y: number };
  placketBottom: { x: number; y: number };
  pocketBounds: {
    x: number;
    y: number;
    width: number;
    height: number;
    tipY: number;
    centerX: number;
    centerY: number;
  };
}

export interface SleeveCurveParams {
  capEndX: number;
  capEndY: number;
  capCp1X: number;
  capCp1Y: number;
  capCp2X: number;
  capCp2Y: number;
  sleeveCp1X: number;
  sleeveCp1Y: number;
  sleeveCp2X: number;
  sleeveCp2Y: number;
  innerCp1X: number;
  innerCp1Y: number;
  innerCp2X: number;
  innerCp2Y: number;
  innerBow: number;
}

/**
 * Shared outer-sleeve, inner-sleeve, and shoulder-cap Bezier parameters
 * used by generateTorsoPath and cuff/gauntlet/seam geometry in ThobeStudioSvg.
 * Natural tailored Gulf thobe drape: broad shoulders, full upper-arm volume,
 * calm downward hang alongside the body (neither stiff splayed rulers nor bowed arcs).
 */
export function getSleeveCurveParams(
  isKid: boolean,
  sleeveStyle: string = 'classic_straight'
): SleeveCurveParams {
  const isLoose = sleeveStyle === 'loose_wide';
  const isSlim = sleeveStyle === 'slim_tapered';

  if (isKid) {
    const capEndX = isLoose ? 104.0 : isSlim ? 111.5 : 108.0;
    const capEndY = 104.0;
    return {
      capEndX,
      capEndY,
      capCp1X: isLoose ? 120.0 : isSlim ? 123.0 : 121.5,
      capCp1Y: 73.0,
      capCp2X: isLoose ? 110.0 : isSlim ? 116.0 : 113.0,
      capCp2Y: 86.0,
      sleeveCp1X: isLoose ? 90.5 : isSlim ? 101.5 : 95.5,
      sleeveCp1Y: 154.0,
      sleeveCp2X: isLoose ? 80.0 : isSlim ? 94.0 : 87.0,
      sleeveCp2Y: 206.0,
      innerCp1X: isLoose ? 121.5 : isSlim ? 125.0 : 123.2,
      innerCp1Y: 222.0,
      innerCp2X: isLoose ? 129.5 : isSlim ? 133.5 : 131.5,
      innerCp2Y: 182.0,
      innerBow: isLoose ? 2.5 : 2.0,
    };
  }

  const capEndX = isLoose ? 93.5 : isSlim ? 101.5 : 97.5;
  const capEndY = isLoose ? 106.0 : isSlim ? 102.0 : 104.0;
  return {
    capEndX,
    capEndY,
    capCp1X: isLoose ? 111.5 : isSlim ? 115.0 : 113.5,
    capCp1Y: isLoose ? 67.0 : isSlim ? 66.0 : 66.5,
    capCp2X: isLoose ? 99.5 : isSlim ? 106.5 : 103.0,
    capCp2Y: isLoose ? 83.0 : isSlim ? 81.0 : 82.0,
    sleeveCp1X: isLoose ? 77.5 : isSlim ? 89.5 : 84.0,
    sleeveCp1Y: isLoose ? 166.0 : isSlim ? 162.0 : 164.0,
    sleeveCp2X: isLoose ? 66.0 : isSlim ? 81.5 : 75.0,
    sleeveCp2Y: isLoose ? 228.0 : isSlim ? 224.0 : 226.0,
    innerCp1X: isLoose ? 115.5 : isSlim ? 119.5 : 118.0,
    innerCp1Y: isLoose ? 250.0 : isSlim ? 242.0 : 246.0,
    innerCp2X: isLoose ? 124.5 : isSlim ? 128.5 : 127.0,
    innerCp2Y: isLoose ? 204.0 : isSlim ? 192.0 : 198.0,
    innerBow: isLoose ? 2.5 : 2.0,
  };
}

/**
 * Returns precise landmarks based on age category (adult vs kids),
 * sleeve styling (straight vs loose/wide vs slim), and cut style.
 */
export function getThobeLandmarks(
  isKid: boolean,
  sleeveStyle: string = 'classic_straight',
  cutStyle: string = 'saudi_classic'
): GarmentLandmarks {
  if (isKid) {
    // Kids Proportions (Total Height scaled to ~498)
    const isLoose = sleeveStyle === 'loose_wide';
    const isSlim = sleeveStyle === 'slim_tapered';

    // Natural kids sleeve proportions with relaxed downward drape
    const wristLeftX1 = isLoose ? 71 : isSlim ? 88 : 80;
    const wristLeftX2 = isLoose ? 113 : isSlim ? 117 : 115;
    const wristLeftY1 = isLoose ? 258 : isSlim ? 254 : 256;
    const wristLeftY2 = isLoose ? 263 : isSlim ? 257.5 : 260;
    const wristRightX1 = 400 - wristLeftX2;
    const wristRightX2 = 400 - wristLeftX1;

    const armpitY = isLoose ? 154 : isSlim ? 142 : 148;
    const armpitLeftX = isLoose ? 135 : isSlim ? 139 : 137;
    const armpitRightX = 400 - armpitLeftX;

    let flareLeft = 98;
    let flareRight = 302;
    let hemCenterY = 498;

    if (cutStyle === 'kids_kuwaiti') {
      flareLeft = 90;
      flareRight = 310;
      hemCenterY = 502;
    } else if (cutStyle === 'kids_festive') {
      flareLeft = 96;
      flareRight = 304;
      hemCenterY = 498;
    }

    const kidElbowOuterX = isLoose ? 85.9 : isSlim ? 98.3 : 91.9;
    const kidElbowOuterY = isSlim ? 179 : isLoose ? 181 : 180;
    const kidElbowInnerX = isLoose ? 124.8 : isSlim ? 128.8 : 127.0;
    const kidElbowInnerY = isLoose ? 205 : isSlim ? 200 : 202.5;

    return {
      isKid: true,
      neckCenter: { x: 200, y: 54 },
      neckLeft: { x: 168, y: 55.5 },
      neckRight: { x: 232, y: 55.5 },
      shoulderLeft: { x: 130, y: 69 },
      shoulderRight: { x: 270, y: 69 },
      armpitLeft: { x: armpitLeftX, y: armpitY },
      armpitRight: { x: armpitRightX, y: armpitY },
      waistLeft: { x: 141, y: 240 },
      waistRight: { x: 259, y: 240 },
      wristLeft: {
        x1: wristLeftX1,
        y1: wristLeftY1,
        x2: wristLeftX2,
        y2: wristLeftY2,
        centerX: (wristLeftX1 + wristLeftX2) / 2,
        centerY: (wristLeftY1 + wristLeftY2) / 2,
        width: Math.abs(wristLeftX2 - wristLeftX1)
      },
      wristRight: {
        x1: wristRightX1,
        y1: wristLeftY2,
        x2: wristRightX2,
        y2: wristLeftY1,
        centerX: (wristRightX1 + wristRightX2) / 2,
        centerY: (wristLeftY1 + wristLeftY2) / 2,
        width: Math.abs(wristRightX2 - wristRightX1)
      },
      elbowLeft: {
        outerX: kidElbowOuterX,
        outerY: kidElbowOuterY,
        innerX: kidElbowInnerX,
        innerY: kidElbowInnerY,
        centerX: (kidElbowOuterX + kidElbowInnerX) / 2,
        centerY: (kidElbowOuterY + kidElbowInnerY) / 2
      },
      elbowRight: {
        outerX: 400 - kidElbowOuterX,
        outerY: kidElbowOuterY,
        innerX: 400 - kidElbowInnerX,
        innerY: kidElbowInnerY,
        centerX: 400 - (kidElbowOuterX + kidElbowInnerX) / 2,
        centerY: (kidElbowOuterY + kidElbowInnerY) / 2
      },
      hemBottom: {
        leftX: flareLeft,
        leftY: 485,
        centerX: 200,
        centerY: hemCenterY,
        rightX: flareRight,
        rightY: 485
      },
      placketTop: { x: 200, y: 70 },
      placketBottom: { x: 200, y: 214 },
      pocketBounds: {
        x: 220,
        y: 132,
        width: 28,
        height: 36,
        tipY: 175,
        centerX: 234,
        centerY: 150
      }
    };
  }

  // Adult Proportions (Total Height scaled to ~538) — natural hanging tailored Saudi thobe
  const isLoose = sleeveStyle === 'loose_wide';
  const isSlim = sleeveStyle === 'slim_tapered';

  // Full upper arm tapering gently to natural proportional wrist cuffs at hip level
  const wristLeftX1 = isLoose ? 56 : isSlim ? 75 : 67.5;
  const wristLeftX2 = isLoose ? 106 : isSlim ? 110 : 109.5;
  const wristLeftY1 = isLoose ? 288 : isSlim ? 284 : 286;
  const wristLeftY2 = isLoose ? 294 : isSlim ? 288 : 291;
  const wristRightX1 = 400 - wristLeftX2;
  const wristRightX2 = 400 - wristLeftX1;

  // Tailored Armhole depth based on sleeve cut
  const armpitY = isLoose ? 164 : isSlim ? 148 : 156;
  const armpitLeftX = isLoose ? 131 : isSlim ? 136 : 133;
  const armpitRightX = 400 - armpitLeftX;

  let flareLeft = 102;
  let flareRight = 298;
  let hemCenterY = 538;
  let waistLeftX = 138;
  let waistRightX = 262;

  if (cutStyle === 'kuwaiti_loose') {
    flareLeft = 86;
    flareRight = 314;
    hemCenterY = 544;
    waistLeftX = 134;
    waistRightX = 266;
  } else if (cutStyle === 'slim_fit') {
    flareLeft = 122;
    flareRight = 278;
    hemCenterY = 536;
    waistLeftX = 143;
    waistRightX = 257;
  } else if (cutStyle === 'qatari_royal') {
    flareLeft = 98;
    flareRight = 302;
    hemCenterY = 538;
    waistLeftX = 136;
    waistRightX = 264;
  } else if (cutStyle === 'moroccan_heritage') {
    flareLeft = 104;
    flareRight = 296;
    hemCenterY = 536;
    waistLeftX = 138;
    waistRightX = 262;
  }

  const adultElbowOuterX = isLoose ? 72.5 : isSlim ? 86.2 : 80.2;
  const adultElbowOuterY = isSlim ? 193 : isLoose ? 197 : 195;
  const adultElbowInnerX = isLoose ? 119.6 : isSlim ? 123.8 : 122.2;
  const adultElbowInnerY = isLoose ? 227.5 : isSlim ? 217.2 : 222.4;

  return {
    isKid: false,
    neckCenter: { x: 200, y: 44 },
    neckLeft: { x: 165, y: 45.5 },
    neckRight: { x: 235, y: 45.5 },
    shoulderLeft: { x: 123, y: 62 },
    shoulderRight: { x: 277, y: 62 },
    armpitLeft: { x: armpitLeftX, y: armpitY },
    armpitRight: { x: armpitRightX, y: armpitY },
    waistLeft: { x: waistLeftX, y: 280 },
    waistRight: { x: waistRightX, y: 280 },
    wristLeft: {
      x1: wristLeftX1,
      y1: wristLeftY1,
      x2: wristLeftX2,
      y2: wristLeftY2,
      centerX: (wristLeftX1 + wristLeftX2) / 2,
      centerY: (wristLeftY1 + wristLeftY2) / 2,
      width: Math.abs(wristLeftX2 - wristLeftX1)
    },
    wristRight: {
      x1: wristRightX1,
      y1: wristLeftY2,
      x2: wristRightX2,
      y2: wristLeftY1,
      centerX: (wristRightX1 + wristRightX2) / 2,
      centerY: (wristLeftY1 + wristLeftY2) / 2,
      width: Math.abs(wristRightX2 - wristRightX1)
    },
    elbowLeft: {
      outerX: adultElbowOuterX,
      outerY: adultElbowOuterY,
      innerX: adultElbowInnerX,
      innerY: adultElbowInnerY,
      centerX: (adultElbowOuterX + adultElbowInnerX) / 2,
      centerY: (adultElbowOuterY + adultElbowInnerY) / 2
    },
    elbowRight: {
      outerX: 400 - adultElbowOuterX,
      outerY: adultElbowOuterY,
      innerX: 400 - adultElbowInnerX,
      innerY: adultElbowInnerY,
      centerX: 400 - (adultElbowOuterX + adultElbowInnerX) / 2,
      centerY: (adultElbowOuterY + adultElbowInnerY) / 2
    },
    hemBottom: {
      leftX: flareLeft,
      leftY: 526,
      centerX: 200,
      centerY: hemCenterY,
      rightX: flareRight,
      rightY: 526
    },
    placketTop: { x: 200, y: 60 },
    placketBottom: { x: 200, y: 252 },
    pocketBounds: {
      x: 220,
      y: 132,
      width: 34,
      height: 44,
      tipY: 186,
      centerX: 237,
      centerY: 154
    }
  };
}

/**
 * Generates the unified torso & sleeve silhouette path.
 * Symmetrically connects neck -> structured shoulders -> naturally draped sleeves -> wrists -> armpits -> torso flare -> hem.
 */
export function generateTorsoPath(
  cutStyle: string,
  isKid: boolean,
  sleeveStyle: string = 'classic_straight'
): string {
  const lm = getThobeLandmarks(isKid, sleeveStyle, cutStyle);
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
  } = getSleeveCurveParams(isKid, sleeveStyle);

  if (isKid) {
    return [
      `M ${lm.neckCenter.x} ${lm.neckCenter.y}`,
      `Q 184 ${lm.neckLeft.y - 0.8}, ${lm.neckLeft.x} ${lm.neckLeft.y}`,
      `C 155 59.0, 142 63.5, ${lm.shoulderLeft.x} ${lm.shoulderLeft.y}`,
      `C ${capCp1X} ${capCp1Y}, ${capCp2X} ${capCp2Y}, ${capEndX} ${capEndY}`,
      `C ${sleeveCp1X} ${sleeveCp1Y}, ${sleeveCp2X} ${sleeveCp2Y}, ${lm.wristLeft.x1} ${lm.wristLeft.y1}`,
      `L ${lm.wristLeft.x2} ${lm.wristLeft.y2}`,
      `C ${innerCp1X} ${innerCp1Y}, ${innerCp2X} ${innerCp2Y}, ${lm.armpitLeft.x} ${lm.armpitLeft.y}`,
      `C ${lm.armpitLeft.x - 2} ${lm.armpitLeft.y + 68}, ${lm.hemBottom.leftX + 24} 342, ${lm.hemBottom.leftX} ${lm.hemBottom.leftY}`,
      `Q ${lm.hemBottom.centerX} ${lm.hemBottom.centerY}, ${lm.hemBottom.rightX} ${lm.hemBottom.rightY}`,
      `C ${lm.hemBottom.rightX - 24} 342, ${lm.armpitRight.x + 2} ${lm.armpitRight.y + 68}, ${lm.armpitRight.x} ${lm.armpitRight.y}`,
      `C ${400 - innerCp2X} ${innerCp2Y}, ${400 - innerCp1X} ${innerCp1Y}, ${lm.wristRight.x1} ${lm.wristRight.y1}`,
      `L ${lm.wristRight.x2} ${lm.wristRight.y2}`,
      `C ${400 - sleeveCp2X} ${sleeveCp2Y}, ${400 - sleeveCp1X} ${sleeveCp1Y}, ${400 - capEndX} ${capEndY}`,
      `C ${400 - capCp2X} ${capCp2Y}, ${400 - capCp1X} ${capCp1Y}, ${lm.shoulderRight.x} ${lm.shoulderRight.y}`,
      `C 258 63.5, 245 59.0, ${lm.neckRight.x} ${lm.neckRight.y}`,
      `Q 216 ${lm.neckRight.y - 0.8}, ${lm.neckCenter.x} ${lm.neckCenter.y} Z`
    ].join(' ');
  }

  const isSlimFit = cutStyle === 'slim_fit';

  if (isSlimFit) {
    return [
      `M ${lm.neckCenter.x} ${lm.neckCenter.y}`,
      `Q 182.5 ${lm.neckLeft.y - 1.0}, ${lm.neckLeft.x} ${lm.neckLeft.y}`,
      `C 151 49.0, 136 55.2, ${lm.shoulderLeft.x} ${lm.shoulderLeft.y}`,
      `C ${capCp1X} ${capCp1Y}, ${capCp2X} ${capCp2Y}, ${capEndX} ${capEndY}`,
      `C ${sleeveCp1X} ${sleeveCp1Y}, ${sleeveCp2X} ${sleeveCp2Y}, ${lm.wristLeft.x1} ${lm.wristLeft.y1}`,
      `L ${lm.wristLeft.x2} ${lm.wristLeft.y2}`,
      `C ${innerCp1X} ${innerCp1Y}, ${innerCp2X} ${innerCp2Y}, ${lm.armpitLeft.x} ${lm.armpitLeft.y}`,
      `C ${lm.armpitLeft.x + 4} 192, ${lm.waistLeft.x} 236, ${lm.waistLeft.x} ${lm.waistLeft.y}`,
      `C ${lm.waistLeft.x} 340, ${lm.hemBottom.leftX + 10} 430, ${lm.hemBottom.leftX} ${lm.hemBottom.leftY}`,
      `Q ${lm.hemBottom.centerX} ${lm.hemBottom.centerY}, ${lm.hemBottom.rightX} ${lm.hemBottom.rightY}`,
      `C ${lm.hemBottom.rightX - 10} 430, ${lm.waistRight.x} 340, ${lm.waistRight.x} ${lm.waistRight.y}`,
      `C ${lm.waistRight.x} 236, ${lm.armpitRight.x - 4} 192, ${lm.armpitRight.x} ${lm.armpitRight.y}`,
      `C ${400 - innerCp2X} ${innerCp2Y}, ${400 - innerCp1X} ${innerCp1Y}, ${lm.wristRight.x1} ${lm.wristRight.y1}`,
      `L ${lm.wristRight.x2} ${lm.wristRight.y2}`,
      `C ${400 - sleeveCp2X} ${sleeveCp2Y}, ${400 - sleeveCp1X} ${sleeveCp1Y}, ${400 - capEndX} ${capEndY}`,
      `C ${400 - capCp2X} ${capCp2Y}, ${400 - capCp1X} ${capCp1Y}, ${lm.shoulderRight.x} ${lm.shoulderRight.y}`,
      `C 264 55.2, 249 49.0, ${lm.neckRight.x} ${lm.neckRight.y}`,
      `Q 217.5 ${lm.neckRight.y - 1.0}, ${lm.neckCenter.x} ${lm.neckCenter.y} Z`
    ].join(' ');
  }

  return [
    `M ${lm.neckCenter.x} ${lm.neckCenter.y}`,
    `Q 182.5 ${lm.neckLeft.y - 1.0}, ${lm.neckLeft.x} ${lm.neckLeft.y}`,
    `C 151 49.0, 136 55.2, ${lm.shoulderLeft.x} ${lm.shoulderLeft.y}`,
    `C ${capCp1X} ${capCp1Y}, ${capCp2X} ${capCp2Y}, ${capEndX} ${capEndY}`,
    `C ${sleeveCp1X} ${sleeveCp1Y}, ${sleeveCp2X} ${sleeveCp2Y}, ${lm.wristLeft.x1} ${lm.wristLeft.y1}`,
    `L ${lm.wristLeft.x2} ${lm.wristLeft.y2}`,
    `C ${innerCp1X} ${innerCp1Y}, ${innerCp2X} ${innerCp2Y}, ${lm.armpitLeft.x} ${lm.armpitLeft.y}`,
    `C ${lm.armpitLeft.x - 5} ${lm.armpitLeft.y + 88}, ${lm.hemBottom.leftX + 18} 376, ${lm.hemBottom.leftX} ${lm.hemBottom.leftY}`,
    `Q ${lm.hemBottom.centerX} ${lm.hemBottom.centerY}, ${lm.hemBottom.rightX} ${lm.hemBottom.rightY}`,
    `C ${lm.hemBottom.rightX - 18} 376, ${lm.armpitRight.x + 5} ${lm.armpitRight.y + 88}, ${lm.armpitRight.x} ${lm.armpitRight.y}`,
    `C ${400 - innerCp2X} ${innerCp2Y}, ${400 - innerCp1X} ${innerCp1Y}, ${lm.wristRight.x1} ${lm.wristRight.y1}`,
    `L ${lm.wristRight.x2} ${lm.wristRight.y2}`,
    `C ${400 - sleeveCp2X} ${sleeveCp2Y}, ${400 - sleeveCp1X} ${sleeveCp1Y}, ${400 - capEndX} ${capEndY}`,
    `C ${400 - capCp2X} ${capCp2Y}, ${400 - capCp1X} ${capCp1Y}, ${lm.shoulderRight.x} ${lm.shoulderRight.y}`,
    `C 264 55.2, 249 49.0, ${lm.neckRight.x} ${lm.neckRight.y}`,
    `Q 217.5 ${lm.neckRight.y - 1.0}, ${lm.neckCenter.x} ${lm.neckCenter.y} Z`
  ].join(' ');
}

/**
 * Calculates placket start Y depending on collar style to prevent
 * overlapping with open necklines (e.g. Kuwaiti V) or collar fold buttons.
 */
export function getPlacketVerticalSpan(
  collarStyle: string,
  isKid: boolean
): { startY: number; endY: number; buttonCount: number; buttonYPositions: number[] } {
  let startY = isKid ? 70 : 61;
  const endY = isKid ? 214 : 252;

  if (collarStyle === 'collar_kuwaiti') {
    startY = isKid ? 81 : 86;
  } else if (collarStyle === 'collar_turn_down') {
    startY = isKid ? 86 : 82;
  } else if (collarStyle === 'collar_mandarin') {
    startY = isKid ? 67 : 59;
  } else if (collarStyle === 'collar_royal' || collarStyle === 'collar_qatari' || collarStyle === 'collar_double_button') {
    startY = isKid ? 69 : 63;
  } else if (collarStyle === 'collar_emirati_round') {
    startY = isKid ? 75 : 70;
  } else if (collarStyle === 'collar_kids_soft') {
    startY = isKid ? 67 : 59;
  }

  const availableHeight = endY - startY;
  const buttonCount = isKid ? 4 : 5;
  const buttonYPositions: number[] = [];

  const topMargin = isKid ? 18 : 24;
  const bottomMargin = isKid ? 14 : 18;
  const usableHeight = availableHeight - topMargin - bottomMargin;
  const step = usableHeight / (buttonCount - 1);

  for (let i = 0; i < buttonCount; i++) {
    buttonYPositions.push(Math.round(startY + topMargin + i * step));
  }

  return { startY, endY, buttonCount, buttonYPositions };
}

/**
 * Compatibility validation engine:
 * Evaluates combination of collar, sleeve, cuff, placket, and cut.
 * Produces structured diagnostics, advice, and auto-recommendations.
 */
export interface ThobeCompatibilityReport {
  isHarmonious: boolean;
  normalizedDesign: ThobeDesignOptions;
  notices: Array<{
    type: 'info' | 'warning';
    part: 'collar' | 'cuff' | 'placket' | 'sleeve' | 'pocket' | 'cut';
    message: string;
    suggestion?: string;
    recommendedPatch?: Partial<ThobeDesignOptions>;
  }>;
}

export function validateThobeDesignCompatibility(
  design: Partial<ThobeDesignOptions>
): ThobeCompatibilityReport {
  const normalizedDesign = normalizeThobeDesign(design);
  const notices: ThobeCompatibilityReport['notices'] = [];
  const isKid = normalizedDesign.ageCategory === 'kids' || Boolean(normalizedDesign.cutStyle?.startsWith('kids'));

  // 1. Emirati Collar / Cut vs Exposed Buttons Placket
  const isEmirati = normalizedDesign.collarStyle === 'collar_emirati_round' || normalizedDesign.cutStyle === 'emirati_clean';
  if (isEmirati && normalizedDesign.placketStyle === 'exposed_buttons') {
    notices.push({
      type: 'warning',
      part: 'placket',
      message: 'الأزرار الظاهرة تتعارض بصرياً مع الفروخة التراثية المنسدلة على صدر الثوب الإماراتي.',
      suggestion: 'يُفضل اعتماد "درزة وسطية" أو "طية مخفية" أو "سحاب مخفي" لانسدال الفروخة بأناقة.',
      recommendedPatch: {
        placketStyle: 'plain_minimal',
        placketName: 'صدر بدون جبزور بدرزة وسطية'
      }
    });
  }

  // 2. Kids Mode vs Heavy French Cufflinks
  if (isKid && (normalizedDesign.cuffStyle === 'french_square' || normalizedDesign.cuffStyle === 'pointed_cut')) {
    notices.push({
      type: 'info',
      part: 'cuff',
      message: 'أزرار الكبك المعدنية الفرنسية قد تكون ثقيلة أو غير مريحة للأطفال الصغار أثناء اللعب.',
      suggestion: 'نوصي باختيار "مطاط مرن للأطفال" أو "كف عادي سادة" لسهولة الحركة والوضوء.',
      recommendedPatch: {
        cuffStyle: 'elastic',
        cuffName: 'مطاط مرن للأطفال (أكمام عملية)'
      }
    });
  }

  // 3. Wide Kuwaiti Sleeve vs Tight French Cuff
  if (normalizedDesign.sleeveStyle === 'loose_wide' && normalizedDesign.cuffStyle === 'french_square') {
    notices.push({
      type: 'info',
      part: 'cuff',
      message: 'الكم الكويتي الواسع يُفصّل تقليدياً بكف عادي سادة لمنح انسدال هوائي واسع.',
      suggestion: 'الكف السادة يتكامل بانسيابية طبيعية مع اتساع الكم الكويتي.',
      recommendedPatch: {
        cuffStyle: 'plain',
        cuffName: 'كف عادي (سادة بدون كبك)'
      }
    });
  }

  // 4. Modern Slim Fit Cut vs Oversized Loose Sleeves
  if (normalizedDesign.cutStyle === 'slim_fit' && normalizedDesign.sleeveStyle === 'loose_wide') {
    notices.push({
      type: 'info',
      part: 'sleeve',
      message: 'القصة المخصرة (Slim Fit) تتناسق بصرياً مع الأكمام الملمومة أو المستقيمة لتفادي تباين الحجم.',
      suggestion: 'نوصي باعتماد "كم ملموم مخصر حديث" لإبراز رشاقة القصة والساعة.',
      recommendedPatch: {
        sleeveStyle: 'slim_tapered',
        sleeveName: 'كم ملموم مخصر حديث'
      }
    });
  }

  // 5. Moroccan Heritage Cut vs Hidden Pocket
  if (normalizedDesign.cutStyle === 'moroccan_heritage' && normalizedDesign.pocketStyle === 'hidden') {
    notices.push({
      type: 'info',
      part: 'pocket',
      message: 'الثوب المغربي بالسفيفة التراثية يكتمل جماله بجيب خارجي مزخرف أو سداسي مدبب.',
      suggestion: 'يُفضل جيب خارجي مدبب لإبراز لمسات الحرفة اليدوية المتناغمة.',
      recommendedPatch: {
        pocketStyle: 'external_pointed',
        pocketName: 'جيب صدر مدبب سداسي'
      }
    });
  }

  return {
    isHarmonious: notices.length === 0,
    normalizedDesign,
    notices
  };
}
