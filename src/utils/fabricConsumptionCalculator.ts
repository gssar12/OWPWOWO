import { InventoryFabric, MeasurementUnit, Order } from '../types';
import { findFabricColorMatch, resolveFabricColorTrackingMode, roundQty } from './fabricColors';

export interface ThobeMetersCalcInput {
  thobeFrontLength?: number | '';
  chest?: number | '';
  sleeveLength?: number | '';
  thobeBottomWidth?: number | '';
  unit: MeasurementUnit;
  ageCategory?: 'adult' | 'kids';
  cutStyle?: string;
  fabricWidthCm?: number;
}

export interface YalakMetersCalcInput {
  length?: number | '';
  chest?: number | '';
  unit: MeasurementUnit;
  isReversible?: boolean;
  fabricWidthCm?: number;
}

export interface ShirtMetersCalcInput {
  length?: number | '';
  sleeveLength?: number | '';
  chest?: number | '';
  unit: MeasurementUnit;
  fabricWidthCm?: number;
}

export interface PantsMetersCalcInput {
  length?: number | '';
  waist?: number | '';
  hips?: number | '';
  unit: MeasurementUnit;
  fabricWidthCm?: number;
}

export interface SuitMetersCalcInput {
  jacketLength?: number | '';
  sleeveLength?: number | '';
  chest?: number | '';
  pantsLength?: number | '';
  hasVest?: boolean;
  unit: MeasurementUnit;
  fabricWidthCm?: number;
}

function toCm(val: number | '' | undefined, unit: MeasurementUnit): number | undefined {
  if (val === '' || val === undefined || val === null) return undefined;
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return undefined;
  return unit === 'inch' ? num * 2.54 : num;
}

export function roundMetersQuarter(value: number, min = 0.75, max = 15): number {
  const clamped = Math.min(max, Math.max(min, value));
  return roundQty(Math.round(clamped * 4) / 4);
}

function getFabricWidthMultiplier(fabricWidthCm?: number): number {
  const w = Number(fabricWidthCm);
  if (!Number.isFinite(w) || w <= 0) return 1;
  if (w < 120) return 1.42; // عرض واحد (90 - 115 سم)
  if (w < 135) return 1.18; // عرض متوسط
  return 1; // عرضين قياسي (140 - 155 سم)
}

/**
 * Calculates expected fabric meters for a Thobe based on measurements, cut, and fabric width.
 */
export function calculateThobeFabricMeters(input: ThobeMetersCalcInput): number {
  const isKids = Boolean(
    input.ageCategory === 'kids' || input.cutStyle?.startsWith('kids')
  );
  const lengthCm = toCm(input.thobeFrontLength, input.unit) ?? (isKids ? 105 : 147.3);
  const sleeveCm = toCm(input.sleeveLength, input.unit) ?? (isKids ? 44 : 62.2);
  const chestCm = toCm(input.chest, input.unit) ?? (isKids ? 42 : 58.4);
  const bottomCm = toCm(input.thobeBottomWidth, input.unit) ?? (isKids ? 58 : 78.7);

  const rawIsKids = isKids || lengthCm < 120;
  const seamAllowance = rawIsKids ? 18 : 22;
  let baseMeters = (lengthCm * 1.95 + sleeveCm * 0.55 + seamAllowance) / 100;

  if (!rawIsKids && (chestCm > 68 || bottomCm > 92)) {
    baseMeters += 0.35;
  } else if (rawIsKids && chestCm > 52) {
    baseMeters += 0.2;
  }

  if (input.cutStyle === 'kuwaiti_loose' || input.cutStyle === 'moroccan_heritage') {
    baseMeters += 0.3;
  } else if (input.cutStyle === 'emirati' || input.cutStyle === 'egyptian_traditional') {
    baseMeters += 0.2;
  } else if (input.cutStyle === 'qatari_cuff') {
    baseMeters += 0.15;
  } else if (input.cutStyle === 'slim_fit') {
    baseMeters -= 0.1;
  }

  const widthFactor = getFabricWidthMultiplier(input.fabricWidthCm);
  return roundMetersQuarter(baseMeters * widthFactor, 1.25, 12);
}

/**
 * Calculates expected fabric meters for a Yalak (Vest/Sudairi).
 */
export function calculateYalakFabricMeters(input: YalakMetersCalcInput): number {
  const lengthCm = toCm(input.length, input.unit) ?? 64;
  const chestCm = toCm(input.chest, input.unit) ?? 104;

  let base = (lengthCm * 1.65 + 22) / 100;
  if (chestCm > 118) base += 0.25;
  if (input.isReversible) base *= 1.65;

  const widthFactor = getFabricWidthMultiplier(input.fabricWidthCm);
  return roundMetersQuarter(base * widthFactor, 1.0, 8);
}

/**
 * Calculates expected fabric meters for a tailored Shirt.
 */
