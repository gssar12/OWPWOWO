import {
  FabricColorTrackingMode,
  FabricColorVariant,
  InventoryFabric,
  Order,
} from '../types';

export function roundQty(val: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Number(Math.max(0, num).toFixed(2));
}

export function roundSignedQty(val: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Number(num.toFixed(2));
}

export function normalizeColorNameKey(name?: string | null): string {
  if (!name) return '';
  return String(name)
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase();
}

export function resolveFabricColorTrackingMode(
  fabric?: Partial<InventoryFabric> | null
): FabricColorTrackingMode {
  if (!fabric) return 'none';
  const colors = Array.isArray(fabric.colors) ? fabric.colors : [];
  if (colors.length === 0) return 'none';
  if (fabric.colorTrackingMode === 'per_color') return 'per_color';
  if (fabric.colorTrackingMode === 'total_only') return 'total_only';
  const hasAnyNumericQty = colors.some(
    (c) => c && typeof c.quantity === 'number' && Number.isFinite(c.quantity)
  );
  return hasAnyNumericQty ? 'per_color' : 'total_only';
}

export function normalizeInventoryFabric(fabric: InventoryFabric): InventoryFabric {
  const rawColors = Array.isArray(fabric.colors)
    ? fabric.colors.filter((c) => c && typeof c.name === 'string' && c.name.trim().length > 0)
    : [];

  if (rawColors.length === 0) {
    const clean: InventoryFabric = {
      ...fabric,
      quantity: roundQty(fabric.quantity),
      color: (fabric.color || '').trim(),
      colorTrackingMode: 'none',
    };
    delete clean.colors;
    return clean;
  }

  const mode = resolveFabricColorTrackingMode({ ...fabric, colors: rawColors });
  const today = new Date().toISOString().slice(0, 10);

  const normalizedColors: FabricColorVariant[] = rawColors.map((c, idx) => {
    const base: FabricColorVariant = {
      id: (c.id && String(c.id).trim()) || `fcol-${fabric.id || 'fab'}-${idx + 1}`,
      name: String(c.name).trim(),
      colorHex: c.colorHex && String(c.colorHex).trim() ? String(c.colorHex).trim() : '#FFFFFF',
      isHidden: Boolean(c.isHidden),
      createdAt: c.createdAt || fabric.createdAt || today,
      updatedAt: c.updatedAt || fabric.updatedAt || today,
    };
    if (mode === 'per_color') {
      base.quantity = roundQty(Number(c.quantity ?? 0));
    }
    return base;
  });

  const visibleOrAll = normalizedColors.filter((c) => !c.isHidden);
  const displaySource = visibleOrAll.length > 0 ? visibleOrAll : normalizedColors;
  const derivedColorSummary =
    displaySource.length === 1
      ? displaySource[0].name
      : `${displaySource.slice(0, 2).map((c) => c.name).join('، ')}${
          displaySource.length > 2 ? ` +${displaySource.length - 2}` : ''
        }`;

  return {
    ...fabric,
    quantity: roundQty(fabric.quantity),
    color: (fabric.color && fabric.color.trim()) || derivedColorSummary,
    colorHex: fabric.colorHex || displaySource[0]?.colorHex || '#FFFFFF',
    colorTrackingMode: mode,
    colors: normalizedColors,
  };
}

export interface FabricColorAllocationSummary {
  mode: FabricColorTrackingMode;
  totalQuantity: number;
  allocatedSum: number;
  unallocatedQuantity: number;
  colorCount: number;
  visibleCount: number;
  hiddenCount: number;
  isValid: boolean;
  error?: string;
}

export function getFabricColorAllocationSummary(
  fabric: Pick<InventoryFabric, 'quantity' | 'colorTrackingMode' | 'colors'>
): FabricColorAllocationSummary {
  const totalQuantity = roundQty(fabric.quantity);
  const colors = Array.isArray(fabric.colors) ? fabric.colors : [];
  const mode = resolveFabricColorTrackingMode(fabric);
  const visibleCount = colors.filter((c) => !c.isHidden).length;
  const hiddenCount = colors.length - visibleCount;

  if (mode === 'per_color') {
    const allocatedSum = roundQty(
      colors.reduce((sum, c) => sum + Math.max(0, Number(c.quantity ?? 0) || 0), 0)
    );
    const unallocatedQuantity = roundSignedQty(totalQuantity - allocatedSum);
    const isValid = allocatedSum <= totalQuantity + 0.001;
    return {
      mode,
      totalQuantity,
      allocatedSum,
      unallocatedQuantity,
      colorCount: colors.length,
      visibleCount,
      hiddenCount,
      isValid,
      error: isValid
        ? undefined
        : `مجموع كميات الألوان (${allocatedSum}) يتجاوز إجمالي كمية القماش (${totalQuantity})`,
    };
  }

  return {
    mode,
    totalQuantity,
    allocatedSum: 0,
    unallocatedQuantity: totalQuantity,
    colorCount: colors.length,
    visibleCount,
    hiddenCount,
    isValid: true,
  };
}

