import {
  GHORZAH_LOCAL_DB_NAME,
  GHORZAH_LOCAL_DB_VERSION,
  PHASE1_SUMMARY_META_KEY,
  classifyLocalStorageKey,
  normalizeKeyRecords,
  validateCoreRelationships,
  verifyStoreIntegrity,
  type KvSnapshotRecord,
  type LocalDbStoreName,
  type MigrationMetaRecord,
  type RelationshipAuditReport,
  type StoreIntegrityResult,
} from './localDbSchema';
import {
  getAllFromStore,
  getLocalDbDiagnostics,
  getMetaRecord,
  getRecordsBySourceKey,
  isIndexedDbSupported,
  openGhorzahLocalDb,
  putMetaRecord,
  replaceScopedRecords,
  requestPersistentStorage,
} from './localIndexedDb';

/**
 * Unified Storage Adapter — Offline-First Phase 1.
 *
 * Responsibilities:
 * 1. Non-destructive, idempotent migration from localStorage -> ghorzah_local_db_v1.
 * 2. Strict 100% integrity verification gate (count + ID set + canonical digest).
 *    If ANY mismatch occurs, stops migration and leaves localStorage untouched.
 * 3. Lightweight coalesced dual-write mirroring so subsequent localStorage writes
 *    are mirrored asynchronously to ghorzah_local_db_v1 without breaking any
 *    existing synchronous storage API or blocking the UI.
 * 4. Storage error listener hook for `ghorza:storage-error`.
 *
 * Strictly NO Phase 2 cloud syncing, NO Firebase edits, NO localStorage deletion.
 */

export interface Phase1KeyReport {
  sourceKey: string;
  targetStore: LocalDbStoreName | null;
  status: 'verified' | 'unchanged' | 'skipped' | 'aborted_integrity_mismatch' | 'error';
  sourceCount: number;
  migratedCount: number;
  byteLengthUtf16: number;
  rawDigest?: string;
  sourceDigest?: string;
  migratedDigest?: string;
  duplicateIds?: string[];
  reason?: string;
}

export interface Phase1MigrationReport {
  dbName: string;
  dbVersion: number;
  status: 'verified' | 'aborted_integrity_mismatch' | 'unavailable';
  startedAt: string;
  completedAt: string;
  totalLocalStorageKeys: number;
  totalLocalStorageBytesUtf16: number;
  migratedKeysCount: number;
  unchangedKeysCount: number;
  skippedKeysCount: number;
  failedKeysCount: number;
  allMatched100Percent: boolean;
  localStoragePreservedUntouched: true;
  storagePersisted: boolean;
  quotaBytes?: number;
  usageBytes?: number;
  keys: Phase1KeyReport[];
  relationships: RelationshipAuditReport;
}

const pendingMirrorQueue = new Map<string, string>();
let mirrorTimer: ReturnType<typeof setTimeout> | null = null;
let migrationInFlight: Promise<Phase1MigrationReport> | null = null;
let lastMigrationReport: Phase1MigrationReport | null = null;

function dispatchDbStatusEvent(detail: Record<string, unknown>): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent('ghorzah:local-db-status', { detail }));
  } catch {
    // ignore
  }
}

