import { Client, Order, TailorShop } from '../types';
import { calculateOrderFinancials } from './orderFinancials';
import { scheduleMirrorKey } from './unifiedStorageAdapter';

/* ============================================================================
 * Multi-Branch Management & Performance Comparison (#81)
 * Supports multiple branches under one TailorShop with clean data isolation,
 * active branch switching ('all' or specific branchId), auto-stamping new
 * orders/clients, and side-by-side owner branch performance analytics.
 * ============================================================================ */

export const BRANCHES_CHANGE_EVENT = 'ghorzah:branchesChange';
export const MAIN_BRANCH_ID = 'main';

export interface WorkshopBranch {
  id: string;
  workshopId: string;
  name: string;
  code: string;
  city?: string;
  address?: string;
  phone?: string;
  managerName?: string;
  isMain?: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface BranchPerformanceMetrics {
  branch: WorkshopBranch;
  ordersCount: number;
  activeOrdersCount: number;
  deliveredCount: number;
  urgentCount: number;
  clientsCount: number;
  totalRevenue: number;
  totalCollected: number;
  totalPending: number;
  completionRate: number;
  revenueSharePercent: number;
}

function getBranchesKey(workshopId: string): string {
  const safe = (workshopId || 'default').trim() || 'default';
  return `ghorzah_branches_v1_${safe}`;
}

function getActiveBranchKey(workshopId: string): string {
  const safe = (workshopId || 'default').trim() || 'default';
  return `ghorzah_active_branch_v1_${safe}`;
}

function emitBranchesChange(workshopId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(BRANCHES_CHANGE_EVENT, { detail: { workshopId } }));
  } catch {
    // ignore
  }
}

export function createDefaultMainBranch(shop: TailorShop): WorkshopBranch {
  return {
    id: MAIN_BRANCH_ID,
    workshopId: shop?.id || 'default',
    name: 'الفرع الرئيسي',
    code: 'MAIN',
    city: shop?.city || undefined,
    address: shop?.address || undefined,
    phone: shop?.phone || undefined,
    managerName: shop?.ownerName || undefined,
    isMain: true,
    isActive: true,
    createdAt: shop?.subscriptionStartDate || new Date().toISOString(),
  };
}

export function getWorkshopBranches(shop: TailorShop): WorkshopBranch[] {
  const workshopId = shop?.id || 'default';
  const fallbackMain = createDefaultMainBranch(shop);
  if (typeof window === 'undefined') return [fallbackMain];

  try {
    const raw = localStorage.getItem(getBranchesKey(workshopId));
    if (!raw) return [fallbackMain];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return [fallbackMain];

    const valid = (parsed as WorkshopBranch[]).filter(
      (b) => b && typeof b === 'object' && b.id && b.name
    );
    if (!valid.some((b) => b.id === MAIN_BRANCH_ID || b.isMain)) {
      return [fallbackMain, ...valid];
    }
    return valid;
  } catch {
    return [fallbackMain];
  }
}

export function saveWorkshopBranches(workshopId: string, branches: WorkshopBranch[]): void {
  if (typeof window === 'undefined' || !workshopId) return;
  try {
    const key = getBranchesKey(workshopId);
    const serialized = JSON.stringify(branches);
    localStorage.setItem(key, serialized);
    scheduleMirrorKey(key, serialized);
    emitBranchesChange(workshopId);
  } catch {
    // ignore storage errors
  }
}

export function getActiveBranchId(workshopId: string): string {
  if (typeof window === 'undefined' || !workshopId) return 'all';
  try {
    const raw = localStorage.getItem(getActiveBranchKey(workshopId));
    return raw && raw.trim() ? raw.trim() : 'all';
  } catch {
    return 'all';
  }
}

export function setActiveBranchId(workshopId: string, branchId: string): void {
  if (typeof window === 'undefined' || !workshopId) return;
  try {
    const clean = branchId && branchId.trim() ? branchId.trim() : 'all';
    const key = getActiveBranchKey(workshopId);
    localStorage.setItem(key, clean);
    scheduleMirrorKey(key, clean);
    emitBranchesChange(workshopId);
  } catch {
    // ignore
  }
}

