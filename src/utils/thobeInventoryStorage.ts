import { InventoryFabric, FabricUnit, OrderStatus, FabricColorVariant } from '../types';
import { assertWorkshopAccess, validateWorkshopAccess } from './workshopAccessLayer';
import { getStoredFabrics, saveStoredFabrics } from './storage';
import { dispatchLocalWorkshopMutation } from './syncEvents';
import { scheduleMirrorKey } from './unifiedStorageAdapter';
import {
  findFabricColorMatch,
  getFabricColorAllocationSummary,
  normalizeInventoryFabric,
  resolveFabricColorTrackingMode,
  roundQty,
} from './fabricColors';

export type ThobeStockMovementType = 
  | 'in'                 // زيادة / توريد وارد
  | 'out'                // خصم / صرف يدوي
  | 'adjustment'         // تعديل جرد دوري
  | 'waste'              // تالف / هالك
  | 'return'             // مرتجع للمخزون
  | 'order_consumption'  // استهلاك لطلب ثوب
  | 'initial';           // رصيد افتتاحي

export interface ThobeStockMovement {
  id: string;
  workshopId: string;
  fabricId: string;
  fabricName: string;
  fabricColorId?: string;
  fabricColorName?: string;
  type: ThobeStockMovementType;
  quantity: number;          // الكمية المحركة
  quantityBefore: number;    // الكمية قبل الحركة
  quantityAfter: number;     // الكمية بعد الحركة
  unit: FabricUnit | string; // وحدة القياس
  date: string;              // تاريخ ووقت الحركة
  reason: string;            // سبب الحركة
  performedBy: string;       // اسم المستخدم الذي أجرى الحركة
  notes?: string;
  orderId?: string;          // رقم الطلب المرتبط
  orderNumber?: string;
}

const THOBE_MOVEMENTS_KEY_PREFIX = 'thobe_workshop_movements_';

export const THOBE_MOVEMENT_TYPE_CONFIG: Record<ThobeStockMovementType, {
  label: string;
  direction: 'in' | 'out' | 'neutral';
  color: string;
  badgeClass: string;
}> = {
  in: {
    label: 'توريد وارد',
    direction: 'in',
    color: 'text-emerald-600',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200'
  },
  out: {
    label: 'صرف يدوي',
    direction: 'out',
    color: 'text-rose-600',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200'
  },
  order_consumption: {
    label: 'استهلاك تفصيل ثوب',
    direction: 'out',
    color: 'text-amber-700',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200'
  },
  adjustment: {
    label: 'تعديل جرد دوري',
    direction: 'neutral',
    color: 'text-blue-600',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200'
  },
  waste: {
    label: 'تالف / هالك',
    direction: 'out',
    color: 'text-rose-600',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200'
  },
  return: {
    label: 'مرتجع للطلب',
    direction: 'in',
    color: 'text-purple-600',
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200'
  },
  initial: {
    label: 'رصيد افتتاحي',
    direction: 'neutral',
    color: 'text-stone-600',
    badgeClass: 'bg-stone-100 text-stone-800 border-stone-200'
  }
};

/**
 * Retrieves stock movements for a specific Thobe workshop.
 */
export function getWorkshopThobeMovements(workshopId: string): ThobeStockMovement[] {
  if (!workshopId) return [];
  const access = validateWorkshopAccess(workshopId);
  if (!access.authorized) return [];

  const key = `${THOBE_MOVEMENTS_KEY_PREFIX}${workshopId}`;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(m => m && m.workshopId === workshopId);
  } catch (err) {
    console.error(`Error loading thobe movements for workshop ${workshopId}:`, err);
    return [];
  }
}

/**
 * Saves movements for a specific Thobe workshop.
 */
export function saveWorkshopThobeMovements(workshopId: string, movements: ThobeStockMovement[]): void {
  if (!workshopId) return;
  assertWorkshopAccess(workshopId, 'حفظ حركات مخزون الأثواب');
  const key = `${THOBE_MOVEMENTS_KEY_PREFIX}${workshopId}`;
  try {
    const strictlyScoped = movements.map(m => ({ ...m, workshopId }));
    const serialized = JSON.stringify(strictlyScoped);
    localStorage.setItem(key, serialized);
    scheduleMirrorKey(key, serialized);
    dispatchLocalWorkshopMutation('movements');
  } catch (err) {
    console.error(`Error saving thobe movements for workshop ${workshopId}:`, err);
  }
}

/**
 * Records a new stock movement for a Thobe fabric and adjusts the inventory quantity
 * (including coupled per-color balance when colorTrackingMode === 'per_color').
 */
