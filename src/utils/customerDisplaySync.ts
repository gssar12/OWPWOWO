import {
  Order,
  OrderProductType,
  OrderStatus,
  PantsDesignDetails,
  ShirtDesignDetails,
  SuitOrderDetails,
  TailorShop,
  ThobeDesignOptions,
  YalakDesignDetails,
} from '../types';
import type { NecktieStudioDesign } from '../data/necktieOptions';
import { calculateOrderFinancials } from './orderFinancials';

/* ============================================================================
 * Customer Facing Display Live Sync Engine (#17)
 * Syncs the tailor's active studio design or order summary in real time to a
 * second screen / iPad / companion tab via BroadcastChannel + localStorage.
 * Zero network lag, zero server load, works 100% offline as well.
 * ============================================================================ */

const CHANNEL_NAME = 'ghorzah_customer_display_v1';
const STORAGE_PREFIX = 'ghorzah_customer_display_state_v1_';
const LAST_SHOP_KEY = 'ghorzah_customer_display_last_shop_v1';

export type CustomerDisplayMode = 'welcome' | 'studio' | 'order';

export interface CustomerDisplayShopSummary {
  id: string;
  name: string;
  tagline?: string;
  city?: string;
  phone?: string;
  whatsapp?: string;
}

export interface CustomerDisplayStudioPayload {
  garmentType: OrderProductType | 'necktie';
  title: string;
  estimatedPrice?: number;
  notes?: string;
  thobeDesign?: ThobeDesignOptions;
  yalakDesign?: YalakDesignDetails;
  shirtDesign?: ShirtDesignDetails;
  pantsDesign?: PantsDesignDetails;
  suitDetails?: SuitOrderDetails;
  necktieDesign?: NecktieStudioDesign;
}

export interface CustomerDisplayOrderPayload {
  orderId: string;
  orderNumber: string;
  clientName: string;
  garmentType: string;
  type: OrderProductType | 'necktie';
  status: OrderStatus;
  receivedDate?: string;
  deliveryDate?: string;
  fabricDetails?: string;
  fabricColor?: string;
  fabricMeters?: number;
  totalPrice: number;
  paidAmount: number;
  remainingPrice: number;
  isUrgent?: boolean;
  thobeDesign?: ThobeDesignOptions;
  yalakDetails?: YalakDesignDetails;
  shirtDetails?: ShirtDesignDetails;
  pantsDetails?: PantsDesignDetails;
  suitDetails?: SuitOrderDetails;
  necktieDetails?: Order['necktieDetails'];
}

export interface CustomerDisplayState {
  mode: CustomerDisplayMode;
  updatedAt: string;
  shop: CustomerDisplayShopSummary;
  studio?: CustomerDisplayStudioPayload;
  order?: CustomerDisplayOrderPayload;
}

function getStorageKey(shopId: string): string {
  const safeId = (shopId || 'default').trim() || 'default';
  return `${STORAGE_PREFIX}${safeId}`;
}

export function extractShopSummary(shop: TailorShop): CustomerDisplayShopSummary {
  return {
    id: shop?.id || 'default',
    name: shop?.name?.trim() || 'مشغل غُرزة للخياطة',
    tagline: shop?.tagline?.trim() || undefined,
    city: shop?.city?.trim() || undefined,
    phone: shop?.phone?.trim() || undefined,
    whatsapp: shop?.whatsapp?.trim() || undefined,
  };
}

export function buildCustomerDisplayOrderPayload(order: Order): CustomerDisplayOrderPayload {
  const fin = calculateOrderFinancials(order);
  const resolvedType: OrderProductType | 'necktie' =
    order.type ||
    (order.category === 'yalak'
      ? 'yalak'
      : order.category === 'shirt'
      ? 'shirt'
      : order.category === 'pants'
      ? 'pants'
      : order.category === 'suit'
      ? 'suit'
      : order.category === 'necktie'
      ? 'necktie'
      : 'thobe');

  return {
    orderId: order.id,
    orderNumber: order.orderNumber || order.id,
    clientName: order.clientName || 'عميلنا الكريم',
    garmentType: order.garmentType || 'تفصيل مخصص',
    type: resolvedType,
    status: order.status,
    receivedDate: order.receivedDate,
    deliveryDate: order.deliveryDate,
    fabricDetails: order.fabricDetails || order.inventoryFabricName || order.fabricType,
    fabricColor: order.fabricColor || order.inventoryFabricColorName,
    fabricMeters: order.fabricMeters,
    totalPrice: fin.totalPrice,
    paidAmount: fin.totalPaid,
    remainingPrice: fin.remainingPrice,
    isUrgent: order.isUrgent,
    thobeDesign: order.thobeDesign,
    yalakDetails: order.yalakDetails,
    shirtDetails: order.shirtDetails,
    pantsDetails: order.pantsDetails,
    suitDetails: order.suitDetails,
    necktieDetails: order.necktieDetails,
  };
}