async function mirrorSingleKey(sourceKey: string, rawValue: string): Promise<StoreIntegrityResult | null> {
  const classification = classifyLocalStorageKey(sourceKey);
  if (classification.skipMigration || !classification.targetStore) return null;

  const normalized = normalizeKeyRecords(rawValue, classification);
  if (normalized.parseError) {
    await putMetaRecord({
      key: `key:${sourceKey}`,
      status: 'error',
      sourceKey,
      targetStore: classification.targetStore,
      rawDigest: normalized.rawDigest,
      byteLengthUtf16: normalized.byteLengthUtf16,
      reason: normalized.parseError,
      migratedAt: new Date().toISOString(),
    });
    return {
      ok: false,
      sourceKey,
      targetStore: classification.targetStore,
      sourceCount: 0,
      migratedCount: 0,
      sourceDigest: '',
      migratedDigest: '',
      missingIds: [],
      extraIds: [],
      duplicateIds: [],
      reason: normalized.parseError,
    };
  }

  const snapshot: KvSnapshotRecord = {
    sourceKey,
    targetStore: classification.targetStore,
    workshopId: classification.workshopId,
    kind: classification.kind,
    rawValue,
    rawDigest: normalized.rawDigest,
    recordCount: normalized.recordCount,
    byteLengthUtf16: normalized.byteLengthUtf16,
    snapshottedAt: new Date().toISOString(),
  };

  const wrote = await replaceScopedRecords(
    classification.targetStore,
    sourceKey,
    normalized.records,
    snapshot
  );
  if (!wrote) {
    await putMetaRecord({
      key: `key:${sourceKey}`,
      status: 'error',
      sourceKey,
      targetStore: classification.targetStore,
      rawDigest: normalized.rawDigest,
      byteLengthUtf16: normalized.byteLengthUtf16,
      reason: 'indexeddb_write_failed',
      migratedAt: new Date().toISOString(),
    });
    return {
      ok: false,
      sourceKey,
      targetStore: classification.targetStore,
      sourceCount: normalized.recordCount,
      migratedCount: 0,
      sourceDigest: '',
      migratedDigest: '',
      missingIds: [],
      extraIds: [],
      duplicateIds: [],
      reason: 'indexeddb_write_failed',
    };
  }

  const readBack = await getRecordsBySourceKey(classification.targetStore, sourceKey);
  const integrity = verifyStoreIntegrity(
    sourceKey,
    classification.targetStore,
    normalized.records,
    readBack || []
  );

  await putMetaRecord({
    key: `key:${sourceKey}`,
    status: integrity.ok ? 'verified' : 'aborted_integrity_mismatch',
    sourceKey,
    targetStore: classification.targetStore,
    sourceCount: integrity.sourceCount,
    migratedCount: integrity.migratedCount,
    sourceDigest: integrity.sourceDigest,
    migratedDigest: integrity.migratedDigest,
    rawDigest: normalized.rawDigest,
    byteLengthUtf16: normalized.byteLengthUtf16,
    reason: integrity.reason,
    migratedAt: new Date().toISOString(),
  });

  return integrity;
}

async function flushMirrorQueue(): Promise<void> {
  if (pendingMirrorQueue.size === 0) return;
  const entries = Array.from(pendingMirrorQueue.entries());
  pendingMirrorQueue.clear();
  for (const [key, rawValue] of entries) {
    try {
      const result = await mirrorSingleKey(key, rawValue);
      if (result && !result.ok) {
        console.warn('[Ghorzah LocalDB] Mirror verification warning:', key, result.reason);
      }
    } catch {
      // Never break app writes if IndexedDB mirror fails
    }
  }
}

/**
 * Schedules a non-blocking, coalesced mirror write of a localStorage key
 * into ghorzah_local_db_v1. Never throws, never modifies localStorage.
 */
export function scheduleMirrorKey(sourceKey: string, rawValue: string): void {
  if (typeof window === 'undefined' || !isIndexedDbSupported()) return;
  if (!sourceKey || typeof rawValue !== 'string') return;
  const classification = classifyLocalStorageKey(sourceKey);
  if (classification.skipMigration || !classification.targetStore) return;

  pendingMirrorQueue.set(sourceKey, rawValue);
  if (mirrorTimer !== null) clearTimeout(mirrorTimer);
  mirrorTimer = setTimeout(() => {
    mirrorTimer = null;
    void flushMirrorQueue();
  }, 60);
}

/**
 * Forces pending dual-write mirrors to finish immediately (useful in tests
 * or before computing a fresh integrity snapshot).
 */
export async function flushPendingMirrors(): Promise<void> {
  if (mirrorTimer !== null) {
    clearTimeout(mirrorTimer);
    mirrorTimer = null;
  }
  await flushMirrorQueue();
}

function readPayloadsArray(raw: string | null): Record<string, unknown>[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      : [];
  } catch {
    return [];
  }
}

