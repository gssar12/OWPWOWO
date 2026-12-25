import { Client, Order, InventoryFabric, OrderPaymentRecord } from '../types';
import { INITIAL_CLIENTS, INITIAL_ORDERS, INITIAL_INVENTORY_FABRICS } from '../data/mockData';
import { isYalakOrder, isShirtOrder, isPantsOrder, isSuitOrder } from './orderPredicates';
import { normalizeSuitOrderDetails } from '../data/suitOptions';
import { isNecktieOrder } from './necktieHelpers';
import { dispatchLocalWorkshopMutation } from './syncEvents';
import { buildInitialStatusHistory, ensureOrderTrackingToken, isValidTrackingToken } from './trackingUtils';
import {
  assertProductTypeEnabledForNewOrder,
  getAuthoritativeShopForWorkshopId,
  resolveOrderProductType,
} from './productTypes';
import {
  findFabricColorMatch,
  normalizeInventoryFabric,
  resolveFabricColorTrackingMode,
  roundQty,
} from './fabricColors';
import { scheduleMirrorKey } from './unifiedStorageAdapter';

const CLIENTS_STORAGE_KEY = 'tailor_assistant_clients_v1';
const ORDERS_STORAGE_KEY = 'tailor_assistant_orders_v2';
const FABRICS_STORAGE_KEY = 'tailor_assistant_fabrics_v1';

let knownOrderIdsCache: Set<string> | null = null;
let cachedClientsRaw: string | null = null;
let cachedClientsList: Client[] | null = null;
let cachedOrdersRaw: string | null = null;
let cachedOrdersList: Order[] | null = null;
let cachedFabricsRaw: string | null = null;
let cachedFabricsList: InventoryFabric[] | null = null;

function invalidateStorageSnapshotCaches(key?: string | null): void {
  if (!key || key === CLIENTS_STORAGE_KEY) {
    cachedClientsRaw = null;
    cachedClientsList = null;
  }
  if (!key || key === ORDERS_STORAGE_KEY) {
    knownOrderIdsCache = null;
    cachedOrdersRaw = null;
    cachedOrdersList = null;
  }
  if (!key || key === FABRICS_STORAGE_KEY) {
    cachedFabricsRaw = null;
    cachedFabricsList = null;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    invalidateStorageSnapshotCaches(e.key);
  });
}

function notifyStoragePersistenceError(entity: 'clients' | 'orders' | 'fabrics', err: unknown): void {
  const errName = (err as { name?: string })?.name || '';
  const isQuotaExceeded =
    errName === 'QuotaExceededError' ||
    errName === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    String((err as { message?: string })?.message || '').toLowerCase().includes('quota');
  console.error(`Failed to save ${entity}`, err);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('ghorza:storage-error', {
        detail: {
          entity,
          isQuotaExceeded,
          message: isQuotaExceeded
            ? 'مساحة التخزين المحلي في المتصفح ممتلئة. يرجى مزامنة البيانات السحابية أو تقليل حجم صور الأقمشة لتجنب فقدان التعديلات.'
            : 'تعذر حفظ البيانات محلياً في المتصفح.'
        }
      })
    );
  }
}

export function getStoredClients(workshopId?: string): Client[] {
  try {
    const raw = localStorage.getItem(CLIENTS_STORAGE_KEY);
    let normalized: Client[];
    if (!raw) {
      const seedRaw = JSON.stringify(INITIAL_CLIENTS);
      localStorage.setItem(CLIENTS_STORAGE_KEY, seedRaw);
      cachedClientsRaw = seedRaw;
      cachedClientsList = INITIAL_CLIENTS;
      normalized = INITIAL_CLIENTS;
    } else if (raw === cachedClientsRaw && cachedClientsList) {
      normalized = cachedClientsList;
    } else {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return INITIAL_CLIENTS;
      normalized = parsed.map((c: Client) => ({
        ...c,
        workshopId: c.workshopId || 'shop-main',
        workshopType: 'thobe' as const,
        name: c.name || 'عميل بدون اسم',
        phone: c.phone || '',
        category: c.category || 'thobe',
        measurements: c.measurements || { unit: 'inch', category: c.category || 'thobe' },
        yalakMeasurements: c.yalakMeasurements,
        shirtMeasurements: c.shirtMeasurements,
        pantsMeasurements: c.pantsMeasurements,
        suitJacketMeasurements: c.suitJacketMeasurements,
        suitVestMeasurements: c.suitVestMeasurements
      }));
      cachedClientsRaw = raw;
      cachedClientsList = normalized;
    }
    if (workshopId) {
      const cleanWId = workshopId.trim();
      return normalized.filter(c => (c.workshopId || 'shop-main') === cleanWId);
    }
    return [...normalized];
  } catch (err) {
    console.error('Failed to parse stored clients', err);
    return INITIAL_CLIENTS;
  }
}

