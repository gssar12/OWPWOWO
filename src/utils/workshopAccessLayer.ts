// ============================================================================
// WORKSHOP ACCESS CONTROL & TENANT ISOLATION LAYER
// Implements strict non-circumventable authorization and scoping by workshopId.
// Ensures no workshop can access or mutate another workshop's inventory.
// ============================================================================

import { 
  getCurrentUser, 
  getShopProfile, 
  getSimulationSession, 
  addSecurityLog 
} from './authStorage';
import { getAdminShops } from './adminStorage';
import { getVerifiedAdminSession } from './rbacSecurity';
export { getVerifiedAdminSession };
import { hashStringSHA256 } from './cryptoSecurity';
import { User, TailorShop, Order, Client, InventoryFabric } from '../types';

export interface WorkshopAccessResult {
  authorized: boolean;
  workshopId: string;
  accessorType: 'workshop_owner' | 'workshop_staff' | 'simulation' | 'platform_admin' | 'unauthorized';
  actorName: string;
  error?: string;
}

/**
 * Checks if a workshop is currently suspended/stopped by platform administration.
 */
export function isWorkshopSuspended(workshopId: string): boolean {
  if (!workshopId || typeof workshopId !== 'string') return false;
  const cleanId = workshopId.trim();
  try {
    const adminShops = getAdminShops();
    const found = adminShops.find(s => s.id === cleanId);
    if (found && (found.isActive === false || (found as any).status === 'suspended')) {
      return true;
    }
  } catch {}
  try {
    const profile = getShopProfile();
    if (profile && profile.id === cleanId && (profile.isActive === false || (profile as any).status === 'suspended')) {
      return true;
    }
  } catch {}
  return false;
}

/**
 * Resolves the active, authenticated workshop ID securely.
 * Prioritizes simulation session, then authenticated user's shopId, then currentShop profile.
 */
export function getEffectiveWorkshopId(currentShop?: TailorShop | null): string {
  const sim = getSimulationSession();
  if (sim && sim.isSimulating && sim.shopId) {
    return sim.shopId.trim();
  }
  const user = getCurrentUser();
  if (user && user.shopId) {
    return user.shopId.trim();
  }
  if (currentShop && currentShop.id) {
    return currentShop.id.trim();
  }
  const profile = getShopProfile();
  return (profile && profile.id) ? profile.id.trim() : '';
}

/**
 * Validates whether the active runtime caller is authorized to view or mutate
 * data belonging to the specified workshopId.
 * 
 * Strict enforcement rules:
 * 1. An authenticated Platform Admin (SUPER_ADMIN or ADMIN with active token) is authorized.
 * 2. An active Simulation Session matching targetWorkshopId is authorized.
 * 3. An authenticated Shop User whose shopId matches targetWorkshopId is authorized.
 * 4. The current active shop profile matching targetWorkshopId (while a user is present) is authorized.
 * 5. ANY OTHER REQUEST IS REJECTED AND LOGGED AS A SECURITY ACCESS VIOLATION.
 */