export function calculateShirtFabricMeters(input: ShirtMetersCalcInput): number {
  const lengthCm = toCm(input.length, input.unit) ?? 76;
  const sleeveCm = toCm(input.sleeveLength, input.unit) ?? 62;
  const chestCm = toCm(input.chest, input.unit) ?? 106;

  let base = (lengthCm * 1.25 + sleeveCm * 0.95 + 20) / 100;
  if (chestCm > 120) base += 0.25;

  const widthFactor = getFabricWidthMultiplier(input.fabricWidthCm);
  return roundMetersQuarter(base * widthFactor, 1.25, 8);
}

/**
 * Calculates expected fabric meters for tailored Pants.
 */
export function calculatePantsFabricMeters(input: PantsMetersCalcInput): number {
  const lengthCm = toCm(input.length, input.unit) ?? 104;
  const hipsCm = toCm(input.hips, input.unit) ?? 106;
  const waistCm = toCm(input.waist, input.unit) ?? 90;

  let base = (lengthCm * 1.2 + 20) / 100;
  if (hipsCm > 118 || waistCm > 106) {
    base += 0.35;
  }

  const widthFactor = getFabricWidthMultiplier(input.fabricWidthCm);
  return roundMetersQuarter(base * widthFactor, 1.0, 6);
}

/**
 * Calculates expected fabric meters for a Suit (2 or 3 pieces).
 */
export function calculateSuitFabricMeters(input: SuitMetersCalcInput): number {
  const jacketLenCm = toCm(input.jacketLength, input.unit) ?? 75;
  const sleeveCm = toCm(input.sleeveLength, input.unit) ?? 63;
  const chestCm = toCm(input.chest, input.unit) ?? 106;
  const pantsLenCm = toCm(input.pantsLength, input.unit) ?? 104;

  let base = (jacketLenCm * 1.55 + sleeveCm * 0.9 + pantsLenCm * 1.15 + 32) / 100;
  if (chestCm > 120) base += 0.35;
  if (input.hasVest) base += 0.75;

  const widthFactor = getFabricWidthMultiplier(input.fabricWidthCm);
  return roundMetersQuarter(base * widthFactor, 2.25, 12);
}

export interface ProjectedInventoryBalance {
  hasFabric: boolean;
  unit: string;
  currentAvailable: number;
  effectiveAvailable: number;
  requestedMeters: number;
  deltaToApply: number;
  remainingAfterSave: number;
  isShortage: boolean;
  isLowStock: boolean;
  isPerColor: boolean;
  colorName?: string;
}

/**
 * Computes real-time projected remaining inventory after saving an order,
 * accounting for any previously deducted quantity on the existing order to avoid false shortages.
 */
export function getProjectedInventoryBalance(params: {
  fabric?: InventoryFabric | null;
  colorId?: string;
  colorName?: string;
  requestedMeters: number;
  existingOrder?: Order | null;
}): ProjectedInventoryBalance | null {
  const { fabric, colorId, colorName, requestedMeters, existingOrder } = params;
  if (!fabric) return null;

  const mode = resolveFabricColorTrackingMode(fabric);
  const isPerColor = mode === 'per_color';
  const matchedColor =
    mode !== 'none' ? findFabricColorMatch(fabric, colorId, colorName) : undefined;

  const currentAvailable = isPerColor && matchedColor
    ? roundQty(matchedColor.quantity ?? 0)
    : roundQty(fabric.quantity ?? 0);

  const req = roundQty(Math.max(0, Number(requestedMeters) || 0));

  let previouslyDeductedSamePool = 0;
  if (
    existingOrder &&
    existingOrder.status !== 'cancelled' &&
    !existingOrder.isFabricScrapped &&
    existingOrder.fabricSource === 'inventory' &&
    existingOrder.inventoryFabricId === fabric.id &&
    existingOrder.inventoryDeducted !== false
  ) {
    const prevQty = roundQty(
      Number(existingOrder.inventoryUsedQuantity ?? existingOrder.fabricMeters ?? 0)
    );
    if (isPerColor) {
      const prevColor = findFabricColorMatch(
        fabric,
        existingOrder.inventoryFabricColorId,
        existingOrder.inventoryFabricColorName || existingOrder.fabricColor
      );
      if (prevColor && matchedColor && prevColor.id === matchedColor.id) {
        previouslyDeductedSamePool = prevQty;
      }
    } else {
      previouslyDeductedSamePool = prevQty;
    }
  }

  const effectiveAvailable = roundQty(currentAvailable + previouslyDeductedSamePool);
  const deltaToApply = roundQty(Math.max(0, req - previouslyDeductedSamePool)) -
    roundQty(Math.max(0, previouslyDeductedSamePool - req));
  const remainingAfterSave = roundQty(effectiveAvailable - req);
  const isShortage = remainingAfterSave < -0.0001;

  return {
    hasFabric: true,
    unit: fabric.unit || 'م',
    currentAvailable,
    effectiveAvailable,
    requestedMeters: req,
    deltaToApply,
    remainingAfterSave,
    isShortage,
    isLowStock: !isShortage && remainingAfterSave <= 3,
    isPerColor,
    colorName: matchedColor?.name,
  };
}