export function saveStoredClients(clients: Client[]): void {
  try {
    const sanitized = clients.map(c => ({
      ...c,
      workshopId: c.workshopId || 'shop-main',
      workshopType: 'thobe' as const,
      name: (c.name || '').trim(),
      phone: (c.phone || '').trim(),
      category: c.category || 'thobe'
    }));
    const serialized = JSON.stringify(sanitized);
    localStorage.setItem(CLIENTS_STORAGE_KEY, serialized);
    scheduleMirrorKey(CLIENTS_STORAGE_KEY, serialized);
    cachedClientsRaw = serialized;
    cachedClientsList = sanitized;
    dispatchLocalWorkshopMutation('clients');
  } catch (err) {
    notifyStoragePersistenceError('clients', err);
  }
}

export function getStoredOrders(): Order[] {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (raw && raw === cachedOrdersRaw && cachedOrdersList) {
      return [...cachedOrdersList];
    }
    let orders: Order[];
    let activeRaw = raw;
    if (!raw) {
      const seedRaw = JSON.stringify(INITIAL_ORDERS);
      localStorage.setItem(ORDERS_STORAGE_KEY, seedRaw);
      orders = INITIAL_ORDERS;
      activeRaw = seedRaw;
    } else {
      orders = JSON.parse(raw);
    }
    if (!Array.isArray(orders)) return INITIAL_ORDERS;

    let didBackfillTokens = false;

    const normalized = orders.map((o: Order) => {
      const cid = o.customerId || o.clientId || 'cli-unassigned';
      const wid = o.workshopId || 'shop-main';
      const wtype = 'thobe' as const;
      const total = Math.max(0, parseFloat((Number(o.totalPrice) || 0).toFixed(2)));
      const dep = Math.max(0, parseFloat((Number(o.deposit) || 0).toFixed(2)));
      const isCancelled = o.status === 'cancelled';

      let payments: OrderPaymentRecord[];
      if (Array.isArray(o.payments)) {
        // If payments array already exists, it is the sole source of truth for payments
        payments = o.payments;
      } else if (dep > 0) {
        // Initialize default opening payment if payments was undefined and deposit > 0
        payments = [{
          id: `pay-init-${o.id}`,
          orderId: o.id,
          amount: dep,
          date: o.receivedDate || new Date().toISOString().slice(0, 10),
          paymentMethod: o.paymentMethod || 'card',
          recordedBy: 'استقبال المشغل',
          note: 'العربون الافتتاحي للطلب',
          createdAt: `${o.receivedDate || new Date().toISOString().slice(0, 10)} 10:00`
        }];
      } else {
        payments = [];
      }

      const totalPaid = Array.isArray(o.payments)
        ? parseFloat(payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0).toFixed(2))
        : dep;

      const rem = isCancelled ? 0 : Math.max(0, parseFloat((total - totalPaid).toFixed(2)));

      const resolvedType =
        o.type === 'yalak' ||
        o.type === 'shirt' ||
        o.type === 'suit' ||
        o.type === 'pants' ||
        o.type === 'necktie' ||
        o.type === 'thobe'
          ? o.type
          : isYalakOrder(o)
          ? ('yalak' as const)
          : isShirtOrder(o)
          ? ('shirt' as const)
          : isSuitOrder(o)
          ? ('suit' as const)
          : isPantsOrder(o)
          ? ('pants' as const)
          : isNecktieOrder(o)
          ? ('necktie' as const)
          : ('thobe' as const);
      const hasValidToken = isValidTrackingToken(o.trackingToken);
      if (!hasValidToken) didBackfillTokens = true;
      const trackingToken = hasValidToken ? (o.trackingToken as string) : ensureOrderTrackingToken(o);
      const statusHistory =
        Array.isArray(o.statusHistory) && o.statusHistory.length > 0
          ? o.statusHistory
          : buildInitialStatusHistory(o);
      const normalizedSuitDetails =
        resolvedType === 'suit' && o.suitDetails
          ? normalizeSuitOrderDetails(o.suitDetails, o.status)
          : o.suitDetails;

      return {
        ...o,
        workshopId: wid,
        workshopType: wtype,
        type: resolvedType,
        category:
          resolvedType === 'yalak'
            ? 'yalak'
            : resolvedType === 'shirt'
            ? 'shirt'
            : resolvedType === 'suit'
            ? 'suit'
            : resolvedType === 'pants'
            ? 'pants'
            : resolvedType === 'necktie'
            ? 'necktie'
            : (o.category || 'thobe'),
        suitDetails: normalizedSuitDetails,
        clientId: cid,
        customerId: cid,
        totalPrice: total,
        deposit: totalPaid,
        paidAmount: totalPaid,
        remainingPrice: rem,
        payments,
        trackingToken,
        statusHistory,
      };
    });

    if (didBackfillTokens) {
      try {
        const backfilledRaw = JSON.stringify(normalized);
        localStorage.setItem(ORDERS_STORAGE_KEY, backfilledRaw);
        activeRaw = backfilledRaw;
      } catch {
        // ignore quota errors during token backfill
      }
    }

    cachedOrdersRaw = activeRaw;
    cachedOrdersList = normalized;
    knownOrderIdsCache = new Set(
      normalized.map((item) => item.id).filter((id): id is string => typeof id === 'string' && id.length > 0)
    );

    return [...normalized];
  } catch (err) {
    console.error('Failed to parse stored orders', err);
    return INITIAL_ORDERS;
  }
}