export function validateWorkshopAccess(targetWorkshopId: string): WorkshopAccessResult {
  if (!targetWorkshopId || typeof targetWorkshopId !== 'string' || targetWorkshopId.trim() === '') {
    return {
      authorized: false,
      workshopId: '',
      accessorType: 'unauthorized',
      actorName: 'مجهول',
      error: 'معرف المشغل (workshopId) غير صالح أو فارغ.'
    };
  }

  const cleanTargetId = targetWorkshopId.trim();

  // 1. Check verified Platform Admin session
  const adminSession = getVerifiedAdminSession();
  if (adminSession && (adminSession.role === 'SUPER_ADMIN' || adminSession.role === 'ADMIN' || adminSession.role === 'STAFF')) {
    return {
      authorized: true,
      workshopId: cleanTargetId,
      accessorType: 'platform_admin',
      actorName: `${adminSession.admin?.name || 'إدارة المنصة'} (${adminSession.role})`
    };
  }

  // 2. Check active Simulation Session
  const simSession = getSimulationSession();
  if (simSession && simSession.isSimulating) {
    if (simSession.shopId === cleanTargetId) {
      return {
        authorized: true,
        workshopId: cleanTargetId,
        accessorType: 'simulation',
        actorName: simSession.ownerName || 'محاكاة المشغل'
      };
    } else {
      // Simulation active for a DIFFERENT workshop trying to access this workshop!
      recordAccessViolation(cleanTargetId, `محاكاة لمشغل آخر (${simSession.shopId}) حاولت الوصول لسجلات المشغل (${cleanTargetId})`);
      return {
        authorized: false,
        workshopId: cleanTargetId,
        accessorType: 'unauthorized',
        actorName: simSession.ownerName || 'محاكاة مرفوضة',
        error: `غير مصرح بالوصول: جلسة المحاكاة الحالية خاصة بمشغل آخر (${simSession.shopName}) ولا تملك صلاحية الوصول لسجلات هذا المشغل.`
      };
    }
  }

  const currentUser: User | null = getCurrentUser();

  // 3. Strict Check: If workshop is suspended by platform administration, block access completely!
  if (isWorkshopSuspended(cleanTargetId)) {
    return {
      authorized: false,
      workshopId: cleanTargetId,
      accessorType: 'unauthorized',
      actorName: currentUser?.name || 'مستخدم المشغل',
      error: 'حسابك متوقف. يرجى التواصل مع الإدارة لمزيد من المعلومات.'
    };
  }

  // 4. Check current authenticated user
  if (currentUser) {
    // If user's shopId matches targetWorkshopId
    if (currentUser.shopId === cleanTargetId) {
      return {
        authorized: true,
        workshopId: cleanTargetId,
        accessorType: currentUser.role === 'owner' ? 'workshop_owner' : 'workshop_staff',
        actorName: currentUser.name
      };
    }

    // Mismatched shopId -> Block and log security violation!
    recordAccessViolation(
      cleanTargetId, 
      `المستخدم "${currentUser.name}" من مشغل (${currentUser.shopId || 'غير محدد'}) حاول الوصول لبيانات المشغل (${cleanTargetId})`
    );
    return {
      authorized: false,
      workshopId: cleanTargetId,
      accessorType: 'unauthorized',
      actorName: currentUser.name,
      error: `وصول مرفوض أمنياً: لا يملك حسابك صلاحية استعراض أو تعديل بيانات هذا المشغل.`
    };
  }

  // 4. Fallback: Deny access cleanly when no verified session matches
  recordAccessViolation(cleanTargetId, `محاولة وصول غير مصرح بها لسجلات المشغل (${cleanTargetId}) بدون جلسة معتمدة`);
  return {
    authorized: false,
    workshopId: cleanTargetId,
    accessorType: 'unauthorized',
    actorName: 'مجهول',
    error: 'تم حظر الوصول: لم يتم العثور على جلسة مستخدم مصرحة لهذا المشغل.'
  };
}

/**
 * Asserts workshop access and throws a descriptive security error if unauthorized.
 */
export function assertWorkshopAccess(targetWorkshopId: string, actionName: string = 'الوصول للبيانات'): WorkshopAccessResult {
  const result = validateWorkshopAccess(targetWorkshopId);
  if (!result.authorized) {
    throw new Error(result.error || `غير مصرح لك بإجراء "${actionName}" لسجلات هذا المشغل.`);
  }
  return result;
}

/**
 * Asserts that an order belongs to the current workshop and matches its workshopType.
 * Prevents URL tampering or ID modification from accessing another workshop's order.
 */
export function assertOrderAccess(
  order: Order | null | undefined, 
  currentShop: TailorShop, 
  actionName: string = 'عرض الطلب'
): boolean {
  if (!order) return false;

  // 1. Allow verified Platform Admin with active admin session
  const adminSession = getVerifiedAdminSession();
  if (adminSession && (adminSession.role === 'SUPER_ADMIN' || adminSession.role === 'ADMIN' || adminSession.role === 'STAFF')) {
    return true;
  }

  // Check if workshop is suspended
  const effectiveShopId = getEffectiveWorkshopId(currentShop);
  if (isWorkshopSuspended(order.workshopId || effectiveShopId)) {
    throw new Error('حسابك متوقف. يرجى التواصل مع الإدارة لمزيد من المعلومات.');
  }

  // 2. Check workshopId isolation against effective active workshop
  if (!order.workshopId || order.workshopId !== effectiveShopId) {
    recordAccessViolation(
      order.workshopId || 'unassigned',
      `محاولة اختراق/وصول مباشر لطلب (${order.id} / ${order.orderNumber || ''}) تابع لمشغل (${order.workshopId || 'مجهول'}) من قبل مشغل (${effectiveShopId}) في إجراء [${actionName}]`
    );
    throw new Error(`حظر أمني: هذا الطلب (#${order.orderNumber || order.id}) يتبع لمشغل آخر ولا يمكنك الوصول إليه.`);
  }

  return true;
}

/**
 * Asserts that a client belongs to the current workshop.
 * Prevents cross-tenant client tampering.
 */
