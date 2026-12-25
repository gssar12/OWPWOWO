/* ============================================================================
 * Order Customer Ratings Storage (#73)
 * Stores post-delivery / ready customer star ratings (1..5) and comments
 * submitted from the Public Order Tracking page and surfaced inside the
 * Tailor's Order Detail modal.
 * ============================================================================ */

import { scheduleMirrorKey } from './unifiedStorageAdapter';

export const ORDER_RATINGS_CHANGE_EVENT = 'ghorzah:orderRatingsChange';
const STORAGE_KEY = 'ghorzah_order_ratings_v1';

export interface OrderCustomerRating {
  orderId: string;
  trackingToken?: string;
  orderNumber?: string;
  rating: number; // 1..5
  comment?: string;
  createdAt: string;
  updatedAt: string;
}

function emitRatingsChange(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(ORDER_RATINGS_CHANGE_EVENT));
  } catch {
    // ignore
  }
}

export function getAllOrderRatings(): OrderCustomerRating[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as OrderCustomerRating[]).filter(
      (item) => item && typeof item === 'object' && typeof item.rating === 'number' && item.rating >= 1 && item.rating <= 5
    );
  } catch {
    return [];
  }
}

export function getOrderRating(
  orderId?: string | null,
  trackingToken?: string | null
): OrderCustomerRating | null {
  if (!orderId && !trackingToken) return null;
  const all = getAllOrderRatings();
  return (
    all.find(
      (item) =>
        (orderId && item.orderId === orderId) ||
        (trackingToken && item.trackingToken && item.trackingToken === trackingToken)
    ) || null
  );
}

export function saveOrderRating(input: {
  orderId: string;
  trackingToken?: string;
  orderNumber?: string;
  rating: number;
  comment?: string;
}): OrderCustomerRating {
  const clampedRating = Math.min(5, Math.max(1, Math.round(Number(input.rating) || 5)));
  const all = getAllOrderRatings();
  const now = new Date().toISOString();
  const existing = all.find(
    (item) =>
      item.orderId === input.orderId ||
      (input.trackingToken && item.trackingToken === input.trackingToken)
  );

  const saved: OrderCustomerRating = {
    orderId: input.orderId,
    trackingToken: input.trackingToken || existing?.trackingToken,
    orderNumber: input.orderNumber || existing?.orderNumber,
    rating: clampedRating,
    comment: input.comment?.trim() || undefined,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  const next = existing
    ? all.map((item) =>
        item.orderId === existing.orderId ||
        (existing.trackingToken && item.trackingToken === existing.trackingToken)
          ? saved
          : item
      )
    : [saved, ...all];

  try {
    const serialized = JSON.stringify(next);
    localStorage.setItem(STORAGE_KEY, serialized);
    scheduleMirrorKey(STORAGE_KEY, serialized);
    emitRatingsChange();
  } catch {
    // ignore storage errors
  }
  return saved;
}