export function saveStoredOrders(
  orders: Order[],
  options?: { skipProductTypeGate?: boolean }
): void {
  if (knownOrderIdsCache === null) {
    const parsedIds = new Set<string>();
    try {
      const rawExisting = localStorage.getItem(ORDERS_STORAGE_KEY);
      if (rawExisting) {
        const parsedExisting = JSON.parse(rawExisting);
        if (Array.isArray(parsedExisting)) {
          for (const item of parsedExisting) {
            if (item && typeof item.id === 'string') {
              parsedIds.add(item.id);
            }
          }
        }
      }
    } catch {
      // ignore read error; fall back to empty existingIds
    }
    knownOrderIdsCache = parsedIds;
  }
  const existingIds = knownOrderIdsCache;

  if (!options?.skipProductTypeGate) {
    for (const candidate of orders) {
      if (!candidate || isNecktieOrder(candidate)) continue;
      const isExistingOrder = Boolean(candidate.id && existingIds.has(candidate.id));
      if (!isExistingOrder) {
        const wid = candidate.workshopId || 'shop-main';
        const workshopShop = getAuthoritativeShopForWorkshopId(wid);
        if (workshopShop) {
          const orderProductType = resolveOrderProductType(candidate);
          assertProductTypeEnabledForNewOrder(workshopShop, orderProductType, null);
        }
      }
    }
  }

  try {
    const sanitized = orders.map((o: Order) => {
      const cid = o.customerId || o.clientId || 'cli-unassigned';
      const total = Math.max(0, parseFloat((Number(o.totalPrice) || 0).toFixed(2)));
      const isCancelled = o.status === 'cancelled';

      let payments: OrderPaymentRecord[];
      let totalPaid = 0;

      if (Array.isArray(o.payments)) {
        payments = o.payments;
        totalPaid = parseFloat(payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0).toFixed(2));
      } else {
        totalPaid = Math.max(0, parseFloat((Number(o.deposit) || 0).toFixed(2)));
        payments = totalPaid > 0 ? [{
          id: `pay-init-${o.id}`,
          orderId: o.id,
          amount: totalPaid,
          date: o.receivedDate || new Date().toISOString().slice(0, 10),
          paymentMethod: o.paymentMethod || 'card',
          recordedBy: 'استقبال المشغل',
          note: 'العربون الافتتاحي للطلب',
          createdAt: `${o.receivedDate || new Date().toISOString().slice(0, 10)} 10:00`
        }] : [];
      }

      const rem = isCancelled ? 0 : Math.max(0, parseFloat((total - totalPaid).toFixed(2)));

      const resolvedType =
        o.type === 'yalak' ||
        o.type === 'shirt' ||
        o.type === 'suit' ||
        o.type === 'pants' ||
        o.type === 'necktie' ||
        o.type === 'thobe'
          ? o.type
          : isYalakOrder(o)
          ? ('yalak' as const)
          : isShirtOrder(o)
          ? ('shirt' as const)
          : isSuitOrder(o)
          ? ('suit' as const)
          : isPantsOrder(o)
          ? ('pants' as const)
          : isNecktieOrder(o)
          ? ('necktie' as const)
          : ('thobe' as const);
      const normalizedSuitDetails =
        resolvedType === 'suit' && o.suitDetails
          ? normalizeSuitOrderDetails(o.suitDetails, o.status)
          : o.suitDetails;

      const trackingToken = isValidTrackingToken(o.trackingToken)
        ? (o.trackingToken as string)
        : ensureOrderTrackingToken(o);
      const statusHistory =
        Array.isArray(o.statusHistory) && o.statusHistory.length > 0
          ? o.statusHistory
          : buildInitialStatusHistory(o);

      return {
        ...o,
        type: resolvedType,
        category:
          resolvedType === 'yalak'
            ? 'yalak'
            : resolvedType === 'shirt'
            ? 'shirt'
            : resolvedType === 'suit'
            ? 'suit'
            : resolvedType === 'pants'
            ? 'pants'
            : resolvedType === 'necktie'
            ? 'necktie'
            : (o.category || 'thobe'),
        suitDetails: normalizedSuitDetails,
        clientId: cid,
        customerId: cid,
        totalPrice: total,
        deposit: totalPaid,
        paidAmount: totalPaid,
        remainingPrice: rem,
        payments,
        trackingToken,
        statusHistory,
      };
    });
    const serialized = JSON.stringify(sanitized);
    localStorage.setItem(ORDERS_STORAGE_KEY, serialized);
    scheduleMirrorKey(ORDERS_STORAGE_KEY, serialized);
    cachedOrdersRaw = serialized;
    cachedOrdersList = sanitized;
    knownOrderIdsCache = new Set(
      sanitized.map((item) => item.id).filter((id): id is string => typeof id === 'string' && id.length > 0)
    );
    dispatchLocalWorkshopMutation('orders');
  } catch (err) {
    notifyStoragePersistenceError('orders', err);
  }
}