export interface DraftFabricColorInput {
  id?: string;
  name: string;
  colorHex?: string;
  quantity?: number | '' | null;
  isHidden?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ValidateFabricColorsResult {
  valid: boolean;
  error?: string;
  mode: FabricColorTrackingMode;
  sanitizedColors: FabricColorVariant[];
  allocatedSum: number;
  unallocatedQuantity: number;
}

export function validateFabricColorsConfiguration({
  totalQuantity,
  mode,
  colors,
}: {
  totalQuantity: number;
  mode: FabricColorTrackingMode;
  colors: DraftFabricColorInput[];
}): ValidateFabricColorsResult {
  const cleanTotal = Number(totalQuantity);
  if (!Number.isFinite(cleanTotal) || cleanTotal < 0) {
    return {
      valid: false,
      error: 'إجمالي كمية القماش يجب أن يكون رقماً موجباً أو صفراً.',
      mode,
      sanitizedColors: [],
      allocatedSum: 0,
      unallocatedQuantity: 0,
    };
  }

  if (mode === 'none') {
    return {
      valid: true,
      mode: 'none',
      sanitizedColors: [],
      allocatedSum: 0,
      unallocatedQuantity: roundQty(cleanTotal),
    };
  }

  if (!Array.isArray(colors) || colors.length === 0) {
    return {
      valid: false,
      error: 'أضف لوناً واحداً على الأقل في قسم «ألوان القماش»، أو اختر الوضع التقليدي بدون ألوان إضافية.',
      mode,
      sanitizedColors: [],
      allocatedSum: 0,
      unallocatedQuantity: roundQty(cleanTotal),
    };
  }

  const seenNames = new Set<string>();
  const sanitizedColors: FabricColorVariant[] = [];
  const today = new Date().toISOString().slice(0, 10);
  let allocatedSum = 0;

  for (let i = 0; i < colors.length; i++) {
    const raw = colors[i];
    const trimmedName = String(raw?.name || '').trim();
    if (!trimmedName) {
      return {
        valid: false,
        error: `يرجى كتابة اسم اللون رقم (${i + 1}).`,
        mode,
        sanitizedColors: [],
        allocatedSum: 0,
        unallocatedQuantity: roundQty(cleanTotal),
      };
    }

    const nameKey = normalizeColorNameKey(trimmedName);
    if (seenNames.has(nameKey)) {
      return {
        valid: false,
        error: `اسم اللون «${trimmedName}» مكرر داخل نفس القماش.`,
        mode,
        sanitizedColors: [],
        allocatedSum: 0,
        unallocatedQuantity: roundQty(cleanTotal),
      };
    }
    seenNames.add(nameKey);

    const variant: FabricColorVariant = {
      id: (raw.id && String(raw.id).trim()) || `fcol-${Date.now()}-${i + 1}`,
      name: trimmedName,
      colorHex:
        raw.colorHex && String(raw.colorHex).trim() ? String(raw.colorHex).trim() : '#FFFFFF',
      isHidden: Boolean(raw.isHidden),
      createdAt: raw.createdAt || today,
      updatedAt: today,
    };

    if (mode === 'per_color') {
      if (raw.quantity === '' || raw.quantity === null || raw.quantity === undefined) {
        return {
          valid: false,
          error: `في وضع الكميات التفصيلية، يجب إدخال كمية (متر أو 0) للون «${trimmedName}» دون خلط مع ألوان بلا كمية.`,
          mode,
          sanitizedColors: [],
          allocatedSum: 0,
          unallocatedQuantity: roundQty(cleanTotal),
        };
      }
      const numQty = Number(raw.quantity);
      if (!Number.isFinite(numQty) || numQty < 0) {
        return {
          valid: false,
          error: `كمية اللون «${trimmedName}» لا يمكن أن تكون سالبة أو غير صالحة.`,
          mode,
          sanitizedColors: [],
          allocatedSum: 0,
          unallocatedQuantity: roundQty(cleanTotal),
        };
      }
      const cleanColorQty = roundQty(numQty);
      variant.quantity = cleanColorQty;
      allocatedSum = roundQty(allocatedSum + cleanColorQty);
    }

    sanitizedColors.push(variant);
  }

  const roundedTotal = roundQty(cleanTotal);
  if (mode === 'per_color' && allocatedSum > roundedTotal + 0.001) {
    return {
      valid: false,
      error: `مجموع كميات الألوان (${allocatedSum}) يتجاوز إجمالي كمية القماش (${roundedTotal}) بفارق (${roundQty(
        allocatedSum - roundedTotal
      )}). يرجى تعديل الإجمالي أو كميات الألوان.`,
      mode,
      sanitizedColors: [],
      allocatedSum,
      unallocatedQuantity: roundSignedQty(roundedTotal - allocatedSum),
    };
  }

  return {
    valid: true,
    mode,
    sanitizedColors,
    allocatedSum: mode === 'per_color' ? allocatedSum : 0,
    unallocatedQuantity: mode === 'per_color' ? roundQty(roundedTotal - allocatedSum) : roundedTotal,
  };
}

export function findFabricColorMatch(
  fabric?: InventoryFabric | null,
  colorId?: string | null,
  colorName?: string | null
): FabricColorVariant | undefined {
  if (!fabric || !Array.isArray(fabric.colors) || fabric.colors.length === 0) return undefined;
  if (colorId) {
    const byId = fabric.colors.find((c) => c.id === colorId);
    if (byId) return byId;
  }
  const targetKey = normalizeColorNameKey(colorName);
  if (targetKey) {
    const byName = fabric.colors.find((c) => normalizeColorNameKey(c.name) === targetKey);
    if (byName) return byName;
  }
  return undefined;
}

export function getSelectableFabricColors(
  fabric?: InventoryFabric | null,
  includeColorId?: string | null,
  includeColorName?: string | null
): {
  mode: FabricColorTrackingMode;
  colors: FabricColorVariant[];
  hasAnyRegisteredColors: boolean;
} {
  if (!fabric) {
    return { mode: 'none', colors: [], hasAnyRegisteredColors: false };
  }
  const mode = resolveFabricColorTrackingMode(fabric);
  const all = Array.isArray(fabric.colors) ? fabric.colors : [];
  if (all.length === 0 || mode === 'none') {
    return { mode: 'none', colors: [], hasAnyRegisteredColors: false };
  }

  const visible = all.filter((c) => !c.isHidden);
  const editingMatch = findFabricColorMatch(fabric, includeColorId, includeColorName);
  if (editingMatch && editingMatch.isHidden && !visible.some((c) => c.id === editingMatch.id)) {
    return {
      mode,
      colors: [...visible, editingMatch],
      hasAnyRegisteredColors: true,
    };
  }

  return {
    mode,
    colors: visible,
    hasAnyRegisteredColors: true,
  };
}

export function getOrderColorNamesForFabricLink(order: Order): string[] {
  const candidates = [
    order.inventoryFabricColorName,
    order.fabricColor,
    order.thobeDesign?.thobeColorName,
    order.shirtDetails?.fabricColorName,
    order.pantsDetails?.fabricColorName,
    order.yalakDetails?.faceOneColorName,
    order.suitDetails?.jacket?.inventoryFabricColorName,
    order.suitDetails?.jacket?.design?.fabricColorName,
    order.suitDetails?.pants?.inventoryFabricColorName,
    order.suitDetails?.pants?.design?.fabricColorName,
    order.suitDetails?.vest?.inventoryFabricColorName,
    order.suitDetails?.vest?.design?.fabricColorName,
  ];
  return candidates
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim());
}

