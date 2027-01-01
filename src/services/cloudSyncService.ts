import { useEffect, useState, useCallback } from 'react';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDoc,
  getDocs,
  query,
  where,
  serverTimestamp,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore';
import {
  auth,
  db,
  ensureFirestoreNetworkState,
  handleFirestoreError,
  isAdminGoogleUser,
  OperationType,
  subscribeToFirebaseAuth,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  getStoredClients,
  saveStoredClients,
  getStoredOrders,
  saveStoredOrders,
  getStoredFabrics,
  saveStoredFabrics,
} from '../utils/storage';
import {
  fetchAdminVaultFromServer,
  getShopProfile,
  restoreAdminVaultOnServer,
  saveShopProfile,
  VaultUserRecord,
} from '../utils/authStorage';
import {
  getWorkshopExpenses,
  saveWorkshopExpenses,
  WorkshopExpense,
} from '../utils/workshopExpensesStorage';
import {
  getWorkshopThobeMovements,
  saveWorkshopThobeMovements,
  ThobeStockMovement,
} from '../utils/thobeInventoryStorage';
import {
  getWorkshopAuditSessions,
  saveWorkshopAuditSessions,
} from '../utils/inventoryAuditStorage';
import {
  getWorkshopPreferences,
  getWorkshopPreferencesUpdatedAt,
  saveWorkshopPreferences,
  setWorkshopPreferencesUpdatedAt,
} from '../utils/themeStorage';
import { getActiveCurrency, setActiveCurrency, CurrencyCode } from '../utils/currency';
import { getCustomYalakModels, replaceCustomYalakModels } from '../data/yalakModels';
import {
  clearCloudDeletions,
  CloudSyncInfo,
  DEFAULT_CLOUD_SYNC_INFO,
  DeletableCloudEntity,
  dispatchCloudSyncUpdated,
  getCloudDeletions,
  LocalMutationEntity,
  runWithoutCloudMutationEvent,
  SyncState,
  yieldToMainThread,
} from '../utils/syncEvents';
import {
  Client,
  FabricColorTrackingMode,
  FabricColorVariant,
  InventoryAuditSession,
  InventoryFabric,
  NecktieSaleDetails,
  Order,
  PantsDesignDetails,
  PantsMeasurements,
  ShirtDesignDetails,
  ShirtMeasurements,
  ShopFeatures,
  SuitJacketMeasurements,
  SuitOrderDetails,
  SuitVestMeasurements,
  TailorShop,
  YalakModelOption,
} from '../types';
import { isShirtOrder } from '../data/shirtOptions';
import { isPantsOrder } from '../data/pantsOptions';
import { isSuitOrder, normalizeSuitOrderDetails } from '../data/suitOptions';
import { isNecktieOrder } from '../data/necktieOptions';
import { normalizeInventoryFabric, resolveFabricColorTrackingMode } from '../utils/fabricColors';
import {
  buildInitialStatusHistory,
  buildPublicOrderTrackingPayload,
  ensureOrderTrackingToken,
  isValidTrackingToken,
} from '../utils/trackingUtils';
import { withTimeout } from '../utils/offlineAuth';

export type { SyncState, CloudSyncInfo };

const ADMIN_EMAILS = new Set([
  'gssar982@gmail.com',
  'xxgssar123@gmail.com',
  'imamal.nawawi.mosque@gmail.com',
  'asem0177556@gmail.com',
]);

function sanitizeRemoteShopFeatures(raw: unknown): Partial<ShopFeatures> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const f = raw as Record<string, unknown>;
  const keys: Array<keyof ShopFeatures> = [
    'fabricCalculator',
    'tailorGuide',
    'thobeCustomizer',
    'whatsappAlerts',
    'dataExport',
    'staffManagement',
  ];
  const out: Partial<ShopFeatures> = {};
  let hasAny = false;
  for (const key of keys) {
    if (typeof f[key] === 'boolean') {
      out[key] = f[key] as boolean;
      hasAny = true;
    }
  }
  return hasAny ? out : undefined;
}

function sanitizeRemoteProductTypes(raw: unknown): Partial<Record<'thobe' | 'yalak' | 'shirt' | 'pants' | 'suit', boolean>> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const pt = raw as Record<string, unknown>;
  const keys = ['thobe', 'yalak', 'shirt', 'pants', 'suit'] as const;
  const out: Partial<Record<'thobe' | 'yalak' | 'shirt' | 'pants' | 'suit', boolean>> = {};
  let hasAny = false;
  let hasAnyEnabled = false;
  for (const key of keys) {
    if (typeof pt[key] === 'boolean') {
      out[key] = pt[key] as boolean;
      hasAny = true;
      if (pt[key] === true) hasAnyEnabled = true;
    }
  }
  if (!hasAny) return undefined;
  // Firestore rules require at least one product type to remain enabled
  if (!hasAnyEnabled) {
    out.thobe = true;
  }
  return out;
}

let globalSyncState: CloudSyncInfo = { ...DEFAULT_CLOUD_SYNC_INFO };

const listeners = new Set<(info: CloudSyncInfo) => void>();

export function getCloudSyncInfo(): CloudSyncInfo {
  return { ...globalSyncState };
}

export function subscribeCloudSyncInfo(listener: (info: CloudSyncInfo) => void): () => void {
  listeners.add(listener);
  listener({ ...globalSyncState });
  return () => {
    listeners.delete(listener);
  };
}

function notifyListeners() {
  listeners.forEach((listener) => listener({ ...globalSyncState }));
}

function sanitizeId(raw: string, fallback = 'item'): string {
  const cleaned = String(raw || fallback).replace(/[^a-zA-Z0-9_-]/g, '_');
  return (cleaned || fallback).slice(0, 120);
}

function trunc(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function nonNeg(val: unknown, fallback = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return n;
}

function finiteNum(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function parseTs(iso?: string): number {
  if (!iso) return 0;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : 0;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto === Object.prototype || proto === null) {
      const cleaned: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value)) {
        if (v !== undefined) {
          cleaned[k] = stripUndefinedDeep(v);
        }
      }
      return cleaned as T;
    }
  }
  return value;
}

const VOLATILE_SYNC_KEYS = new Set(['lastSyncedAt', 'createdAt', 'updatedAt']);

function normalizeForSignature(value: unknown, isRoot = false): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => normalizeForSignature(item, false));
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    return null;
  }
  const obj = value as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  const keys = Object.keys(obj).sort();
  for (const k of keys) {
    if (isRoot && VOLATILE_SYNC_KEYS.has(k)) continue;
    const v = obj[k];
    if (v === undefined) continue;
    sorted[k] = normalizeForSignature(v, false);
  }
  return sorted;
}

function computeBusinessSignature(payload: Record<string, unknown>): string {
  try {
    return JSON.stringify(normalizeForSignature(payload, true));
  } catch {
    return String(Date.now());
  }
}

const PULL_FRESHNESS_MS = 180_000;
const BATCH_CHUNK_SIZE = 400;

interface RawRecordSnapshot {
  rawJson: string;
  sig: string;
  ownerId: string;
  cloudWorkshopId: string;
  remoteCreatedAt?: string;
}

interface EntitySyncCache {
  knownIds: Set<string>;
  remoteCreatedAt: Map<string, string>;
  remoteUpdatedAt: Map<string, number>;
  syncedSignatures: Map<string, string>;
  rawSnapshots: Map<string, RawRecordSnapshot>;
}

interface WorkshopCloudCache {
  lastPullAt: number;
  workshopKnownRemote: boolean;
  workshopSig: string | null;
  settingsKnownRemote: boolean;
  settingsSig: string | null;
  settingsCreatedAt?: string;
  entities: Record<DeletableCloudEntity, EntitySyncCache>;
}

function createEmptyEntityCache(): EntitySyncCache {
  return {
    knownIds: new Set<string>(),
    remoteCreatedAt: new Map<string, string>(),
    remoteUpdatedAt: new Map<string, number>(),
    syncedSignatures: new Map<string, string>(),
    rawSnapshots: new Map<string, RawRecordSnapshot>(),
  };
}

const workshopSyncCaches = new Map<string, WorkshopCloudCache>();

function getOrCreateWorkshopCache(cloudWorkshopId: string): WorkshopCloudCache {
  let cache = workshopSyncCaches.get(cloudWorkshopId);
  if (!cache) {
    cache = {
      lastPullAt: 0,
      workshopKnownRemote: false,
      workshopSig: null,
      settingsKnownRemote: false,
      settingsSig: null,
      entities: {
        clients: createEmptyEntityCache(),
        orders: createEmptyEntityCache(),
        fabrics: createEmptyEntityCache(),
        expenses: createEmptyEntityCache(),
        movements: createEmptyEntityCache(),
        audits: createEmptyEntityCache(),
      },
    };
    workshopSyncCaches.set(cloudWorkshopId, cache);
  }
  return cache;
}

interface QueuedBatchWrite {
  ref: DocumentReference;
  data: Record<string, unknown>;
  path: string;
  onCommitted?: () => void;
}

async function commitBatchWrites(
  writes: QueuedBatchWrite[],
  onBeforeChunk?: (path: string) => void
): Promise<void> {
  if (writes.length === 0) return;
  for (let i = 0; i < writes.length; i += BATCH_CHUNK_SIZE) {
    const chunk = writes.slice(i, i + BATCH_CHUNK_SIZE);
    if (onBeforeChunk && chunk[0]) {
      onBeforeChunk(chunk[0].path);
    }
    const batch = writeBatch(db);
    for (const item of chunk) {
      batch.set(item.ref, item.data, { merge: true });
    }
    await withTimeout(batch.commit(), 15_000, 'firestore_batch_commit');
    for (const item of chunk) {
      item.onCommitted?.();
    }
    if (i + BATCH_CHUNK_SIZE < writes.length) {
      await yieldToMainThread();
    }
  }
}

const VALID_PLANS = new Set(['trial', 'basic', 'pro', 'enterprise', 'monthly', 'quarterly', 'yearly']);
const VALID_SUB_STATUS = new Set(['active', 'suspended', 'expired', 'trial']);
const VALID_CATEGORIES = new Set(['thobe', 'abaya', 'yalak', 'dress', 'suit', 'shirt_pants', 'custom']);
const VALID_ORDER_STATUS = new Set(['received', 'cutting', 'sewing', 'fitting', 'ready', 'delivered', 'cancelled']);
const VALID_FABRIC_UNITS = new Set(['meter', 'yard', 'roll', 'piece']);
const VALID_FABRIC_SEASONS = new Set(['summer', 'winter', 'all_season']);
const VALID_EXPENSE_CATEGORIES = new Set(['salaries', 'rent_utilities', 'fabrics_supplies', 'maintenance', 'marketing', 'other']);
const VALID_EXPENSE_METHODS = new Set(['cash', 'card', 'transfer']);
const VALID_MOVEMENT_TYPES = new Set(['in', 'out', 'adjustment', 'waste', 'return', 'order_consumption', 'initial']);
const VALID_AUDIT_STATUS = new Set(['draft', 'in_progress', 'completed']);
const VALID_AUDIT_SCOPE = new Set(['all', 'thobe_fabrics', 'low_stock']);

function isoDateOrOmit(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const s = val.trim().slice(0, 64);
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s : undefined;
}

function buildWorkshopPayload(
  shop: TailorShop | null,
  localWorkshopId: string,
  cloudWorkshopId: string,
  ownerId: string,
  isExistingRemote: boolean,
  isFirebaseAdmin = false
) {
  const nowIso = new Date().toISOString();

  const payload: Record<string, unknown> = {
    id: cloudWorkshopId,
    name: trunc(shop?.name, 100) || `مشغل ${localWorkshopId}`,
    type: 'thobe',
    ownerId,
    currency: trunc(getActiveCurrency(), 10) || 'YER',
    updatedAt: nowIso,
    lastSyncedAt: serverTimestamp(),
  };

  if (!isExistingRemote) {
    // Non-admin workshop creation initializes in trial state per Firestore rules
    payload.subscriptionPlan = 'trial';
    payload.subscriptionStatus = 'trial';
    payload.isTrial = true;
    payload.createdAt = isoDateOrOmit(shop?.subscriptionStartDate) || nowIso;
    payload.subscriptionStartDate = isoDateOrOmit(shop?.subscriptionStartDate) || nowIso.slice(0, 10);
    if (isFirebaseAdmin) {
      payload.subscriptionEndDate =
        isoDateOrOmit(shop?.subscriptionEndDate) ||
        new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    }
  }

  if (isFirebaseAdmin) {
    const cleanFeatures = sanitizeRemoteShopFeatures(shop?.featuresEnabled);
    if (cleanFeatures) {
      payload.featuresEnabled = cleanFeatures;
    }
    const cleanProductTypes = sanitizeRemoteProductTypes(shop?.availableProductTypes);
    if (cleanProductTypes) {
      payload.availableProductTypes = cleanProductTypes;
    }
  }

  if (shop?.tagline) payload.tagline = trunc(shop.tagline, 160);
  if (shop?.phone) payload.phone = trunc(shop.phone, 30);
  if (shop?.city) payload.city = trunc(shop.city, 60);
  if (shop?.address) payload.address = trunc(shop.address, 200);
  if (shop?.taxNumber) payload.vatNumber = trunc(shop.taxNumber, 30);
  if (shop?.commercialReg) payload.commercialRegister = trunc(shop.commercialReg, 30);

  return stripUndefinedDeep(payload);
}

function buildClientPayload(
  client: Client,
  cloudWorkshopId: string,
  ownerId: string,
  existingCreatedAt?: string
) {
  const nowIso = new Date().toISOString();
  const clientId = sanitizeId(client.id, `cli-${Date.now()}`);
  const isShirtCategory = client.category === 'shirt';
  const isPantsCategory = client.category === 'pants';
  const category = isShirtCategory || isPantsCategory
    ? 'shirt_pants'
    : client.category && VALID_CATEGORIES.has(client.category)
      ? client.category
      : 'thobe';

  const payload: Record<string, unknown> = {
    id: clientId,
    workshopId: cloudWorkshopId,
    ownerId,
    name: trunc(client.name, 100) || 'عميل',
    phone: trunc(client.phone, 30),
    category,
    createdAt: isoDateOrOmit(existingCreatedAt || client.createdAt) || nowIso,
    updatedAt: isoDateOrOmit(client.updatedAt) || nowIso,
    lastSyncedAt: serverTimestamp(),
  };

  if (client.notes) payload.notes = trunc(client.notes, 500);
  if (client.address) payload.address = trunc(client.address, 200);
  if (client.city) payload.city = trunc(client.city, 60);
  if (client.branchId) payload.branchId = trunc(client.branchId, 128);
  if (client.parentClientId) payload.parentClientId = trunc(client.parentClientId, 128);
  if (client.parentClientName) payload.parentClientName = trunc(client.parentClientName, 100);
  if (client.parentRelation) payload.parentRelation = trunc(client.parentRelation, 60);
  const packedMeasurements: Record<string, unknown> =
    client.measurements && typeof client.measurements === 'object'
      ? { ...stripUndefinedDeep(client.measurements) }
      : {};
  if (isShirtCategory) {
    packedMeasurements.__clientCategory = 'shirt';
  } else if (isPantsCategory) {
    packedMeasurements.__clientCategory = 'pants';
  }
  if (client.shirtMeasurements && typeof client.shirtMeasurements === 'object') {
    packedMeasurements.__shirtMeasurements = stripUndefinedDeep(client.shirtMeasurements);
  }
  if (client.pantsMeasurements && typeof client.pantsMeasurements === 'object') {
    packedMeasurements.__pantsMeasurements = stripUndefinedDeep(client.pantsMeasurements);
  }
  if (client.suitJacketMeasurements && typeof client.suitJacketMeasurements === 'object') {
    packedMeasurements.__suitJacketMeasurements = stripUndefinedDeep(client.suitJacketMeasurements);
  }
  if (client.suitVestMeasurements && typeof client.suitVestMeasurements === 'object') {
    packedMeasurements.__suitVestMeasurements = stripUndefinedDeep(client.suitVestMeasurements);
  }
  if (Object.keys(packedMeasurements).length > 0) {
    payload.measurements = packedMeasurements;
  }
  if (client.yalakMeasurements && typeof client.yalakMeasurements === 'object') {
    payload.yalakMeasurements = stripUndefinedDeep(client.yalakMeasurements);
  }
  if (client.totalOrdersCount !== undefined) payload.totalOrdersCount = nonNeg(client.totalOrdersCount);
  if (client.totalSpent !== undefined) payload.totalSpent = nonNeg(client.totalSpent);
  if (client.dueBalance !== undefined) payload.dueBalance = nonNeg(client.dueBalance);

  return { docId: clientId, payload: stripUndefinedDeep(payload) };
}

