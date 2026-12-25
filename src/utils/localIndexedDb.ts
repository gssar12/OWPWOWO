import {
  GHORZAH_LOCAL_DB_NAME,
  GHORZAH_LOCAL_DB_VERSION,
  LOCAL_DB_STORE_SPECS,
  type KvSnapshotRecord,
  type LocalDbRecord,
  type LocalDbStoreName,
  type MigrationMetaRecord,
} from './localDbSchema';

/**
 * Minimal promise-wrapped native IndexedDB client for ghorzah_local_db_v1.
 * Zero external dependencies. Fails gracefully in restricted browser contexts.
 */

let dbPromise: Promise<IDBDatabase | null> | null = null;
let lastOpenError: string | null = null;

export function isIndexedDbSupported(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined' && window.indexedDB !== null;
  } catch {
    return false;
  }
}

export function getLocalDbLastError(): string | null {
  return lastOpenError;
}

export function openGhorzahLocalDb(): Promise<IDBDatabase | null> {
  if (!isIndexedDbSupported()) {
    lastOpenError = 'indexeddb_unsupported';
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = window.indexedDB.open(GHORZAH_LOCAL_DB_NAME, GHORZAH_LOCAL_DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        for (const spec of LOCAL_DB_STORE_SPECS) {
          let store: IDBObjectStore;
          if (!db.objectStoreNames.contains(spec.name)) {
            store = db.createObjectStore(spec.name, { keyPath: spec.keyPath });
          } else {
            store = request.transaction!.objectStore(spec.name);
          }
          for (const idx of spec.indexes) {
            if (!store.indexNames.contains(idx.name)) {
              store.createIndex(idx.name, idx.keyPath, { unique: Boolean(idx.unique) });
            }
          }
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        lastOpenError = null;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        lastOpenError = request.error?.message || 'indexeddb_open_error';
        dbPromise = null;
        resolve(null);
      };

      request.onblocked = () => {
        lastOpenError = 'indexeddb_blocked';
      };
    } catch (err) {
      lastOpenError = err instanceof Error ? err.message : 'indexeddb_open_exception';
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

function awaitTx(tx: IDBTransaction): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
    tx.onabort = () => resolve(false);
  });
}