export function recordThobeFabricMovement({
  workshopId,
  fabricId,
  colorId,
  colorName,
  type,
  quantity,
  reason,
  performedBy,
  notes,
  orderId,
  orderNumber
}: {
  workshopId: string;
  fabricId: string;
  colorId?: string;
  colorName?: string;
  type: ThobeStockMovementType;
  quantity: number;
  reason: string;
  performedBy: string;
  notes?: string;
  orderId?: string;
  orderNumber?: string;
}): { success: boolean; error?: string; newQuantity?: number; newColorQuantity?: number } {
  assertWorkshopAccess(workshopId, 'تسجيل حركة مخزون قماش');

  const fabrics = getStoredFabrics();
  const fabric = fabrics.find(f => f.id === fabricId);
  if (!fabric) {
    return { success: false, error: 'صنف القماش غير موجود في المخزون' };
  }

  const rawNumQty = Number(quantity);
  if (!Number.isFinite(rawNumQty) || rawNumQty < 0) {
    return { success: false, error: 'الكمية المدخلة غير صالحة' };
  }
  const cleanQty = roundQty(rawNumQty);
  if (cleanQty <= 0 && type !== 'adjustment') {
    return { success: false, error: 'الكمية يجب أن تكون أكبر من الصفر' };
  }

  const mode = resolveFabricColorTrackingMode(fabric);
  const matchedColor = findFabricColorMatch(fabric, colorId, colorName);
  const allocation = getFabricColorAllocationSummary(fabric);

  const before = roundQty(fabric.quantity);
  let after = before;
  let updatedColors: FabricColorVariant[] | undefined = fabric.colors;
  let resultingColorQty: number | undefined = matchedColor?.quantity;

  if (mode === 'per_color' && Array.isArray(fabric.colors)) {
    if (matchedColor) {
      const colorBefore = roundQty(matchedColor.quantity ?? 0);
      let colorAfter = colorBefore;

      if (type === 'in' || type === 'return' || type === 'initial') {
        colorAfter = roundQty(colorBefore + cleanQty);
        after = roundQty(before + cleanQty);
      } else if (type === 'out' || type === 'order_consumption' || type === 'waste') {
        if (colorBefore + 0.0001 < cleanQty) {
          return {
            success: false,
            error: `رصيد اللون «${matchedColor.name}» المتاح (${colorBefore} ${fabric.unit}) غير كافٍ لخصم (${cleanQty} ${fabric.unit})`,
          };
        }
        if (before + 0.0001 < cleanQty) {
          return {
            success: false,
            error: `الرصيد الإجمالي للقماش (${before} ${fabric.unit}) غير كافٍ لخصم (${cleanQty} ${fabric.unit})`,
          };
        }
        colorAfter = Math.max(0, roundQty(colorBefore - cleanQty));
        after = Math.max(0, roundQty(before - cleanQty));
      } else if (type === 'adjustment') {
        colorAfter = cleanQty;
        const delta = colorAfter - colorBefore;
        after = Math.max(0, roundQty(before + delta));
      }

      resultingColorQty = colorAfter;
      updatedColors = fabric.colors.map((c) =>
        c.id === matchedColor.id
          ? { ...c, quantity: colorAfter, updatedAt: new Date().toISOString().slice(0, 10) }
          : c
      );
    } else {
      // No specific color specified on a per_color fabric
      if (type === 'order_consumption') {
        return {
          success: false,
          error: `يرجى تحديد لون من ألوان قماش «${fabric.name}» المرتبطة بكميات المخزون.`,
        };
      }
      if (type === 'in' || type === 'return' || type === 'initial') {
        after = roundQty(before + cleanQty);
      } else if (type === 'out' || type === 'waste') {
        if (before + 0.0001 < cleanQty) {
          return {
            success: false,
            error: `الرصيد المتاح (${before} ${fabric.unit}) غير كافٍ لخصم (${cleanQty} ${fabric.unit})`,
          };
        }
        if (allocation.unallocatedQuantity + 0.0001 < cleanQty) {
          return {
            success: false,
            error: `الكمية المراد خصمها (${cleanQty}) تتجاوز الرصيد غير الموزع (${Math.max(
              0,
              allocation.unallocatedQuantity
            )} ${fabric.unit}). يرجى تحديد اللون المصروف منه.`,
          };
        }
        after = Math.max(0, roundQty(before - cleanQty));
      } else if (type === 'adjustment') {
        if (cleanQty + 0.0001 < allocation.allocatedSum) {
          return {
            success: false,
            error: `لا يمكن ضبط إجمالي «${fabric.name}» إلى (${cleanQty}) لأنه أقل من مجموع كميات الألوان المسجلة (${allocation.allocatedSum} ${fabric.unit}).`,
          };
        }
        after = cleanQty;
      }
    }
  } else {
    // Legacy ('none') or Total-Only ('total_only'): mutate fabric.quantity only
    if (type === 'in' || type === 'return' || type === 'initial') {
      after = roundQty(before + cleanQty);
    } else if (type === 'out' || type === 'order_consumption' || type === 'waste') {
      if (before + 0.0001 < cleanQty) {
        return {
          success: false,
          error: `الرصيد المتاح (${before} ${fabric.unit}) غير كافٍ لخصم (${cleanQty} ${fabric.unit})`,
        };
      }
      after = Math.max(0, roundQty(before - cleanQty));
    } else if (type === 'adjustment') {
      after = cleanQty;
    }
  }

  // Update fabric record in storage
  const today = new Date().toISOString().slice(0, 10);
  const updatedFabrics = fabrics.map(f => {
    if (f.id === fabricId) {
      return normalizeInventoryFabric({
        ...f,
        quantity: after,
        colors: updatedColors,
        lastInventoryDate: today,
        updatedAt: today
      });
    }
    return f;
  });
  saveStoredFabrics(updatedFabrics);

  // Record movement audit
  const now = new Date();
  const dateStr = `${now.toISOString().slice(0, 10)} ${now.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}`;
  const resolvedColorName = matchedColor?.name || (colorName ? String(colorName).trim() : undefined);
  const resolvedColorId = matchedColor?.id || (colorId ? String(colorId).trim() : undefined);

  const movement: ThobeStockMovement = {
    id: `mov-th-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    workshopId,
    fabricId: fabric.id,
    fabricName: fabric.name,
    fabricColorId: resolvedColorId,
    fabricColorName: resolvedColorName,
    type,
    quantity: type === 'adjustment' ? roundQty(Math.abs(after - before)) : cleanQty,
    quantityBefore: before,
    quantityAfter: after,
    unit: fabric.unit,
    date: dateStr,
    reason,
    performedBy,
    notes,
    orderId,
    orderNumber
  };

  const currentMovements = getWorkshopThobeMovements(workshopId);
  saveWorkshopThobeMovements(workshopId, [movement, ...currentMovements]);

  return { success: true, newQuantity: after, newColorQuantity: resultingColorQty };
}

/**
 * Records an adjustment movement audit entry without mutating stored fabric quantities
 * (used when quantity was already updated via onManualInventory or fabric edit).
 */
export function logThobeStockAdjustmentAudit({
  workshopId,
  fabricId,
  fabricName,
  unit,
  before,
  after,
  reason,
  performedBy,
  notes,
  colorId,
  colorName,
}: {
  workshopId: string;
  fabricId: string;
  fabricName: string;
  unit: FabricUnit | string;
  before: number;
  after: number;
  reason: string;
  performedBy: string;
  notes?: string;
  colorId?: string;
  colorName?: string;
}): void {
  assertWorkshopAccess(workshopId, 'تسجيل أثر تدقيقي لتسوية رصيد القماش');
  const cleanBefore = Math.max(0, roundQty(before));
  const cleanAfter = Math.max(0, roundQty(after));
  const now = new Date();
  const dateStr = `${now.toISOString().slice(0, 10)} ${now.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}`;
  const movement: ThobeStockMovement = {
    id: `mov-th-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    workshopId,
    fabricId,
    fabricName,
    fabricColorId: colorId,
    fabricColorName: colorName,
    type: 'adjustment',
    quantity: roundQty(Math.abs(cleanAfter - cleanBefore)),
    quantityBefore: cleanBefore,
    quantityAfter: cleanAfter,
    unit,
    date: dateStr,
    reason,
    performedBy,
    notes,
  };
  const currentMovements = getWorkshopThobeMovements(workshopId);
  saveWorkshopThobeMovements(workshopId, [movement, ...currentMovements]);
}

/**
 * Returns the sequential next status for a Thobe order.
 */
export function getNextThobeStatus(currentStatus: OrderStatus): OrderStatus | null {
  const sequence: OrderStatus[] = ['received', 'cutting', 'sewing', 'fitting', 'ready', 'delivered'];
  const currentIndex = sequence.indexOf(currentStatus);
  if (currentIndex >= 0 && currentIndex < sequence.length - 1) {
    return sequence[currentIndex + 1];
  }
  return null;
}