function buildOrderPayload(
  order: Order,
  cloudWorkshopId: string,
  ownerId: string,
  existingCreatedAt?: string
) {
  const nowIso = new Date().toISOString();
  const orderId = sanitizeId(order.id, `ord-${Date.now()}`);
  const status = order.status && VALID_ORDER_STATUS.has(order.status) ? order.status : 'received';
  const isYalak = order.type === 'yalak' || order.category === 'yalak';
  const isShirt = !isYalak && isShirtOrder(order);
  const isSuit = !isYalak && !isShirt && isSuitOrder(order);
  const isPants = !isYalak && !isShirt && !isSuit && isPantsOrder(order);
  const isNecktie = !isYalak && !isShirt && !isSuit && !isPants && isNecktieOrder(order);
  const wireType = isYalak ? 'yalak' : 'thobe';
  const wireCategory = isYalak
    ? 'yalak'
    : isShirt
      ? 'shirt'
      : isSuit
        ? 'suit'
        : isPants
          ? 'pants'
          : isNecktie
            ? 'necktie'
            : 'thobe';

  const syncedPaid = nonNeg(order.deposit ?? order.paidAmount);
  const payload: Record<string, unknown> = {
    id: orderId,
    workshopId: cloudWorkshopId,
    ownerId,
    orderNumber: trunc(order.orderNumber, 50) || orderId,
    clientId: sanitizeId(order.clientId || order.customerId || 'cli-unassigned'),
    clientName: trunc(order.clientName, 100) || 'عميل',
    clientPhone: trunc(order.clientPhone, 30),
    type: wireType,
    category: wireCategory,
    status,
    isUrgent: Boolean(order.isUrgent),
    totalPrice: nonNeg(order.totalPrice),
    deposit: syncedPaid,
    paidAmount: syncedPaid,
    remainingPrice: nonNeg(order.remainingPrice),
    remainingAmount: nonNeg(order.remainingPrice),
    createdAt: isoDateOrOmit(existingCreatedAt || order.createdAt) || nowIso,
    updatedAt: isoDateOrOmit(order.updatedAt) || nowIso,
    lastSyncedAt: serverTimestamp(),
  };

  if (order.garmentType) payload.garmentType = trunc(order.garmentType, 80);
  if (order.branchId) payload.branchId = trunc(order.branchId, 128);
  if (order.branchName) payload.branchName = trunc(order.branchName, 100);
  if (order.familyGroupId) payload.familyGroupId = trunc(order.familyGroupId, 128);
  if (order.familyGroupName) payload.familyGroupName = trunc(order.familyGroupName, 100);
  if (order.paymentMethod) payload.paymentMethod = trunc(order.paymentMethod, 40);
  if (order.thobeModel) payload.thobeModel = trunc(order.thobeModel, 80);
  if (order.thobeModelName) payload.thobeModelName = trunc(order.thobeModelName, 100);
  if (order.designSnapshot) payload.designSnapshot = trunc(order.designSnapshot, 500);
  if (order.fabricSource) payload.fabricSource = trunc(order.fabricSource, 40);
  if (order.fabricColor) payload.fabricColor = trunc(order.fabricColor, 80);
  if (order.inventoryFabricId) payload.inventoryFabricId = trunc(order.inventoryFabricId, 128);
  if (order.inventoryFabricName) payload.inventoryFabricName = trunc(order.inventoryFabricName, 120);
  if (order.inventoryFabricColorId) payload.inventoryFabricColorId = trunc(order.inventoryFabricColorId, 128);
  if (order.inventoryFabricColorName) payload.inventoryFabricColorName = trunc(order.inventoryFabricColorName, 80);
  if (order.inventoryFabricColorHex) payload.inventoryFabricColorHex = trunc(order.inventoryFabricColorHex, 20);
  if (order.inventoryUsedQuantity !== undefined) payload.inventoryUsedQuantity = nonNeg(order.inventoryUsedQuantity);
  if (typeof order.inventoryDeducted === 'boolean') payload.inventoryDeducted = order.inventoryDeducted;
  if (order.fabricDetails) payload.fabricDetails = trunc(order.fabricDetails, 300);
  if (order.fabricMeters !== undefined) payload.fabricMeters = nonNeg(order.fabricMeters);
  if (order.fabricLocation) payload.fabricLocation = trunc(order.fabricLocation, 100);
  if (order.assignedTailorId) payload.assignedTailorId = trunc(order.assignedTailorId, 128);
  if (order.assignedTailorName) payload.assignedTailorName = trunc(order.assignedTailorName, 100);
  if (typeof order.isFabricScrapped === 'boolean') payload.isFabricScrapped = order.isFabricScrapped;
  if (order.scrappedQuantity !== undefined) payload.scrappedQuantity = nonNeg(order.scrappedQuantity);
  if (order.fabricScrappedReason) payload.fabricScrappedReason = trunc(order.fabricScrappedReason, 300);
  const scrappedIso = isoDateOrOmit(order.fabricScrappedAt);
  if (scrappedIso) payload.fabricScrappedAt = scrappedIso;
  if (order.fabricScrappedBy) payload.fabricScrappedBy = trunc(order.fabricScrappedBy, 100);
  if (isShirt) {
    if (order.shirtMeasurements && typeof order.shirtMeasurements === 'object') {
      payload.measurements = {
        __productKind: 'shirt',
        ...stripUndefinedDeep(order.shirtMeasurements),
      };
    }
    if (order.shirtDetails && typeof order.shirtDetails === 'object') {
      payload.thobeDesign = {
        __productKind: 'shirt',
        ...stripUndefinedDeep(order.shirtDetails),
      };
    }
  } else if (isSuit) {
    if (order.suitDetails && typeof order.suitDetails === 'object') {
      payload.thobeDesign = {
        __productKind: 'suit',
        ...stripUndefinedDeep(normalizeSuitOrderDetails(order.suitDetails, status)),
      };
    }
  } else if (isPants) {
    if (order.pantsMeasurements && typeof order.pantsMeasurements === 'object') {
      payload.measurements = {
        __productKind: 'pants',
        ...stripUndefinedDeep(order.pantsMeasurements),
      };
    }
    if (order.pantsDetails && typeof order.pantsDetails === 'object') {
      payload.thobeDesign = {
        __productKind: 'pants',
        ...stripUndefinedDeep(order.pantsDetails),
      };
    }
  } else if (isNecktie) {
    if (order.necktieDetails && typeof order.necktieDetails === 'object') {
      payload.thobeDesign = {
        __productKind: 'necktie',
        ...stripUndefinedDeep(order.necktieDetails),
      };
    }
  } else {
    if (order.measurements && typeof order.measurements === 'object') {
      payload.measurements = stripUndefinedDeep(order.measurements);
    }
    if (order.thobeDesign && typeof order.thobeDesign === 'object') {
      payload.thobeDesign = stripUndefinedDeep(order.thobeDesign);
    }
  }
  if (order.yalakDetails && typeof order.yalakDetails === 'object') {
    payload.yalakDetails = stripUndefinedDeep(order.yalakDetails);
  }
  if (order.yalakMeasurements && typeof order.yalakMeasurements === 'object') {
    payload.yalakMeasurements = stripUndefinedDeep(order.yalakMeasurements);
  }
  if (order.orderCategory === 'regular' || order.orderCategory === 'graduation') {
    payload.orderCategory = order.orderCategory;
  }
  if (order.graduationDetails && typeof order.graduationDetails === 'object') {
    const rawGrad = order.graduationDetails;
    const sanitizedGrad: Record<string, unknown> = {
      ...stripUndefinedDeep(rawGrad),
    };
    if (Array.isArray(rawGrad.members)) {
      sanitizedGrad.members = stripUndefinedDeep(rawGrad.members.slice(0, 200));
    }
    payload.graduationDetails = stripUndefinedDeep(sanitizedGrad);
  }
  if (order.combinedGroupId) payload.combinedGroupId = trunc(order.combinedGroupId, 128);
  if (order.linkedOrderId) payload.linkedOrderId = trunc(order.linkedOrderId, 128);
  if (order.linkedOrderNumber) payload.linkedOrderNumber = trunc(order.linkedOrderNumber, 50);
  payload.trackingToken = ensureOrderTrackingToken(order);
  payload.statusHistory = stripUndefinedDeep(buildInitialStatusHistory(order).slice(-200));
  if (Array.isArray(order.payments)) {
    payload.payments = stripUndefinedDeep(order.payments.slice(-200));
  }
  const receivedIso = isoDateOrOmit(order.receivedDate);
  const fittingIso = isoDateOrOmit(order.fittingDate);
  const deliveryIso = isoDateOrOmit(order.deliveryDate);
  if (receivedIso) payload.receivedDate = receivedIso;
  if (fittingIso) payload.fittingDate = fittingIso;
  if (deliveryIso) payload.deliveryDate = deliveryIso;
  if (order.notes) payload.notes = trunc(order.notes, 500);

  return { docId: orderId, payload: stripUndefinedDeep(payload) };
}

function buildPublicTrackingDocPayload(
  order: Order,
  cloudWorkshopId: string,
  ownerId: string,
  shop?: TailorShop | null
) {
  const pub = buildPublicOrderTrackingPayload(order, shop);
  const token = pub.trackingToken;
  const wireType = pub.type === 'yalak' ? 'yalak' : 'thobe';
  const payload: Record<string, unknown> = {
    trackingToken: token,
    workshopId: cloudWorkshopId,
    ownerId,
    orderId: sanitizeId(pub.orderId, `ord-${Date.now()}`),
    orderNumber: trunc(pub.orderNumber, 50) || sanitizeId(pub.orderId),
    type: wireType,
    garmentType: trunc(pub.garmentType, 80),
    fabricDetails: trunc(pub.fabricDetails, 200),
    status: VALID_ORDER_STATUS.has(pub.status) ? pub.status : 'received',
    isUrgent: Boolean(pub.isUrgent),
    statusHistory: stripUndefinedDeep(pub.statusHistory.slice(-30)),
    shopName: trunc(pub.shopName, 100) || 'دار الخياطة الراقية',
    updatedAt: trunc(pub.updatedAt, 64) || new Date().toISOString(),
    lastSyncedAt: serverTimestamp(),
  };

  if (pub.fabricColor) payload.fabricColor = trunc(pub.fabricColor, 60);
  const recIso = isoDateOrOmit(pub.receivedDate);
  const fitIso = isoDateOrOmit(pub.fittingDate);
  const delIso = isoDateOrOmit(pub.deliveryDate);
  if (recIso) payload.receivedDate = recIso;
  if (fitIso) payload.fittingDate = fitIso;
  if (delIso) payload.deliveryDate = delIso;
  if (pub.type === 'shirt' && pub.shirtDetails && typeof pub.shirtDetails === 'object') {
    payload.thobeDesign = {
      __productKind: 'shirt',
      ...stripUndefinedDeep(pub.shirtDetails),
    };
  } else if (pub.type === 'suit' && pub.suitDetails && typeof pub.suitDetails === 'object') {
    payload.thobeDesign = {
      __productKind: 'suit',
      ...stripUndefinedDeep(pub.suitDetails),
    };
  } else if (pub.type === 'pants' && pub.pantsDetails && typeof pub.pantsDetails === 'object') {
    payload.thobeDesign = {
      __productKind: 'pants',
      ...stripUndefinedDeep(pub.pantsDetails),
    };
  } else if (isNecktieOrder(order)) {
    payload.thobeDesign = {
      __productKind: 'necktie',
      ...(order.necktieDetails && typeof order.necktieDetails === 'object'
        ? stripUndefinedDeep(order.necktieDetails)
        : {}),
    };
  } else if (pub.thobeDesign && typeof pub.thobeDesign === 'object') {
    payload.thobeDesign = stripUndefinedDeep(pub.thobeDesign);
  }
  if (pub.yalakDetails && typeof pub.yalakDetails === 'object') {
    payload.yalakDetails = stripUndefinedDeep(pub.yalakDetails);
  }
  if (pub.shopCity) payload.shopCity = trunc(pub.shopCity, 60);
  if (pub.shopTagline) payload.shopTagline = trunc(pub.shopTagline, 160);
  if (pub.shopPhone) payload.shopPhone = trunc(pub.shopPhone, 30);
  if (pub.shopWhatsapp) payload.shopWhatsapp = trunc(pub.shopWhatsapp, 30);

  return { token, payload: stripUndefinedDeep(payload) };
}

function buildFabricPayload(
  fabric: InventoryFabric,
  cloudWorkshopId: string,
  ownerId: string,
  existingCreatedAt?: string
) {
  const nowIso = new Date().toISOString();
  const fabricId = sanitizeId(fabric.id, `fab-${Date.now()}`);
  const normalizedFabric = normalizeInventoryFabric(fabric);
  const unit = normalizedFabric.unit && VALID_FABRIC_UNITS.has(normalizedFabric.unit) ? normalizedFabric.unit : 'meter';
  const mode = resolveFabricColorTrackingMode(normalizedFabric);

  const payload: Record<string, unknown> = {
    id: fabricId,
    workshopId: cloudWorkshopId,
    ownerId,
    name: trunc(normalizedFabric.name, 100) || 'قماش',
    quantity: nonNeg(normalizedFabric.quantity),
    unit,
    minAlertThreshold: nonNeg(normalizedFabric.minAlertThreshold),
    colorTrackingMode: mode,
    createdAt: isoDateOrOmit(existingCreatedAt || normalizedFabric.createdAt) || nowIso,
    updatedAt: isoDateOrOmit(normalizedFabric.updatedAt) || nowIso,
    lastSyncedAt: serverTimestamp(),
  };

  if (normalizedFabric.category) payload.category = trunc(normalizedFabric.category, 80);
  if (normalizedFabric.skuCode) payload.skuCode = trunc(normalizedFabric.skuCode, 40);
  if (normalizedFabric.supplierName) payload.supplierName = trunc(normalizedFabric.supplierName, 100);
  if (normalizedFabric.originCountry) payload.originCountry = trunc(normalizedFabric.originCountry, 60);
  if (normalizedFabric.composition) payload.composition = trunc(normalizedFabric.composition, 100);
  if (normalizedFabric.season && VALID_FABRIC_SEASONS.has(normalizedFabric.season)) {
    payload.season = normalizedFabric.season;
  }
  if (normalizedFabric.fabricWidthCm !== undefined) {
    payload.fabricWidthCm = Math.min(500, nonNeg(normalizedFabric.fabricWidthCm));
  }
  if (normalizedFabric.color) payload.color = trunc(normalizedFabric.color, 60);
  if (normalizedFabric.colorHex) payload.colorHex = trunc(normalizedFabric.colorHex, 20);
  if (Array.isArray(normalizedFabric.colors) && normalizedFabric.colors.length > 0 && mode !== 'none') {
    payload.colors = normalizedFabric.colors.slice(0, 100).map((c, idx) => {
      const entry: Record<string, unknown> = {
        id: sanitizeId(c.id || `fcol-${fabricId}-${idx + 1}`, `fcol-${idx + 1}`),
        name: trunc(c.name, 80) || `لون ${idx + 1}`,
        colorHex: trunc(c.colorHex, 20) || '#FFFFFF',
        isHidden: Boolean(c.isHidden),
      };
      if (mode === 'per_color') {
        entry.quantity = nonNeg(c.quantity ?? 0);
      }
      const cCreated = trunc(c.createdAt, 64);
      const cUpdated = trunc(c.updatedAt, 64);
      if (cCreated) entry.createdAt = cCreated;
      if (cUpdated) entry.updatedAt = cUpdated;
      return entry;
    });
  } else {
    payload.colors = [];
  }
  if (normalizedFabric.purchasePrice !== undefined) payload.purchasePrice = nonNeg(normalizedFabric.purchasePrice);
  if (normalizedFabric.sellingPrice !== undefined) payload.sellingPrice = nonNeg(normalizedFabric.sellingPrice);
  if (normalizedFabric.location) payload.location = trunc(normalizedFabric.location, 100);
  if (normalizedFabric.imageUrl) payload.imageUrl = trunc(normalizedFabric.imageUrl, 55000);
  if (normalizedFabric.notes) payload.notes = trunc(normalizedFabric.notes, 500);
  const lastInvIso = isoDateOrOmit(normalizedFabric.lastInventoryDate);
  if (lastInvIso) payload.lastInventoryDate = lastInvIso;

  return { docId: fabricId, payload: stripUndefinedDeep(payload) };
}

