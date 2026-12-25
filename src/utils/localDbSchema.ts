/**
 * Pure schema, key classification, canonical digesting, integrity verification,
 * and relationship audit utilities for Ghorzah Offline-First Phase 1.
 *
 * Intentionally ZERO DOM / browser API imports so it is 100% testable in Node.
 */

export const GHORZAH_LOCAL_DB_NAME = 'ghorzah_local_db_v1';
export const GHORZAH_LOCAL_DB_VERSION = 1;
export const PHASE1_SUMMARY_META_KEY = '__phase1_summary__';

export type LocalDbStoreName =
  | 'clients'
  | 'orders'
  | 'fabrics'
  | 'expenses'
  | 'movements'
  | 'audits'
  | 'suppliers'
  | 'purchases'
  | 'returns'
  | 'activity_log'
  | 'tailor_assignments'
  | 'trash_bin'
  | 'branches'
  | 'family_groups'
  | 'order_ratings'
  | 'whatsapp_templates'
  | 'custom_models'
  | 'settings'
  | 'kv_snapshot'
  | 'migration_meta';

export interface LocalDbStoreSpec {
  name: LocalDbStoreName;
  keyPath: string;
  indexes: ReadonlyArray<{
    name: string;
    keyPath: string;
    unique?: boolean;
  }>;
}

const STANDARD_ENTITY_INDEXES: LocalDbStoreSpec['indexes'] = [
  { name: 'by_source_key', keyPath: 'sourceKey' },
  { name: 'by_workshop', keyPath: 'workshopId' },
  { name: 'by_updated_at', keyPath: 'updatedAt' },
];

export const LOCAL_DB_STORE_SPECS: ReadonlyArray<LocalDbStoreSpec> = [
  { name: 'clients', keyPath: 'id', indexes: STANDARD_ENTITY_INDEXES },
  { name: 'orders', keyPath: 'id', indexes: STANDARD_ENTITY_INDEXES },
  { name: 'fabrics', keyPath: 'id', indexes: STANDARD_ENTITY_INDEXES },
  { name: 'expenses', keyPath: 'id', indexes: STANDARD_ENTITY_INDEXES },
  { name: 'movements', keyPath: 'id', indexes: STANDARD_ENTITY_INDEXES },
  { name: 'audits', keyPath: 'id', indexes: STANDARD_ENTITY_INDEXES },
  { name: 'suppliers', keyPath: 'id', indexes: STANDARD_ENTITY_INDEXES },
  { name: 'purchases', keyPath: 'id', indexes: STANDARD_ENTITY_INDEXES },
  { name: 'returns', keyPath: 'id', indexes: STANDARD_ENTITY_INDEXES },
  { name: 'activity_log', keyPath: 'id', indexes: STANDARD_ENTITY_INDEXES },
  { name: 'tailor_assignments', keyPath: 'id', indexes: STANDARD_ENTITY_INDEXES },
  { name: 'trash_bin', keyPath: 'id', indexes: STANDARD_ENTITY_INDEXES },
  { name: 'branches', keyPath: 'id', indexes: STANDARD_ENTITY_INDEXES },
  { name: 'family_groups', keyPath: 'id', indexes: STANDARD_ENTITY_INDEXES },
  { name: 'order_ratings', keyPath: 'id', indexes: STANDARD_ENTITY_INDEXES },
  { name: 'whatsapp_templates', keyPath: 'id', indexes: STANDARD_ENTITY_INDEXES },
  { name: 'custom_models', keyPath: 'id', indexes: STANDARD_ENTITY_INDEXES },
  { name: 'settings', keyPath: 'id', indexes: [{ name: 'by_source_key', keyPath: 'sourceKey' }] },
  { name: 'kv_snapshot', keyPath: 'sourceKey', indexes: [{ name: 'by_store', keyPath: 'targetStore' }] },
  { name: 'migration_meta', keyPath: 'key', indexes: [{ name: 'by_status', keyPath: 'status' }] },
];

export type KeyDataKind = 'array' | 'map' | 'object' | 'scalar';

export interface KeyClassification {
  sourceKey: string;
  targetStore: LocalDbStoreName | null;
  workshopId: string;
  kind: KeyDataKind;
  skipMigration: boolean;
  skipReason?: string;
}

export interface LocalDbRecord {
  id: string;
  sourceKey: string;
  workshopId: string;
  updatedAt: string;
  payload: unknown;
}