export function publishCustomerDisplayState(state: CustomerDisplayState): void {
  if (typeof window === 'undefined') return;
  const shopId = state.shop?.id || 'default';
  const payload: CustomerDisplayState = {
    ...state,
    updatedAt: state.updatedAt || new Date().toISOString(),
  };

  try {
    localStorage.setItem(getStorageKey(shopId), JSON.stringify(payload));
    localStorage.setItem(LAST_SHOP_KEY, shopId);
  } catch {
    // ignore quota errors
  }

  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ type: 'DISPLAY_STATE', shopId, state: payload });
      ch.close();
    }
  } catch {
    // fallback handled by localStorage storage event
  }

  try {
    window.dispatchEvent(
      new CustomEvent('ghorzah:customerDisplayUpdate', { detail: { shopId, state: payload } })
    );
  } catch {
    // ignore
  }
}

export function readCustomerDisplayState(shopId?: string): CustomerDisplayState | null {
  if (typeof window === 'undefined') return null;
  try {
    const resolvedId =
      (shopId || '').trim() ||
      localStorage.getItem(LAST_SHOP_KEY) ||
      'default';
    const raw = localStorage.getItem(getStorageKey(resolvedId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.mode) return null;
    return parsed as CustomerDisplayState;
  } catch {
    return null;
  }
}

export function subscribeCustomerDisplay(
  shopId: string | undefined,
  onUpdate: (state: CustomerDisplayState) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  const matchesShop = (incomingShopId?: string) => {
    if (!shopId || !incomingShopId) return true;
    return shopId === incomingShopId;
  };

  let channel: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (event) => {
        const msg = event.data;
        if (msg?.type === 'DISPLAY_STATE' && msg.state && matchesShop(msg.shopId)) {
          onUpdate(msg.state as CustomerDisplayState);
        }
      };
    }
  } catch {
    channel = null;
  }

  const handleStorage = (event: StorageEvent) => {
    if (!event.key || !event.newValue) return;
    if (!event.key.startsWith(STORAGE_PREFIX)) return;
    const keyShopId = event.key.slice(STORAGE_PREFIX.length);
    if (!matchesShop(keyShopId)) return;
    try {
      const parsed = JSON.parse(event.newValue);
      if (parsed && parsed.mode) {
        onUpdate(parsed as CustomerDisplayState);
      }
    } catch {
      // ignore invalid JSON
    }
  };

  const handleLocalCustomEvent = (event: Event) => {
    const detail = (event as CustomEvent<{ shopId?: string; state?: CustomerDisplayState }>).detail;
    if (detail?.state && matchesShop(detail.shopId)) {
      onUpdate(detail.state);
    }
  };

  window.addEventListener('storage', handleStorage);
  window.addEventListener('ghorzah:customerDisplayUpdate', handleLocalCustomEvent);

  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener('ghorzah:customerDisplayUpdate', handleLocalCustomEvent);
    if (channel) {
      try {
        channel.close();
      } catch {
        // ignore
      }
    }
  };
}

export function parseCustomerDisplayRouteFromLocation(): { active: boolean; shopId?: string } {
  if (typeof window === 'undefined') return { active: false };
  const hash = (window.location.hash || '').replace(/^#\/?/, '');
  if (!hash.startsWith('customer-display')) {
    return { active: false };
  }
  const qIndex = hash.indexOf('?');
  if (qIndex === -1) return { active: true };
  const params = new URLSearchParams(hash.slice(qIndex + 1));
  return {
    active: true,
    shopId: params.get('shop') || undefined,
  };
}

export function getCustomerDisplayUrl(shopId?: string): string {
  if (typeof window === 'undefined') return '#customer-display';
  const base = `${window.location.origin}${window.location.pathname}`;
  const query = shopId ? `?shop=${encodeURIComponent(shopId)}` : '';
  return `${base}#customer-display${query}`;
}
