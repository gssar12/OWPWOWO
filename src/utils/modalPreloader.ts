import type { AppTab, OrderProductType } from '../types';

export type PreloadableModalKey =
  | 'thobe'
  | 'yalak'
  | 'shirt'
  | 'pants'
  | 'suit'
  | 'necktie'
  | 'graduation'
  | 'graduationDetail'
  | 'combined'
  | 'client'
  | 'orderDetail'
  | 'receipt'
  | 'quickPos'
  | 'smartAssistant'
  | 'scrapFabric'
  | 'inventoryAudit'
  | 'staffPinSwitch'
  | 'staffManagement'
  | 'paymentVoucher';

const MODAL_IMPORTERS: Record<PreloadableModalKey, () => Promise<unknown>> = {
  thobe: () => import('../components/ThobeOrderWizardModal'),
  yalak: () => import('../components/YalakOrderModal'),
  shirt: () => import('../components/ShirtOrderModal'),
  pants: () => import('../components/PantsOrderModal'),
  suit: () => import('../components/SuitOrderModal'),
  necktie: () => import('../components/NecktieOrderModal'),
  graduation: () => import('../components/GraduationOrderModal'),
  graduationDetail: () => import('../components/GraduationOrderDetailModal'),
  combined: () => import('../components/CombinedThobeYalakModal'),
  client: () => import('../components/ClientModal'),
  orderDetail: () => import('../components/ThobeOrderDetailModal'),
  receipt: () => import('../components/OrderReceiptModal'),
  quickPos: () => import('../components/QuickPosModal'),
  smartAssistant: () => import('../components/KhayatSmartAssistantModal'),
  scrapFabric: () => import('../components/ScrapFabricModal'),
  inventoryAudit: () => import('../components/InventoryAuditModal'),
  staffPinSwitch: () => import('../components/StaffPinSwitchModal'),
  staffManagement: () => import('../components/StaffManagementModal'),
  paymentVoucher: () => import('../components/PaymentVoucherModal'),
};

const TAB_IMPORTERS: Partial<Record<AppTab, () => Promise<unknown>>> = {
  dashboard: () => import('../components/Dashboard'),
  orders: () => import('../components/OrdersList'),
  yalak: () => import('../components/YalakSection'),
  graduation: () => import('../components/GraduationOrdersSection'),
  clients: () => import('../components/ClientsList'),
  inventory: () => import('../components/InventoryList'),
  neckties: () => import('../components/NecktiesSection'),
  suppliers: () => import('../components/WorkshopOperationsSections'),
  returns: () => import('../components/WorkshopOperationsSections'),
  tailorDeliveries: () => import('../components/WorkshopOperationsSections'),
  invoices: () => import('../components/WorkshopOperationsSections'),
  activity: () => import('../components/WorkshopOperationsSections'),
  customizer: () => import('../components/CustomizerWorkspaceTab'),
  accounts: () => import('../components/ThobeSections'),
  reports: () => import('../components/ThobeSections'),
  settings: () => import('../components/ThobeSections'),
};

const inFlightOrDone = new Set<string>();
let lastUserInteractionAt = 0;
let activityTrackerAttached = false;

function ensureActivityTracker(): void {
  if (activityTrackerAttached || typeof window === 'undefined') return;
  activityTrackerAttached = true;
  const markActive = () => {
    lastUserInteractionAt = Date.now();
  };
  window.addEventListener('pointerdown', markActive, { passive: true });
  window.addEventListener('keydown', markActive, { passive: true });
  window.addEventListener('scroll', markActive, { passive: true });
}

export function isUserRecentlyActive(withinMs = 800): boolean {
  ensureActivityTracker();
  return Date.now() - lastUserInteractionAt < withinMs;
}

/**
 * Idempotently preloads a lazy modal chunk into Vite/browser module cache.
 * Safe to call repeatedly on hover, pointerdown, focus, or idle.
 */
