import { Order, PublicOrderTrackingData, TailorShop } from '../types';
import { getShopProfile } from './authStorage';
import { getAdminShops } from './adminStorage';
import { getPreferredAuthHeader } from './sessionTokens';
import { getStoredOrders } from './storage';
import {
  buildPublicOrderTrackingPayload,
  isValidTrackingToken,
} from './trackingUtils';
import { fetchWithTimeout, withTimeout } from './offlineAuth';

const TRACKING_SYNC_QUEUE_KEY = 'ghorzah_pending_tracking_sync_v1';

interface PendingTrackingSyncItem {
  id: string;
  kind: 'upsert' | 'delete';
  workshopId: string;
  record?: PublicOrderTrackingData;
  trackingToken?: string;
  queuedAt: string;
}

function dispatchOfflineSyncQueueChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('offlineSyncQueueChanged'));
  }
}

function readPendingTrackingQueue(): PendingTrackingSyncItem[] {
  try {
    const raw = localStorage.getItem(TRACKING_SYNC_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePendingTrackingQueue(items: PendingTrackingSyncItem[]): void {
  try {
    if (items.length === 0) {
      localStorage.removeItem(TRACKING_SYNC_QUEUE_KEY);
    } else {
      localStorage.setItem(TRACKING_SYNC_QUEUE_KEY, JSON.stringify(items.slice(-300)));
    }
    dispatchOfflineSyncQueueChanged();
  } catch {
    // ignore storage quota errors
  }
}

function enqueueTrackingSyncItem(item: Omit<PendingTrackingSyncItem, 'id' | 'queuedAt'>): void {
  const queue = readPendingTrackingQueue();
  const dedupeToken = item.trackingToken || item.record?.trackingToken || item.record?.orderNumber;
  const filtered = dedupeToken
    ? queue.filter(
        (existing) =>
          (existing.trackingToken || existing.record?.trackingToken || existing.record?.orderNumber) !==
          dedupeToken
      )
    : queue;
  filtered.push({
    ...item,
    id: `trk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    queuedAt: new Date().toISOString(),
  });
  writePendingTrackingQueue(filtered);
}

function removeQueuedTrackingByTokens(tokens: string[]): void {
  if (tokens.length === 0) return;
  const tokenSet = new Set(tokens);
  const queue = readPendingTrackingQueue();
  const remaining = queue.filter((item) => {
    const t = item.trackingToken || item.record?.trackingToken;
    return !t || !tokenSet.has(t);
  });
  if (remaining.length !== queue.length) {
    writePendingTrackingQueue(remaining);
  }
}

export function getPendingTrackingSyncCount(): number {
  return readPendingTrackingQueue().length;
}

let trackingFlushInFlight: Promise<number> | null = null;

export async function flushPendingTrackingSync(): Promise<number> {
  if (trackingFlushInFlight) return trackingFlushInFlight;
  const tokenHeader = getPreferredAuthHeader();
  if (!tokenHeader) return 0;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 0;

  trackingFlushInFlight = (async () => {
    const queue = readPendingTrackingQueue();
    if (queue.length === 0) return 0;

    let synced = 0;
    const remaining: PendingTrackingSyncItem[] = [];

    for (const item of queue) {
      try {
        if (item.kind === 'upsert' && item.record) {
          const res = await fetchWithTimeout(
            `/api/workshops/${encodeURIComponent(item.workshopId || 'shop-main')}/tracking`,
            {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${tokenHeader}`,
              },
              body: JSON.stringify({ record: item.record }),
            },
            8000
          );
          if (res.ok) {
            synced++;
          } else {
            remaining.push(item);
          }
        } else if (item.kind === 'delete' && isValidTrackingToken(item.trackingToken)) {
          const res = await fetchWithTimeout(
            `/api/workshops/${encodeURIComponent(item.workshopId || 'shop-main')}/tracking/${encodeURIComponent(item.trackingToken)}`,
            {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${tokenHeader}` },
            },
            8000
          );
          if (res.ok || res.status === 404) {
            synced++;
          } else {
            remaining.push(item);
          }
        }
      } catch {
        remaining.push(item);
      }
    }

    if (remaining.length !== queue.length) {
      writePendingTrackingQueue(remaining);
    }
    return synced;
  })();

  try {
    return await trackingFlushInFlight;
  } finally {
    trackingFlushInFlight = null;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void flushPendingTrackingSync();
  });
}

function resolveShopForOrder(order: Order, explicitShop?: TailorShop | null): TailorShop | null {
  if (explicitShop && (!order.workshopId || explicitShop.id === order.workshopId)) {
    return explicitShop;
  }
  const activeProfile = getShopProfile();
  if (activeProfile && (!order.workshopId || activeProfile.id === order.workshopId)) {
    return activeProfile;
  }
  if (order.workshopId) {
    const adminShops = getAdminShops();
    const matched = adminShops.find((s) => s.id === order.workshopId);
    if (matched) return matched;
  }
  return explicitShop || activeProfile || null;
}

export async function syncSingleOrderTrackingToServer(
  order: Order,
  shop?: TailorShop | null
): Promise<boolean> {
  const tokenHeader = getPreferredAuthHeader();
  if (!order?.id) return false;

  const resolvedShop = resolveShopForOrder(order, shop);
  const workshopId = order.workshopId || resolvedShop?.id || 'shop-main';
  const payload = buildPublicOrderTrackingPayload(order, resolvedShop);

  if (!tokenHeader || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    enqueueTrackingSyncItem({
      kind: 'upsert',
      workshopId,
      record: payload,
      trackingToken: payload.trackingToken,
    });
    return false;
  }

  try {
    const res = await fetchWithTimeout(
      `/api/workshops/${encodeURIComponent(workshopId)}/tracking`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenHeader}`,
        },
        body: JSON.stringify({ record: payload }),
      },
      8000
    );
    if (res.ok) {
      if (payload.trackingToken) removeQueuedTrackingByTokens([payload.trackingToken]);
      return true;
    }
    enqueueTrackingSyncItem({
      kind: 'upsert',
      workshopId,
      record: payload,
      trackingToken: payload.trackingToken,
    });
    return false;
  } catch {
    enqueueTrackingSyncItem({
      kind: 'upsert',
      workshopId,
      record: payload,
      trackingToken: payload.trackingToken,
    });
    return false;
  }
}