export function upsertWorkshopBranch(
  shop: TailorShop,
  input: Omit<WorkshopBranch, 'id' | 'workshopId' | 'createdAt'> & { id?: string }
): WorkshopBranch {
  const existing = getWorkshopBranches(shop);
  const found = input.id ? existing.find((b) => b.id === input.id) : undefined;
  const nextCount = existing.length + 1;

  const saved: WorkshopBranch = {
    id: found?.id || `br-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    workshopId: shop.id,
    name: input.name.trim(),
    code: (input.code || `BR-0${nextCount}`).trim().toUpperCase(),
    city: input.city?.trim() || undefined,
    address: input.address?.trim() || undefined,
    phone: input.phone?.trim() || undefined,
    managerName: input.managerName?.trim() || undefined,
    isMain: found?.isMain || false,
    isActive: input.isActive !== false,
    createdAt: found?.createdAt || new Date().toISOString(),
  };

  const nextList = found
    ? existing.map((b) => (b.id === saved.id ? saved : b))
    : [...existing, saved];
  saveWorkshopBranches(shop.id, nextList);
  return saved;
}

export function deleteWorkshopBranch(shop: TailorShop, branchId: string): WorkshopBranch[] {
  if (branchId === MAIN_BRANCH_ID) return getWorkshopBranches(shop);
  const next = getWorkshopBranches(shop).filter((b) => b.id !== branchId);
  saveWorkshopBranches(shop.id, next);
  if (getActiveBranchId(shop.id) === branchId) {
    setActiveBranchId(shop.id, 'all');
  }
  return next;
}

/**
 * Resolves the effective branch ID of an Order or Client.
 * Existing legacy records without branchId belong cleanly to 'main'.
 */
export function resolveRecordBranchId(record: { branchId?: string }): string {
  const raw = record?.branchId?.trim();
  return raw ? raw : MAIN_BRANCH_ID;
}

export function matchesBranchScope(
  record: { branchId?: string },
  activeBranchId: string
): boolean {
  if (!activeBranchId || activeBranchId === 'all') return true;
  return resolveRecordBranchId(record) === activeBranchId;
}

export function computeBranchComparisons(
  branches: WorkshopBranch[],
  workshopOrders: Order[],
  workshopClients: Client[]
): BranchPerformanceMetrics[] {
  const nonCancelledOrders = workshopOrders.filter((o) => o.status !== 'cancelled');
  let grandTotalRevenue = 0;

  const rawList = branches.map((branch) => {
    const bOrders = nonCancelledOrders.filter(
      (o) => resolveRecordBranchId(o) === branch.id
    );
    const bClients = workshopClients.filter(
      (c) => resolveRecordBranchId(c) === branch.id
    );

    let totalRevenue = 0;
    let totalCollected = 0;
    let totalPending = 0;
    let deliveredCount = 0;
    let urgentCount = 0;
    let activeOrdersCount = 0;

    for (const order of bOrders) {
      const fin = calculateOrderFinancials(order);
      totalRevenue += fin.totalPrice;
      totalCollected += fin.totalPaid;
      totalPending += fin.remainingPrice;
      if (order.status === 'delivered') {
        deliveredCount++;
      } else {
        activeOrdersCount++;
        if (order.isUrgent) urgentCount++;
      }
    }

    grandTotalRevenue += totalRevenue;
    const completionRate =
      bOrders.length > 0 ? Math.round((deliveredCount / bOrders.length) * 100) : 0;

    return {
      branch,
      ordersCount: bOrders.length,
      activeOrdersCount,
      deliveredCount,
      urgentCount,
      clientsCount: bClients.length,
      totalRevenue,
      totalCollected,
      totalPending,
      completionRate,
      revenueSharePercent: 0,
    };
  });

  return rawList
    .map((m) => ({
      ...m,
      revenueSharePercent:
        grandTotalRevenue > 0
          ? Math.round((m.totalRevenue / grandTotalRevenue) * 100)
          : 0,
    }))
    .sort((a, b) => b.totalRevenue - a.totalRevenue);
}
