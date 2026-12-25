import { scheduleMirrorKey } from './unifiedStorageAdapter';

export interface SupplierRecord {
  id: string;
  workshopId: string;
  name: string;
  phone?: string;
  email?: string;
  city?: string;
  notes?: string;
  createdAt: string;
}

export type PurchaseOrderStatus = 'pending' | 'received' | 'cancelled';

export interface PurchaseOrderRecord {
  id: string;
  workshopId: string;
  supplierName: string;
  fabricName: string;
  quantity: number;
  unit: string;
  unitCost: number;
  totalCost: number;
  status: PurchaseOrderStatus;
  purchaseDate: string;
  notes?: string;
  createdAt: string;
}

export type ReturnRecordType = 'refund' | 'exchange' | 'fabric_return' | 'cancellation';
export type ReturnRecordStatus = 'pending' | 'completed' | 'rejected';

export interface ReturnRecord {
  id: string;
  workshopId: string;
  orderId?: string;
  orderNumber?: string;
  clientName: string;
  fabricId?: string;
  fabricName?: string;
  type: ReturnRecordType;
  amount: number;
  reason: string;
  status: ReturnRecordStatus;
  date: string;
  notes?: string;
  createdAt: string;
}

export type ActivityCategory =
  | 'order'
  | 'client'
  | 'inventory'
  | 'expense'
  | 'return'
  | 'purchase'
  | 'tailor'
  | 'invoice'
  | 'system';

export interface WorkshopActivityEntry {
  id: string;
  workshopId: string;
  category: ActivityCategory;
  title: string;
  details: string;
  actor?: string;
  timestamp: string;
}

export interface TailorDeliveryAssignment {
  orderId: string;
  workshopId: string;
  tailorName: string;
  assignedAt: string;
  notes?: string;
  pieceCost?: number;
  isDeliveredToTailor?: boolean;
  isReceivedFromTailor?: boolean;
  updatedAt: string;
}

const SUPPLIERS_PREFIX = 'ghorzah_suppliers_';
const PURCHASES_PREFIX = 'ghorzah_purchases_';
const RETURNS_PREFIX = 'ghorzah_returns_';
const ACTIVITY_PREFIX = 'ghorzah_activity_';
const TAILOR_ASSIGN_PREFIX = 'ghorzah_tailor_assign_';

const MAX_ACTIVITY_ENTRIES = 250;

function safeReadArray<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function safeWriteArray<T>(key: string, data: T[]): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(data);
    localStorage.setItem(key, serialized);
    scheduleMirrorKey(key, serialized);
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getLocalDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWorkshopSuppliers(workshopId: string): SupplierRecord[] {
  if (!workshopId) return [];
  return safeReadArray<SupplierRecord>(`${SUPPLIERS_PREFIX}${workshopId}`);
}

export function addWorkshopSupplier(
  workshopId: string,
  input: Omit<SupplierRecord, 'id' | 'workshopId' | 'createdAt'>
): SupplierRecord[] {
  const list = getWorkshopSuppliers(workshopId);
  const record: SupplierRecord = {
    id: makeId('sup'),
    workshopId,
    name: input.name.trim(),
    phone: input.phone?.trim() || '',
    email: input.email?.trim() || '',
    city: input.city?.trim() || '',
    notes: input.notes?.trim() || '',
    createdAt: new Date().toISOString(),
  };
  const next = [record, ...list];
  safeWriteArray(`${SUPPLIERS_PREFIX}${workshopId}`, next);
  logWorkshopActivity(workshopId, {
    category: 'purchase',
    title: `إضافة مورد: ${record.name}`,
    details: record.city ? `المدينة: ${record.city}` : 'تم حفظ بيانات المورد في الدليل',
  });
  return next;
}

export function deleteWorkshopSupplier(workshopId: string, id: string): SupplierRecord[] {
  const next = getWorkshopSuppliers(workshopId).filter((s) => s.id !== id);
  safeWriteArray(`${SUPPLIERS_PREFIX}${workshopId}`, next);
  return next;
}