function buildExpensePayload(
  expense: WorkshopExpense,
  cloudWorkshopId: string,
  ownerId: string,
  existingCreatedAt?: string
) {
  const nowIso = new Date().toISOString();
  const expenseId = sanitizeId(expense.id, `exp-${Date.now()}`);
  const category = VALID_EXPENSE_CATEGORIES.has(expense.category) ? expense.category : 'other';
  const paymentMethod = VALID_EXPENSE_METHODS.has(expense.paymentMethod) ? expense.paymentMethod : 'cash';

  const payload: Record<string, unknown> = {
    id: expenseId,
    workshopId: cloudWorkshopId,
    ownerId,
    title: trunc(expense.title, 160) || 'مصروف تشغيلي',
    category,
    amount: nonNeg(expense.amount),
    date: trunc(expense.date, 32) || nowIso.slice(0, 10),
    paymentMethod,
    recordedBy: trunc(expense.recordedBy, 100) || 'إدارة المشغل',
    createdAt: isoDateOrOmit(existingCreatedAt || expense.createdAt) || nowIso,
    updatedAt: isoDateOrOmit(expense.updatedAt || expense.createdAt) || nowIso,
    lastSyncedAt: serverTimestamp(),
  };

  if (expense.referenceNumber) payload.referenceNumber = trunc(expense.referenceNumber, 80);
  if (expense.note) payload.note = trunc(expense.note, 500);

  return { docId: expenseId, payload: stripUndefinedDeep(payload) };
}

function buildMovementPayload(
  movement: ThobeStockMovement,
  cloudWorkshopId: string,
  ownerId: string,
  existingCreatedAt?: string
) {
  const nowIso = new Date().toISOString();
  const movementId = sanitizeId(movement.id, `mov-${Date.now()}`);
  const movType = VALID_MOVEMENT_TYPES.has(movement.type) ? movement.type : 'adjustment';

  const payload: Record<string, unknown> = {
    id: movementId,
    workshopId: cloudWorkshopId,
    ownerId,
    fabricId: sanitizeId(movement.fabricId, 'fab-unknown'),
    fabricName: trunc(movement.fabricName, 120) || 'قماش',
    type: movType,
    quantity: nonNeg(movement.quantity),
    quantityBefore: nonNeg(movement.quantityBefore),
    quantityAfter: nonNeg(movement.quantityAfter),
    unit: trunc(String(movement.unit || 'meter'), 30) || 'meter',
    date: trunc(movement.date, 64) || nowIso.slice(0, 10),
    reason: trunc(movement.reason, 300) || 'حركة مخزون',
    performedBy: trunc(movement.performedBy, 100) || 'المشغل',
    createdAt: isoDateOrOmit(existingCreatedAt) || nowIso,
    updatedAt: nowIso,
    lastSyncedAt: serverTimestamp(),
  };

  if (movement.fabricColorId) payload.fabricColorId = trunc(movement.fabricColorId, 128);
  if (movement.fabricColorName) payload.fabricColorName = trunc(movement.fabricColorName, 80);
  if (movement.notes) payload.notes = trunc(movement.notes, 500);
  if (movement.orderId) payload.orderId = trunc(movement.orderId, 128);
  if (movement.orderNumber) payload.orderNumber = trunc(movement.orderNumber, 50);

  return { docId: movementId, payload: stripUndefinedDeep(payload) };
}

function buildAuditPayload(
  session: InventoryAuditSession,
  cloudWorkshopId: string,
  ownerId: string,
  existingCreatedAt?: string
) {
  const nowIso = new Date().toISOString();
  const auditId = sanitizeId(session.id, `audit-${Date.now()}`);
  const status = VALID_AUDIT_STATUS.has(session.status) ? session.status : 'completed';
  const scope = VALID_AUDIT_SCOPE.has(session.scope) ? session.scope : 'all';

  const payload: Record<string, unknown> = {
    id: auditId,
    workshopId: cloudWorkshopId,
    ownerId,
    sessionNumber: trunc(session.sessionNumber, 50) || auditId,
    date: trunc(session.date, 32) || nowIso.slice(0, 10),
    time: trunc(session.time, 32) || '12:00',
    auditorName: trunc(session.auditorName, 100) || 'المشغل',
    status,
    scope,
    totalItemsCount: nonNeg(session.totalItemsCount),
    matchedCount: nonNeg(session.matchedCount),
    shortageCount: nonNeg(session.shortageCount),
    surplusCount: nonNeg(session.surplusCount),
    totalShortageQty: nonNeg(session.totalShortageQty),
    totalSurplusQty: nonNeg(session.totalSurplusQty),
    totalShortageValue: nonNeg(session.totalShortageValue),
    totalSurplusValue: nonNeg(session.totalSurplusValue),
    netFinancialVariance: finiteNum(session.netFinancialVariance),
    items: Array.isArray(session.items) ? stripUndefinedDeep(session.items.slice(0, 300)) : [],
    createdAt: isoDateOrOmit(existingCreatedAt) || nowIso,
    updatedAt: nowIso,
    lastSyncedAt: serverTimestamp(),
  };

  if (session.notes) payload.notes = trunc(session.notes, 500);
  const completedIso = isoDateOrOmit(session.completedAt);
  if (completedIso) payload.completedAt = completedIso;
  if (session.approvedBy) payload.approvedBy = trunc(session.approvedBy, 100);

  return { docId: auditId, payload: stripUndefinedDeep(payload) };
}

async function flushPendingDeletions(
  workshopId: string,
  cloudWorkshopId: string,
  entity: DeletableCloudEntity,
  cache?: WorkshopCloudCache
): Promise<Set<string>> {
  const pendingIds = getCloudDeletions(workshopId, entity);
  const deletedSet = new Set<string>(pendingIds.map((id) => sanitizeId(id)));
  if (pendingIds.length === 0) return deletedSet;

  const results = await Promise.allSettled(
    pendingIds.map(async (rawId) => {
      const docId = sanitizeId(rawId);
      await deleteDoc(doc(db, 'workshops', cloudWorkshopId, entity, docId));
      return { rawId, docId };
    })
  );

  const cleared: string[] = [];
  for (const res of results) {
    if (res.status === 'fulfilled') {
      cleared.push(res.value.rawId);
      if (cache) {
        const entityCache = cache.entities[entity];
        entityCache.knownIds.delete(res.value.docId);
        entityCache.syncedSignatures.delete(res.value.docId);
        entityCache.remoteUpdatedAt.delete(res.value.docId);
        entityCache.remoteCreatedAt.delete(res.value.docId);
      }
    }
  }
  if (cleared.length > 0) {
    clearCloudDeletions(workshopId, entity, cleared);
  }
  return deletedSet;
}

export interface SyncWorkshopOptions {
  forcePull?: boolean;
  dirtyEntities?: LocalMutationEntity[];
}

let inFlightSyncPromise: Promise<boolean> | null = null;
let queuedFollowUpWorkshopId: string | null = null;
let queuedForcePull = false;
const queuedDirtyEntities = new Set<LocalMutationEntity>();
let hasTestedFirestoreConn = false;

/**
 * Serialized bidirectional synchronization for a workshop:
 * LocalStorage <---> Firestore Cloud Database (authenticated users only).
 * Uses parallel reads, content-signature diffing, chunked writeBatch commits,
 * and incremental dirty-entity syncing to eliminate redundant network writes.
 */
export async function syncWorkshopToCloud(
  workshopId: string,
  options?: SyncWorkshopOptions
): Promise<boolean> {
  if (!workshopId || typeof window === 'undefined') return false;

  if (inFlightSyncPromise) {
    queuedFollowUpWorkshopId = workshopId;
    if (!options?.dirtyEntities || options.forcePull) {
      queuedForcePull = true;
    } else {
      for (const entity of options.dirtyEntities) {
        queuedDirtyEntities.add(entity);
      }
    }
    return inFlightSyncPromise;
  }

  const runLoop = async (): Promise<boolean> => {
    let targetId: string | null = workshopId;
    let nextOptions: SyncWorkshopOptions | undefined = options;
    let lastResult = false;
    while (targetId) {
      const currentId = targetId;
      const currentOpts = nextOptions;
      queuedFollowUpWorkshopId = null;
      queuedForcePull = false;
      queuedDirtyEntities.clear();

      lastResult = await executeSingleSyncPass(currentId, currentOpts);

      if (queuedFollowUpWorkshopId) {
        targetId = queuedFollowUpWorkshopId;
        const nextDirty =
          queuedDirtyEntities.size > 0 ? Array.from(queuedDirtyEntities) : undefined;
        nextOptions = {
          forcePull: queuedForcePull || !nextDirty,
          dirtyEntities: nextDirty,
        };
      } else {
        targetId = null;
      }
    }
    return lastResult;
  };

  inFlightSyncPromise = runLoop().finally(() => {
    inFlightSyncPromise = null;
  });

  return inFlightSyncPromise;
}

