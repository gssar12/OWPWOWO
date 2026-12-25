import { useEffect, useState, useCallback, useRef } from 'react';
import {
  CloudSyncInfo,
  consumeDirtyCloudEntities,
  DEFAULT_CLOUD_SYNC_INFO,
  LOCAL_DATA_MUTATED_EVENT,
  LocalMutationEntity,
  requeueDirtyCloudEntities,
} from '../utils/syncEvents';

type CloudSyncModule = typeof import('../services/cloudSyncService');

let cachedModule: CloudSyncModule | null = null;
let modulePromise: Promise<CloudSyncModule> | null = null;

async function loadCloudSyncModule(): Promise<CloudSyncModule> {
  if (cachedModule) return cachedModule;
  if (!modulePromise) {
    modulePromise = import('../services/cloudSyncService').then((mod) => {
      cachedModule = mod;
      return mod;
    });
  }
  return modulePromise;
}

const POST_SAVE_DEBOUNCE_MS = 1400;

export interface UseCloudSyncOptions {
  /**
   * When false, the hook runs background sync without subscribing caller state
   * to syncing/synced status transitions (prevents root App re-renders).
   */
  trackStatus?: boolean;
}

/**
 * Lightweight Cloud Sync React Hook.
 * Keeps Firebase SDK completely off the initial boot critical path while
 * listening for local workshop mutations and syncing dirty entities incrementally.
 */
export function useCloudSync(workshopId?: string, options?: UseCloudSyncOptions) {
  const trackStatus = options?.trackStatus !== false;
  const [syncInfo, setSyncInfo] = useState<CloudSyncInfo>(() =>
    trackStatus && cachedModule ? cachedModule.getCloudSyncInfo() : DEFAULT_CLOUD_SYNC_INFO
  );
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingEntitiesRef = useRef<Set<LocalMutationEntity>>(new Set());
  const failureCountRef = useRef(0);
  const nextAllowedSyncAtRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const triggerSync = useCallback(
    async (_showFeedback = false): Promise<boolean> => {
      if (!workshopId) return false;
      failureCountRef.current = 0;
      nextAllowedSyncAtRef.current = 0;
      try {
        const mod = await loadCloudSyncModule();
        const ok = await mod.syncWorkshopToCloud(workshopId, { forcePull: true });
        if (ok) {
          failureCountRef.current = 0;
          nextAllowedSyncAtRef.current = 0;
        }
        return ok;
      } catch {
        return false;
      }
    },
    [workshopId]
  );

  useEffect(() => {
    if (!workshopId || typeof window === 'undefined') return;

    let unsubscribeInfo: (() => void) | null = null;
    let unsubscribeEngine: (() => void) | null = null;
    let idleInitTimer: ReturnType<typeof setTimeout> | null = null;
    let idleCallbackId: number | null = null;
    let disposed = false;

    const ensureEngineBound = async () => {
      const mod = await loadCloudSyncModule();
      if (disposed) return mod;
      if (trackStatus && !unsubscribeInfo) {
        setSyncInfo(mod.getCloudSyncInfo());
        unsubscribeInfo = mod.subscribeCloudSyncInfo((info) => {
          if (isMountedRef.current) {
            setSyncInfo(info);
          }
        });
      }
      if (!unsubscribeEngine) {
        unsubscribeEngine = mod.initCloudSyncEngine(workshopId);
      }
      return mod;
    };

    const recordSyncFailureBackoff = () => {
      const nextCount = Math.min(failureCountRef.current + 1, 6);
      failureCountRef.current = nextCount;
      const backoffMs = Math.min(120_000, 5_000 * Math.pow(2, nextCount - 1));
      nextAllowedSyncAtRef.current = Date.now() + backoffMs;
    };

    const scheduleDebouncedSync = (
      delayMs = POST_SAVE_DEBOUNCE_MS,
      forcePull = false
    ) => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      const backoffRemaining = Math.max(0, nextAllowedSyncAtRef.current - Date.now());
      const effectiveDelay = Math.max(delayMs, backoffRemaining);

      debounceTimerRef.current = setTimeout(async () => {
        const consumedFromBus = consumeDirtyCloudEntities();
        for (const e of consumedFromBus) {
          pendingEntitiesRef.current.add(e);
        }
        const batchEntities = Array.from(pendingEntitiesRef.current);
        pendingEntitiesRef.current.clear();

        try {
          const mod = await ensureEngineBound();
          if (disposed) {
            if (batchEntities.length > 0) requeueDirtyCloudEntities(batchEntities);
            return;
          }
          const ok = await mod.syncWorkshopToCloud(workshopId, {
            forcePull,
            dirtyEntities: batchEntities.length > 0 ? batchEntities : undefined,
          });
          if (ok) {
            failureCountRef.current = 0;
            nextAllowedSyncAtRef.current = 0;
          } else {
            if (typeof navigator === 'undefined' || navigator.onLine !== false) {
              recordSyncFailureBackoff();
            }
            if (batchEntities.length > 0) {
              requeueDirtyCloudEntities(batchEntities);
            }
          }
        } catch {
          recordSyncFailureBackoff();
          if (batchEntities.length > 0) {
            requeueDirtyCloudEntities(batchEntities);
          }
        }
      }, effectiveDelay);
    };

    // Defer initial Firebase SDK warm-up until browser idle (or 900ms fallback)
    // so first paint & critical interactions stay instant.
    const winWithIdle = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof winWithIdle.requestIdleCallback === 'function') {
      idleCallbackId = winWithIdle.requestIdleCallback(
        () => {
          ensureEngineBound().catch(() => {});
        },
        { timeout: 1500 }
      );
    } else {
      idleInitTimer = setTimeout(() => {
        ensureEngineBound().catch(() => {});
      }, 900);
    }

    const handleLocalMutation = (event: Event) => {
      const customEvent = event as CustomEvent<{ entity?: LocalMutationEntity }>;
      const entity = customEvent?.detail?.entity;
      if (entity) {
        pendingEntitiesRef.current.add(entity);
      }
      scheduleDebouncedSync(POST_SAVE_DEBOUNCE_MS, false);
    };

    const handleOnline = () => {
      failureCountRef.current = 0;
      nextAllowedSyncAtRef.current = 0;
      scheduleDebouncedSync(400, true);
    };

    window.addEventListener(LOCAL_DATA_MUTATED_EVENT, handleLocalMutation);
    window.addEventListener('online', handleOnline);

    return () => {
      disposed = true;
      window.removeEventListener(LOCAL_DATA_MUTATED_EVENT, handleLocalMutation);
      window.removeEventListener('online', handleOnline);
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (idleInitTimer) clearTimeout(idleInitTimer);
      if (idleCallbackId !== null && typeof winWithIdle.cancelIdleCallback === 'function') {
        winWithIdle.cancelIdleCallback(idleCallbackId);
      }
      if (unsubscribeInfo) unsubscribeInfo();
      if (unsubscribeEngine) unsubscribeEngine();
    };
  }, [workshopId, trackStatus]);

  return {
    ...syncInfo,
    triggerSync,
  };
}
