import { Order } from '../types';
import { isShirtOrder, isPantsOrder, isYalakOrder, isSuitOrder } from './orderPredicates';
import { 
  getStoredFabrics, 
  saveStoredFabrics, 
  restoreFabricStock 
} from './storage';
import {
  getWorkshopThobeMovements, 
  saveWorkshopThobeMovements, 
  ThobeStockMovement 
} from './thobeInventoryStorage';
import {
  findFabricColorMatch,
  normalizeInventoryFabric,
  resolveFabricColorTrackingMode,
  roundQty,
} from './fabricColors';

export interface ScrapResult {
  success: boolean;
  message: string;
  updatedOrder: Order;
  scrappedMeters?: number;
}

/**
 * Scraps / writes off the fabric consumed by an order.
 * Used when a customer cancels an order after the tailor has already cut or worked on the fabric.
 */
export function scrapOrderInventoryFabric(
  order: Order,
  workshopId: string,
  performerName: string = 'الخياط المسؤول',
  reason: string = 'إتلاف قماش - بدأ الخياط العمل على القماش وقصه قبل إلغاء العميل'
): ScrapResult {
  if (!order) {
    return { success: false, message: 'بيانات الطلب غير صحيحة', updatedOrder: order };
  }

  if (order.workshopId && workshopId && order.workshopId !== workshopId) {
    return {
      success: false,
      message: 'غير مصرح بإتلاف قماش طلب تابع لمشغل آخر.',
      updatedOrder: order
    };
  }

  if (order.isFabricScrapped) {
    return {
      success: false,
      message: 'تم تسجيل إتلاف القماش لهذا الطلب مسبقاً.',
      updatedOrder: order
    };
  }

  if (order.fabricSource !== 'inventory' || !order.inventoryFabricId) {
    return {
      success: false,
      message: 'لا يمكن إتلاف المخزون لطلب لا يعتمد على قماش من مخزون المشغل.',
      updatedOrder: order
    };
  }

  const now = new Date();
  const dateStr = `${now.toISOString().slice(0, 10)} ${now.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}`;

  const fabricId: string | undefined = order.inventoryFabricId;
  const fabricName = order.inventoryFabricName || order.fabricDetails || 'قماش مخزون';
  const orderColorId = order.inventoryFabricColorId;
  const orderColorName = order.inventoryFabricColorName || order.fabricColor;
  let quantity = Number(order.inventoryUsedQuantity || order.fabricMeters || 0);

  const fallbackMeters = isSuitOrder(order)
    ? (order.suitDetails?.hasVest ? 4.1 : 3.35)
    : isPantsOrder(order)
      ? 1.45
      : isShirtOrder(order)
        ? 1.75
        : isYalakOrder(order)
          ? 1.5
          : 3.5;
  if (quantity <= 0) {
    quantity = fallbackMeters;
  }

  // Deduct stock only when it is not currently deducted (preventing double-deduction)
  // Always record a waste movement audit entry for accountability
  if (fabricId) {
    const currentFabrics = getStoredFabrics();
    const targetFab = currentFabrics.find(
      f => f.id === fabricId && (!f.workshopId || !workshopId || f.workshopId === workshopId)
    );
    if (targetFab) {
      const shouldDeductStock =
        order.inventoryDeducted === false ||
        (order.status === 'cancelled' && order.inventoryDeducted !== true);
      const before = roundQty(targetFab.quantity);
      const after = shouldDeductStock ? Math.max(0, roundQty(before - quantity)) : before;
      const mode = resolveFabricColorTrackingMode(targetFab);
      const matchedColor = findFabricColorMatch(targetFab, orderColorId, orderColorName);

      if (shouldDeductStock) {
        const updatedColors =
          mode === 'per_color' && matchedColor && Array.isArray(targetFab.colors)
            ? targetFab.colors.map((c) =>
                c.id === matchedColor.id
                  ? {
                      ...c,
                      quantity: Math.max(0, roundQty((c.quantity ?? 0) - quantity)),
                      updatedAt: now.toISOString().slice(0, 10),
                    }
                  : c
              )
            : targetFab.colors;

        // Update fabric quantity (and color quantity if per_color)
        const updated = currentFabrics.map(f => f.id === fabricId ? normalizeInventoryFabric({
          ...f,
          quantity: after,
          colors: updatedColors,
          lastInventoryDate: now.toISOString().slice(0, 10),
          updatedAt: now.toISOString().slice(0, 10)
        }) : f);
        saveStoredFabrics(updated);
      }

      // Record waste movement audit (even when stock was already deducted during order creation)
      const movement: ThobeStockMovement = {
        id: `mov-waste-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        workshopId,
        fabricId: targetFab.id,
        fabricName: targetFab.name,
        fabricColorId: matchedColor?.id || orderColorId,
        fabricColorName: matchedColor?.name || orderColorName,
        type: 'waste',
        quantity,
        quantityBefore: before,
        quantityAfter: after,
        unit: targetFab.unit || 'متر',
        date: dateStr,
        reason: `إتلاف مخزون - قماش مقصوص لطلب ملغي (#${order.orderNumber}): ${reason}`,
        performedBy: performerName,
        notes: shouldDeductStock ? reason : `${reason} (الكمية مخصومة مسبقاً عند إنشاء الطلب)`,
        orderId: order.id,
        orderNumber: order.orderNumber
      };

      const existingMovements = getWorkshopThobeMovements(workshopId);
      saveWorkshopThobeMovements(workshopId, [movement, ...existingMovements]);
    }
  }

  const updatedOrder: Order = {
    ...order,
    status: 'cancelled',
    inventoryDeducted: true,
    isFabricScrapped: true,
    fabricScrappedAt: dateStr,
    fabricScrappedBy: performerName,
    fabricScrappedReason: reason,
    scrappedQuantity: quantity,
    notes: order.notes 
      ? `${order.notes} | [تم إتلاف القماش المستهلك: ${quantity} متر]`
      : `[تم إتلاف القماش المستهلك: ${quantity} متر - ${reason}]`,
    updatedAt: now.toISOString()
  };

  return {
    success: true,
    message: `تم إتلاف وخصم (${quantity} متر) من قماش (${fabricName}) بنجاح وتسجيلها كقماش هالك/تالف.`,
    updatedOrder,
    scrappedMeters: quantity
  };
}

/**
 * Reverses the fabric scrap and restores meters back to inventory if tailor made a mistake.
 */
export function unscrapOrderInventoryFabric(
  order: Order,
  workshopId: string,
  _performerName: string = 'الخياط المسؤول'
): ScrapResult {
  if (!order || !order.isFabricScrapped) {
    return { success: false, message: 'هذا الطلب لم يتم إتلاف قماشه', updatedOrder: order };
  }

  const fallbackMeters = isSuitOrder(order)
    ? (order.suitDetails?.hasVest ? 4.1 : 3.35)
    : isPantsOrder(order)
      ? 1.45
      : isShirtOrder(order)
        ? 1.75
        : isYalakOrder(order)
          ? 1.5
          : 3.5;
  const quantity = Number(order.scrappedQuantity || order.inventoryUsedQuantity || order.fabricMeters || fallbackMeters);
  const fabricId: string | undefined = order.inventoryFabricId;

  if (fabricId && quantity > 0) {
    restoreFabricStock(fabricId, quantity, workshopId, {
      colorId: order.inventoryFabricColorId,
      colorName: order.inventoryFabricColorName || order.fabricColor,
    });
  }

  const updatedOrder: Order = {
    ...order,
    inventoryDeducted: false,
    isFabricScrapped: false,
    fabricScrappedAt: undefined,
    fabricScrappedBy: undefined,
    fabricScrappedReason: undefined,
    scrappedQuantity: undefined,
    updatedAt: new Date().toISOString()
  };

  return {
    success: true,
    message: `تم التراجع عن إتلاف القماش واسترجاع (${quantity} متر) إلى المخزون بنجاح.`,
    updatedOrder
  };
}