async function executeSingleSyncPass(
  workshopId: string,
  options?: SyncWorkshopOptions
): Promise<boolean> {
  if (!workshopId || typeof window === 'undefined') return false;

  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    globalSyncState = {
      ...globalSyncState,
      state: 'unauthenticated',
      userEmail: currentUser?.email || null,
      error: null,
    };
    notifyListeners();
    return false;
  }

  if (!navigator.onLine) {
    await ensureFirestoreNetworkState(false);
    globalSyncState = {
      ...globalSyncState,
      state: 'offline',
      userEmail: currentUser.email || null,
      error: 'الجهاز غير متصل بالإنترنت حالياً (البيانات محفوظة محلياً)',
    };
    notifyListeners();
    return false;
  }

  await ensureFirestoreNetworkState(true);

  const cloudWorkshopId = sanitizeId(`${currentUser.uid}_${workshopId}`, 'workshop');
  const ownerId = currentUser.uid;
  const cache = getOrCreateWorkshopCache(cloudWorkshopId);
  const nowMs = Date.now();
  const hasDirtyList = Boolean(options?.dirtyEntities && options.dirtyEntities.length > 0);
  const dirtySet = new Set<LocalMutationEntity>(options?.dirtyEntities || []);
  const needsFullPull =
    Boolean(options?.forcePull) ||
    !hasDirtyList ||
    cache.lastPullAt === 0 ||
    nowMs - cache.lastPullAt > PULL_FRESHNESS_MS;

  globalSyncState = {
    ...globalSyncState,
    state: 'syncing',
    userEmail: currentUser.email || null,
    error: null,
  };
  notifyListeners();

  let currentOp: OperationType = OperationType.WRITE;
  let currentPath = `workshops/${cloudWorkshopId}`;

  try {
    const workshopDocRef = doc(db, 'workshops', cloudWorkshopId);
    const settingsDocRef = doc(db, 'workshops', cloudWorkshopId, 'settings', 'preferences');

    const localProfile = getShopProfile();
    const activeShop = localProfile && (!localProfile.id || localProfile.id === workshopId) ? localProfile : null;
    const isFirebaseAdmin = Boolean(
      currentUser.emailVerified && currentUser.email && ADMIN_EMAILS.has(currentUser.email.toLowerCase())
    );

    let workshopWrite: QueuedBatchWrite | null = null;
    const pendingWrites: QueuedBatchWrite[] = [];
    const pendingPublicTrackingWrites: QueuedBatchWrite[] = [];

    let orderCount = globalSyncState.syncedOrdersCount;
    let clientCount = globalSyncState.syncedClientsCount;
    let fabricCount = globalSyncState.syncedFabricsCount;

    if (!needsFullPull) {
      // =========================================================================
      // FAST INCREMENTAL DELTA SYNC (0 full-collection reads, batch writes only)
      // =========================================================================
      currentOp = OperationType.DELETE;
      const deletableDirty: DeletableCloudEntity[] = [];
      if (dirtySet.has('clients')) deletableDirty.push('clients');
      if (dirtySet.has('orders')) deletableDirty.push('orders');
      if (dirtySet.has('fabrics')) deletableDirty.push('fabrics');
      if (dirtySet.has('expenses')) deletableDirty.push('expenses');
      if (dirtySet.has('movements')) deletableDirty.push('movements');
      if (dirtySet.has('audits')) deletableDirty.push('audits');

      const deletedMaps = new Map<DeletableCloudEntity, Set<string>>();
      if (deletableDirty.length > 0) {
        const flushed = await Promise.all(
          deletableDirty.map(async (entity) => [
            entity,
            await flushPendingDeletions(workshopId, cloudWorkshopId, entity, cache),
          ] as const)
        );
        for (const [ent, delSet] of flushed) {
          deletedMaps.set(ent, delSet);
        }
      }

      currentOp = OperationType.WRITE;

      if (dirtySet.has('shop')) {
        const workshopPayload = buildWorkshopPayload(
          activeShop,
          workshopId,
          cloudWorkshopId,
          ownerId,
          cache.workshopKnownRemote,
          isFirebaseAdmin
        );
        const wSig = computeBusinessSignature(workshopPayload);
        if (!cache.workshopKnownRemote || cache.workshopSig !== wSig) {
          workshopWrite = {
            ref: workshopDocRef,
            data: workshopPayload,
            path: `workshops/${cloudWorkshopId}`,
            onCommitted: () => {
              cache.workshopKnownRemote = true;
              cache.workshopSig = wSig;
            },
          };
        }
      }

      if (dirtySet.has('clients')) {
        const deletedClients = deletedMaps.get('clients') || new Set<string>();
        const entityCache = cache.entities.clients;
        const workshopClients = getStoredClients().filter(
          (c) => (c.workshopId || 'shop-main') === workshopId
        );
        clientCount = 0;
        let clientIter = 0;
        for (const client of workshopClients) {
          if (++clientIter % 45 === 0) await yieldToMainThread();
          if (!client.id) continue;
          const cId = sanitizeId(client.id);
          if (deletedClients.has(cId)) continue;
          clientCount++;

          const isKnownRemote = entityCache.knownIds.has(cId);
          const remoteTs = entityCache.remoteUpdatedAt.get(cId) ?? 0;
          const localTs = parseTs(client.updatedAt);
          const remoteCreatedAt = entityCache.remoteCreatedAt.get(cId);
          const rawJson = JSON.stringify(client);
          const cachedSnap = entityCache.rawSnapshots.get(cId);
          const cachedSig = entityCache.syncedSignatures.get(cId);

          if (
            isKnownRemote &&
            localTs <= remoteTs &&
            cachedSnap &&
            cachedSnap.rawJson === rawJson &&
            cachedSnap.cloudWorkshopId === cloudWorkshopId &&
            cachedSnap.ownerId === ownerId &&
            cachedSnap.remoteCreatedAt === remoteCreatedAt &&
            cachedSig === cachedSnap.sig
          ) {
            continue;
          }

          const { docId, payload } = buildClientPayload(
            client,
            cloudWorkshopId,
            ownerId,
            remoteCreatedAt
          );
          const sig = computeBusinessSignature(payload);
          entityCache.rawSnapshots.set(cId, {
            rawJson,
            sig,
            ownerId,
            cloudWorkshopId,
            remoteCreatedAt,
          });

          if (!isKnownRemote || localTs > remoteTs || cachedSig !== sig) {
            const path = `workshops/${cloudWorkshopId}/clients/${cId}`;
            pendingWrites.push({
              ref: doc(db, 'workshops', cloudWorkshopId, 'clients', docId),
              data: payload,
              path,
              onCommitted: () => {
                entityCache.knownIds.add(cId);
                entityCache.syncedSignatures.set(cId, sig);
                entityCache.remoteUpdatedAt.set(cId, localTs);
              },
            });
          }
        }
      }

      if (dirtySet.has('orders')) {
        const deletedOrders = deletedMaps.get('orders') || new Set<string>();
        const entityCache = cache.entities.orders;
        const workshopOrders = getStoredOrders().filter(
          (o) => (o.workshopId || 'shop-main') === workshopId
        );
        orderCount = 0;
        let orderIter = 0;
        for (const order of workshopOrders) {
          if (++orderIter % 40 === 0) await yieldToMainThread();
          if (!order.id) continue;
          const oId = sanitizeId(order.id);
          if (deletedOrders.has(oId)) continue;
          orderCount++;

          const isKnownRemote = entityCache.knownIds.has(oId);
          const remoteTs = entityCache.remoteUpdatedAt.get(oId) ?? 0;
          const localTs = parseTs(order.updatedAt);
          const remoteCreatedAt = entityCache.remoteCreatedAt.get(oId);
          const rawJson = JSON.stringify(order);
          const cachedSnap = entityCache.rawSnapshots.get(oId);
          const cachedSig = entityCache.syncedSignatures.get(oId);

          if (
            isKnownRemote &&
            localTs <= remoteTs &&
            cachedSnap &&
            cachedSnap.rawJson === rawJson &&
            cachedSnap.cloudWorkshopId === cloudWorkshopId &&
            cachedSnap.ownerId === ownerId &&
            cachedSnap.remoteCreatedAt === remoteCreatedAt &&
            cachedSig === cachedSnap.sig
          ) {
            continue;
          }

          const { docId, payload } = buildOrderPayload(
            order,
            cloudWorkshopId,
            ownerId,
            remoteCreatedAt
          );
          const sig = computeBusinessSignature(payload);
          entityCache.rawSnapshots.set(oId, {
            rawJson,
            sig,
            ownerId,
            cloudWorkshopId,
            remoteCreatedAt,
          });

          if (!isKnownRemote || localTs > remoteTs || cachedSig !== sig) {
            const path = `workshops/${cloudWorkshopId}/orders/${oId}`;
            pendingWrites.push({
              ref: doc(db, 'workshops', cloudWorkshopId, 'orders', docId),
              data: payload,
              path,
              onCommitted: () => {
                entityCache.knownIds.add(oId);
                entityCache.syncedSignatures.set(oId, sig);
                entityCache.remoteUpdatedAt.set(oId, localTs);
              },
            });

            const { token, payload: publicPayload } = buildPublicTrackingDocPayload(
              order,
              cloudWorkshopId,
              ownerId,
              activeShop
            );
            pendingPublicTrackingWrites.push({
              ref: doc(db, 'publicTracking', token),
              data: publicPayload,
              path: `publicTracking/${token}`,
            });
          }
        }
      }

      if (dirtySet.has('fabrics')) {
        const deletedFabrics = deletedMaps.get('fabrics') || new Set<string>();
        const entityCache = cache.entities.fabrics;
        const workshopFabrics = getStoredFabrics().filter(
          (f) => (f.workshopId || 'shop-main') === workshopId
        );
        fabricCount = 0;
        let fabricIter = 0;
        for (const fabric of workshopFabrics) {
          if (++fabricIter % 40 === 0) await yieldToMainThread();
          if (!fabric.id) continue;
          const fId = sanitizeId(fabric.id);
          if (deletedFabrics.has(fId)) continue;
          fabricCount++;

          const isKnownRemote = entityCache.knownIds.has(fId);
          const remoteTs = entityCache.remoteUpdatedAt.get(fId) ?? 0;
          const localTs = parseTs(fabric.updatedAt);
          const remoteCreatedAt = entityCache.remoteCreatedAt.get(fId);
          const rawJson = JSON.stringify(fabric);
          const cachedSnap = entityCache.rawSnapshots.get(fId);
          const cachedSig = entityCache.syncedSignatures.get(fId);

          if (
            isKnownRemote &&
            localTs <= remoteTs &&
            cachedSnap &&
            cachedSnap.rawJson === rawJson &&
            cachedSnap.cloudWorkshopId === cloudWorkshopId &&
            cachedSnap.ownerId === ownerId &&
            cachedSnap.remoteCreatedAt === remoteCreatedAt &&
            cachedSig === cachedSnap.sig
          ) {
            continue;
          }

          const { docId, payload } = buildFabricPayload(
            fabric,
            cloudWorkshopId,
            ownerId,
            remoteCreatedAt
          );
          const sig = computeBusinessSignature(payload);
          entityCache.rawSnapshots.set(fId, {
            rawJson,
            sig,
            ownerId,
            cloudWorkshopId,
            remoteCreatedAt,
          });

          if (!isKnownRemote || localTs > remoteTs || cachedSig !== sig) {
            const path = `workshops/${cloudWorkshopId}/fabrics/${fId}`;
            pendingWrites.push({
              ref: doc(db, 'workshops', cloudWorkshopId, 'fabrics', docId),
              data: payload,
              path,
              onCommitted: () => {
                entityCache.knownIds.add(fId);
                entityCache.syncedSignatures.set(fId, sig);
                entityCache.remoteUpdatedAt.set(fId, localTs);
              },
            });
          }
        }
      }

      if (dirtySet.has('expenses')) {
        const deletedExpenses = deletedMaps.get('expenses') || new Set<string>();
        const entityCache = cache.entities.expenses;
        const localExpenses = getWorkshopExpenses(workshopId);
        let expIter = 0;
        for (const exp of localExpenses) {
          if (++expIter % 50 === 0) await yieldToMainThread();
          if (!exp.id) continue;
          const eId = sanitizeId(exp.id);
          if (deletedExpenses.has(eId)) continue;

          const isKnownRemote = entityCache.knownIds.has(eId);
          const remoteTs = entityCache.remoteUpdatedAt.get(eId) ?? 0;
          const localTs = parseTs(exp.updatedAt || exp.createdAt);
          const remoteCreatedAt = entityCache.remoteCreatedAt.get(eId);
          const rawJson = JSON.stringify(exp);
          const cachedSnap = entityCache.rawSnapshots.get(eId);
          const cachedSig = entityCache.syncedSignatures.get(eId);

          if (
            isKnownRemote &&
            localTs <= remoteTs &&
            cachedSnap &&
            cachedSnap.rawJson === rawJson &&
            cachedSnap.cloudWorkshopId === cloudWorkshopId &&
            cachedSnap.ownerId === ownerId &&
            cachedSnap.remoteCreatedAt === remoteCreatedAt &&
            cachedSig === cachedSnap.sig
          ) {
            continue;
          }

          const { docId, payload } = buildExpensePayload(
            exp,
            cloudWorkshopId,
            ownerId,
            remoteCreatedAt
          );
          const sig = computeBusinessSignature(payload);
          entityCache.rawSnapshots.set(eId, {
            rawJson,
            sig,
            ownerId,
            cloudWorkshopId,
            remoteCreatedAt,
          });

          if (!isKnownRemote || localTs > remoteTs || cachedSig !== sig) {
            const path = `workshops/${cloudWorkshopId}/expenses/${eId}`;
            pendingWrites.push({
              ref: doc(db, 'workshops', cloudWorkshopId, 'expenses', docId),
              data: payload,
              path,
              onCommitted: () => {
                entityCache.knownIds.add(eId);
                entityCache.syncedSignatures.set(eId, sig);
                entityCache.remoteUpdatedAt.set(eId, localTs);
              },
            });
          }
        }
      }

      if (dirtySet.has('movements')) {
        const deletedMovements = deletedMaps.get('movements') || new Set<string>();
        const entityCache = cache.entities.movements;
        const localMovements = getWorkshopThobeMovements(workshopId);
        for (const mov of localMovements) {
          if (!mov.id) continue;
          const mId = sanitizeId(mov.id);
          if (deletedMovements.has(mId)) continue;

          if (!entityCache.knownIds.has(mId)) {
            const { docId, payload } = buildMovementPayload(mov, cloudWorkshopId, ownerId);
            const sig = computeBusinessSignature(payload);
            const path = `workshops/${cloudWorkshopId}/movements/${mId}`;
            pendingWrites.push({
              ref: doc(db, 'workshops', cloudWorkshopId, 'movements', docId),
              data: payload,
              path,
              onCommitted: () => {
                entityCache.knownIds.add(mId);
                entityCache.syncedSignatures.set(mId, sig);
              },
            });
          }
        }
      }

      if (dirtySet.has('audits')) {
        const deletedAudits = deletedMaps.get('audits') || new Set<string>();
        const entityCache = cache.entities.audits;
        const localAudits = getWorkshopAuditSessions(workshopId);
        for (const audit of localAudits) {
          if (!audit.id) continue;
          const aId = sanitizeId(audit.id);
          if (deletedAudits.has(aId)) continue;

          const { docId, payload } = buildAuditPayload(
            audit,
            cloudWorkshopId,
            ownerId,
            entityCache.remoteCreatedAt.get(aId)
          );
          const sig = computeBusinessSignature(payload);
          const cachedSig = entityCache.syncedSignatures.get(aId);

          if (!entityCache.knownIds.has(aId) || cachedSig !== sig) {
            const path = `workshops/${cloudWorkshopId}/audits/${aId}`;
            pendingWrites.push({
              ref: doc(db, 'workshops', cloudWorkshopId, 'audits', docId),
              data: payload,
              path,
              onCommitted: () => {
                entityCache.knownIds.add(aId);
                entityCache.syncedSignatures.set(aId, sig);
              },
            });
          }
        }
      }

      if (dirtySet.has('settings')) {
        const localPrefs = getWorkshopPreferences();
        const localCurrency = getActiveCurrency();
        const localYalakModels = getCustomYalakModels(workshopId);
        const nowIso = new Date().toISOString();
        const settingsPayload = stripUndefinedDeep({
          id: 'preferences',
          workshopId: cloudWorkshopId,
          ownerId,
          preferences: localPrefs,
          currency: localCurrency,
          customYalakModels: localYalakModels.slice(0, 50),
          ...(cache.settingsKnownRemote
            ? (cache.settingsCreatedAt ? { createdAt: cache.settingsCreatedAt } : {})
            : { createdAt: nowIso }),
          updatedAt: nowIso,
          lastSyncedAt: serverTimestamp(),
        });
        const sSig = computeBusinessSignature(settingsPayload);
        if (!cache.settingsKnownRemote || cache.settingsSig !== sSig) {
          pendingWrites.push({
            ref: settingsDocRef,
            data: settingsPayload,
            path: `workshops/${cloudWorkshopId}/settings/preferences`,
            onCommitted: () => {
              cache.settingsKnownRemote = true;
              cache.settingsSig = sSig;
              if (!cache.settingsCreatedAt) {
                cache.settingsCreatedAt = nowIso;
              }
            },
          });
        }
      }

      if (workshopWrite) {
        await commitBatchWrites([workshopWrite], (p) => {
          currentPath = p;
        });
      }

      await commitBatchWrites(pendingWrites, (p) => {
        currentPath = p;
      });

      if (pendingPublicTrackingWrites.length > 0) {
        try {
          await commitBatchWrites(pendingPublicTrackingWrites);
        } catch (err) {
          console.warn('Public tracking sync skipped during incremental pass:', err);
        }
      }

      const timestampStr = new Date().toLocaleTimeString('ar-SA', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      globalSyncState = {
        state: 'synced',
        lastSyncedAt: timestampStr,
        syncedOrdersCount: orderCount,
        syncedClientsCount: clientCount,
        syncedFabricsCount: fabricCount,
        userEmail: currentUser.email || null,
        error: null,
      };
      notifyListeners();
      return true;
    }

    // =========================================================================
    // FULL BIDIRECTIONAL BOOTSTRAP / REFRESH SYNC (Parallel Reads + Batch Writes)
    // =========================================================================
    // 0. Propagate local deletions to Firestore in parallel so deleted docs don't resurrect
    currentOp = OperationType.DELETE;
    const [
      deletedClients,
      deletedOrders,
      deletedFabrics,
      deletedExpenses,
      deletedMovements,
      deletedAudits,
    ] = await Promise.all([
      flushPendingDeletions(workshopId, cloudWorkshopId, 'clients', cache),
      flushPendingDeletions(workshopId, cloudWorkshopId, 'orders', cache),
      flushPendingDeletions(workshopId, cloudWorkshopId, 'fabrics', cache),
      flushPendingDeletions(workshopId, cloudWorkshopId, 'expenses', cache),
      flushPendingDeletions(workshopId, cloudWorkshopId, 'movements', cache),
      flushPendingDeletions(workshopId, cloudWorkshopId, 'audits', cache),
    ]);

    // 1. Pull remote Workshop & all 6 Subcollections in parallel
    currentOp = OperationType.LIST;
    currentPath = `workshops/${cloudWorkshopId}`;
    const [
      remoteWorkshopSnap,
      remoteSettingsSnap,
      remoteClientsSnap,
      remoteOrdersSnap,
      remoteFabricsSnap,
      remoteExpensesSnap,
      remoteMovementsSnap,
      remoteAuditsSnap,
    ] = await withTimeout(
      Promise.all([
        getDoc(workshopDocRef),
        getDoc(settingsDocRef),
        getDocs(query(collection(db, 'workshops', cloudWorkshopId, 'clients'), where('ownerId', '==', ownerId))),
        getDocs(query(collection(db, 'workshops', cloudWorkshopId, 'orders'), where('ownerId', '==', ownerId))),
        getDocs(query(collection(db, 'workshops', cloudWorkshopId, 'fabrics'), where('ownerId', '==', ownerId))),
        getDocs(query(collection(db, 'workshops', cloudWorkshopId, 'expenses'), where('ownerId', '==', ownerId))),
        getDocs(query(collection(db, 'workshops', cloudWorkshopId, 'movements'), where('ownerId', '==', ownerId))),
        getDocs(query(collection(db, 'workshops', cloudWorkshopId, 'audits'), where('ownerId', '==', ownerId))),
      ]),
      15_000,
      'firestore_workshop_pull'
    );

    // 2. Sync Workshop Profile
    currentOp = OperationType.WRITE;
    currentPath = `workshops/${cloudWorkshopId}`;
    const remoteWorkshopData = remoteWorkshopSnap.exists() ? remoteWorkshopSnap.data() : null;

    let effectiveShop = activeShop;
    if (remoteWorkshopData) {
      const remotePlan = typeof remoteWorkshopData.subscriptionPlan === 'string' && VALID_PLANS.has(remoteWorkshopData.subscriptionPlan)
        ? (remoteWorkshopData.subscriptionPlan as TailorShop['planId'])
        : (activeShop?.planId || 'trial');
      const remoteSubStatus = typeof remoteWorkshopData.subscriptionStatus === 'string' && VALID_SUB_STATUS.has(remoteWorkshopData.subscriptionStatus)
        ? remoteWorkshopData.subscriptionStatus
        : (activeShop?.status || 'trial');
      const remoteFeatures = sanitizeRemoteShopFeatures(remoteWorkshopData.featuresEnabled);
      const remoteShopTs = parseTs(typeof remoteWorkshopData.updatedAt === 'string' ? remoteWorkshopData.updatedAt : undefined);
      const localShopTs = parseTs(activeShop?.updatedAt);
      const remoteShopIsNewer = !activeShop || (remoteShopTs > 0 && remoteShopTs > localShopTs);
      const baseShop: TailorShop = activeShop || {
        id: workshopId,
        name: String(remoteWorkshopData.name || 'مشغل غُرزة'),
        phone: String(remoteWorkshopData.phone || ''),
        city: String(remoteWorkshopData.city || 'الرياض'),
        address: String(remoteWorkshopData.address || ''),
        businessType: 'thobe',
        planId: remotePlan,
        subscriptionStartDate: new Date().toISOString().slice(0, 10),
        subscriptionEndDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
        isTrial: remoteSubStatus === 'trial',
        autoRenew: true,
      };
      const restoredShop: TailorShop = {
        ...baseShop,
        name: (remoteShopIsNewer || !baseShop.name) ? String(remoteWorkshopData.name || baseShop.name) : baseShop.name,
        tagline: (remoteShopIsNewer || !baseShop.tagline) && remoteWorkshopData.tagline !== undefined ? String(remoteWorkshopData.tagline || '') : baseShop.tagline,
        phone: (remoteShopIsNewer || !baseShop.phone) ? String(remoteWorkshopData.phone ?? baseShop.phone) : baseShop.phone,
        city: (remoteShopIsNewer || !baseShop.city) ? String(remoteWorkshopData.city || baseShop.city) : baseShop.city,
        address: (remoteShopIsNewer || !baseShop.address) ? String(remoteWorkshopData.address ?? baseShop.address) : baseShop.address,
        taxNumber: (remoteShopIsNewer || !baseShop.taxNumber) && remoteWorkshopData.vatNumber !== undefined ? String(remoteWorkshopData.vatNumber || '') : baseShop.taxNumber,
        commercialReg: (remoteShopIsNewer || !baseShop.commercialReg) && remoteWorkshopData.commercialRegister !== undefined ? String(remoteWorkshopData.commercialRegister || '') : baseShop.commercialReg,
        planId: remotePlan,
        status: remoteSubStatus as TailorShop['status'],
        isActive: remoteSubStatus !== 'suspended',
        isTrial: typeof remoteWorkshopData.isTrial === 'boolean' ? remoteWorkshopData.isTrial : remoteSubStatus === 'trial',
        subscriptionStartDate: remoteWorkshopData.subscriptionStartDate
          ? String(remoteWorkshopData.subscriptionStartDate)
          : baseShop.subscriptionStartDate,
        subscriptionEndDate: remoteWorkshopData.subscriptionEndDate
          ? String(remoteWorkshopData.subscriptionEndDate)
          : baseShop.subscriptionEndDate,
        updatedAt:
          remoteShopIsNewer && typeof remoteWorkshopData.updatedAt === 'string'
            ? remoteWorkshopData.updatedAt
            : baseShop.updatedAt,
        ...(remoteFeatures ? { featuresEnabled: remoteFeatures } : {}),
        ...(sanitizeRemoteProductTypes(remoteWorkshopData.availableProductTypes)
          ? { availableProductTypes: sanitizeRemoteProductTypes(remoteWorkshopData.availableProductTypes) }
          : {}),
      };
      effectiveShop = restoredShop;
      runWithoutCloudMutationEvent(() => {
        saveShopProfile(restoredShop, { preserveUpdatedAt: true });
      });
    }

    let didUpdateShop = false;
    if (remoteWorkshopData) {
      const prevShop = activeShop;
      if (
        !prevShop ||
        prevShop.name !== effectiveShop?.name ||
        prevShop.planId !== effectiveShop?.planId ||
        prevShop.status !== effectiveShop?.status ||
        prevShop.isActive !== effectiveShop?.isActive ||
        prevShop.subscriptionEndDate !== effectiveShop?.subscriptionEndDate ||
        prevShop.updatedAt !== effectiveShop?.updatedAt
      ) {
        didUpdateShop = true;
      }
    }

    const workshopPayload = buildWorkshopPayload(
      effectiveShop,
      workshopId,
      cloudWorkshopId,
      ownerId,
      Boolean(remoteWorkshopData),
      isFirebaseAdmin
    );
    const localWorkshopSig = computeBusinessSignature(workshopPayload);
    const remoteWorkshopSig = remoteWorkshopData ? computeBusinessSignature(remoteWorkshopData) : null;
    if (remoteWorkshopData) {
      cache.workshopKnownRemote = true;
      cache.workshopSig = remoteWorkshopSig;
    }
    if (!remoteWorkshopData || remoteWorkshopSig !== localWorkshopSig) {
      workshopWrite = {
        ref: workshopDocRef,
        data: workshopPayload,
        path: `workshops/${cloudWorkshopId}`,
        onCommitted: () => {
          cache.workshopKnownRemote = true;
          cache.workshopSig = localWorkshopSig;
        },
      };
    }

    // 3. Bidirectional Merge: Clients
    let didUpdateLocal = false;
    const allLocalClients = getStoredClients();
    const workshopClients = allLocalClients.filter(
      (c) => (c.workshopId || 'shop-main') === workshopId
    );
    const otherClients = allLocalClients.filter(
      (c) => (c.workshopId || 'shop-main') !== workshopId
    );

    const clientsCache = cache.entities.clients;
    clientsCache.knownIds.clear();
    const remoteClientsById = new Map<string, Record<string, any>>();
    remoteClientsSnap.forEach((snap) => {
      if (!deletedClients.has(snap.id)) {
        const data = snap.data();
        remoteClientsById.set(snap.id, data);
        clientsCache.knownIds.add(snap.id);
        clientsCache.remoteUpdatedAt.set(snap.id, parseTs(data.updatedAt));
        if (typeof data.createdAt === 'string') {
          clientsCache.remoteCreatedAt.set(snap.id, data.createdAt);
        }
        clientsCache.syncedSignatures.set(snap.id, computeBusinessSignature(data));
      }
    });

    const localClientsById = new Map<string, Client>();
    workshopClients.forEach((c) => {
      localClientsById.set(sanitizeId(c.id), c);
    });

    const mergedClients: Client[] = [...workshopClients];

    remoteClientsById.forEach((remoteData, rId) => {
      const localMatch = localClientsById.get(rId);
      const remoteTs = parseTs(remoteData.updatedAt);
      const localTs = parseTs(localMatch?.updatedAt);

      if (!localMatch || remoteTs > localTs) {
        const rawMeas = remoteData.measurements && typeof remoteData.measurements === 'object'
          ? { ...remoteData.measurements }
          : undefined;
        let unwrappedShirtMeas: ShirtMeasurements | undefined = localMatch?.shirtMeasurements;
        let unwrappedPantsMeas: PantsMeasurements | undefined = localMatch?.pantsMeasurements;
        let unwrappedSuitJacketMeas: SuitJacketMeasurements | undefined = localMatch?.suitJacketMeasurements;
        let unwrappedSuitVestMeas: SuitVestMeasurements | undefined = localMatch?.suitVestMeasurements;
        let unwrappedCategory = (remoteData.category || 'thobe') as Client['category'];
        if (rawMeas) {
          if (rawMeas.__shirtMeasurements && typeof rawMeas.__shirtMeasurements === 'object') {
            unwrappedShirtMeas = rawMeas.__shirtMeasurements as ShirtMeasurements;
            delete rawMeas.__shirtMeasurements;
          }
          if (rawMeas.__pantsMeasurements && typeof rawMeas.__pantsMeasurements === 'object') {
            unwrappedPantsMeas = rawMeas.__pantsMeasurements as PantsMeasurements;
            delete rawMeas.__pantsMeasurements;
          }
          if (rawMeas.__suitJacketMeasurements && typeof rawMeas.__suitJacketMeasurements === 'object') {
            unwrappedSuitJacketMeas = rawMeas.__suitJacketMeasurements as SuitJacketMeasurements;
            delete rawMeas.__suitJacketMeasurements;
          }
          if (rawMeas.__suitVestMeasurements && typeof rawMeas.__suitVestMeasurements === 'object') {
            unwrappedSuitVestMeas = rawMeas.__suitVestMeasurements as SuitVestMeasurements;
            delete rawMeas.__suitVestMeasurements;
          }
          if (rawMeas.__clientCategory === 'shirt') {
            unwrappedCategory = 'shirt';
            delete rawMeas.__clientCategory;
          } else if (rawMeas.__clientCategory === 'pants') {
            unwrappedCategory = 'pants';
            delete rawMeas.__clientCategory;
          }
        }
        const mappedClient: Client = {
          ...(localMatch || {}),
          id: localMatch?.id || String(remoteData.id || rId),
          workshopId,
          workshopType: 'thobe',
          name: String(remoteData.name || localMatch?.name || 'عميل'),
          phone: String(remoteData.phone || localMatch?.phone || ''),
          category: unwrappedCategory,
          measurements: rawMeas || localMatch?.measurements || { unit: 'inch', category: 'thobe' },
          yalakMeasurements: remoteData.yalakMeasurements ?? localMatch?.yalakMeasurements,
          shirtMeasurements: unwrappedShirtMeas,
          pantsMeasurements: unwrappedPantsMeas,
          suitJacketMeasurements: unwrappedSuitJacketMeas,
          suitVestMeasurements: unwrappedSuitVestMeas,
          notes: remoteData.notes ?? localMatch?.notes,
          address: remoteData.address ?? localMatch?.address,
          city: remoteData.city ?? localMatch?.city,
          branchId: remoteData.branchId ?? localMatch?.branchId,
          parentClientId: remoteData.parentClientId ?? localMatch?.parentClientId,
          parentClientName: remoteData.parentClientName ?? localMatch?.parentClientName,
          parentRelation: remoteData.parentRelation ?? localMatch?.parentRelation,
          createdAt: remoteData.createdAt || localMatch?.createdAt,
          updatedAt: remoteData.updatedAt || localMatch?.updatedAt,
        };
        const idx = mergedClients.findIndex((c) => sanitizeId(c.id) === rId);
        if (idx >= 0) mergedClients[idx] = mappedClient;
        else mergedClients.push(mappedClient);
        didUpdateLocal = true;
      }
    });

    clientCount = 0;
    for (const client of mergedClients) {
      if (!client.id) continue;
      const cId = sanitizeId(client.id);
      if (deletedClients.has(cId)) continue;
      clientCount++;

      const remoteExisting = remoteClientsById.get(cId);
      const remoteTs = parseTs(remoteExisting?.updatedAt);
      const localTs = parseTs(client.updatedAt);

      if (!remoteExisting || localTs >= remoteTs) {
        const { docId, payload } = buildClientPayload(
          client,
          cloudWorkshopId,
          ownerId,
          typeof remoteExisting?.createdAt === 'string' ? remoteExisting.createdAt : undefined
        );
        const localSig = computeBusinessSignature(payload);
        const remoteSig = clientsCache.syncedSignatures.get(cId);

        if (!remoteExisting || localTs > remoteTs || remoteSig !== localSig) {
          pendingWrites.push({
            ref: doc(db, 'workshops', cloudWorkshopId, 'clients', docId),
            data: payload,
            path: `workshops/${cloudWorkshopId}/clients/${cId}`,
            onCommitted: () => {
              clientsCache.knownIds.add(cId);
              clientsCache.syncedSignatures.set(cId, localSig);
              clientsCache.remoteUpdatedAt.set(cId, localTs);
            },
          });
        }
      }
    }
    if (didUpdateLocal) {
      runWithoutCloudMutationEvent(() => {
        saveStoredClients([...otherClients, ...mergedClients]);
      });
    }

    // 4. Bidirectional Merge: Orders
    await yieldToMainThread();
    let didUpdateOrders = false;
    const allLocalOrders = getStoredOrders();
    const workshopOrders = allLocalOrders.filter(
      (o) => (o.workshopId || 'shop-main') === workshopId
    );
    const otherOrders = allLocalOrders.filter(
      (o) => (o.workshopId || 'shop-main') !== workshopId
    );

    const ordersCache = cache.entities.orders;
    ordersCache.knownIds.clear();
    const remoteOrdersById = new Map<string, Record<string, any>>();
    remoteOrdersSnap.forEach((snap) => {
      if (!deletedOrders.has(snap.id)) {
        const data = snap.data();
        remoteOrdersById.set(snap.id, data);
        ordersCache.knownIds.add(snap.id);
        ordersCache.remoteUpdatedAt.set(snap.id, parseTs(data.updatedAt));
        if (typeof data.createdAt === 'string') {
          ordersCache.remoteCreatedAt.set(snap.id, data.createdAt);
        }
        ordersCache.syncedSignatures.set(snap.id, computeBusinessSignature(data));
      }
    });

    const localOrdersById = new Map<string, Order>();
    workshopOrders.forEach((o) => {
      localOrdersById.set(sanitizeId(o.id), o);
    });

    const mergedOrders: Order[] = [...workshopOrders];

    remoteOrdersById.forEach((remoteData, rId) => {
      const localMatch = localOrdersById.get(rId);
      const remoteTs = parseTs(remoteData.updatedAt);
      const localTs = parseTs(localMatch?.updatedAt);

      if (!localMatch || remoteTs > localTs) {
        const isRemoteShirt =
          remoteData.category === 'shirt' ||
          remoteData.thobeDesign?.__productKind === 'shirt' ||
          remoteData.measurements?.__productKind === 'shirt';
        const isRemoteSuit =
          !isRemoteShirt &&
          (remoteData.category === 'suit' ||
            remoteData.thobeDesign?.__productKind === 'suit');
        const isRemotePants =
          !isRemoteShirt &&
          !isRemoteSuit &&
          (remoteData.category === 'pants' ||
            remoteData.thobeDesign?.__productKind === 'pants' ||
            remoteData.measurements?.__productKind === 'pants');
        const isRemoteNecktie =
          !isRemoteShirt &&
          !isRemoteSuit &&
          !isRemotePants &&
          (remoteData.category === 'necktie' ||
            remoteData.thobeDesign?.__productKind === 'necktie');
        const resolvedType: Order['type'] =
          remoteData.type === 'yalak' || remoteData.category === 'yalak'
            ? 'yalak'
            : isRemoteShirt
              ? 'shirt'
              : isRemoteSuit
                ? 'suit'
                : isRemotePants
                  ? 'pants'
                  : isRemoteNecktie
                    ? 'necktie'
                    : 'thobe';

        let unwrappedShirtDetails: ShirtDesignDetails | undefined = localMatch?.shirtDetails;
        let unwrappedShirtMeas: ShirtMeasurements | undefined = localMatch?.shirtMeasurements;
        if (isRemoteShirt) {
          if (remoteData.thobeDesign && typeof remoteData.thobeDesign === 'object') {
            const { __productKind: _k1, ...restDetails } = remoteData.thobeDesign;
            unwrappedShirtDetails = restDetails as ShirtDesignDetails;
          }
          if (remoteData.measurements && typeof remoteData.measurements === 'object') {
            const { __productKind: _k2, ...restMeas } = remoteData.measurements;
            unwrappedShirtMeas = restMeas as ShirtMeasurements;
          }
        }

        let unwrappedSuitDetails: SuitOrderDetails | undefined = localMatch?.suitDetails;
        if (isRemoteSuit) {
          if (remoteData.thobeDesign && typeof remoteData.thobeDesign === 'object') {
            const { __productKind: _k1, ...restDetails } = remoteData.thobeDesign;
            unwrappedSuitDetails = normalizeSuitOrderDetails(
              restDetails as Partial<SuitOrderDetails>,
              (remoteData.status || 'received') as Order['status']
            );
          }
        }

        let unwrappedPantsDetails: PantsDesignDetails | undefined = localMatch?.pantsDetails;
        let unwrappedPantsMeas: PantsMeasurements | undefined = localMatch?.pantsMeasurements;
        if (isRemotePants) {
          if (remoteData.thobeDesign && typeof remoteData.thobeDesign === 'object') {
            const { __productKind: _k1, ...restDetails } = remoteData.thobeDesign;
            unwrappedPantsDetails = restDetails as PantsDesignDetails;
          }
          if (remoteData.measurements && typeof remoteData.measurements === 'object') {
            const { __productKind: _k2, ...restMeas } = remoteData.measurements;
            unwrappedPantsMeas = restMeas as PantsMeasurements;
          }
        }

        let unwrappedNecktieDetails: NecktieSaleDetails | undefined = localMatch?.necktieDetails;
        if (isRemoteNecktie) {
          if (remoteData.thobeDesign && typeof remoteData.thobeDesign === 'object') {
            const { __productKind: _k1, ...restDetails } = remoteData.thobeDesign;
            unwrappedNecktieDetails = restDetails as NecktieSaleDetails;
          }
        }

        const mappedOrder: Order = {
          ...(localMatch || {}),
          id: localMatch?.id || String(remoteData.id || rId),
          workshopId,
          workshopType: 'thobe',
          type: resolvedType,
          orderNumber: String(remoteData.orderNumber || localMatch?.orderNumber || rId),
          clientId: String(remoteData.clientId || localMatch?.clientId || 'cli-unassigned'),
          clientName: String(remoteData.clientName || localMatch?.clientName || 'عميل'),
          clientPhone: String(remoteData.clientPhone || localMatch?.clientPhone || ''),
          garmentType: String(
            remoteData.garmentType ||
              localMatch?.garmentType ||
              (resolvedType === 'yalak'
                ? 'يلق (سديري)'
                : resolvedType === 'shirt'
                  ? 'قميص رجالي'
                  : resolvedType === 'suit'
                    ? 'بدلة رجالية'
                    : resolvedType === 'pants'
                      ? 'بنطال رجالي'
                      : resolvedType === 'necktie'
                        ? 'ربطة عنق (كرفتة)'
                        : 'ثوب رجالي')
          ),
          category: resolvedType,
          fabricSource: (remoteData.fabricSource ?? localMatch?.fabricSource) as Order['fabricSource'],
          fabricColor: remoteData.fabricColor ?? localMatch?.fabricColor,
          inventoryFabricId:
            remoteData.fabricSource === 'inventory'
              ? (remoteData.inventoryFabricId ?? localMatch?.inventoryFabricId)
              : remoteData.fabricSource
                ? undefined
                : (remoteData.inventoryFabricId ?? localMatch?.inventoryFabricId),
          inventoryFabricName:
            remoteData.fabricSource === 'inventory'
              ? (remoteData.inventoryFabricName ?? localMatch?.inventoryFabricName)
              : remoteData.fabricSource
                ? undefined
                : (remoteData.inventoryFabricName ?? localMatch?.inventoryFabricName),
          inventoryFabricColorId:
            remoteData.fabricSource === 'inventory'
              ? (remoteData.inventoryFabricColorId ?? localMatch?.inventoryFabricColorId)
              : undefined,
          inventoryFabricColorName:
            remoteData.fabricSource === 'inventory'
              ? (remoteData.inventoryFabricColorName ?? localMatch?.inventoryFabricColorName)
              : undefined,
          inventoryFabricColorHex:
            remoteData.fabricSource === 'inventory'
              ? (remoteData.inventoryFabricColorHex ?? localMatch?.inventoryFabricColorHex)
              : undefined,
          inventoryUsedQuantity: remoteData.inventoryUsedQuantity ?? localMatch?.inventoryUsedQuantity,
          inventoryDeducted:
            typeof remoteData.inventoryDeducted === 'boolean'
              ? remoteData.inventoryDeducted
              : localMatch?.inventoryDeducted,
          fabricDetails: String(remoteData.fabricDetails || localMatch?.fabricDetails || ''),
          fabricMeters: remoteData.fabricMeters ?? localMatch?.fabricMeters,
          fabricLocation: remoteData.fabricLocation ?? localMatch?.fabricLocation,
          assignedTailorId: remoteData.assignedTailorId ?? localMatch?.assignedTailorId,
          assignedTailorName: remoteData.assignedTailorName ?? localMatch?.assignedTailorName,
          status: (remoteData.status || 'received') as Order['status'],
          isUrgent: Boolean(remoteData.isUrgent),
          receivedDate: String(remoteData.receivedDate || localMatch?.receivedDate || new Date().toISOString().slice(0, 10)),
          deliveryDate: String(remoteData.deliveryDate || localMatch?.deliveryDate || new Date().toISOString().slice(0, 10)),
          fittingDate: remoteData.fittingDate ?? localMatch?.fittingDate,
          totalPrice: nonNeg(remoteData.totalPrice),
          deposit: nonNeg(remoteData.deposit ?? remoteData.paidAmount),
          paidAmount: nonNeg(remoteData.deposit ?? remoteData.paidAmount),
          remainingPrice: nonNeg(remoteData.remainingPrice ?? remoteData.remainingAmount),
          paymentMethod: (remoteData.paymentMethod ?? localMatch?.paymentMethod) as Order['paymentMethod'],
          branchId: remoteData.branchId ?? localMatch?.branchId,
          branchName: remoteData.branchName ?? localMatch?.branchName,
          familyGroupId: remoteData.familyGroupId ?? localMatch?.familyGroupId,
          familyGroupName: remoteData.familyGroupName ?? localMatch?.familyGroupName,
          thobeModel: remoteData.thobeModel ?? localMatch?.thobeModel,
          thobeModelName: remoteData.thobeModelName ?? localMatch?.thobeModelName,
          designSnapshot: remoteData.designSnapshot ?? localMatch?.designSnapshot,
          payments: Array.isArray(remoteData.payments) ? remoteData.payments : localMatch?.payments,
          measurements:
            isRemoteShirt || isRemoteSuit || isRemotePants || isRemoteNecktie
              ? undefined
              : remoteData.measurements || localMatch?.measurements,
          thobeDesign:
            isRemoteShirt || isRemoteSuit || isRemotePants || isRemoteNecktie
              ? undefined
              : remoteData.thobeDesign || localMatch?.thobeDesign,
          yalakDetails: remoteData.yalakDetails || localMatch?.yalakDetails,
          yalakMeasurements: remoteData.yalakMeasurements || localMatch?.yalakMeasurements,
          shirtDetails: isRemoteShirt ? unwrappedShirtDetails : undefined,
          shirtMeasurements: isRemoteShirt ? unwrappedShirtMeas : undefined,
          pantsDetails: isRemotePants ? unwrappedPantsDetails : undefined,
          pantsMeasurements: isRemotePants ? unwrappedPantsMeas : undefined,
          suitDetails: isRemoteSuit ? unwrappedSuitDetails : undefined,
          necktieDetails: isRemoteNecktie ? unwrappedNecktieDetails : undefined,
          orderCategory:
            remoteData.orderCategory === 'graduation' || remoteData.orderCategory === 'regular'
              ? remoteData.orderCategory
              : localMatch?.orderCategory,
          graduationDetails:
            remoteData.graduationDetails && typeof remoteData.graduationDetails === 'object'
              ? (remoteData.graduationDetails as Order['graduationDetails'])
              : localMatch?.graduationDetails,
          combinedGroupId: remoteData.combinedGroupId ?? localMatch?.combinedGroupId,
          linkedOrderId: remoteData.linkedOrderId ?? localMatch?.linkedOrderId,
          linkedOrderNumber: remoteData.linkedOrderNumber ?? localMatch?.linkedOrderNumber,
          trackingToken: isValidTrackingToken(remoteData.trackingToken)
            ? remoteData.trackingToken
            : ensureOrderTrackingToken(localMatch || {}),
          statusHistory: Array.isArray(remoteData.statusHistory)
            ? remoteData.statusHistory
            : localMatch?.statusHistory,
          notes: remoteData.notes ?? localMatch?.notes,
          isFabricScrapped: remoteData.isFabricScrapped ?? localMatch?.isFabricScrapped,
          scrappedQuantity: remoteData.scrappedQuantity ?? localMatch?.scrappedQuantity,
          fabricScrappedReason: remoteData.fabricScrappedReason ?? localMatch?.fabricScrappedReason,
          fabricScrappedAt: remoteData.fabricScrappedAt ?? localMatch?.fabricScrappedAt,
          fabricScrappedBy: remoteData.fabricScrappedBy ?? localMatch?.fabricScrappedBy,
          createdAt: remoteData.createdAt || localMatch?.createdAt,
          updatedAt: remoteData.updatedAt || localMatch?.updatedAt,
        };
        const idx = mergedOrders.findIndex((o) => sanitizeId(o.id) === rId);
        if (idx >= 0) mergedOrders[idx] = mappedOrder;
        else mergedOrders.push(mappedOrder);
        didUpdateOrders = true;
      }
    });

    orderCount = 0;
    for (const order of mergedOrders) {
      if (!order.id) continue;
      const oId = sanitizeId(order.id);
      if (deletedOrders.has(oId)) continue;
      orderCount++;

      const remoteExisting = remoteOrdersById.get(oId);
      const remoteTs = parseTs(remoteExisting?.updatedAt);
      const localTs = parseTs(order.updatedAt);

      if (!remoteExisting || localTs >= remoteTs) {
        const { docId, payload } = buildOrderPayload(
          order,
          cloudWorkshopId,
          ownerId,
          typeof remoteExisting?.createdAt === 'string' ? remoteExisting.createdAt : undefined
        );
        const localSig = computeBusinessSignature(payload);
        const remoteSig = ordersCache.syncedSignatures.get(oId);

        if (!remoteExisting || localTs > remoteTs || remoteSig !== localSig) {
          pendingWrites.push({
            ref: doc(db, 'workshops', cloudWorkshopId, 'orders', docId),
            data: payload,
            path: `workshops/${cloudWorkshopId}/orders/${oId}`,
            onCommitted: () => {
              ordersCache.knownIds.add(oId);
              ordersCache.syncedSignatures.set(oId, localSig);
              ordersCache.remoteUpdatedAt.set(oId, localTs);
            },
          });

          const { token, payload: publicPayload } = buildPublicTrackingDocPayload(
            order,
            cloudWorkshopId,
            ownerId,
            activeShop
          );
          pendingPublicTrackingWrites.push({
            ref: doc(db, 'publicTracking', token),
            data: publicPayload,
            path: `publicTracking/${token}`,
          });
        }
      }
    }
    if (didUpdateOrders) {
      runWithoutCloudMutationEvent(() => {
        saveStoredOrders([...otherOrders, ...mergedOrders]);
      });
    }

    // 5. Bidirectional Merge: Fabrics
    await yieldToMainThread();
    let didUpdateFabrics = false;
    const allLocalFabrics = getStoredFabrics();
    const workshopFabrics = allLocalFabrics.filter(
      (f) => (f.workshopId || 'shop-main') === workshopId
    );
    const otherFabrics = allLocalFabrics.filter(
      (f) => (f.workshopId || 'shop-main') !== workshopId
    );

    const fabricsCache = cache.entities.fabrics;
    fabricsCache.knownIds.clear();
    const remoteFabricsById = new Map<string, Record<string, any>>();
    remoteFabricsSnap.forEach((snap) => {
      if (!deletedFabrics.has(snap.id)) {
        const data = snap.data();
        remoteFabricsById.set(snap.id, data);
        fabricsCache.knownIds.add(snap.id);
        fabricsCache.remoteUpdatedAt.set(snap.id, parseTs(data.updatedAt));
        if (typeof data.createdAt === 'string') {
          fabricsCache.remoteCreatedAt.set(snap.id, data.createdAt);
        }
        fabricsCache.syncedSignatures.set(snap.id, computeBusinessSignature(data));
      }
    });

    const localFabricsById = new Map<string, InventoryFabric>();
    workshopFabrics.forEach((f) => {
      localFabricsById.set(sanitizeId(f.id), f);
    });

    const mergedFabrics: InventoryFabric[] = [...workshopFabrics];

    remoteFabricsById.forEach((remoteData, rId) => {
      const localMatch = localFabricsById.get(rId);
      const remoteTs = parseTs(remoteData.updatedAt);
      const localTs = parseTs(localMatch?.updatedAt);

      if (!localMatch || remoteTs > localTs) {
        const remoteColors: FabricColorVariant[] | undefined = Array.isArray(remoteData.colors)
          ? remoteData.colors
              .filter((c: unknown): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
              .map((c: Record<string, unknown>, idx: number): FabricColorVariant => ({
                id: String(c.id || `fcol-${rId}-${idx + 1}`),
                name: String(c.name || `لون ${idx + 1}`),
                colorHex: String(c.colorHex || '#FFFFFF'),
                ...(typeof c.quantity === 'number' && Number.isFinite(c.quantity)
                  ? { quantity: nonNeg(c.quantity) }
                  : {}),
                isHidden: Boolean(c.isHidden),
                ...(typeof c.createdAt === 'string' ? { createdAt: c.createdAt } : {}),
                ...(typeof c.updatedAt === 'string' ? { updatedAt: c.updatedAt } : {}),
              }))
          : localMatch?.colors;
        const remoteMode: FabricColorTrackingMode | undefined =
          remoteData.colorTrackingMode === 'none' ||
          remoteData.colorTrackingMode === 'total_only' ||
          remoteData.colorTrackingMode === 'per_color'
            ? (remoteData.colorTrackingMode as FabricColorTrackingMode)
            : localMatch?.colorTrackingMode;

        const mappedFabric: InventoryFabric = normalizeInventoryFabric({
          ...(localMatch || {}),
          id: localMatch?.id || String(remoteData.id || rId),
          workshopId,
          name: String(remoteData.name || localMatch?.name || 'قماش'),
          category: remoteData.category ?? localMatch?.category,
          skuCode: remoteData.skuCode ?? localMatch?.skuCode,
          supplierName: remoteData.supplierName ?? localMatch?.supplierName,
          originCountry: remoteData.originCountry ?? localMatch?.originCountry,
          composition: remoteData.composition ?? localMatch?.composition,
          season:
            remoteData.season === 'summer' || remoteData.season === 'winter' || remoteData.season === 'all_season'
              ? remoteData.season
              : localMatch?.season,
          fabricWidthCm: remoteData.fabricWidthCm ?? localMatch?.fabricWidthCm,
          color: String(remoteData.color || localMatch?.color || ''),
          colorHex: remoteData.colorHex ?? localMatch?.colorHex,
          colorTrackingMode: remoteMode,
          colors: remoteColors,
          quantity: nonNeg(remoteData.quantity),
          unit: (remoteData.unit || 'meter') as InventoryFabric['unit'],
          purchasePrice: remoteData.purchasePrice ?? localMatch?.purchasePrice,
          sellingPrice: remoteData.sellingPrice ?? localMatch?.sellingPrice,
          minAlertThreshold: nonNeg(remoteData.minAlertThreshold, 5),
          location: remoteData.location ?? localMatch?.location,
          imageUrl: remoteData.imageUrl ?? localMatch?.imageUrl,
          notes: remoteData.notes ?? localMatch?.notes,
          lastInventoryDate: remoteData.lastInventoryDate ?? localMatch?.lastInventoryDate,
          createdAt: String(remoteData.createdAt || localMatch?.createdAt || new Date().toISOString()),
          updatedAt: String(remoteData.updatedAt || localMatch?.updatedAt || new Date().toISOString()),
        });
        const idx = mergedFabrics.findIndex((f) => sanitizeId(f.id) === rId);
        if (idx >= 0) mergedFabrics[idx] = mappedFabric;
        else mergedFabrics.push(mappedFabric);
        didUpdateFabrics = true;
      }
    });

    fabricCount = 0;
    for (const fabric of mergedFabrics) {
      if (!fabric.id) continue;
      const fId = sanitizeId(fabric.id);
      if (deletedFabrics.has(fId)) continue;
      fabricCount++;

      const remoteExisting = remoteFabricsById.get(fId);
      const remoteTs = parseTs(remoteExisting?.updatedAt);
      const localTs = parseTs(fabric.updatedAt);

      if (!remoteExisting || localTs >= remoteTs) {
        const { docId, payload } = buildFabricPayload(
          fabric,
          cloudWorkshopId,
          ownerId,
          typeof remoteExisting?.createdAt === 'string' ? remoteExisting.createdAt : undefined
        );
        const localSig = computeBusinessSignature(payload);
        const remoteSig = fabricsCache.syncedSignatures.get(fId);

        if (!remoteExisting || localTs > remoteTs || remoteSig !== localSig) {
          pendingWrites.push({
            ref: doc(db, 'workshops', cloudWorkshopId, 'fabrics', docId),
            data: payload,
            path: `workshops/${cloudWorkshopId}/fabrics/${fId}`,
            onCommitted: () => {
              fabricsCache.knownIds.add(fId);
              fabricsCache.syncedSignatures.set(fId, localSig);
              fabricsCache.remoteUpdatedAt.set(fId, localTs);
            },
          });
        }
      }
    }
    if (didUpdateFabrics) {
      runWithoutCloudMutationEvent(() => {
        saveStoredFabrics([...otherFabrics, ...mergedFabrics]);
      });
    }

    // 6. Bidirectional Merge: Operational Expenses
    let didUpdateExpenses = false;
    const localExpenses = getWorkshopExpenses(workshopId);
    const expensesCache = cache.entities.expenses;
    expensesCache.knownIds.clear();
    const remoteExpensesById = new Map<string, Record<string, any>>();
    remoteExpensesSnap.forEach((snap) => {
      if (!deletedExpenses.has(snap.id)) {
        const data = snap.data();
        remoteExpensesById.set(snap.id, data);
        expensesCache.knownIds.add(snap.id);
        expensesCache.remoteUpdatedAt.set(snap.id, parseTs(data.updatedAt || data.createdAt));
        if (typeof data.createdAt === 'string') {
          expensesCache.remoteCreatedAt.set(snap.id, data.createdAt);
        }
        expensesCache.syncedSignatures.set(snap.id, computeBusinessSignature(data));
      }
    });
    const localExpensesById = new Map<string, WorkshopExpense>();
    localExpenses.forEach((e) => localExpensesById.set(sanitizeId(e.id), e));
    const mergedExpenses: WorkshopExpense[] = [...localExpenses];

    remoteExpensesById.forEach((remoteData, rId) => {
      const localMatch = localExpensesById.get(rId);
      const remoteTs = parseTs(remoteData.updatedAt || remoteData.createdAt);
      const localTs = parseTs(localMatch?.updatedAt || localMatch?.createdAt);
      if (!localMatch || remoteTs > localTs) {
        const mappedExpense: WorkshopExpense = {
          id: localMatch?.id || String(remoteData.id || rId),
          workshopId,
          title: String(remoteData.title || localMatch?.title || 'مصروف'),
          category: (remoteData.category || 'other') as WorkshopExpense['category'],
          amount: nonNeg(remoteData.amount),
          date: String(remoteData.date || localMatch?.date || new Date().toISOString().slice(0, 10)),
          paymentMethod: (remoteData.paymentMethod || 'cash') as WorkshopExpense['paymentMethod'],
          referenceNumber: remoteData.referenceNumber ?? localMatch?.referenceNumber,
          note: remoteData.note ?? localMatch?.note,
          recordedBy: String(remoteData.recordedBy || localMatch?.recordedBy || 'إدارة المشغل'),
          createdAt: String(remoteData.createdAt || localMatch?.createdAt || new Date().toISOString()),
          updatedAt: String(remoteData.updatedAt || remoteData.createdAt || new Date().toISOString()),
        };
        const idx = mergedExpenses.findIndex((e) => sanitizeId(e.id) === rId);
        if (idx >= 0) mergedExpenses[idx] = mappedExpense;
        else mergedExpenses.push(mappedExpense);
        didUpdateExpenses = true;
      }
    });

    for (const exp of mergedExpenses) {
      if (!exp.id) continue;
      const eId = sanitizeId(exp.id);
      if (deletedExpenses.has(eId)) continue;
      const remoteExisting = remoteExpensesById.get(eId);
      const remoteTs = parseTs(remoteExisting?.updatedAt || remoteExisting?.createdAt);
      const localTs = parseTs(exp.updatedAt || exp.createdAt);
      if (!remoteExisting || localTs >= remoteTs) {
        const { docId, payload } = buildExpensePayload(
          exp,
          cloudWorkshopId,
          ownerId,
          typeof remoteExisting?.createdAt === 'string' ? remoteExisting.createdAt : undefined
        );
        const localSig = computeBusinessSignature(payload);
        const remoteSig = expensesCache.syncedSignatures.get(eId);

        if (!remoteExisting || localTs > remoteTs || remoteSig !== localSig) {
          pendingWrites.push({
            ref: doc(db, 'workshops', cloudWorkshopId, 'expenses', docId),
            data: payload,
            path: `workshops/${cloudWorkshopId}/expenses/${eId}`,
            onCommitted: () => {
              expensesCache.knownIds.add(eId);
              expensesCache.syncedSignatures.set(eId, localSig);
              expensesCache.remoteUpdatedAt.set(eId, localTs);
            },
          });
        }
      }
    }
    if (didUpdateExpenses) {
      runWithoutCloudMutationEvent(() => {
        saveWorkshopExpenses(workshopId, mergedExpenses);
      });
    }

    // 7. Bidirectional Merge: Stock Movements
    let didUpdateMovements = false;
    const localMovements = getWorkshopThobeMovements(workshopId);
    const movementsCache = cache.entities.movements;
    movementsCache.knownIds.clear();
    const remoteMovementsById = new Map<string, Record<string, any>>();
    remoteMovementsSnap.forEach((snap) => {
      if (!deletedMovements.has(snap.id)) {
        const data = snap.data();
        remoteMovementsById.set(snap.id, data);
        movementsCache.knownIds.add(snap.id);
        movementsCache.syncedSignatures.set(snap.id, computeBusinessSignature(data));
      }
    });
    const localMovementsById = new Map<string, ThobeStockMovement>();
    localMovements.forEach((m) => localMovementsById.set(sanitizeId(m.id), m));
    const mergedMovements: ThobeStockMovement[] = [...localMovements];

    remoteMovementsById.forEach((remoteData, rId) => {
      const localMatch = localMovementsById.get(rId);
      if (!localMatch) {
        const mappedMovement: ThobeStockMovement = {
          id: String(remoteData.id || rId),
          workshopId,
          fabricId: String(remoteData.fabricId || ''),
          fabricName: String(remoteData.fabricName || 'قماش'),
          ...(typeof remoteData.fabricColorId === 'string' && remoteData.fabricColorId
            ? { fabricColorId: remoteData.fabricColorId }
            : {}),
          ...(typeof remoteData.fabricColorName === 'string' && remoteData.fabricColorName
            ? { fabricColorName: remoteData.fabricColorName }
            : {}),
          type: (remoteData.type || 'adjustment') as ThobeStockMovement['type'],
          quantity: nonNeg(remoteData.quantity),
          quantityBefore: nonNeg(remoteData.quantityBefore),
          quantityAfter: nonNeg(remoteData.quantityAfter),
          unit: String(remoteData.unit || 'meter'),
          date: String(remoteData.date || ''),
          reason: String(remoteData.reason || ''),
          performedBy: String(remoteData.performedBy || ''),
          notes: remoteData.notes ?? undefined,
          orderId: remoteData.orderId ?? undefined,
          orderNumber: remoteData.orderNumber ?? undefined,
        };
        mergedMovements.push(mappedMovement);
        didUpdateMovements = true;
      }
    });

    for (const mov of mergedMovements) {
      if (!mov.id) continue;
      const mId = sanitizeId(mov.id);
      if (deletedMovements.has(mId)) continue;
      if (!remoteMovementsById.has(mId)) {
        const { docId, payload } = buildMovementPayload(mov, cloudWorkshopId, ownerId);
        const localSig = computeBusinessSignature(payload);
        pendingWrites.push({
          ref: doc(db, 'workshops', cloudWorkshopId, 'movements', docId),
          data: payload,
          path: `workshops/${cloudWorkshopId}/movements/${mId}`,
          onCommitted: () => {
            movementsCache.knownIds.add(mId);
            movementsCache.syncedSignatures.set(mId, localSig);
          },
        });
      }
    }
    if (didUpdateMovements) {
      runWithoutCloudMutationEvent(() => {
        saveWorkshopThobeMovements(workshopId, mergedMovements);
      });
    }

    // 8. Bidirectional Merge: Inventory Audit Sessions
    let didUpdateAudits = false;
    const localAudits = getWorkshopAuditSessions(workshopId);
    const auditsCache = cache.entities.audits;
    auditsCache.knownIds.clear();
    const remoteAuditsById = new Map<string, Record<string, any>>();
    remoteAuditsSnap.forEach((snap) => {
      if (!deletedAudits.has(snap.id)) {
        const data = snap.data();
        remoteAuditsById.set(snap.id, data);
        auditsCache.knownIds.add(snap.id);
        if (typeof data.createdAt === 'string') {
          auditsCache.remoteCreatedAt.set(snap.id, data.createdAt);
        }
        auditsCache.syncedSignatures.set(snap.id, computeBusinessSignature(data));
      }
    });
    const localAuditsById = new Map<string, InventoryAuditSession>();
    localAudits.forEach((a) => localAuditsById.set(sanitizeId(a.id), a));
    const mergedAudits: InventoryAuditSession[] = [...localAudits];

    remoteAuditsById.forEach((remoteData, rId) => {
      const localMatch = localAuditsById.get(rId);
      const remoteTs = parseTs(remoteData.updatedAt || remoteData.createdAt);
      const localTs = parseTs((localMatch as any)?.updatedAt || localMatch?.completedAt || localMatch?.date);
      const hasAuditChanges = Boolean(
        localMatch &&
          remoteTs > localTs &&
          (remoteData.notes !== localMatch.notes ||
            remoteData.approvedBy !== localMatch.approvedBy ||
            remoteData.status !== localMatch.status ||
            finiteNum(remoteData.netFinancialVariance) !== finiteNum(localMatch.netFinancialVariance) ||
            (Array.isArray(remoteData.items) &&
              JSON.stringify(remoteData.items) !== JSON.stringify(localMatch.items || [])))
      );
      if (!localMatch || hasAuditChanges) {
        const mappedAudit: InventoryAuditSession = {
          ...(localMatch || {}),
          id: localMatch?.id || String(remoteData.id || rId),
          workshopId,
          sessionNumber: String(remoteData.sessionNumber || localMatch?.sessionNumber || rId),
          date: String(remoteData.date || localMatch?.date || ''),
          time: String(remoteData.time || localMatch?.time || ''),
          auditorName: String(remoteData.auditorName || localMatch?.auditorName || 'المشغل'),
          status: (remoteData.status || 'completed') as InventoryAuditSession['status'],
          scope: (remoteData.scope || 'all') as InventoryAuditSession['scope'],
          totalItemsCount: nonNeg(remoteData.totalItemsCount),
          matchedCount: nonNeg(remoteData.matchedCount),
          shortageCount: nonNeg(remoteData.shortageCount),
          surplusCount: nonNeg(remoteData.surplusCount),
          totalShortageQty: nonNeg(remoteData.totalShortageQty),
          totalSurplusQty: nonNeg(remoteData.totalSurplusQty),
          totalShortageValue: nonNeg(remoteData.totalShortageValue),
          totalSurplusValue: nonNeg(remoteData.totalSurplusValue),
          netFinancialVariance: finiteNum(remoteData.netFinancialVariance),
          notes: remoteData.notes ?? localMatch?.notes,
          items: Array.isArray(remoteData.items) ? remoteData.items : localMatch?.items || [],
          completedAt: remoteData.completedAt ?? localMatch?.completedAt,
          approvedBy: remoteData.approvedBy ?? localMatch?.approvedBy,
        };
        const idx = mergedAudits.findIndex((a) => sanitizeId(a.id) === rId);
        if (idx >= 0) mergedAudits[idx] = mappedAudit;
        else mergedAudits.push(mappedAudit);
        didUpdateAudits = true;
      }
    });

    for (const audit of mergedAudits) {
      if (!audit.id) continue;
      const aId = sanitizeId(audit.id);
      if (deletedAudits.has(aId)) continue;
      const remoteExisting = remoteAuditsById.get(aId);
      const { docId, payload } = buildAuditPayload(
        audit,
        cloudWorkshopId,
        ownerId,
        typeof remoteExisting?.createdAt === 'string' ? remoteExisting.createdAt : undefined
      );
      const localSig = computeBusinessSignature(payload);
      const remoteSig = auditsCache.syncedSignatures.get(aId);

      if (!remoteExisting || remoteSig !== localSig) {
        pendingWrites.push({
          ref: doc(db, 'workshops', cloudWorkshopId, 'audits', docId),
          data: payload,
          path: `workshops/${cloudWorkshopId}/audits/${aId}`,
          onCommitted: () => {
            auditsCache.knownIds.add(aId);
            auditsCache.syncedSignatures.set(aId, localSig);
          },
        });
      }
    }
    if (didUpdateAudits) {
      runWithoutCloudMutationEvent(() => {
        saveWorkshopAuditSessions(workshopId, mergedAudits);
      });
    }

    // 9. Sync Workshop Settings / Preferences / Currency / Custom Models
    let didUpdateSettings = false;
    const remoteSettingsData = remoteSettingsSnap.exists() ? remoteSettingsSnap.data() : null;
    const localPrefs = getWorkshopPreferences();
    const localCurrency = getActiveCurrency();
    const localYalakModels = getCustomYalakModels(workshopId);
    const localSettingsUpdatedAt = getWorkshopPreferencesUpdatedAt();
    const localSettingsTs = parseTs(localSettingsUpdatedAt || undefined);
    const remoteSettingsUpdatedAt = typeof remoteSettingsData?.updatedAt === 'string' ? remoteSettingsData.updatedAt : undefined;
    const remoteSettingsTs = parseTs(remoteSettingsUpdatedAt);
    const remoteSettingsIsNewer =
      Boolean(remoteSettingsData) &&
      (!localStorage.getItem('workshop_simple_prefs_v3') || (remoteSettingsTs > 0 && remoteSettingsTs > localSettingsTs));

    if (remoteSettingsData && remoteSettingsIsNewer) {
      if (remoteSettingsData.preferences && typeof remoteSettingsData.preferences === 'object') {
        runWithoutCloudMutationEvent(() => {
          saveWorkshopPreferences(remoteSettingsData.preferences, {
            updatedAtOverride: remoteSettingsUpdatedAt,
          });
        });
        didUpdateSettings = true;
      }
      if (remoteSettingsData.currency && (remoteSettingsData.currency === 'YER' || remoteSettingsData.currency === 'SAR' || remoteSettingsData.currency === 'USD')) {
        runWithoutCloudMutationEvent(() => {
          setActiveCurrency(remoteSettingsData.currency as CurrencyCode);
        });
        didUpdateSettings = true;
      }
      if (Array.isArray(remoteSettingsData.customYalakModels)) {
        runWithoutCloudMutationEvent(() => {
          replaceCustomYalakModels(workshopId, remoteSettingsData.customYalakModels as YalakModelOption[]);
        });
        didUpdateSettings = true;
      }
      if (remoteSettingsUpdatedAt) {
        setWorkshopPreferencesUpdatedAt(remoteSettingsUpdatedAt);
      }
    } else if (remoteSettingsData) {
      if (
        Array.isArray(remoteSettingsData.customYalakModels) &&
        localYalakModels.length === 0 &&
        remoteSettingsData.customYalakModels.length > 0
      ) {
        runWithoutCloudMutationEvent(() => {
          replaceCustomYalakModels(workshopId, remoteSettingsData.customYalakModels as YalakModelOption[]);
        });
        didUpdateSettings = true;
      }
    }

    const nowIso = new Date().toISOString();
    const effectivePrefs = didUpdateSettings ? getWorkshopPreferences() : localPrefs;
    const effectiveCurrency = didUpdateSettings ? getActiveCurrency() : localCurrency;
    const effectiveYalakModels = didUpdateSettings ? getCustomYalakModels(workshopId) : localYalakModels;

    const settingsPayload = stripUndefinedDeep({
      id: 'preferences',
      workshopId: cloudWorkshopId,
      ownerId,
      preferences: effectivePrefs,
      currency: effectiveCurrency,
      customYalakModels: effectiveYalakModels.slice(0, 50),
      ...(remoteSettingsData
        ? (typeof remoteSettingsData.createdAt === 'string' ? { createdAt: remoteSettingsData.createdAt } : {})
        : { createdAt: nowIso }),
      updatedAt: nowIso,
      lastSyncedAt: serverTimestamp(),
    });
    const localSettingsSig = computeBusinessSignature(settingsPayload);
    const remoteSettingsSig = remoteSettingsData ? computeBusinessSignature(remoteSettingsData) : null;
    if (remoteSettingsData) {
      cache.settingsKnownRemote = true;
      cache.settingsSig = remoteSettingsSig;
      if (typeof remoteSettingsData.createdAt === 'string') {
        cache.settingsCreatedAt = remoteSettingsData.createdAt;
      }
    }
    if (!remoteSettingsData || remoteSettingsSig !== localSettingsSig) {
      pendingWrites.push({
        ref: settingsDocRef,
        data: settingsPayload,
        path: `workshops/${cloudWorkshopId}/settings/preferences`,
        onCommitted: () => {
          cache.settingsKnownRemote = true;
          cache.settingsSig = localSettingsSig;
          if (!remoteSettingsData) {
            cache.settingsCreatedAt = nowIso;
          }
        },
      });
    }

    // 10. Commit parent workshop document FIRST so all subcollection rules can verify parent existence/ownership
    if (workshopWrite) {
      await commitBatchWrites([workshopWrite], (p) => {
        currentPath = p;
      });
    }

    // 11. Commit all changed subcollection documents in chunked writeBatches
    await commitBatchWrites(pendingWrites, (p) => {
      currentPath = p;
    });

    if (pendingPublicTrackingWrites.length > 0) {
      try {
        await commitBatchWrites(pendingPublicTrackingWrites);
      } catch (err) {
        console.warn('Public tracking sync skipped during full pass:', err);
      }
    }

    cache.lastPullAt = Date.now();

    const changedEntities: LocalMutationEntity[] = [];
    if (didUpdateLocal) changedEntities.push('clients');
    if (didUpdateOrders) changedEntities.push('orders');
    if (didUpdateFabrics) changedEntities.push('fabrics');
    if (didUpdateExpenses) changedEntities.push('expenses');
    if (didUpdateMovements) changedEntities.push('movements');
    if (didUpdateAudits) changedEntities.push('audits');
    if (didUpdateSettings) changedEntities.push('settings');
    if (didUpdateShop) changedEntities.push('shop');

    if (changedEntities.length > 0) {
      dispatchCloudSyncUpdated(changedEntities);
    }

    const timestampStr = new Date().toLocaleTimeString('ar-SA', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    globalSyncState = {
      state: 'synced',
      lastSyncedAt: timestampStr,
      syncedOrdersCount: orderCount,
      syncedClientsCount: clientCount,
      syncedFabricsCount: fabricCount,
      userEmail: currentUser.email || null,
      error: null,
    };
    notifyListeners();
    return true;
  } catch (err) {
    globalSyncState = {
      ...globalSyncState,
      state: 'error',
      userEmail: currentUser.email || null,
      error: 'تعذر إتمام المزامنة السحابية. تم حفظ التغييرات محلياً.',
    };
    notifyListeners();
    handleFirestoreError(err, currentOp, currentPath);
  }
}

/**
 * Starts auth/connection listeners for the dynamic cloud sync engine.
 */
export function initCloudSyncEngine(workshopId: string): () => void {
  if (!workshopId || typeof window === 'undefined') return () => {};

  if (!hasTestedFirestoreConn && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
    hasTestedFirestoreConn = true;
    void testFirestoreConnection();
  }

  let timer: ReturnType<typeof setTimeout> | null = null;
  const scheduleSync = (uid: string) => {
    const cloudWorkshopId = sanitizeId(`${uid}_${workshopId}`, 'workshop');
    const existingCache = workshopSyncCaches.get(cloudWorkshopId);
    if (existingCache && Date.now() - existingCache.lastPullAt < 10_000) {
      return;
    }
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      syncWorkshopToCloud(workshopId, { forcePull: true }).catch(() => {});
    }, 900);
  };

  const unsubscribeAuth = subscribeToFirebaseAuth((user) => {
    if (user && user.emailVerified) {
      scheduleSync(user.uid);
    } else {
      globalSyncState = {
        ...globalSyncState,
        state: 'unauthenticated',
        userEmail: user?.email || null,
        error: null,
      };
      notifyListeners();
    }
  });

  const handleOnlineReconnection = () => {
    if (auth.currentUser && auth.currentUser.emailVerified) {
      syncWorkshopToCloud(workshopId, { forcePull: true }).catch(() => {});
    }
  };
  window.addEventListener('online', handleOnlineReconnection);

  return () => {
    unsubscribeAuth();
    if (timer) clearTimeout(timer);
    window.removeEventListener('online', handleOnlineReconnection);
  };
}