// ==========================================
// FABRIC INVENTORY SYSTEM
// ==========================================
export function getStoredFabrics(workshopId?: string): InventoryFabric[] {
  try {
    const raw = localStorage.getItem(FABRICS_STORAGE_KEY);
    let normalized: InventoryFabric[];
    if (raw && raw === cachedFabricsRaw && cachedFabricsList) {
      normalized = cachedFabricsList;
    } else {
      let fabrics: InventoryFabric[];
      let activeRaw = raw;
      if (!raw) {
        const seedRaw = JSON.stringify(INITIAL_INVENTORY_FABRICS);
        localStorage.setItem(FABRICS_STORAGE_KEY, seedRaw);
        fabrics = INITIAL_INVENTORY_FABRICS;
        activeRaw = seedRaw;
      } else {
        fabrics = JSON.parse(raw);
      }
      if (!Array.isArray(fabrics)) return INITIAL_INVENTORY_FABRICS;

      // Normalize any legacy fabrics without workshopId or multi-color metadata
      normalized = fabrics.map((f) =>
        normalizeInventoryFabric({
          ...f,
          workshopId: f.workshopId || 'shop-main',
        })
      );
      cachedFabricsRaw = activeRaw;
      cachedFabricsList = normalized;
    }

    if (workshopId) {
      const cleanWId = workshopId.trim();
      return normalized.filter(f => f.workshopId === cleanWId);
    }
    return [...normalized];
  } catch (err) {
    console.error('Failed to parse stored fabrics', err);
    return INITIAL_INVENTORY_FABRICS;
  }
}