export function isOrderLinkedToFabricColor(
  order: Order,
  fabricId: string,
  colorId?: string,
  colorName?: string
): boolean {
  if (!order || !fabricId) return false;
  const usesFabric =
    (order.fabricSource === 'inventory' && order.inventoryFabricId === fabricId) ||
    (order.suitDetails?.jacket?.fabricSource === 'inventory' &&
      order.suitDetails.jacket.inventoryFabricId === fabricId) ||
    (order.suitDetails?.pants?.fabricSource === 'inventory' &&
      order.suitDetails.pants.inventoryFabricId === fabricId) ||
    (order.suitDetails?.vest?.fabricSource === 'inventory' &&
      order.suitDetails.vest.inventoryFabricId === fabricId);

  if (!usesFabric) return false;

  if (
    colorId &&
    (order.inventoryFabricColorId === colorId ||
      order.suitDetails?.jacket?.inventoryFabricColorId === colorId ||
      order.suitDetails?.pants?.inventoryFabricColorId === colorId ||
      order.suitDetails?.vest?.inventoryFabricColorId === colorId)
  ) {
    return true;
  }

  const targetNameKey = normalizeColorNameKey(colorName);
  if (!targetNameKey) return false;

  const orderColorNames = getOrderColorNamesForFabricLink(order);
  return orderColorNames.some((n) => normalizeColorNameKey(n) === targetNameKey);
}