export function preloadModal(key: PreloadableModalKey): void {
  const cacheKey = `modal:${key}`;
  if (inFlightOrDone.has(cacheKey)) return;
  const loader = MODAL_IMPORTERS[key];
  if (!loader) return;
  inFlightOrDone.add(cacheKey);
  loader().catch(() => {
    inFlightOrDone.delete(cacheKey);
  });
}

/**
 * Preloads a route tab chunk on pointer hover / focus intent so navigation transitions feel instant.
 */
export function preloadTabChunk(tab: AppTab): void {
  const loader = TAB_IMPORTERS[tab];
  if (!loader) return;
  const cacheKey = `tab:${tab}`;
  if (inFlightOrDone.has(cacheKey)) return;
  inFlightOrDone.add(cacheKey);
  loader().catch(() => {
    inFlightOrDone.delete(cacheKey);
  });
}

export function preloadEnabledOrderModals(enabledTypes: OrderProductType[]): void {
  for (const type of enabledTypes) {
    preloadModal(type);
  }
  if (enabledTypes.length > 1) {
    preloadModal('combined');
  }
}

/**
 * Schedules fast, non-blocking background warm-up of all core heavy modals and route tabs
 * right after first paint so clicking any button opens instantaneously with zero loading box.
 */
export function scheduleIdleOrderModalPreload(enabledTypes: OrderProductType[]): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const conn = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  if (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') {
    return () => {};
  }

  ensureActivityTracker();
  let cancelled = false;

  const tasks: Array<() => void> = [
    // Tier 1: Most frequently opened heavy modals & primary tabs
    () => preloadModal('orderDetail'),
    () => preloadModal(enabledTypes[0] || 'thobe'),
    () => preloadModal('receipt'),
    () => preloadTabChunk('orders'),
    () => preloadTabChunk('clients'),
    () => preloadTabChunk('inventory'),
    // Tier 2: Remaining enabled garment order wizards
    ...enabledTypes.slice(1).map((t) => () => preloadModal(t)),
    ...(enabledTypes.length > 1 ? [() => preloadModal('combined')] : []),
    () => preloadModal('graduation'),
    () => preloadModal('graduationDetail'),
    () => preloadModal('scrapFabric'),
    () => preloadModal('inventoryAudit'),
    // Tier 3: Secondary tabs + AI assistant
    () => preloadTabChunk('accounts'),
    () => preloadTabChunk('reports'),
    () => preloadTabChunk('customizer'),
    () => preloadTabChunk('suppliers'),
    () => preloadTabChunk('yalak'),
    () => preloadTabChunk('graduation'),
    () => preloadModal('smartAssistant'),
    () => preloadModal('staffPinSwitch'),
    () => preloadModal('staffManagement'),
    () => preloadModal('paymentVoucher'),
  ];

  let stepTimer: number | null = null;
  let idleHandle: number | null = null;
  let cursor = 0;

  const runBatch = (delayMs: number) => {
    if (cancelled || cursor >= tasks.length) return;
    stepTimer = window.setTimeout(() => {
      if (cancelled) return;
      if (isUserRecentlyActive(450)) {
        runBatch(350);
        return;
      }
      // Fire 2 parallel chunk prefetches per micro-batch for fast full warm-up without blocking main thread
      const batchEnd = Math.min(cursor + 2, tasks.length);
      for (; cursor < batchEnd; cursor++) {
        tasks[cursor]();
      }
      runBatch(180);
    }, delayMs);
  };

  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };

  const startTimer = window.setTimeout(() => {
    if (cancelled) return;
    if (typeof win.requestIdleCallback === 'function') {
      idleHandle = win.requestIdleCallback(() => runBatch(0), { timeout: 800 });
    } else {
      runBatch(0);
    }
  }, 280);

  return () => {
    cancelled = true;
    window.clearTimeout(startTimer);
    if (stepTimer !== null) window.clearTimeout(stepTimer);
    if (idleHandle !== null && typeof win.cancelIdleCallback === 'function') {
      win.cancelIdleCallback(idleHandle);
    }
  };
}