function auditRelationshipsFromLocalStorage(): RelationshipAuditReport {
  const clients = readPayloadsArray(localStorage.getItem('tailor_assistant_clients_v1'));
  const orders = readPayloadsArray(localStorage.getItem('tailor_assistant_orders_v2'));
  const fabrics = readPayloadsArray(localStorage.getItem('tailor_assistant_fabrics_v1'));
  const movements: Record<string, unknown>[] = [];
  const audits: Record<string, unknown>[] = [];

  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k) continue;
    if (k.startsWith('thobe_workshop_movements_')) {
      movements.push(...readPayloadsArray(localStorage.getItem(k)));
    } else if (k.startsWith('workshop_inventory_audit_sessions_')) {
      audits.push(...readPayloadsArray(localStorage.getItem(k)));
    }
  }

  return validateCoreRelationships({ clients, orders, fabrics, movements, audits });
}

/**
 * Safely runs the idempotent Phase 1 migration from localStorage to
 * ghorzah_local_db_v1. Never deletes or modifies any localStorage key.
 * Stops immediately if any integrity check fails.
 */
export function runSafePhase1Migration(options?: { forceReverify?: boolean }): Promise<Phase1MigrationReport> {
  if (migrationInFlight) return migrationInFlight;

  migrationInFlight = (async (): Promise<Phase1MigrationReport> => {
    const startedAt = new Date().toISOString();
    const emptyRelationships: RelationshipAuditReport = {
      totalClients: 0,
      totalOrders: 0,
      totalFabrics: 0,
      totalMovements: 0,
      totalAudits: 0,
      ordersWithValidClient: 0,
      ordersWithOrphanClient: 0,
      ordersWithFabricRef: 0,
      ordersWithValidFabric: 0,
      ordersWithOrphanFabric: 0,
      movementsWithValidFabric: 0,
      movementsWithOrphanFabric: 0,
      movementsWithOrderRef: 0,
      movementsWithValidOrder: 0,
      auditsWithValidFabricItems: 0,
      auditsTotalItems: 0,
      workshopsDetected: [],
    };

    if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
      return {
        dbName: GHORZAH_LOCAL_DB_NAME,
        dbVersion: GHORZAH_LOCAL_DB_VERSION,
        status: 'unavailable',
        startedAt,
        completedAt: new Date().toISOString(),
        totalLocalStorageKeys: 0,
        totalLocalStorageBytesUtf16: 0,
        migratedKeysCount: 0,
        unchangedKeysCount: 0,
        skippedKeysCount: 0,
        failedKeysCount: 0,
        allMatched100Percent: false,
        localStoragePreservedUntouched: true,
        storagePersisted: false,
        keys: [],
        relationships: emptyRelationships,
      };
    }

    // Drain any queued writes first so snapshots stay consistent
    await flushPendingMirrors();

    const db = await openGhorzahLocalDb();
    const storageInfo = await requestPersistentStorage();
    const relationships = auditRelationshipsFromLocalStorage();

    if (!db) {
      const unavailableReport: Phase1MigrationReport = {
        dbName: GHORZAH_LOCAL_DB_NAME,
        dbVersion: GHORZAH_LOCAL_DB_VERSION,
        status: 'unavailable',
        startedAt,
        completedAt: new Date().toISOString(),
        totalLocalStorageKeys: localStorage.length,
        totalLocalStorageBytesUtf16: 0,
        migratedKeysCount: 0,
        unchangedKeysCount: 0,
        skippedKeysCount: 0,
        failedKeysCount: 0,
        allMatched100Percent: false,
        localStoragePreservedUntouched: true,
        storagePersisted: storageInfo.persisted,
        quotaBytes: storageInfo.quotaBytes,
        usageBytes: storageInfo.usageBytes,
        keys: [],
        relationships,
      };
      lastMigrationReport = unavailableReport;
      return unavailableReport;
    }

    const snapshotKeys: Array<{ key: string; value: string; byteLengthUtf16: number }> = [];
    let totalBytesUtf16 = 0;

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      const value = localStorage.getItem(key) ?? '';
      const byteLengthUtf16 = (key.length + value.length) * 2;
      totalBytesUtf16 += byteLengthUtf16;
      snapshotKeys.push({ key, value, byteLengthUtf16 });
    }
    snapshotKeys.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));

    const keyReports: Phase1KeyReport[] = [];
    let migratedKeysCount = 0;
    let unchangedKeysCount = 0;
    let skippedKeysCount = 0;
    let failedKeysCount = 0;
    let aborted = false;

    for (const entry of snapshotKeys) {
      const classification = classifyLocalStorageKey(entry.key);
      if (classification.skipMigration || !classification.targetStore) {
        skippedKeysCount++;
        keyReports.push({
          sourceKey: entry.key,
          targetStore: null,
          status: 'skipped',
          sourceCount: 0,
          migratedCount: 0,
          byteLengthUtf16: entry.byteLengthUtf16,
          reason: classification.skipReason,
        });
        continue;
      }

      if (aborted) {
        skippedKeysCount++;
        keyReports.push({
          sourceKey: entry.key,
          targetStore: classification.targetStore,
          status: 'skipped',
          sourceCount: 0,
          migratedCount: 0,
          byteLengthUtf16: entry.byteLengthUtf16,
          reason: 'migration_aborted_by_prior_mismatch',
        });
        continue;
      }

      const normalized = normalizeKeyRecords(entry.value, classification);
      if (normalized.parseError) {
        failedKeysCount++;
        aborted = true;
        const meta: MigrationMetaRecord = {
          key: `key:${entry.key}`,
          status: 'aborted_integrity_mismatch',
          sourceKey: entry.key,
          targetStore: classification.targetStore,
          rawDigest: normalized.rawDigest,
          byteLengthUtf16: entry.byteLengthUtf16,
          reason: `parse_error:${normalized.parseError}`,
          migratedAt: new Date().toISOString(),
        };
        await putMetaRecord(meta);
        keyReports.push({
          sourceKey: entry.key,
          targetStore: classification.targetStore,
          status: 'aborted_integrity_mismatch',
          sourceCount: 0,
          migratedCount: 0,
          byteLengthUtf16: entry.byteLengthUtf16,
          rawDigest: normalized.rawDigest,
          reason: meta.reason,
        });
        continue;
      }

      // Skip rewrite if already verified with identical raw digest & count (idempotency)
      if (!options?.forceReverify) {
        const existingMeta = await getMetaRecord(`key:${entry.key}`);
        if (
          existingMeta &&
          existingMeta.status === 'verified' &&
          existingMeta.rawDigest === normalized.rawDigest &&
          existingMeta.migratedCount === normalized.records.length
        ) {
          unchangedKeysCount++;
          keyReports.push({
            sourceKey: entry.key,
            targetStore: classification.targetStore,
            status: 'unchanged',
            sourceCount: existingMeta.sourceCount ?? normalized.records.length,
            migratedCount: existingMeta.migratedCount ?? normalized.records.length,
            byteLengthUtf16: entry.byteLengthUtf16,
            rawDigest: normalized.rawDigest,
            sourceDigest: existingMeta.sourceDigest,
            migratedDigest: existingMeta.migratedDigest,
          });
          continue;
        }
      }

      const integrity = await mirrorSingleKey(entry.key, entry.value);
      if (!integrity || !integrity.ok) {
        failedKeysCount++;
        aborted = true;
        keyReports.push({
          sourceKey: entry.key,
          targetStore: classification.targetStore,
          status: 'aborted_integrity_mismatch',
          sourceCount: integrity?.sourceCount ?? normalized.records.length,
          migratedCount: integrity?.migratedCount ?? 0,
          byteLengthUtf16: entry.byteLengthUtf16,
          rawDigest: normalized.rawDigest,
          sourceDigest: integrity?.sourceDigest,
          migratedDigest: integrity?.migratedDigest,
          duplicateIds: integrity?.duplicateIds,
          reason: integrity?.reason || 'unknown_verification_error',
        });
        continue;
      }

      migratedKeysCount++;
      keyReports.push({
        sourceKey: entry.key,
        targetStore: classification.targetStore,
        status: 'verified',
        sourceCount: integrity.sourceCount,
        migratedCount: integrity.migratedCount,
        byteLengthUtf16: entry.byteLengthUtf16,
        rawDigest: normalized.rawDigest,
        sourceDigest: integrity.sourceDigest,
        migratedDigest: integrity.migratedDigest,
        duplicateIds: normalized.duplicateIds.length ? normalized.duplicateIds : undefined,
      });
    }

    const report: Phase1MigrationReport = {
      dbName: GHORZAH_LOCAL_DB_NAME,
      dbVersion: GHORZAH_LOCAL_DB_VERSION,
      status: failedKeysCount === 0 ? 'verified' : 'aborted_integrity_mismatch',
      startedAt,
      completedAt: new Date().toISOString(),
      totalLocalStorageKeys: snapshotKeys.length,
      totalLocalStorageBytesUtf16: totalBytesUtf16,
      migratedKeysCount,
      unchangedKeysCount,
      skippedKeysCount,
      failedKeysCount,
      allMatched100Percent: failedKeysCount === 0,
      localStoragePreservedUntouched: true,
      storagePersisted: storageInfo.persisted,
      quotaBytes: storageInfo.quotaBytes,
      usageBytes: storageInfo.usageBytes,
      keys: keyReports,
      relationships,
    };

    await putMetaRecord({
      key: PHASE1_SUMMARY_META_KEY,
      status: report.status === 'verified' ? 'verified' : 'aborted_integrity_mismatch',
      sourceCount: migratedKeysCount + unchangedKeysCount,
      migratedCount: migratedKeysCount + unchangedKeysCount,
      byteLengthUtf16: totalBytesUtf16,
      reason: failedKeysCount > 0 ? `failed_keys:${failedKeysCount}` : undefined,
      migratedAt: report.completedAt,
    });

    lastMigrationReport = report;
    dispatchDbStatusEvent({
      status: report.status,
      migratedKeysCount,
      unchangedKeysCount,
      failedKeysCount,
      allMatched100Percent: report.allMatched100Percent,
    });

    return report;
  })().finally(() => {
    migrationInFlight = null;
  });

  return migrationInFlight;
}

