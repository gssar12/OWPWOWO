export type SyncState = 'idle' | 'unauthenticated' | 'syncing' | 'synced' | 'offline' | 'error';

export interface CloudSyncInfo {
  state: SyncState;
  lastSyncedAt: string | null;
  syncedOrdersCount: number;
  syncedClientsCount: number;
  syncedFabricsCount: number;
  userEmail: string | null;
  error: string | null;
}

export const DEFAULT_CLOUD_SYNC_INFO: CloudSyncInfo = {
  state: 'idle',
  lastSyncedAt: null,
  syncedOrdersCount: 0,
  syncedClientsCount: 0,
  syncedFabricsCount: 0,
  userEmail: null,
  error: null,
};

export const LOCAL_DATA_MUTATED_EVENT = 'localWorkshopDataMutated';

export type LocalMutationEntity =
  | 'clients'
  | 'orders'
  | 'fabrics'
  | 'shop'
  | 'expenses'
  | 'movements'
  | 'audits'
  | 'settings';

export type DeletableCloudEntity =
  | 'clients'
  | 'orders'
  | 'fabrics'
  | 'expenses'
  | 'movements'
  | 'audits';

const CLOUD_DELETIONS_STORAGE_KEY = 'ghorzah_cloud_deleted_v1';

let suppressionDepth = 0;
const dirtyCloudEntities = new Set<LocalMutationEntity>();

export function runWithoutCloudMutationEvent<T>(fn: () => T): T {
  suppressionDepth += 1;
  try {
    return fn();
  } finally {
    suppressionDepth = Math.max(0, suppressionDepth - 1);
  }
}

export function dispatchLocalWorkshopMutation(entity: LocalMutationEntity): void {
  if (typeof window === 'undefined' || suppressionDepth > 0) return;
  if (entity === 'settings') {
    try {
      localStorage.setItem('workshop_simple_prefs_updated_at_v1', new Date().toISOString());
    } catch {
      // safe fallback
    }
  }
  dirtyCloudEntities.add(entity);
  window.dispatchEvent(
    new CustomEvent(LOCAL_DATA_MUTATED_EVENT, {
      detail: { entity, timestamp: Date.now() },
    })
  );
}

export function consumeDirtyCloudEntities(): LocalMutationEntity[] {
  if (dirtyCloudEntities.size === 0) return [];
  const items = Array.from(dirtyCloudEntities);
  dirtyCloudEntities.clear();
  return items;
}

export function requeueDirtyCloudEntities(entities: LocalMutationEntity[]): void {
  for (const entity of entities) {
    dirtyCloudEntities.add(entity);
  }
}

export function dispatchCloudSyncUpdated(entities: LocalMutationEntity[]): void {
  if (typeof window === 'undefined' || entities.length === 0) return;
  window.dispatchEvent(
    new CustomEvent('cloudSyncUpdated', {
      detail: { entities, timestamp: Date.now() },
    })
  );
}

export function yieldToMainThread(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

type DeletionStore = Record<string, Record<string, string[]>>;

function readDeletionStore(): DeletionStore {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(CLOUD_DELETIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeDeletionStore(store: DeletionStore): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CLOUD_DELETIONS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // safe storage fallback
  }
}

export function recordCloudDeletion(
  workshopId: string,
  entity: DeletableCloudEntity,
  docId: string
): void {
  if (!workshopId || !docId || typeof window === 'undefined') return;
  const store = readDeletionStore();
  const shopBucket = store[workshopId] || {};
  const existing = Array.isArray(shopBucket[entity]) ? shopBucket[entity] : [];
  if (!existing.includes(docId)) {
    shopBucket[entity] = [...existing, docId];
    store[workshopId] = shopBucket;
    writeDeletionStore(store);
  }
  dispatchLocalWorkshopMutation(entity);
}

export function getCloudDeletions(
  workshopId: string,
  entity: DeletableCloudEntity
): string[] {
  if (!workshopId || typeof window === 'undefined') return [];
  const store = readDeletionStore();
  const list = store[workshopId]?.[entity];
  return Array.isArray(list) ? list : [];
}

export function clearCloudDeletions(
  workshopId: string,
  entity: DeletableCloudEntity,
  clearedIds: string[]
): void {
  if (!workshopId || clearedIds.length === 0 || typeof window === 'undefined') return;
  const store = readDeletionStore();
  const shopBucket = store[workshopId];
  if (!shopBucket || !Array.isArray(shopBucket[entity])) return;
  const clearedSet = new Set(clearedIds);
  const remaining = shopBucket[entity].filter((id) => !clearedSet.has(id));
  if (remaining.length === 0) {
    delete shopBucket[entity];
  } else {
    shopBucket[entity] = remaining;
  }
  if (Object.keys(shopBucket).length === 0) {
    delete store[workshopId];
  } else {
    store[workshopId] = shopBucket;
  }
  writeDeletionStore(store);
}