export interface KvSnapshotRecord {
  sourceKey: string;
  targetStore: LocalDbStoreName;
  workshopId: string;
  kind: KeyDataKind;
  rawValue: string;
  rawDigest: string;
  recordCount: number;
  byteLengthUtf16: number;
  snapshottedAt: string;
}

export interface MigrationMetaRecord {
  key: string;
  status: 'verified' | 'aborted_integrity_mismatch' | 'skipped' | 'error';
  sourceKey?: string;
  targetStore?: LocalDbStoreName;
  sourceCount?: number;
  migratedCount?: number;
  sourceDigest?: string;
  migratedDigest?: string;
  rawDigest?: string;
  byteLengthUtf16?: number;
  reason?: string;
  migratedAt: string;
}

export interface StoreIntegrityResult {
  ok: boolean;
  sourceKey: string;
  targetStore: LocalDbStoreName;
  sourceCount: number;
  migratedCount: number;
  sourceDigest: string;
  migratedDigest: string;
  missingIds: string[];
  extraIds: string[];
  duplicateIds: string[];
  reason?: string;
}

export interface RelationshipAuditReport {
  totalClients: number;
  totalOrders: number;
  totalFabrics: number;
  totalMovements: number;
  totalAudits: number;
  ordersWithValidClient: number;
  ordersWithOrphanClient: number;
  ordersWithFabricRef: number;
  ordersWithValidFabric: number;
  ordersWithOrphanFabric: number;
  movementsWithValidFabric: number;
  movementsWithOrphanFabric: number;
  movementsWithOrderRef: number;
  movementsWithValidOrder: number;
  auditsWithValidFabricItems: number;
  auditsTotalItems: number;
  workshopsDetected: string[];
}

/**
 * Sensitive auth verifiers, security attempt logs, session tokens, and ephemeral
 * display sync keys stay strictly in their existing storage and are NOT mirrored
 * into ghorzah_local_db_v1 during Phase 1.
 */
const EXCLUDED_AUTH_OR_EPHEMERAL_KEYS = new Set<string>([
  'ghorzah_offline_wks_verifiers_v1',
  'ghorzah_offline_admin_verifiers_v1',
  'ghorzah_offline_shop_snapshots_v1',
  'ghorzah_offline_demo_state_v1',
  'tailor_app_current_user',
  'tailor_current_user_v2',
  'tailor_app_logged_out',
  'tailor_app_registered_accounts',
  'tailor_app_security_attempts',
  'tailor_app_security_logs',
  'tailor_admin_inactivity_minutes',
  'ghorzah_customer_display_last_shop_v1',
  'ghorzah_pending_tracking_sync_v1',
  'ghorzah_pending_profile_sync_v1',
  'ghorzah_pending_admin_sync_v1',
  'ghorzah_cloud_deleted_v1',
  'khayyat_pending_whatsapp_queue_v1',
  'ghorzah_assistant_active_session_id',
  'ghorzah_stress_workshop_seeded_v1',
]);

const EXACT_SETTINGS_KEYS = new Set<string>([
  'tailor_app_currency_v1',
  'workshop_simple_prefs_v3',
  'workshop_simple_prefs_updated_at_v1',
  'ghorzah_sound_feedback_v1',
  'ghorzah_wake_lock_enabled_v1',
  'ghorzah_thermal_label_size_v1',
  'khayt_orders_view_mode',
  'ghurza_admin_collapsed_groups_v1',
  'tailor_app_shop_profile',
  'tailor_admin_shops_list',
  'tailor_admin_action_logs',
  'tailor_platform_announcement',
]);

/**
 * Classifies any localStorage key into its target IndexedDB object store.
 * Unknown/unclassified keys are safely skipped without error or deletion.
 */