/**
 * Compatibility hook wrapper if imported directly by a lazy chunk.
 */
export function useCloudSync(workshopId?: string) {
  const [syncInfo, setSyncInfo] = useState<CloudSyncInfo>(globalSyncState);

  useEffect(() => {
    return subscribeCloudSyncInfo(setSyncInfo);
  }, []);

  const triggerSync = useCallback(
    async (_showFeedback = false): Promise<boolean> => {
      if (!workshopId) return false;
      try {
        return await syncWorkshopToCloud(workshopId);
      } catch {
        return false;
      }
    },
    [workshopId]
  );

  useEffect(() => {
    if (!workshopId) return;
    return initCloudSyncEngine(workshopId);
  }, [workshopId]);

  return {
    ...syncInfo,
    triggerSync,
  };
}

const VAULT_SCRYPT_REGEX = /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/i;
const VAULT_USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,40}$/;

function buildPlatformWorkshopPayload(
  shop: TailorShop & { createdAt?: string; updatedAt?: string },
  existingCreatedAt?: string
): Record<string, unknown> {
  const nowIso = new Date().toISOString();
  const nowDate = nowIso.slice(0, 10);
  const defaultEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const shopId = sanitizeId(shop.id, 'shop');
  const planId = shop.planId && VALID_PLANS.has(shop.planId) ? shop.planId : 'monthly';

  const payload: Record<string, unknown> = {
    id: shopId,
    name: trunc(shop.name, 100) || `مشغل ${shopId}`,
    isActive: shop.isActive !== false,
    planId,
    subscriptionStartDate: isoDateOrOmit(shop.subscriptionStartDate)?.slice(0, 10) || nowDate,
    subscriptionEndDate: isoDateOrOmit(shop.subscriptionEndDate)?.slice(0, 10) || defaultEnd,
    updatedAt: trunc(shop.updatedAt, 64) || nowIso,
    lastSyncedAt: serverTimestamp(),
  };

  const createdIso = isoDateOrOmit(existingCreatedAt || shop.createdAt);
  if (createdIso) payload.createdAt = createdIso;
  if (shop.ownerName) payload.ownerName = trunc(shop.ownerName, 100);
  if (shop.username) payload.username = trunc(shop.username, 60);
  if (shop.tagline) payload.tagline = trunc(shop.tagline, 160);
  if (shop.commercialReg) payload.commercialReg = trunc(shop.commercialReg, 40);
  if (shop.taxNumber) payload.taxNumber = trunc(shop.taxNumber, 40);
  if (shop.city) payload.city = trunc(shop.city, 60);
  if (shop.address) payload.address = trunc(shop.address, 200);
  if (shop.phone) payload.phone = trunc(shop.phone, 30);
  if (shop.whatsapp) payload.whatsapp = trunc(shop.whatsapp, 30);
  payload.workshopType = 'thobe';
  if (shop.businessType) payload.businessType = trunc(shop.businessType, 40);
  if (shop.planName) payload.planName = trunc(shop.planName, 80);
  if (typeof shop.planDurationDays === 'number' && shop.planDurationDays >= 0) {
    payload.planDurationDays = shop.planDurationDays;
  }
  if (shop.subscriptionPeriod) payload.subscriptionPeriod = trunc(shop.subscriptionPeriod, 30);
  if (typeof shop.isTrial === 'boolean') payload.isTrial = shop.isTrial;
  if (typeof shop.autoRenew === 'boolean') payload.autoRenew = shop.autoRenew;
  payload.status = shop.isActive === false ? 'suspended' : trunc(shop.status, 30) || 'active';
  if (shop.suspensionReason) payload.suspensionReason = trunc(shop.suspensionReason, 300);
  if (shop.adminNotes) payload.adminNotes = trunc(shop.adminNotes, 500);
  if (typeof shop.maxStaffAllowed === 'number' && shop.maxStaffAllowed >= 0) {
    payload.maxStaffAllowed = shop.maxStaffAllowed;
  }
  if (
    (shop.maxOrdersMonthly as unknown) === 'unlimited' ||
    (typeof shop.maxOrdersMonthly === 'number' && shop.maxOrdersMonthly >= 0)
  ) {
    payload.maxOrdersMonthly = shop.maxOrdersMonthly;
  }
  const cleanFeatures = sanitizeRemoteShopFeatures(shop.featuresEnabled);
  if (cleanFeatures) payload.featuresEnabled = cleanFeatures;
  const cleanProductTypes = sanitizeRemoteProductTypes(shop.availableProductTypes);
  if (cleanProductTypes) payload.availableProductTypes = cleanProductTypes;

  return stripUndefinedDeep(payload);
}