export function getLinkedOrdersForFabricColor(
  orders: Order[],
  fabricId: string,
  colorId?: string,
  colorName?: string
): Order[] {
  if (!Array.isArray(orders) || !fabricId) return [];
  return orders.filter((o) => isOrderLinkedToFabricColor(o, fabricId, colorId, colorName));
}

export function formatFabricColorBadgeText(fabric: InventoryFabric): string {
  const mode = resolveFabricColorTrackingMode(fabric);
  const colors = Array.isArray(fabric.colors) ? fabric.colors : [];
  if (mode === 'none' || colors.length === 0) {
    return fabric.color || 'غير محدد';
  }
  const visible = colors.filter((c) => !c.isHidden);
  const target = visible.length > 0 ? visible : colors;
  if (target.length === 1) return target[0].name;
  return `${target.length} ألوان (${target.slice(0, 2).map((c) => c.name).join('، ')}${
    target.length > 2 ? '...' : ''
  })`;
}

export interface BatchOrderStockCheckItem {
  id?: string;
  orderNumber?: string;
  status?: string;
  fabricSource?: 'inventory' | 'client_provided';
  inventoryFabricId?: string;
  inventoryFabricColorId?: string;
  inventoryFabricColorName?: string;
  fabricColor?: string;
  inventoryUsedQuantity?: number;
  fabricMeters?: number;
  fallbackMeters?: number;
}