export function assertClientAccess(
  client: Client | null | undefined, 
  currentShop: TailorShop, 
  actionName: string = 'عرض العميل'
): boolean {
  if (!client) return false;

  // 1. Allow verified Platform Admin
  const adminSession = getVerifiedAdminSession();
  if (adminSession && (adminSession.role === 'SUPER_ADMIN' || adminSession.role === 'ADMIN' || adminSession.role === 'STAFF')) {
    return true;
  }

  // Check if workshop is suspended
  const effectiveShopId = getEffectiveWorkshopId(currentShop);
  if (isWorkshopSuspended(client.workshopId || effectiveShopId)) {
    throw new Error('حسابك متوقف. يرجى التواصل مع الإدارة لمزيد من المعلومات.');
  }

  // 2. Check workshopId isolation
  if (!client.workshopId || client.workshopId !== effectiveShopId) {
    recordAccessViolation(
      client.workshopId || 'unassigned',
      `محاولة وصول مباشر لملف عميل (${client.id} - ${client.name}) تابع لمشغل (${client.workshopId || 'مجهول'}) من قبل مشغل (${effectiveShopId}) في إجراء [${actionName}]`
    );
    throw new Error(`حظر أمني: سجل العميل (${client.name}) تابع لمشغل آخر.`);
  }

  return true;
}

/**
 * Asserts that a fabric belongs to the current workshop.
 * Prevents cross-tenant fabric tampering or theft.
 */
export function assertFabricAccess(
  fabric: InventoryFabric | null | undefined, 
  currentShop: TailorShop, 
  actionName: string = 'الوصول لمخزون القماش'
): boolean {
  if (!fabric) return false;

  // 1. Allow verified Platform Admin
  const adminSession = getVerifiedAdminSession();
  if (adminSession && (adminSession.role === 'SUPER_ADMIN' || adminSession.role === 'ADMIN' || adminSession.role === 'STAFF')) {
    return true;
  }

  // Check if workshop is suspended
  const effectiveShopId = getEffectiveWorkshopId(currentShop);
  if (isWorkshopSuspended(fabric.workshopId || effectiveShopId)) {
    throw new Error('حسابك متوقف. يرجى التواصل مع الإدارة لمزيد من المعلومات.');
  }

  // 2. Check workshopId isolation
  if (!fabric.workshopId || fabric.workshopId !== effectiveShopId) {
    recordAccessViolation(
      fabric.workshopId || 'unassigned',
      `محاولة وصول أو تعديل قماش (${fabric.id} - ${fabric.name}) تابع لمشغل (${fabric.workshopId || 'مجهول'}) من قبل مشغل (${effectiveShopId}) في إجراء [${actionName}]`
    );
    throw new Error(`حظر أمني: صنف القماش (${fabric.name}) تابع لمشغل آخر ولا يمكنك تعديله أو صرفه.`);
  }

  return true;
}

/**
 * Strictly filters orders for the active tenant, ensuring zero cross-tenant leakage.
 */
export function filterTenantOrders(orders: Order[], shop: TailorShop): Order[] {
  if (!shop?.id) return [];
  const targetId = shop.id.trim();

  // If workshop is suspended, block access completely unless platform admin
  if (isWorkshopSuspended(targetId)) {
    const adminSession = getVerifiedAdminSession();
    if (!adminSession || (adminSession.role !== 'SUPER_ADMIN' && adminSession.role !== 'ADMIN')) {
      return [];
    }
  }

  return orders.filter(o => Boolean(o.workshopId && o.workshopId === targetId));
}

/**
 * Strictly filters clients for the active tenant, ensuring zero cross-tenant leakage.
 */
export function filterTenantClients(clients: Client[], _tenantOrders: Order[], shop: TailorShop): Client[] {
  if (!shop?.id) return [];
  const targetId = shop.id.trim();

  // If workshop is suspended, block access completely unless platform admin
  if (isWorkshopSuspended(targetId)) {
    const adminSession = getVerifiedAdminSession();
    if (!adminSession || (adminSession.role !== 'SUPER_ADMIN' && adminSession.role !== 'ADMIN')) {
      return [];
    }
  }

  return clients.filter(c => Boolean(c.workshopId && c.workshopId === targetId));
}

/**
 * Cryptographically binds inventory data to the specified workshopId.
 * Generates an SHA-256 verification hash to prevent cross-tenant data tampering.
 */
export function createWorkshopDataSignature(workshopId: string, recordCount: number, timestamp: string): string {
  return hashStringSHA256(`TENANT_SEC_V5|${workshopId}|COUNT:${recordCount}|TS:${timestamp}|TAILOR_THOBE_INV`);
}

/**
 * Helper to log security violations into platform audit trail.
 */
export function recordAccessViolation(targetWorkshopId: string, details: string): void {
  try {
    const timeStr = new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const dateStr = new Date().toISOString().slice(0, 10);
    addSecurityLog({
      id: `sec-access-violation-${Date.now()}`,
      timestamp: `${timeStr} - ${dateStr}`,
      type: 'user_failed',
      identifier: `Workshop:${targetWorkshopId}`,
      ipOrDevice: 'طبقة حماية المشاغل (Workshop Access Layer)',
      details
    });
  } catch {
    // Fail silently to avoid breaking execution
  }
}
