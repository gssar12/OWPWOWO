import type { AppTab, OrderProductType } from '../types';

export type PreloadableModalKey =
  | 'thobe'
  | 'yalak'
  | 'shirt'
  | 'pants'
  | 'suit'
  | 'necktie'
  | 'graduation'
  | 'combined'
  | 'client'
  | 'orderDetail'
  | 'quickPos'
  | 'smartAssistant';

const MODAL_IMPORTERS: Record<PreloadableModalKey, () => Promise<unknown>> = {
  thobe: () => import('../components/ThobeOrderWizardModal'),
  yalak: () => import('../components/YalakOrderModal'),
  shirt: () => import('../components/ShirtOrderModal'),
  pants: () => import('../components/PantsOrderModal'),
  suit: () => import('../components/SuitOrderModal'),
  necktie: () => import('../components/NecktieOrderModal'),
  graduation: () => import('../components/GraduationOrderModal'),
  combined: () => import('../components/CombinedThobeYalakModal'),
  client: () => import('../components/ClientModal'),
  orderDetail: () => import('../components/ThobeOrderDetailModal'),
  quickPos: () => import('../components/QuickPosModal'),
  smartAssistant: () => import('../components/KhayatSmartAssistantModal'),
};

const TAB_IMPORTERS: Partial<Record<AppTab, () => Promise<unknown>>> = {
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

export function isUserRecentlyActive(withinMs = 1600): boolean {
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
 * Schedules gentle background warm-up of the workshop's primary order modals
 * strictly during calm browser idle time so clicking "طلب جديد" is instant without blocking boot or active scrolling.
 */
export function scheduleIdleOrderModalPreload(enabledTypes: OrderProductType[]): () => void {
  if (typeof window === 'undefined' || enabledTypes.length === 0) {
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
  const queue: PreloadableModalKey[] = [
    ...enabledTypes,
    ...(enabledTypes.length > 1 ? (['combined'] as PreloadableModalKey[]) : []),
    'orderDetail',
    'client',
  ];

  let stepTimer: number | null = null;
  let idleHandle: number | null = null;
  let index = 0;

  const scheduleNext = (delayMs: number) => {
    if (cancelled || index >= queue.length) return;
    stepTimer = window.setTimeout(() => {
      if (cancelled) return;
      if (isUserRecentlyActive(1500)) {
        scheduleNext(1400);
        return;
      }
      const key = queue[index++];
      preloadModal(key);
      scheduleNext(650);
    }, delayMs);
  };

  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };

  const startTimer = window.setTimeout(() => {
    if (cancelled) return;
    if (typeof win.requestIdleCallback === 'function') {
      idleHandle = win.requestIdleCallback(() => scheduleNext(0), { timeout: 3500 });
    } else {
      scheduleNext(0);
    }
  }, 2400);

  return () => {
    cancelled = true;
    window.clearTimeout(startTimer);
    if (stepTimer !== null) window.clearTimeout(stepTimer);
    if (idleHandle !== null && typeof win.cancelIdleCallback === 'function') {
      win.cancelIdleCallback(idleHandle);
    }
  };
}