function awaitReq<T>(req: IDBRequest<T>): Promise<T | null> {
  return new Promise<T | null>((resolve) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

/**
 * Atomically replaces ONLY records belonging to `sourceKey` inside `storeName`
 * with the provided records, keeping other source keys/workshops untouched.
 * Also updates the raw recovery snapshot atomically when supplied.
 */
export async function replaceScopedRecords(
  storeName: LocalDbStoreName,
  sourceKey: string,
  records: ReadonlyArray<LocalDbRecord>,
  snapshot?: KvSnapshotRecord
): Promise<boolean> {
  const db = await openGhorzahLocalDb();
  if (!db) return false;

  try {
    const txStores: LocalDbStoreName[] = snapshot ? [storeName, 'kv_snapshot'] : [storeName];
    const tx = db.transaction(txStores, 'readwrite');
    const store = tx.objectStore(storeName);

    // Clear only existing entries for this sourceKey via index cursor
    if (store.indexNames.contains('by_source_key')) {
      const idx = store.index('by_source_key');
      const keysReq = idx.getAllKeys(IDBKeyRange.only(sourceKey));
      keysReq.onsuccess = () => {
        const oldKeys = keysReq.result || [];
        for (const oldKey of oldKeys) {
          store.delete(oldKey);
        }
        for (const rec of records) {
          store.put(rec);
        }
      };
    } else {
      for (const rec of records) {
        store.put(rec);
      }
    }

    if (snapshot) {
      tx.objectStore('kv_snapshot').put(snapshot);
    }

    return await awaitTx(tx);
  } catch {
    return false;
  }
}

export async function getRecordsBySourceKey(
  storeName: LocalDbStoreName,
  sourceKey: string
): Promise<LocalDbRecord[] | null> {
  const db = await openGhorzahLocalDb();
  if (!db) return null;

  try {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    if (!store.indexNames.contains('by_source_key')) {
      return null;
    }
    const result = await awaitReq(store.index('by_source_key').getAll(IDBKeyRange.only(sourceKey)));
    return Array.isArray(result) ? (result as LocalDbRecord[]) : null;
  } catch {
    return null;
  }
}

export async function getAllFromStore<T = unknown>(storeName: LocalDbStoreName): Promise<T[] | null> {
  const db = await openGhorzahLocalDb();
  if (!db) return null;

  try {
    const tx = db.transaction(storeName, 'readonly');
    const result = await awaitReq(tx.objectStore(storeName).getAll());
    return Array.isArray(result) ? (result as T[]) : null;
  } catch {
    return null;
  }
}

export async function getRecordsByWorkshop(
  storeName: LocalDbStoreName,
  workshopId: string
): Promise<LocalDbRecord[] | null> {
  const db = await openGhorzahLocalDb();
  if (!db) return null;

  try {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    if (!store.indexNames.contains('by_workshop')) return null;
    const result = await awaitReq(store.index('by_workshop').getAll(IDBKeyRange.only(workshopId)));
    return Array.isArray(result) ? (result as LocalDbRecord[]) : null;
  } catch {
    return null;
  }
}

export async function putMetaRecord(meta: MigrationMetaRecord): Promise<boolean> {
  const db = await openGhorzahLocalDb();
  if (!db) return false;

  try {
    const tx = db.transaction('migration_meta', 'readwrite');
    tx.objectStore('migration_meta').put(meta);
    return await awaitTx(tx);
  } catch {
    return false;
  }
}

export async function getMetaRecord(key: string): Promise<MigrationMetaRecord | null> {
  const db = await openGhorzahLocalDb();
  if (!db) return null;

  try {
    const tx = db.transaction('migration_meta', 'readonly');
    const res = await awaitReq(tx.objectStore('migration_meta').get(key));
    return (res as MigrationMetaRecord | undefined) || null;
  } catch {
    return null;
  }
}

export async function getAllMetaRecords(): Promise<MigrationMetaRecord[]> {
  const res = await getAllFromStore<MigrationMetaRecord>('migration_meta');
  return res || [];
}

export async function getAllStoreCounts(): Promise<Record<LocalDbStoreName, number>> {
  const counts = {} as Record<LocalDbStoreName, number>;
  for (const spec of LOCAL_DB_STORE_SPECS) counts[spec.name] = 0;

  const db = await openGhorzahLocalDb();
  if (!db) return counts;

  try {
    const storeNames = LOCAL_DB_STORE_SPECS.map((s) => s.name);
    const tx = db.transaction(storeNames, 'readonly');
    await Promise.all(
      storeNames.map(async (name) => {
        const count = await awaitReq(tx.objectStore(name).count());
        counts[name] = typeof count === 'number' ? count : 0;
      })
    );
  } catch {
    // ignore partial failures
  }
  return counts;
}

export async function requestPersistentStorage(): Promise<{
  supported: boolean;
  persisted: boolean;
  usageBytes?: number;
  quotaBytes?: number;
}> {
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return { supported: false, persisted: false };
  }
  let persisted = false;
  let usageBytes: number | undefined;
  let quotaBytes: number | undefined;
  try {
    if (typeof navigator.storage.persisted === 'function') {
      persisted = await navigator.storage.persisted();
    }
    if (!persisted && typeof navigator.storage.persist === 'function') {
      persisted = await navigator.storage.persist();
    }
  } catch {
    persisted = false;
  }
  try {
    if (typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      usageBytes = est.usage;
      quotaBytes = est.quota;
    }
  } catch {
    // ignore
  }
  return { supported: true, persisted, usageBytes, quotaBytes };
}

export async function getLocalDbDiagnostics(): Promise<{
  dbName: string;
  dbVersion: number;
  supported: boolean;
  opened: boolean;
  lastError: string | null;
  storeCounts: Record<LocalDbStoreName, number>;
  storageInfo: Awaited<ReturnType<typeof requestPersistentStorage>>;
  metaRecords: MigrationMetaRecord[];
}> {
  const supported = isIndexedDbSupported();
  const db = await openGhorzahLocalDb();
  const [storeCounts, storageInfo, metaRecords] = await Promise.all([
    getAllStoreCounts(),
    requestPersistentStorage(),
    getAllMetaRecords(),
  ]);
  return {
    dbName: GHORZAH_LOCAL_DB_NAME,
    dbVersion: GHORZAH_LOCAL_DB_VERSION,
    supported,
    opened: Boolean(db),
    lastError: lastOpenError,
    storeCounts,
    storageInfo,
    metaRecords,
  };
}