function buildPlatformAccountPayload(
  user: VaultUserRecord,
  existingCreatedAt?: string
): { docId: string; payload: Record<string, unknown> } | null {
  const cleanUsername = trunc(user.username, 40).toLowerCase();
  const cleanHash = typeof user.passwordHash === 'string' ? user.passwordHash.trim() : '';
  if (!VAULT_USERNAME_REGEX.test(cleanUsername) || !VAULT_SCRYPT_REGEX.test(cleanHash)) {
    return null;
  }
  const userId = sanitizeId(user.id, `usr-${cleanUsername}`);
  const shopId = sanitizeId(user.shopId, 'shop');
  const nowIso = new Date().toISOString();
  const role =
    user.role === 'owner' || user.role === 'tailor' || user.role === 'receptionist'
      ? user.role
      : 'tailor';

  const payload: Record<string, unknown> = {
    id: userId,
    name: trunc(user.name, 100) || cleanUsername,
    username: cleanUsername,
    email: trunc(user.email || `${cleanUsername}@tailor.sa`, 120).toLowerCase(),
    role,
    shopId,
    shopName: trunc(user.shopName, 100) || 'مشغل خياطة',
    isActive: user.isActive !== false,
    passwordHash: cleanHash,
    createdAt: trunc(existingCreatedAt || user.createdAt, 64) || nowIso,
    updatedAt: trunc(user.updatedAt || user.createdAt, 64) || nowIso,
    lastSyncedAt: serverTimestamp(),
  };

  const cleanPhone = trunc(user.phone, 30);
  if (cleanPhone) payload.phone = cleanPhone;
  const cleanAvatar = trunc(user.avatar, 500);
  if (cleanAvatar) payload.avatar = cleanAvatar;

  return { docId: userId, payload: stripUndefinedDeep(payload) };
}