export function classifyLocalStorageKey(key: string): KeyClassification {
  if (!key) {
    return { sourceKey: key, targetStore: null, workshopId: 'global', kind: 'scalar', skipMigration: true, skipReason: 'empty_key' };
  }

  if (EXCLUDED_AUTH_OR_EPHEMERAL_KEYS.has(key)) {
    return { sourceKey: key, targetStore: null, workshopId: 'global', kind: 'object', skipMigration: true, skipReason: 'auth_or_ephemeral_preserved_in_localstorage' };
  }

  if (key.startsWith('ghorzah_customer_display_state_v1_') || key.startsWith('ghorzah_assistant_active_session_id')) {
    return { sourceKey: key, targetStore: null, workshopId: 'global', kind: 'object', skipMigration: true, skipReason: 'ephemeral_ui_state' };
  }

  if (key === 'tailor_assistant_clients_v1') {
    return { sourceKey: key, targetStore: 'clients', workshopId: 'multi', kind: 'array', skipMigration: false };
  }
  if (key === 'tailor_assistant_orders_v2') {
    return { sourceKey: key, targetStore: 'orders', workshopId: 'multi', kind: 'array', skipMigration: false };
  }
  if (key === 'tailor_assistant_fabrics_v1') {
    return { sourceKey: key, targetStore: 'fabrics', workshopId: 'multi', kind: 'array', skipMigration: false };
  }
  if (key === 'ghorzah_order_ratings_v1') {
    return { sourceKey: key, targetStore: 'order_ratings', workshopId: 'multi', kind: 'array', skipMigration: false };
  }
  if (key === 'khayyat_whatsapp_custom_templates_v1') {
    return { sourceKey: key, targetStore: 'whatsapp_templates', workshopId: 'multi', kind: 'array', skipMigration: false };
  }
  if (key === 'khayat_custom_yalak_models_v1') {
    return { sourceKey: key, targetStore: 'custom_models', workshopId: 'multi', kind: 'array', skipMigration: false };
  }

  const prefixedArrayStores: ReadonlyArray<[string, LocalDbStoreName]> = [
    ['ghorzah_workshop_expenses_v1_', 'expenses'],
    ['thobe_workshop_movements_', 'movements'],
    ['workshop_inventory_audit_sessions_', 'audits'],
    ['ghorzah_suppliers_', 'suppliers'],
    ['ghorzah_purchases_', 'purchases'],
    ['ghorzah_returns_', 'returns'],
    ['ghorzah_activity_', 'activity_log'],
    ['ghorzah_trash_bin_v1_', 'trash_bin'],
    ['ghorzah_branches_v1_', 'branches'],
    ['ghorzah_family_groups_v1_', 'family_groups'],
    ['ghorzah_custom_thobe_presets_v1_', 'custom_models'],
  ];

  for (const [prefix, targetStore] of prefixedArrayStores) {
    if (key.startsWith(prefix)) {
      const workshopId = key.slice(prefix.length).trim() || 'default';
      return { sourceKey: key, targetStore, workshopId, kind: 'array', skipMigration: false };
    }
  }

  if (key.startsWith('ghorzah_tailor_assign_')) {
    const workshopId = key.slice('ghorzah_tailor_assign_'.length).trim() || 'default';
    return { sourceKey: key, targetStore: 'tailor_assignments', workshopId, kind: 'map', skipMigration: false };
  }

  if (key.startsWith('ghorzah_active_branch_v1_')) {
    const workshopId = key.slice('ghorzah_active_branch_v1_'.length).trim() || 'default';
    return { sourceKey: key, targetStore: 'settings', workshopId, kind: 'scalar', skipMigration: false };
  }

  if (key === 'ghorzah_assistant_sessions_v1') {
    return { sourceKey: key, targetStore: 'settings', workshopId: 'global', kind: 'array', skipMigration: false };
  }

  if (EXACT_SETTINGS_KEYS.has(key)) {
    const isList = key === 'tailor_admin_shops_list' || key === 'tailor_admin_action_logs';
    return {
      sourceKey: key,
      targetStore: 'settings',
      workshopId: 'global',
      kind: isList ? 'array' : key === 'tailor_app_currency_v1' || key === 'workshop_simple_prefs_updated_at_v1' || key === 'ghorzah_sound_feedback_v1' || key === 'ghorzah_wake_lock_enabled_v1' || key === 'ghorzah_thermal_label_size_v1' || key === 'khayt_orders_view_mode' ? 'scalar' : 'object',
      skipMigration: false,
    };
  }

  return { sourceKey: key, targetStore: null, workshopId: 'global', kind: 'scalar', skipMigration: true, skipReason: 'unrecognized_key_preserved' };
}

/**
 * Deterministic JSON stringifier with sorted object keys so integrity digests
 * remain stable regardless of key insertion order.
 */