export function saveStoredFabrics(fabrics: InventoryFabric[]): void {
  try {
    const normalized = fabrics.map((f) =>
      normalizeInventoryFabric({
        ...f,
        workshopId: f.workshopId || 'shop-main',
      })
    );
    const serialized = JSON.stringify(normalized);
    localStorage.setItem(FABRICS_STORAGE_KEY, serialized);
    scheduleMirrorKey(FABRICS_STORAGE_KEY, serialized);
    cachedFabricsRaw = serialized;
    cachedFabricsList = normalized;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('fabricsInventoryChange', { detail: normalized }));
    }
    dispatchLocalWorkshopMutation('fabrics');
  } catch (err) {
    notifyStoragePersistenceError('fabrics', err);
  }
}

export function addStoredFabric(data: Omit<InventoryFabric, 'id' | 'createdAt' | 'updatedAt'>, workshopId?: string): InventoryFabric {
  const current = getStoredFabrics();
  const today = new Date().toISOString().slice(0, 10);
  const targetWId = data.workshopId || workshopId || 'shop-main';
  const newFabric = normalizeInventoryFabric({
    ...data,
    workshopId: targetWId,
    id: `fab-${Date.now()}`,
    quantity: Math.max(0, Number(data.quantity) || 0),
    minAlertThreshold: Number(data.minAlertThreshold) || 5,
    purchasePrice: data.purchasePrice ? Number(data.purchasePrice) : undefined,
    createdAt: today,
    updatedAt: today,
    lastInventoryDate: today
  });
  const updated = [newFabric, ...current];
  saveStoredFabrics(updated);
  return newFabric;
}

export function updateStoredFabric(id: string, updates: Partial<InventoryFabric>, callerWorkshopId?: string): InventoryFabric[] {
  const current = getStoredFabrics();
  const today = new Date().toISOString().slice(0, 10);
  const updated = current.map(f => {
    if (f.id === id) {
      if (callerWorkshopId && f.workshopId && f.workshopId !== callerWorkshopId) {
        console.warn(`[SECURITY] Cross-tenant fabric update blocked for ${id}`);
        return f;
      }
      return normalizeInventoryFabric({
        ...f,
        ...updates,
        workshopId: f.workshopId, // Lock workshopId against mutation
        quantity: updates.quantity !== undefined ? Math.max(0, Number(updates.quantity)) : f.quantity,
        updatedAt: today
      });
    }
    return f;
  });
  saveStoredFabrics(updated);
  return updated;
}

export function deleteStoredFabric(id: string, callerWorkshopId?: string): InventoryFabric[] {
  const current = getStoredFabrics();
  const target = current.find(f => f.id === id);
  if (target && callerWorkshopId && target.workshopId && target.workshopId !== callerWorkshopId) {
    console.warn(`[SECURITY] Cross-tenant fabric deletion blocked for ${id}`);
    return current;
  }
  const updated = current.filter(f => f.id !== id);
  saveStoredFabrics(updated);
  return updated;
}

export interface FabricColorRef {
  colorId?: string;
  colorName?: string;
}

export function deductFabricStock(
  fabricId: string,
  usedQty: number,
  callerWorkshopId?: string,
  colorRef?: FabricColorRef
): { success: boolean; remaining: number; error?: string } {
  if (!fabricId || usedQty <= 0) return { success: false, remaining: 0 };
  const current = getStoredFabrics();
  const found = current.find(f => f.id === fabricId);
  if (!found) return { success: false, remaining: 0 };

  // Tenant security enforcement
  if (callerWorkshopId && found.workshopId && found.workshopId !== callerWorkshopId) {
    console.warn(`[SECURITY] Cross-tenant fabric deduction blocked. Fabric workshop: ${found.workshopId}, Caller: ${callerWorkshopId}`);
    return { success: false, remaining: found.quantity };
  }

  const cleanUsed = roundQty(usedQty);
  if (found.quantity + 0.0001 < cleanUsed) {
    return {
      success: false,
      remaining: found.quantity,
      error: `الرصيد المتاح (${found.quantity}) غير كافٍ لخصم (${cleanUsed})`,
    };
  }

  const mode = resolveFabricColorTrackingMode(found);
  const newQty = Math.max(0, roundQty(found.quantity - cleanUsed));

  if (mode === 'per_color' && Array.isArray(found.colors)) {
    const matchedColor = findFabricColorMatch(found, colorRef?.colorId, colorRef?.colorName);
    if (matchedColor) {
      const currentColorQty = roundQty(matchedColor.quantity ?? 0);
      if (currentColorQty + 0.0001 < cleanUsed) {
        return {
          success: false,
          remaining: found.quantity,
          error: `رصيد اللون «${matchedColor.name}» (${currentColorQty}) غير كافٍ لخصم (${cleanUsed})`,
        };
      }
      const nextColors = found.colors.map((c) =>
        c.id === matchedColor.id
          ? { ...c, quantity: Math.max(0, roundQty(currentColorQty - cleanUsed)) }
          : c
      );
      updateStoredFabric(fabricId, { quantity: newQty, colors: nextColors }, callerWorkshopId);
      return { success: true, remaining: newQty };
    }
  }

  updateStoredFabric(fabricId, { quantity: newQty }, callerWorkshopId);
  return { success: true, remaining: newQty };
}

