import { 
  InventoryFabric, 
  InventoryAuditSession, 
  InventoryAuditItem, 
  TailorShop,
  WorkshopType 
} from '../types';
import { assertWorkshopAccess, validateWorkshopAccess } from './workshopAccessLayer';
import { recordThobeFabricMovement } from './thobeInventoryStorage';
import { getStoredFabrics } from './storage';
import { dispatchLocalWorkshopMutation, recordCloudDeletion, runWithoutCloudMutationEvent } from './syncEvents';
import { scheduleMirrorKey } from './unifiedStorageAdapter';

const AUDIT_SESSIONS_STORAGE_KEY_PREFIX = 'workshop_inventory_audit_sessions_';

/**
 * Returns all audit sessions for a given workshop.
 */
export function getWorkshopAuditSessions(workshopId: string): InventoryAuditSession[] {
  if (!workshopId) return [];
  const access = validateWorkshopAccess(workshopId);
  if (!access.authorized) return [];

  const key = `${AUDIT_SESSIONS_STORAGE_KEY_PREFIX}${workshopId}`;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      // Seed with initial realistic past session if none exists
      const initial = createInitialSeedAuditSession(workshopId);
      if (initial) {
        runWithoutCloudMutationEvent(() => {
          saveWorkshopAuditSessions(workshopId, [initial]);
        });
        return [initial];
      }
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(s => s && s.workshopId === workshopId);
  } catch (err) {
    console.error(`Error loading audit sessions for workshop ${workshopId}:`, err);
    return [];
  }
}

/**
 * Saves all audit sessions for a given workshop.
 */
export function saveWorkshopAuditSessions(workshopId: string, sessions: InventoryAuditSession[]): void {
  if (!workshopId) return;
  assertWorkshopAccess(workshopId, 'حفظ سجل محاضر جرد المخزون');
  const key = `${AUDIT_SESSIONS_STORAGE_KEY_PREFIX}${workshopId}`;
  try {
    const strictlyScoped = sessions.map(s => ({ ...s, workshopId }));
    const serialized = JSON.stringify(strictlyScoped);
    localStorage.setItem(key, serialized);
    scheduleMirrorKey(key, serialized);
    dispatchLocalWorkshopMutation('audits');
  } catch (err) {
    console.error(`Error saving audit sessions for workshop ${workshopId}:`, err);
  }
}

/**
 * Updates notes on an existing audit session.
 */
export function updateWorkshopAuditSessionNotes(
  workshopId: string,
  sessionId: string,
  notes: string
): InventoryAuditSession[] {
  if (!workshopId || !sessionId) return [];
  assertWorkshopAccess(workshopId, 'تحديث ملاحظات محضر الجرد');
  const current = getWorkshopAuditSessions(workshopId);
  const updated = current.map((s) =>
    s.id === sessionId ? { ...s, notes: notes.trim() } : s
  );
  saveWorkshopAuditSessions(workshopId, updated);
  return updated;
}

/**
 * Deletes an audit session from local history and queues cloud deletion.
 */
export function deleteWorkshopAuditSession(
  workshopId: string,
  sessionId: string
): InventoryAuditSession[] {
  if (!workshopId || !sessionId) return [];
  assertWorkshopAccess(workshopId, 'حذف محضر جرد المخزون');
  const current = getWorkshopAuditSessions(workshopId);
  const updated = current.filter((s) => s.id !== sessionId);
  saveWorkshopAuditSessions(workshopId, updated);
  recordCloudDeletion(workshopId, 'audits', sessionId);
  return updated;
}

/**
 * Generates sequential audit session number like AUD-2026-001
 */
export function generateAuditSessionNumber(workshopId: string): string {
  const sessions = getWorkshopAuditSessions(workshopId);
  const currentYear = new Date().getFullYear();
  const yearSessions = sessions.filter(s => s.sessionNumber && s.sessionNumber.includes(`AUD-${currentYear}-`));
  const nextSeq = yearSessions.length + 1;
  return `AUD-${currentYear}-${String(nextSeq).padStart(3, '0')}`;
}

/**
 * Prepares initial audit items from current inventory fabrics.
 */