export function validateBatchFabricAndColorStock(
  items: BatchOrderStockCheckItem[],
  existingOrders: Order[],
  fabrics: InventoryFabric[]
): { valid: boolean; errorTitle?: string; errorMessage?: string } {
  const fabricNetDemand = new Map<string, number>();
  const colorNetDemand = new Map<string, { fabric: InventoryFabric; color: FabricColorVariant; delta: number }>();

  const existingById = new Map<string, Order>();
  for (const o of existingOrders) {
    if (o && o.id) existingById.set(o.id, o);
  }
  const fabricsById = new Map<string, InventoryFabric>();
  for (const f of fabrics) {
    if (f && f.id) fabricsById.set(f.id, f);
  }

  for (const item of items) {
    const existing = item.id ? existingById.get(item.id) : undefined;

    // 1. Account for previous stock reservation when editing an active inventory order
    if (
      existing &&
      existing.status !== 'cancelled' &&
      !existing.isFabricScrapped &&
      existing.inventoryDeducted !== false &&
      existing.fabricSource === 'inventory' &&
      existing.inventoryFabricId
    ) {
      const oldFab = fabricsById.get(existing.inventoryFabricId);
      const oldQty = roundQty(
        Number(existing.inventoryUsedQuantity ?? existing.fabricMeters ?? item.fallbackMeters ?? 0)
      );
      if (oldQty > 0) {
        fabricNetDemand.set(
          existing.inventoryFabricId,
          roundSignedQty((fabricNetDemand.get(existing.inventoryFabricId) || 0) - oldQty)
        );
        if (oldFab && resolveFabricColorTrackingMode(oldFab) === 'per_color') {
          const oldColor = findFabricColorMatch(
            oldFab,
            existing.inventoryFabricColorId,
            existing.inventoryFabricColorName || existing.fabricColor
          );
          if (oldColor) {
            const key = `${oldFab.id}::${oldColor.id}`;
            const prevEntry = colorNetDemand.get(key) || { fabric: oldFab, color: oldColor, delta: 0 };
            prevEntry.delta = roundSignedQty(prevEntry.delta - oldQty);
            colorNetDemand.set(key, prevEntry);
          }
        }
      }
    }

    // 2. Account for new requested stock consumption
    if (
      item.status !== 'cancelled' &&
      item.fabricSource === 'inventory' &&
      item.inventoryFabricId
    ) {
      const newFab = fabricsById.get(item.inventoryFabricId);
      if (!newFab) {
        return {
          valid: false,
          errorTitle: 'القماش غير موجود',
          errorMessage: 'القماش المحدد غير موجود في مخزون المشغل.',
        };
      }

      const mode = resolveFabricColorTrackingMode(newFab);
      const { colors: selectableColors } = getSelectableFabricColors(
        newFab,
        existing?.inventoryFabricColorId,
        existing?.inventoryFabricColorName || existing?.fabricColor
      );

      if (mode !== 'none') {
        if (selectableColors.length === 0) {
          return {
            valid: false,
            errorTitle: 'لا توجد ألوان ظاهرة لهذا القماش',
            errorMessage: `جميع ألوان قماش «${newFab.name}» مخفية حالياً. يرجى إظهار لون واحد على الأقل من إدارة المخزون.`,
          };
        }
        const chosenColor = findFabricColorMatch(
          newFab,
          item.inventoryFabricColorId,
          item.inventoryFabricColorName || item.fabricColor
        );
        if (!chosenColor) {
          return {
            valid: false,
            errorTitle: 'يرجى اختيار لون القماش',
            errorMessage: `قماش «${newFab.name}» يحتوي على ألوان مسجلة؛ يرجى اختيار أحد ألوانه قبل الحفظ.`,
          };
        }
        if (chosenColor.isHidden && (!existing || existing.inventoryFabricColorId !== chosenColor.id)) {
          return {
            valid: false,
            errorTitle: 'اللون المحدد مخفي',
            errorMessage: `اللون «${chosenColor.name}» في قماش «${newFab.name}» مخفي حالياً؛ يرجى اختيار لون متاح.`,
          };
        }

        const newQty = roundQty(
          Number(item.inventoryUsedQuantity ?? item.fabricMeters ?? item.fallbackMeters ?? 0)
        );
        fabricNetDemand.set(
          newFab.id,
          roundSignedQty((fabricNetDemand.get(newFab.id) || 0) + newQty)
        );

        if (mode === 'per_color') {
          const key = `${newFab.id}::${chosenColor.id}`;
          const prevEntry = colorNetDemand.get(key) || { fabric: newFab, color: chosenColor, delta: 0 };
          prevEntry.delta = roundSignedQty(prevEntry.delta + newQty);
          colorNetDemand.set(key, prevEntry);
        }
      } else {
        const newQty = roundQty(
          Number(item.inventoryUsedQuantity ?? item.fabricMeters ?? item.fallbackMeters ?? 0)
        );
        fabricNetDemand.set(
          newFab.id,
          roundSignedQty((fabricNetDemand.get(newFab.id) || 0) + newQty)
        );
      }
    }
  }

  // 3. Validate total fabric stock
  for (const [fabId, demand] of fabricNetDemand.entries()) {
    if (demand <= 0) continue;
    const fab = fabricsById.get(fabId);
    if (!fab) continue;
    if (fab.quantity + 0.0001 < demand) {
      return {
        valid: false,
        errorTitle: 'رصيد القماش غير كافٍ',
        errorMessage: `القماش «${fab.name}» يتطلب صافي (${demand} ${fab.unit}) بينما المتاح بالمخزون (${fab.quantity} ${fab.unit}) فقط.`,
      };
    }
  }

  // 4. Validate per-color stock
  for (const { fabric, color, delta } of colorNetDemand.values()) {
    if (delta <= 0) continue;
    const availableColorQty = roundQty(color.quantity ?? 0);
    if (availableColorQty + 0.0001 < delta) {
      return {
        valid: false,
        errorTitle: 'رصيد اللون غير كافٍ',
        errorMessage: `اللون «${color.name}» في قماش «${fabric.name}» يتطلب صافي (${delta} ${fabric.unit}) بينما المتاح لهذا اللون (${availableColorQty} ${fabric.unit}) فقط.`,
      };
    }
  }

  return { valid: true };
}