export function restoreFabricStock(
  fabricId: string,
  restoreQty: number,
  callerWorkshopId?: string,
  colorRef?: FabricColorRef
): { success: boolean; remaining: number } {
  if (!fabricId || restoreQty <= 0) return { success: false, remaining: 0 };
  const current = getStoredFabrics();
  const found = current.find(f => f.id === fabricId);
  if (!found) return { success: false, remaining: 0 };

  // Tenant security enforcement
  if (callerWorkshopId && found.workshopId && found.workshopId !== callerWorkshopId) {
    console.warn(`[SECURITY] Cross-tenant fabric restoration blocked. Fabric workshop: ${found.workshopId}, Caller: ${callerWorkshopId}`);
    return { success: false, remaining: found.quantity };
  }

  const cleanRestore = roundQty(restoreQty);
  const newQty = roundQty(found.quantity + cleanRestore);
  const mode = resolveFabricColorTrackingMode(found);

  if (mode === 'per_color' && Array.isArray(found.colors)) {
    const matchedColor = findFabricColorMatch(found, colorRef?.colorId, colorRef?.colorName);
    if (matchedColor) {
      const nextColors = found.colors.map((c) =>
        c.id === matchedColor.id
          ? { ...c, quantity: roundQty((c.quantity ?? 0) + cleanRestore) }
          : c
      );
      updateStoredFabric(fabricId, { quantity: newQty, colors: nextColors }, callerWorkshopId);
      return { success: true, remaining: newQty };
    }
  }

  updateStoredFabric(fabricId, { quantity: newQty }, callerWorkshopId);
  return { success: true, remaining: newQty };
}

export function performManualInventoryCheck(fabricId: string, actualCount: number, notes?: string): InventoryFabric[] {
  const current = getStoredFabrics();
  const today = new Date().toISOString().slice(0, 10);
  const cleanCount = Math.max(0, roundQty(actualCount));
  const updated = current.map(f => {
    if (f.id === fabricId) {
      return normalizeInventoryFabric({
        ...f,
        quantity: cleanCount,
        lastInventoryDate: today,
        updatedAt: today,
        notes: notes !== undefined ? notes : f.notes
      });
    }
    return f;
  });
  saveStoredFabrics(updated);
  return updated;
}

export function clearAllWorkshopOrdersAndClients(workshopId?: string): void {
  try {
    if (workshopId && workshopId.trim()) {
      const targetId = workshopId.trim();
      const remainingClients = getStoredClients().filter(c => (c.workshopId || 'shop-main') !== targetId);
      const remainingOrders = getStoredOrders().filter(o => (o.workshopId || 'shop-main') !== targetId);
      const remainingFabrics = getStoredFabrics().filter(f => (f.workshopId || 'shop-main') !== targetId);
      saveStoredClients(remainingClients);
      saveStoredOrders(remainingOrders, { skipProductTypeGate: true });
      saveStoredFabrics(remainingFabrics);
      return;
    }
    localStorage.setItem(CLIENTS_STORAGE_KEY, '[]');
    localStorage.setItem(ORDERS_STORAGE_KEY, '[]');
    localStorage.setItem(FABRICS_STORAGE_KEY, '[]');
    cachedClientsRaw = '[]';
    cachedClientsList = [];
    cachedOrdersRaw = '[]';
    cachedOrdersList = [];
    cachedFabricsRaw = '[]';
    cachedFabricsList = [];
    knownOrderIdsCache = new Set();
  } catch (err) {
    console.error('Failed to clear workshop data', err);
  }
}