/**
 * Registers a clean listener for the existing `ghorza:storage-error` event
 * emitted by storage.ts when browser storage quota is exceeded or blocked.
 */
export function attachStorageErrorListener(
  onError: (detail: { entity?: string; isQuotaExceeded?: boolean; message: string }) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event) => {
    const custom = event as CustomEvent<{
      entity?: string;
      isQuotaExceeded?: boolean;
      message?: string;
    }>;
    const message =
      custom.detail?.message || 'تعذر حفظ بعض البيانات محلياً في المتصفح.';
    onError({
      entity: custom.detail?.entity,
      isQuotaExceeded: custom.detail?.isQuotaExceeded,
      message,
    });
  };
  window.addEventListener('ghorza:storage-error', handler);
  return () => {
    window.removeEventListener('ghorza:storage-error', handler);
  };
}

/**
 * Exposes read-only diagnostics for inspection & automated tests.
 * Does not mutate any user data or render any UI chrome.
 */
export async function getPhase1VerificationBundle() {
  const [diagnostics, summaryMeta] = await Promise.all([
    getLocalDbDiagnostics(),
    getMetaRecord(PHASE1_SUMMARY_META_KEY),
  ]);
  return {
    lastMigrationReport,
    summaryMeta,
    diagnostics,
  };
}