export function getWorkshopPurchases(workshopId: string): PurchaseOrderRecord[] {
  if (!workshopId) return [];
  return safeReadArray<PurchaseOrderRecord>(`${PURCHASES_PREFIX}${workshopId}`);
}

export function addWorkshopPurchase(
  workshopId: string,
  input: Omit<PurchaseOrderRecord, 'id' | 'workshopId' | 'totalCost' | 'createdAt'>
): PurchaseOrderRecord[] {
  const list = getWorkshopPurchases(workshopId);
  const qty = Math.max(0, Number(input.quantity) || 0);
  const unitCost = Math.max(0, Number(input.unitCost) || 0);
  const totalCost = Math.round(qty * unitCost * 100) / 100;
  const record: PurchaseOrderRecord = {
    id: makeId('po'),
    workshopId,
    supplierName: input.supplierName.trim(),
    fabricName: input.fabricName.trim(),
    quantity: qty,
    unit: input.unit || 'متر',
    unitCost,
    totalCost,
    status: input.status,
    purchaseDate: input.purchaseDate || getLocalDateString(),
    notes: input.notes?.trim() || '',
    createdAt: new Date().toISOString(),
  };
  const next = [record, ...list];
  safeWriteArray(`${PURCHASES_PREFIX}${workshopId}`, next);
  logWorkshopActivity(workshopId, {
    category: 'purchase',
    title: `أمر شراء: ${record.fabricName}`,
    details: `المورد: ${record.supplierName} · الكمية: ${record.quantity} ${record.unit} · الإجمالي: ${record.totalCost}`,
  });
  return next;
}

export function updateWorkshopPurchaseStatus(
  workshopId: string,
  id: string,
  status: PurchaseOrderStatus
): PurchaseOrderRecord[] {
  const next = getWorkshopPurchases(workshopId).map((p) =>
    p.id === id ? { ...p, status } : p
  );
  safeWriteArray(`${PURCHASES_PREFIX}${workshopId}`, next);
  return next;
}

export function deleteWorkshopPurchase(workshopId: string, id: string): PurchaseOrderRecord[] {
  const next = getWorkshopPurchases(workshopId).filter((p) => p.id !== id);
  safeWriteArray(`${PURCHASES_PREFIX}${workshopId}`, next);
  return next;
}

export function getWorkshopReturns(workshopId: string): ReturnRecord[] {
  if (!workshopId) return [];
  return safeReadArray<ReturnRecord>(`${RETURNS_PREFIX}${workshopId}`);
}

export function addWorkshopReturn(
  workshopId: string,
  input: Omit<ReturnRecord, 'id' | 'workshopId' | 'createdAt'>
): ReturnRecord[] {
  const list = getWorkshopReturns(workshopId);
  const record: ReturnRecord = {
    id: makeId('ret'),
    workshopId,
    orderId: input.orderId,
    orderNumber: input.orderNumber,
    clientName: input.clientName.trim(),
    fabricId: input.fabricId,
    fabricName: input.fabricName,
    type: input.type,
    amount: Math.max(0, Number(input.amount) || 0),
    reason: input.reason.trim(),
    status: input.status,
    date: input.date || getLocalDateString(),
    notes: input.notes?.trim() || '',
    createdAt: new Date().toISOString(),
  };
  const next = [record, ...list];
  safeWriteArray(`${RETURNS_PREFIX}${workshopId}`, next);
  logWorkshopActivity(workshopId, {
    category: 'return',
    title: `تسجيل إرجاع: ${record.clientName}`,
    details: `${record.reason}${record.amount > 0 ? ` · المبلغ: ${record.amount}` : ''}`,
  });
  return next;
}