export function exportBackupData(workshopId?: string): string {
  const cleanId = workshopId?.trim();
  const clients = cleanId ? getStoredClients(cleanId) : getStoredClients();
  const orders = cleanId
    ? getStoredOrders().filter(o => (o.workshopId || 'shop-main') === cleanId)
    : getStoredOrders();
  const fabrics = cleanId ? getStoredFabrics(cleanId) : getStoredFabrics();
  const backup = {
    appName: 'TailorAssistant',
    workshopId: cleanId || undefined,
    exportDate: new Date().toISOString(),
    clients,
    orders,
    fabrics
  };
  return JSON.stringify(backup, null, 2);
}

export function importBackupData(
  jsonString: string,
  targetWorkshopId?: string
): { success: boolean; message: string } {
  try {
    const parsed = JSON.parse(jsonString);
    if (!Array.isArray(parsed.clients) || !Array.isArray(parsed.orders)) {
      return { success: false, message: 'ملف النسخة الاحتياطية غير صالح.' };
    }
    const cleanTargetId = targetWorkshopId?.trim();
    if (cleanTargetId) {
      // Strictly isolate imported records to targetWorkshopId without wiping other tenants on shared devices
      const otherClients = getStoredClients().filter(c => (c.workshopId || 'shop-main') !== cleanTargetId);
      const scopedClients = parsed.clients.map((c: Client) => ({ ...c, workshopId: cleanTargetId }));
      saveStoredClients([...otherClients, ...scopedClients]);

      const otherOrders = getStoredOrders().filter(o => (o.workshopId || 'shop-main') !== cleanTargetId);
      const scopedOrders = parsed.orders.map((o: Order) => ({ ...o, workshopId: cleanTargetId }));
      saveStoredOrders([...otherOrders, ...scopedOrders], { skipProductTypeGate: true });

      if (Array.isArray(parsed.fabrics)) {
        const otherFabrics = getStoredFabrics().filter(f => (f.workshopId || 'shop-main') !== cleanTargetId);
        const scopedFabrics = parsed.fabrics.map((f: InventoryFabric) => ({ ...f, workshopId: cleanTargetId }));
        saveStoredFabrics([...otherFabrics, ...scopedFabrics]);
      }
    } else {
      saveStoredClients(parsed.clients);
      saveStoredOrders(parsed.orders, { skipProductTypeGate: true });
      if (Array.isArray(parsed.fabrics)) {
        saveStoredFabrics(parsed.fabrics);
      }
    }
    return { 
      success: true, 
      message: `تم استعادة ${parsed.clients.length} عميل و ${parsed.orders.length} طلب و ${parsed.fabrics?.length || 0} صنف قماش بنجاح!` 
    };
  } catch (err) {
    return { success: false, message: 'فشل قراءة ملف النسخة JSON' };
  }
}

export function resetToDefaults(): void {
  const fabricsSeed = JSON.stringify(INITIAL_INVENTORY_FABRICS);
  localStorage.setItem(CLIENTS_STORAGE_KEY, '[]');
  localStorage.setItem(ORDERS_STORAGE_KEY, '[]');
  localStorage.setItem(FABRICS_STORAGE_KEY, fabricsSeed);
  cachedClientsRaw = '[]';
  cachedClientsList = [];
  cachedOrdersRaw = '[]';
  cachedOrdersList = [];
  cachedFabricsRaw = fabricsSeed;
  cachedFabricsList = INITIAL_INVENTORY_FABRICS;
  knownOrderIdsCache = new Set();
}

// Aliases for unified consumption
export const getClients = getStoredClients;
export const saveClients = saveStoredClients;
export const getOrders = getStoredOrders;
export const saveOrders = saveStoredOrders;
export const getInventoryFabrics = getStoredFabrics;
export const saveInventoryFabrics = saveStoredFabrics;