export async function syncAdminVaultWithCloud(mode: 'auto' | 'push' | 'pull' = 'auto'): Promise<{
  success: boolean;
  restoredShops: number;
  restoredUsers: number;
  pushedShops: number;
  pushedUsers: number;
  shops?: TailorShop[];
  users?: VaultUserRecord[];
  error?: string;
}> {
  const currentUser = auth.currentUser;
  if (!isAdminGoogleUser(currentUser)) {
    return {
      success: false,
      restoredShops: 0,
      restoredUsers: 0,
      pushedShops: 0,
      pushedUsers: 0,
      error: 'يرجى ربط حساب جوجل الخاص بإدارة المنصة للمزامنة السحابية.',
    };
  }

  let currentOp: OperationType = OperationType.GET;
  let currentPath: string | null = 'platformWorkshops';

  try {
    const serverVault = await fetchAdminVaultFromServer();
    if (!serverVault.success) {
      return {
        success: false,
        restoredShops: 0,
        restoredUsers: 0,
        pushedShops: 0,
        pushedUsers: 0,
        error: serverVault.error || 'تعذر قراءة خزينة الخادم.',
      };
    }

    const serverShops = serverVault.shops || [];
    const serverUsers = serverVault.users || [];

    currentOp = OperationType.LIST;
    currentPath = 'platformWorkshops';
    const [remoteShopsSnap, remoteUsersSnap] = await withTimeout(
      Promise.all([
        getDocs(collection(db, 'platformWorkshops')),
        getDocs(collection(db, 'platformAccounts')),
      ]),
      15_000,
      'firestore_platform_vault_pull'
    );

    const remoteShopsMap = new Map<string, Record<string, any>>();
    remoteShopsSnap.forEach((docSnap) => {
      const data = docSnap.data();
      if (data && typeof data.id === 'string') {
        remoteShopsMap.set(data.id, data);
      }
    });

    const remoteUsersMap = new Map<string, Record<string, any>>();
    remoteUsersSnap.forEach((docSnap) => {
      const data = docSnap.data();
      if (data && typeof data.id === 'string') {
        remoteUsersMap.set(data.id, data);
      }
    });

    const serverShopsMap = new Map(serverShops.map((s) => [s.id, s]));
    const serverUsersMap = new Map(serverUsers.map((u) => [u.id, u]));
    const serverUsernames = new Set(serverUsers.map((u) => u.username.toLowerCase()));

    const toRestoreShops: TailorShop[] = [];
    const toRestoreUsers: VaultUserRecord[] = [];
    const pendingCloudWrites: QueuedBatchWrite[] = [];
    let pushedShops = 0;
    let pushedUsers = 0;

    if (mode !== 'push') {
      for (const [shopId, remote] of remoteShopsMap.entries()) {
        const local = serverShopsMap.get(shopId) as (TailorShop & { updatedAt?: string }) | undefined;
        const remoteTs = parseTs(remote.updatedAt);
        const localTs = parseTs(local?.updatedAt);
        if (!local || remoteTs > localTs) {
          toRestoreShops.push(remote as TailorShop);
        }
      }

      for (const [userId, remote] of remoteUsersMap.entries()) {
        const remoteUsername = typeof remote.username === 'string' ? remote.username.toLowerCase() : '';
        const local = serverUsersMap.get(userId);
        const remoteTs = parseTs(remote.updatedAt || remote.createdAt);
        const localTs = parseTs(local?.updatedAt || local?.createdAt);
        if ((!local && !serverUsernames.has(remoteUsername)) || (local && remoteTs > localTs)) {
          toRestoreUsers.push(remote as VaultUserRecord);
        }
      }
    }

    let finalShops = serverShops;
    let finalUsers: VaultUserRecord[] = serverUsers;

    if (toRestoreShops.length > 0 || toRestoreUsers.length > 0) {
      const restoreRes = await restoreAdminVaultOnServer({
        mode: 'merge',
        shops: toRestoreShops,
        users: toRestoreUsers,
      });
      if (restoreRes.success) {
        const refreshed = await fetchAdminVaultFromServer();
        if (refreshed.success) {
          finalShops = refreshed.shops || finalShops;
          finalUsers = refreshed.users || finalUsers;
        }
      }
    }

    if (mode !== 'pull') {
      for (const s of finalShops) {
        const typedShop = s as TailorShop & { createdAt?: string; updatedAt?: string };
        const remote = remoteShopsMap.get(s.id);
        const payload = buildPlatformWorkshopPayload(typedShop, typeof remote?.createdAt === 'string' ? remote.createdAt : undefined);
        const localSig = computeBusinessSignature(payload);
        const remoteSig = remote ? computeBusinessSignature(remote) : null;
        if (!remote || remoteSig !== localSig) {
          pendingCloudWrites.push({
            ref: doc(db, 'platformWorkshops', sanitizeId(s.id, 'shop')),
            data: payload,
            path: `platformWorkshops/${sanitizeId(s.id, 'shop')}`,
          });
          pushedShops++;
        }
      }

      for (const u of finalUsers) {
        const remote = remoteUsersMap.get(u.id);
        const built = buildPlatformAccountPayload(u, typeof remote?.createdAt === 'string' ? remote.createdAt : undefined);
        if (!built) continue;
        const localSig = computeBusinessSignature(built.payload);
        const remoteSig = remote ? computeBusinessSignature(remote) : null;
        if (!remote || remoteSig !== localSig) {
          pendingCloudWrites.push({
            ref: doc(db, 'platformAccounts', built.docId),
            data: built.payload,
            path: `platformAccounts/${built.docId}`,
          });
          pushedUsers++;
        }
      }

      if (pendingCloudWrites.length > 0) {
        currentOp = OperationType.WRITE;
        await commitBatchWrites(pendingCloudWrites, (p) => {
          currentPath = p;
        });
      }
    }

    return {
      success: true,
      restoredShops: toRestoreShops.length,
      restoredUsers: toRestoreUsers.length,
      pushedShops,
      pushedUsers,
      shops: finalShops,
      users: finalUsers,
    };
  } catch (err) {
    handleFirestoreError(err, currentOp, currentPath);
  }
}

export async function deleteAdminVaultEntityFromCloud(
  kind: 'shop' | 'account',
  id: string
): Promise<void> {
  if (!isAdminGoogleUser(auth.currentUser) || !id) return;
  const col = kind === 'shop' ? 'platformWorkshops' : 'platformAccounts';
  const cleanId = sanitizeId(id);
  const path = `${col}/${cleanId}`;
  try {
    await deleteDoc(doc(db, col, cleanId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