export function updateWorkshopReturnStatus(
  workshopId: string,
  id: string,
  status: ReturnRecordStatus
): ReturnRecord[] {
  const next = getWorkshopReturns(workshopId).map((r) =>
    r.id === id ? { ...r, status } : r
  );
  safeWriteArray(`${RETURNS_PREFIX}${workshopId}`, next);
  return next;
}

export function deleteWorkshopReturn(workshopId: string, id: string): ReturnRecord[] {
  const next = getWorkshopReturns(workshopId).filter((r) => r.id !== id);
  safeWriteArray(`${RETURNS_PREFIX}${workshopId}`, next);
  return next;
}

export function getWorkshopActivityLog(workshopId: string): WorkshopActivityEntry[] {
  if (!workshopId) return [];
  return safeReadArray<WorkshopActivityEntry>(`${ACTIVITY_PREFIX}${workshopId}`);
}

export function logWorkshopActivity(
  workshopId: string,
  input: Omit<WorkshopActivityEntry, 'id' | 'workshopId' | 'timestamp'>
): void {
  if (!workshopId) return;
  const list = getWorkshopActivityLog(workshopId);
  const entry: WorkshopActivityEntry = {
    id: makeId('act'),
    workshopId,
    category: input.category,
    title: input.title,
    details: input.details,
    actor: input.actor,
    timestamp: new Date().toISOString(),
  };
  const next = [entry, ...list].slice(0, MAX_ACTIVITY_ENTRIES);
  safeWriteArray(`${ACTIVITY_PREFIX}${workshopId}`, next);
}

export function clearWorkshopActivityLog(workshopId: string): void {
  if (!workshopId) return;
  safeWriteArray(`${ACTIVITY_PREFIX}${workshopId}`, []);
}

export function getTailorDeliveryAssignments(workshopId: string): Record<string, TailorDeliveryAssignment> {
  if (typeof window === 'undefined' || !workshopId) return {};
  try {
    const raw = localStorage.getItem(`${TAILOR_ASSIGN_PREFIX}${workshopId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveTailorDeliveryAssignment(
  workshopId: string,
  orderId: string,
  updates: Omit<TailorDeliveryAssignment, 'orderId' | 'workshopId' | 'updatedAt' | 'assignedAt'> & {
    assignedAt?: string;
  }
): Record<string, TailorDeliveryAssignment> {
  const all = getTailorDeliveryAssignments(workshopId);
  const existing = all[orderId];
  const nowIso = new Date().toISOString();
  const next: Record<string, TailorDeliveryAssignment> = {
    ...all,
    [orderId]: {
      orderId,
      workshopId,
      tailorName: updates.tailorName.trim(),
      assignedAt: existing?.assignedAt || updates.assignedAt || nowIso,
      notes: updates.notes?.trim() || '',
      pieceCost: updates.pieceCost !== undefined ? Math.max(0, Number(updates.pieceCost) || 0) : existing?.pieceCost,
      isDeliveredToTailor:
        updates.isDeliveredToTailor !== undefined
          ? updates.isDeliveredToTailor
          : existing?.isDeliveredToTailor ?? false,
      isReceivedFromTailor:
        updates.isReceivedFromTailor !== undefined
          ? updates.isReceivedFromTailor
          : existing?.isReceivedFromTailor ?? false,
      updatedAt: nowIso,
    },
  };
  if (typeof window !== 'undefined') {
    try {
      const assignKey = `${TAILOR_ASSIGN_PREFIX}${workshopId}`;
      const serialized = JSON.stringify(next);
      localStorage.setItem(assignKey, serialized);
      scheduleMirrorKey(assignKey, serialized);
    } catch {
      // ignore storage errors
    }
  }
  logWorkshopActivity(workshopId, {
    category: 'tailor',
    title: `تحديث تسليم خياط: ${updates.tailorName.trim() || 'غير محدد'}`,
    details: updates.notes?.trim() || 'تم تحديث بيانات إسناد/تسليم القطعة للخياط',
  });
  return next;
}