export function prepareAuditItemsFromFabrics(
  fabrics: InventoryFabric[],
  scope: 'all' | 'thobe_fabrics' | 'low_stock' = 'all'
): InventoryAuditItem[] {
  let targetFabrics = fabrics;

  if (scope === 'low_stock') {
    targetFabrics = fabrics.filter(f => f.quantity <= f.minAlertThreshold);
  }

  return targetFabrics.map(fabric => {
    const unitPrice = fabric.purchasePrice || 45;
    return {
      itemId: fabric.id,
      itemName: fabric.name,
      category: fabric.category || 'أقمشة',
      color: fabric.color,
      colorHex: fabric.colorHex,
      unit: fabric.unit,
      location: fabric.location || 'الرف الرئيسي',
      systemQuantity: fabric.quantity,
      actualQuantity: fabric.quantity, // Defaults to matching
      variance: 0,
      varianceType: 'match',
      unitCost: unitPrice,
      varianceValue: 0,
      adjustmentReason: '',
      isReconciled: false
    };
  });
}

/**
 * Reconciles and commits an inventory audit session:
 * 1. Adjusts stock quantities in master fabrics
 * 2. Emits audit movements ('adjustment')
 * 3. Saves the completed session to audit history
 */
export function reconcileAndCompleteAuditSession({
  workshopId,
  auditorName,
  sessionNumber,
  scope,
  items,
  notes,
  approvedBy
}: {
  workshopId: string;
  auditorName: string;
  sessionNumber?: string;
  scope: 'all' | 'thobe_fabrics' | 'low_stock';
  items: InventoryAuditItem[];
  notes?: string;
  approvedBy?: string;
}): { success: boolean; session?: InventoryAuditSession; error?: string } {
  assertWorkshopAccess(workshopId, 'اعتماد وتسوية جرد المخزون');

  if (!items || items.length === 0) {
    return { success: false, error: 'لا توجد بنود مفحوصة في جلسة الجرد' };
  }

  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const timeStr = now.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });

  // Calculate statistics
  let matchedCount = 0;
  let shortageCount = 0;
  let surplusCount = 0;
  let totalShortageQty = 0;
  let totalSurplusQty = 0;
  let totalShortageValue = 0;
  let totalSurplusValue = 0;

  const processedItems: InventoryAuditItem[] = items.map(item => {
    const actual = Math.max(0, parseFloat((Number(item.actualQuantity) || 0).toFixed(2)));
    const system = parseFloat((Number(item.systemQuantity) || 0).toFixed(2));
    const variance = parseFloat((actual - system).toFixed(2));
    const unitPrice = Number(item.unitCost) || 0;
    const varianceValue = parseFloat(Math.abs(variance * unitPrice).toFixed(2));

    let varianceType: 'match' | 'shortage' | 'surplus' = 'match';
    if (variance < 0) {
      varianceType = 'shortage';
      shortageCount += 1;
      totalShortageQty += Math.abs(variance);
      totalShortageValue += varianceValue;
    } else if (variance > 0) {
      varianceType = 'surplus';
      surplusCount += 1;
      totalSurplusQty += variance;
      totalSurplusValue += varianceValue;
    } else {
      matchedCount += 1;
    }

    return {
      ...item,
      actualQuantity: actual,
      systemQuantity: system,
      variance,
      varianceType,
      unitCost: unitPrice,
      varianceValue,
      adjustmentReason: item.adjustmentReason || (variance < 0 ? 'عجز دوري أثناء القص' : variance > 0 ? 'زيادة طاقة واردة' : 'مطابق'),
      isReconciled: true
    };
  });

  const finalSessionNum = sessionNumber || generateAuditSessionNumber(workshopId);

  // Pre-validate adjustment movements before applying any partial writes
  const currentFabrics = getStoredFabrics();
  for (const item of processedItems) {
    if (item.variance !== 0) {
      const fab = currentFabrics.find((f) => f.id === item.itemId);
      if (fab && fab.colorTrackingMode === 'per_color' && Array.isArray(fab.colors)) {
        const allocatedSum = parseFloat(
          fab.colors.reduce((s, c) => s + Math.max(0, Number(c.quantity ?? 0) || 0), 0).toFixed(2)
        );
        if (item.actualQuantity + 0.0001 < allocatedSum) {
          return {
            success: false,
            error: `لا يمكن تسوية رصيد «${item.itemName}» إلى (${item.actualQuantity}) لأن مجموع كميات الألوان المسجلة يبلغ (${allocatedSum}). يرجى تسوية كمية كل لون أولاً.`,
          };
        }
      }
    }
  }

  // Execute atomic stock adjustment for items with variance
  for (const item of processedItems) {
    if (item.variance !== 0) {
      const reasonText = `تسوية جرد دوري (محضر ${finalSessionNum}): ${item.adjustmentReason || 'تسوية رصيد فعلي'}`;
      const mvRes = recordThobeFabricMovement({
        workshopId,
        fabricId: item.itemId,
        type: 'adjustment',
        quantity: item.actualQuantity, // sets quantity to actual
        reason: reasonText,
        performedBy: auditorName,
        notes: `الرصيد السابق: ${item.systemQuantity} ${item.unit} | الرصيد الفعلي بعد الجرد: ${item.actualQuantity} ${item.unit} | الفارق: ${item.variance > 0 ? '+' : ''}${item.variance}`
      });
      if (!mvRes.success) {
        return { success: false, error: mvRes.error };
      }
    }
  }

  const netFinancialVariance = parseFloat((totalSurplusValue - totalShortageValue).toFixed(2));

  const completedSession: InventoryAuditSession = {
    id: `audit-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    workshopId,
    sessionNumber: finalSessionNum,
    date: dateStr,
    time: timeStr,
    auditorName,
    status: 'completed',
    scope,
    totalItemsCount: processedItems.length,
    matchedCount,
    shortageCount,
    surplusCount,
    totalShortageQty: parseFloat(totalShortageQty.toFixed(2)),
    totalSurplusQty: parseFloat(totalSurplusQty.toFixed(2)),
    totalShortageValue: parseFloat(totalShortageValue.toFixed(2)),
    totalSurplusValue: parseFloat(totalSurplusValue.toFixed(2)),
    netFinancialVariance,
    notes: notes || 'تم اعتماد نتائج الجرد الفعلي ومطابقة كافة الأرصدة بنجاح.',
    items: processedItems,
    completedAt: `${dateStr} ${timeStr}`,
    approvedBy: approvedBy || auditorName
  };

  const existingSessions = getWorkshopAuditSessions(workshopId);
  saveWorkshopAuditSessions(workshopId, [completedSession, ...existingSessions]);

  return { success: true, session: completedSession };
}

/**
 * Exports an audit session as a UTF-8 BOM CSV table for Excel.
 */
export function exportAuditSessionCSV(session: InventoryAuditSession, currencySymbol: string = 'ر.س'): void {
  const headers = [
    'رقم المحضر',
    'تاريخ الجرد',
    'اسم الصنف',
    'التصنيف',
    'اللون',
    'الموقع / الرف',
    'رصيد النظام',
    'الرصيد الفعلي',
    'الفارق',
    'حالة الفارق',
    'سعر التكلفة',
    'الأثر المالي',
    'سبب التسوية'
  ];

  const escapeCsvCell = (raw: unknown): string => {
    const str = raw === null || raw === undefined ? '' : String(raw);
    const isPlainSignedNumber = /^-\d+(\.\d+)?$/.test(str);
    const safeStr = !isPlainSignedNumber && /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${safeStr.replace(/"/g, '""')}"`;
  };

  const rows = session.items.map(item => {
    const statusText = item.varianceType === 'shortage' 
      ? 'عجز مخزني' 
      : item.varianceType === 'surplus' 
      ? 'زيادة مخزنية' 
      : 'مطابق تماماً';

    return [
      escapeCsvCell(session.sessionNumber),
      escapeCsvCell(session.date),
      escapeCsvCell(item.itemName),
      escapeCsvCell(item.category || '-'),
      escapeCsvCell(item.color || '-'),
      escapeCsvCell(item.location || '-'),
      escapeCsvCell(`${item.systemQuantity} ${item.unit}`),
      escapeCsvCell(`${item.actualQuantity} ${item.unit}`),
      escapeCsvCell(`${item.variance > 0 ? '+' : ''}${item.variance} ${item.unit}`),
      escapeCsvCell(statusText),
      escapeCsvCell(`${item.unitCost} ${currencySymbol}`),
      escapeCsvCell(`${item.varianceValue} ${currencySymbol}`),
      escapeCsvCell(item.adjustmentReason || '-')
    ].join(',');
  });

  // Summary footer lines
  const summaryRows = [
    '',
    `"ملخص المحضر:",,,,,,,,,,,,`,
    `"إجمالي الأصناف المفحوصة:",${escapeCsvCell(session.totalItemsCount)},,,,,,,,,,,`,
    `"الأصناف المطابقة:",${escapeCsvCell(session.matchedCount)},,,,,,,,,,,`,
    `"بنود العجز:",${escapeCsvCell(session.shortageCount)},,"إجمالي كمية العجز:",${escapeCsvCell(session.totalShortageQty)},,"قيمة العجز:",${escapeCsvCell(`${session.totalShortageValue} ${currencySymbol}`)},,,,,`,
    `"بنود الزيادة:",${escapeCsvCell(session.surplusCount)},,"إجمالي كمية الزيادة:",${escapeCsvCell(session.totalSurplusQty)},,"قيمة الزيادة:",${escapeCsvCell(`${session.totalSurplusValue} ${currencySymbol}`)},,,,,`,
    `"صافي الأثر المالي:",${escapeCsvCell(`${session.netFinancialVariance} ${currencySymbol}`)},,,,,,,,,,,`,
    `"المشرف القائم بالجرد:",${escapeCsvCell(session.auditorName)},,"المعتمد:",${escapeCsvCell(session.approvedBy || '-')},,,,,,,`
  ];

  const csvContent = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows, ...summaryRows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `محضر_جرد_المخزون_${session.sessionNumber}_${session.date}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Creates initial seed audit session for realistic demo and testing.
 */
function createInitialSeedAuditSession(workshopId: string): InventoryAuditSession | null {
  const fabrics = getStoredFabrics();
  if (!fabrics || fabrics.length === 0) return null;

  const sampleFabrics = fabrics.slice(0, Math.min(5, fabrics.length));
  const items: InventoryAuditItem[] = sampleFabrics.map((f, idx) => {
    const isShortage = idx === 1;
    const isSurplus = idx === 2;
    const system = f.quantity;
    const actual = isShortage ? Math.max(0, system - 2.5) : isSurplus ? system + 3 : system;
    const variance = actual - system;
    const unitPrice = f.purchasePrice || 45;

    return {
      itemId: f.id,
      itemName: f.name,
      category: f.category || 'أقمشة بيضاء',
      color: f.color,
      colorHex: f.colorHex,
      unit: f.unit,
      location: f.location || 'طاقة A1',
      systemQuantity: system,
      actualQuantity: actual,
      variance,
      varianceType: variance < 0 ? 'shortage' : variance > 0 ? 'surplus' : 'match',
      unitCost: unitPrice,
      varianceValue: Math.abs(variance * unitPrice),
      adjustmentReason: isShortage ? 'هالك قص ونهاية طاقة' : isSurplus ? 'فائض توريد من المورد' : 'مطابق للرصيد',
      isReconciled: true
    };
  });

  const shortageItems = items.filter(i => i.varianceType === 'shortage');
  const surplusItems = items.filter(i => i.varianceType === 'surplus');

  return {
    id: `audit-seed-${workshopId}`,
    workshopId,
    sessionNumber: `AUD-2026-001`,
    date: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    time: '11:30 ص',
    auditorName: 'معلم المشغل الرئيسي',
    status: 'completed',
    scope: 'all',
    totalItemsCount: items.length,
    matchedCount: items.filter(i => i.varianceType === 'match').length,
    shortageCount: shortageItems.length,
    surplusCount: surplusItems.length,
    totalShortageQty: shortageItems.reduce((acc, i) => acc + Math.abs(i.variance), 0),
    totalSurplusQty: surplusItems.reduce((acc, i) => acc + i.variance, 0),
    totalShortageValue: shortageItems.reduce((acc, i) => acc + i.varianceValue, 0),
    totalSurplusValue: surplusItems.reduce((acc, i) => acc + i.varianceValue, 0),
    netFinancialVariance: surplusItems.reduce((acc, i) => acc + i.varianceValue, 0) - shortageItems.reduce((acc, i) => acc + i.varianceValue, 0),
    notes: 'تم فحص طاقات الأقمشة الأساسية وتسوية بقايا القص بنجاح.',
    items,
    completedAt: '2026-10-15 12:00 م',
    approvedBy: 'إدارة المشغل'
  };
}