export async function syncWorkshopTrackingsToServer(
  orders: Order[],
  shop?: TailorShop | null
): Promise<boolean> {
  const tokenHeader = getPreferredAuthHeader();
  if (!Array.isArray(orders) || orders.length === 0) return false;

  const workshopId = shop?.id || orders[0]?.workshopId || 'shop-main';
  const records = orders
    .filter((o) => Boolean(o?.id))
    .slice(0, 500)
    .map((o) => buildPublicOrderTrackingPayload(o, resolveShopForOrder(o, shop)));

  if (records.length === 0) return false;

  if (!tokenHeader || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    records.forEach((record) =>
      enqueueTrackingSyncItem({
        kind: 'upsert',
        workshopId,
        record,
        trackingToken: record.trackingToken,
      })
    );
    return false;
  }

  try {
    const res = await fetchWithTimeout(
      `/api/workshops/${encodeURIComponent(workshopId)}/tracking`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenHeader}`,
        },
        body: JSON.stringify({ records }),
      },
      10000
    );
    if (res.ok) {
      removeQueuedTrackingByTokens(records.map((r) => r.trackingToken).filter(Boolean));
      return true;
    }
    records.forEach((record) =>
      enqueueTrackingSyncItem({
        kind: 'upsert',
        workshopId,
        record,
        trackingToken: record.trackingToken,
      })
    );
    return false;
  } catch {
    records.forEach((record) =>
      enqueueTrackingSyncItem({
        kind: 'upsert',
        workshopId,
        record,
        trackingToken: record.trackingToken,
      })
    );
    return false;
  }
}

export async function deleteOrderTrackingOnServer(
  workshopId: string,
  trackingToken?: string
): Promise<void> {
  if (!isValidTrackingToken(trackingToken)) return;
  const tokenHeader = getPreferredAuthHeader();
  if (!tokenHeader || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    enqueueTrackingSyncItem({
      kind: 'delete',
      workshopId: workshopId || 'shop-main',
      trackingToken,
    });
    return;
  }

  try {
    const res = await fetchWithTimeout(
      `/api/workshops/${encodeURIComponent(workshopId || 'shop-main')}/tracking/${encodeURIComponent(trackingToken)}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${tokenHeader}`,
        },
      },
      8000
    );
    if (res.ok || res.status === 404) {
      removeQueuedTrackingByTokens([trackingToken]);
    } else {
      enqueueTrackingSyncItem({
        kind: 'delete',
        workshopId: workshopId || 'shop-main',
        trackingToken,
      });
    }
  } catch {
    enqueueTrackingSyncItem({
      kind: 'delete',
      workshopId: workshopId || 'shop-main',
      trackingToken,
    });
  }
}

export async function fetchPublicOrderTracking(
  rawToken: string
): Promise<{ data: PublicOrderTrackingData | null; source: 'server' | 'cloud' | 'local' | 'none' }> {
  const token = (rawToken || '').trim();
  if (!isValidTrackingToken(token)) {
    return { data: null, source: 'none' };
  }

  // 1. Authoritative cross-device Express tracking endpoint
  try {
    const res = await fetchWithTimeout(
      `/api/public/track/${encodeURIComponent(token)}`,
      {
        method: 'GET',
        cache: 'no-store',
      },
      6000
    );
    if (res.ok) {
      const json = await res.json();
      if (json?.success && json?.tracking) {
        return { data: json.tracking as PublicOrderTrackingData, source: 'server' };
      }
    }
  } catch {
    // Fall back to Firestore or local preview
  }

  // 2. Secondary cross-device Firestore publicTracking document (dynamically loaded so Firebase stays off initial bundle)
  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    try {
      const [{ doc, getDoc }, { db }] = await Promise.all([
        import('firebase/firestore'),
        import('../lib/firebase'),
      ]);
      const snap = db ? await withTimeout(getDoc(doc(db, 'publicTracking', token)), 6000, 'public_tracking_read') : null;
      if (snap?.exists()) {
        const raw = snap.data() as Record<string, any>;
        if (raw && isValidTrackingToken(raw.trackingToken)) {
          if (raw.thobeDesign && raw.thobeDesign.__productKind === 'shirt') {
            const { __productKind: _k, ...shirtRest } = raw.thobeDesign;
            const unwrapped: PublicOrderTrackingData = {
              ...(raw as PublicOrderTrackingData),
              type: 'shirt',
              thobeDesign: undefined,
              shirtDetails: shirtRest as PublicOrderTrackingData['shirtDetails'],
            };
            return { data: unwrapped, source: 'cloud' };
          }
          if (raw.thobeDesign && raw.thobeDesign.__productKind === 'pants') {
            const { __productKind: _k, ...pantsRest } = raw.thobeDesign;
            const unwrapped: PublicOrderTrackingData = {
              ...(raw as PublicOrderTrackingData),
              type: 'pants',
              thobeDesign: undefined,
              pantsDetails: pantsRest as PublicOrderTrackingData['pantsDetails'],
            };
            return { data: unwrapped, source: 'cloud' };
          }
          if (raw.thobeDesign && raw.thobeDesign.__productKind === 'suit') {
            const { __productKind: _k, ...suitRest } = raw.thobeDesign;
            const unwrapped: PublicOrderTrackingData = {
              ...(raw as PublicOrderTrackingData),
              type: 'suit',
              thobeDesign: undefined,
              suitDetails: suitRest as PublicOrderTrackingData['suitDetails'],
            };
            return { data: unwrapped, source: 'cloud' };
          }
          if (raw.thobeDesign && raw.thobeDesign.__productKind === 'necktie') {
            const { __productKind: _k, ...necktieRest } = raw.thobeDesign;
            const unwrapped: PublicOrderTrackingData = {
              ...(raw as PublicOrderTrackingData),
              type: 'necktie',
              thobeDesign: undefined,
              necktieDetails: necktieRest as PublicOrderTrackingData['necktieDetails'],
            };
            return { data: unwrapped, source: 'cloud' };
          }
          return { data: raw as PublicOrderTrackingData, source: 'cloud' };
        }
      }
    } catch {
      // Public client may be offline or Firestore may not have a synced doc yet
    }
  }

  // 3. Same-browser offline/demo fallback (for tailor preview before cloud/server sync)
  try {
    const localOrders = getStoredOrders();
    const matched = localOrders.find((o) => o.trackingToken === token);
    if (matched) {
      const resolvedShop = resolveShopForOrder(matched);
      return {
        data: buildPublicOrderTrackingPayload(matched, resolvedShop),
        source: 'local',
      };
    }
  } catch {
    // ignore storage errors
  }

  return { data: null, source: 'none' };
}