export function canonicalizeForDigest(value: unknown): string {
  if (value === null) return 'null';
  const t = typeof value;
  if (t === 'undefined') return '"__undefined__"';
  if (t === 'number') return Number.isFinite(value as number) ? JSON.stringify(value) : '"__nonfinite__"';
  if (t === 'boolean' || t === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeForDigest(item)).join(',')}]`;
  }
  if (t === 'object') {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj).sort();
    const parts: string[] = [];
    for (const k of keys) {
      if (obj[k] === undefined) continue;
      parts.push(`${JSON.stringify(k)}:${canonicalizeForDigest(obj[k])}`);
    }
    return `{${parts.join(',')}}`;
  }
  return JSON.stringify(String(value));
}

/**
 * Synchronous, deterministic FNV-1a 32-bit hex digest (8 chars).
 * Paired with exact record count and exact ID-set comparison for integrity gating.
 */
export function computeFnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function computeRecordDigest(records: ReadonlyArray<LocalDbRecord>): string {
  const ordered = [...records].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const canonical = ordered
    .map((r) => `${JSON.stringify(r.id)}:${canonicalizeForDigest(r.payload)}`)
    .join('|');
  return `${records.length}:${computeFnv1aHex(canonical)}`;
}

function resolveItemWorkshopId(item: Record<string, unknown>, fallbackWorkshopId: string): string {
  if (typeof item.workshopId === 'string' && item.workshopId.trim()) {
    return item.workshopId.trim();
  }
  if (typeof item.shopId === 'string' && item.shopId.trim()) {
    return item.shopId.trim();
  }
  return fallbackWorkshopId === 'multi' ? 'shop-main' : fallbackWorkshopId;
}

function resolveItemUpdatedAt(item: Record<string, unknown>): string {
  if (typeof item.updatedAt === 'string' && item.updatedAt.trim()) return item.updatedAt.trim();
  if (typeof item.createdAt === 'string' && item.createdAt.trim()) return item.createdAt.trim();
  if (typeof item.date === 'string' && item.date.trim()) return item.date.trim();
  return '';
}

function makeScopedRecordId(sourceKey: string, rawId: string, index: number, seen: Set<string>): string {
  const base = `${sourceKey}::${rawId || `idx_${index}`}`;
  if (!seen.has(base)) {
    seen.add(base);
    return base;
  }
  // Preserve duplicate entries transparently with index suffix AND record duplicateIds for audit
  let suffix = 1;
  while (seen.has(`${base}__dup_${suffix}`)) suffix++;
  const uniqueId = `${base}__dup_${suffix}`;
  seen.add(uniqueId);
  return uniqueId;
}

export interface NormalizedKeyData {
  records: LocalDbRecord[];
  rawDigest: string;
  recordCount: number;
  byteLengthUtf16: number;
  duplicateIds: string[];
  parseError?: string;
}

/**
 * Converts a raw localStorage string into typed LocalDbRecord entries ready
 * for insertion into ghorzah_local_db_v1 without mutating the source data.
 */
export function normalizeKeyRecords(
  rawValue: string,
  classification: KeyClassification
): NormalizedKeyData {
  const byteLengthUtf16 = (classification.sourceKey.length + rawValue.length) * 2;
  const rawDigest = `${rawValue.length}:${computeFnv1aHex(rawValue)}`;
  const duplicateIds: string[] = [];

  if (classification.kind === 'scalar') {
    let payload: unknown = rawValue;
    try {
      payload = JSON.parse(rawValue);
    } catch {
      payload = rawValue;
    }
    return {
      records: [
        {
          id: `${classification.sourceKey}::value`,
          sourceKey: classification.sourceKey,
          workshopId: classification.workshopId,
          updatedAt: '',
          payload,
        },
      ],
      rawDigest,
      recordCount: 1,
      byteLengthUtf16,
      duplicateIds,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawValue);
  } catch (err) {
    return {
      records: [],
      rawDigest,
      recordCount: 0,
      byteLengthUtf16,
      duplicateIds,
      parseError: err instanceof Error ? err.message : 'JSON parse failed',
    };
  }

  if (classification.kind === 'array' && Array.isArray(parsed)) {
    // Store large global admin/settings arrays as one compact record to preserve order & speed
    if (classification.targetStore === 'settings') {
      return {
        records: [
          {
            id: `${classification.sourceKey}::list`,
            sourceKey: classification.sourceKey,
            workshopId: classification.workshopId,
            updatedAt: '',
            payload: parsed,
          },
        ],
        rawDigest,
        recordCount: parsed.length,
        byteLengthUtf16,
        duplicateIds,
      };
    }

    const seenRawIds = new Set<string>();
    const seenScopedIds = new Set<string>();
    const records: LocalDbRecord[] = parsed.map((item, idx) => {
      const obj = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
      const candidateId =
        typeof obj.id === 'string' && obj.id.trim()
          ? obj.id.trim()
          : typeof obj.orderId === 'string' && obj.orderId.trim()
            ? obj.orderId.trim()
            : typeof obj.trackingToken === 'string' && obj.trackingToken.trim()
              ? obj.trackingToken.trim()
              : `idx_${idx}`;
      if (seenRawIds.has(candidateId)) {
        duplicateIds.push(candidateId);
      } else {
        seenRawIds.add(candidateId);
      }
      const id = makeScopedRecordId(classification.sourceKey, candidateId, idx, seenScopedIds);
      return {
        id,
        sourceKey: classification.sourceKey,
        workshopId: resolveItemWorkshopId(obj, classification.workshopId),
        updatedAt: resolveItemUpdatedAt(obj),
        payload: item,
      };
    });

    return {
      records,
      rawDigest,
      recordCount: records.length,
      byteLengthUtf16,
      duplicateIds,
    };
  }

  if (classification.kind === 'map' && parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const mapObj = parsed as Record<string, unknown>;
    const keys = Object.keys(mapObj).sort();
    const records: LocalDbRecord[] = keys.map((mapKey) => {
      const entry = mapObj[mapKey];
      const obj = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
      return {
        id: `${classification.sourceKey}::${mapKey}`,
        sourceKey: classification.sourceKey,
        workshopId: resolveItemWorkshopId(obj, classification.workshopId),
        updatedAt: resolveItemUpdatedAt(obj),
        payload: { mapKey, value: entry },
      };
    });
    return {
      records,
      rawDigest,
      recordCount: records.length,
      byteLengthUtf16,
      duplicateIds,
    };
  }

  // Fallback for single JSON objects
  return {
    records: [
      {
        id: `${classification.sourceKey}::object`,
        sourceKey: classification.sourceKey,
        workshopId: classification.workshopId,
        updatedAt: parsed && typeof parsed === 'object' ? resolveItemUpdatedAt(parsed as Record<string, unknown>) : '',
        payload: parsed,
      },
    ],
    rawDigest,
    recordCount: 1,
    byteLengthUtf16,
    duplicateIds,
  };
}

/**
 * Verifies 100% fidelity between source normalized records and records read back
 * from IndexedDB. Any count mismatch, missing ID, extra ID, duplicate ID in
 * IndexedDB, or canonical digest mismatch triggers ok: false.
 */
export function verifyStoreIntegrity(
  sourceKey: string,
  targetStore: LocalDbStoreName,
  sourceRecords: ReadonlyArray<LocalDbRecord>,
  migratedRecords: ReadonlyArray<LocalDbRecord>
): StoreIntegrityResult {
  const sourceIds = new Set(sourceRecords.map((r) => r.id));
  const migratedIds = new Set<string>();
  const duplicateIds: string[] = [];

  for (const r of migratedRecords) {
    if (migratedIds.has(r.id)) {
      duplicateIds.push(r.id);
    } else {
      migratedIds.add(r.id);
    }
  }

  const missingIds: string[] = [];
  for (const id of sourceIds) {
    if (!migratedIds.has(id)) missingIds.push(id);
  }

  const extraIds: string[] = [];
  for (const id of migratedIds) {
    if (!sourceIds.has(id)) extraIds.push(id);
  }

  const sourceDigest = computeRecordDigest(sourceRecords);
  const migratedDigest = computeRecordDigest(migratedRecords);

  if (duplicateIds.length > 0) {
    return {
      ok: false,
      sourceKey,
      targetStore,
      sourceCount: sourceRecords.length,
      migratedCount: migratedRecords.length,
      sourceDigest,
      migratedDigest,
      missingIds,
      extraIds,
      duplicateIds,
      reason: `duplicate_ids_detected:${duplicateIds.length}`,
    };
  }

  if (sourceRecords.length !== migratedRecords.length || missingIds.length > 0 || extraIds.length > 0) {
    return {
      ok: false,
      sourceKey,
      targetStore,
      sourceCount: sourceRecords.length,
      migratedCount: migratedRecords.length,
      sourceDigest,
      migratedDigest,
      missingIds,
      extraIds,
      duplicateIds,
      reason: `count_or_id_mismatch:src=${sourceRecords.length},dst=${migratedRecords.length}`,
    };
  }

  if (sourceDigest !== migratedDigest) {
    return {
      ok: false,
      sourceKey,
      targetStore,
      sourceCount: sourceRecords.length,
      migratedCount: migratedRecords.length,
      sourceDigest,
      migratedDigest,
      missingIds,
      extraIds,
      duplicateIds,
      reason: `digest_mismatch:src=${sourceDigest},dst=${migratedDigest}`,
    };
  }

  return {
    ok: true,
    sourceKey,
    targetStore,
    sourceCount: sourceRecords.length,
    migratedCount: migratedRecords.length,
    sourceDigest,
    migratedDigest,
    missingIds: [],
    extraIds: [],
    duplicateIds: [],
  };
}

/**
 * Pure read-only audit of cross-store relationships between clients, orders,
 * fabrics, inventory movements, and audit sessions.
 */
export function validateCoreRelationships(input: {
  clients: ReadonlyArray<Record<string, unknown>>;
  orders: ReadonlyArray<Record<string, unknown>>;
  fabrics: ReadonlyArray<Record<string, unknown>>;
  movements?: ReadonlyArray<Record<string, unknown>>;
  audits?: ReadonlyArray<Record<string, unknown>>;
}): RelationshipAuditReport {
  const clientIds = new Set<string>();
  const orderIds = new Set<string>();
  const fabricIds = new Set<string>();
  const workshops = new Set<string>();

  for (const c of input.clients) {
    if (typeof c.id === 'string' && c.id) clientIds.add(c.id);
    workshops.add(typeof c.workshopId === 'string' && c.workshopId ? c.workshopId : 'shop-main');
  }
  for (const o of input.orders) {
    if (typeof o.id === 'string' && o.id) orderIds.add(o.id);
    workshops.add(typeof o.workshopId === 'string' && o.workshopId ? o.workshopId : 'shop-main');
  }
  for (const f of input.fabrics) {
    if (typeof f.id === 'string' && f.id) fabricIds.add(f.id);
    workshops.add(typeof f.workshopId === 'string' && f.workshopId ? f.workshopId : 'shop-main');
  }

  let ordersWithValidClient = 0;
  let ordersWithOrphanClient = 0;
  let ordersWithFabricRef = 0;
  let ordersWithValidFabric = 0;
  let ordersWithOrphanFabric = 0;

  for (const o of input.orders) {
    const cid =
      typeof o.clientId === 'string' && o.clientId
        ? o.clientId
        : typeof o.customerId === 'string' && o.customerId
          ? o.customerId
          : '';
    if (cid && clientIds.has(cid)) {
      ordersWithValidClient++;
    } else {
      ordersWithOrphanClient++;
    }

    const fid = typeof o.inventoryFabricId === 'string' ? o.inventoryFabricId.trim() : '';
    if (fid) {
      ordersWithFabricRef++;
      if (fabricIds.has(fid)) {
        ordersWithValidFabric++;
      } else {
        ordersWithOrphanFabric++;
      }
    }
  }

  const movements = input.movements || [];
  let movementsWithValidFabric = 0;
  let movementsWithOrphanFabric = 0;
  let movementsWithOrderRef = 0;
  let movementsWithValidOrder = 0;

  for (const m of movements) {
    const fid = typeof m.fabricId === 'string' ? m.fabricId.trim() : '';
    if (fid && fabricIds.has(fid)) {
      movementsWithValidFabric++;
    } else if (fid) {
      movementsWithOrphanFabric++;
    }
    const oid = typeof m.orderId === 'string' ? m.orderId.trim() : '';
    if (oid) {
      movementsWithOrderRef++;
      if (orderIds.has(oid)) movementsWithValidOrder++;
    }
  }

  const audits = input.audits || [];
  let auditsTotalItems = 0;
  let auditsWithValidFabricItems = 0;

  for (const a of audits) {
    if (Array.isArray(a.items)) {
      for (const item of a.items) {
        if (!item || typeof item !== 'object') continue;
        auditsTotalItems++;
        const itemId = typeof (item as Record<string, unknown>).itemId === 'string'
          ? String((item as Record<string, unknown>).itemId).trim()
          : '';
        if (itemId && fabricIds.has(itemId)) {
          auditsWithValidFabricItems++;
        }
      }
    }
  }

  return {
    totalClients: input.clients.length,
    totalOrders: input.orders.length,
    totalFabrics: input.fabrics.length,
    totalMovements: movements.length,
    totalAudits: audits.length,
    ordersWithValidClient,
    ordersWithOrphanClient,
    ordersWithFabricRef,
    ordersWithValidFabric,
    ordersWithOrphanFabric,
    movementsWithValidFabric,
    movementsWithOrphanFabric,
    movementsWithOrderRef,
    movementsWithValidOrder,
    auditsWithValidFabricItems,
    auditsTotalItems,
    workshopsDetected: Array.from(workshops).sort(),
  };
}