/**
 * Read helper for Phase 1 verification (compares IndexedDB stored payloads directly).
 */
export async function readStoreRecordsForVerify(storeName: LocalDbStoreName) {
  return (await getAllFromStore(storeName)) || [];
}

/**
 * Installs a lightweight read-only inspection handle on window so automated
 * browser tests can trigger re-verification and inspect real numbers without
 * touching any UI or business logic.
 */
export function installPhase1InspectionHandle(): void {
  if (typeof window === 'undefined') return;
  const win = window as Window & {
    __ghorzahLocalDb?: {
      dbName: string;
      runMigration: (forceReverify?: boolean) => Promise<Phase1MigrationReport>;
      flushMirrors: () => Promise<void>;
      getDiagnostics: typeof getLocalDbDiagnostics;
      getVerificationBundle: typeof getPhase1VerificationBundle;
    };
  };
  if (!win.__ghorzahLocalDb) {
    win.__ghorzahLocalDb = {
      dbName: GHORZAH_LOCAL_DB_NAME,
      runMigration: (forceReverify?: boolean) => runSafePhase1Migration({ forceReverify }),
      flushMirrors: flushPendingMirrors,
      getDiagnostics: getLocalDbDiagnostics,
      getVerificationBundle: getPhase1VerificationBundle,
    };
  }
}
