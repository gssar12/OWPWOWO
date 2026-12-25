import { Client, Order } from '../types';
import { getCurrencySymbol } from './currency';
import { scheduleMirrorKey } from './unifiedStorageAdapter';

/* ============================================================================
 * Temporary Trash / Soft-Delete Storage (#30)
 * Keeps deleted orders and clients recoverable for 30 days per workshop,
 * with automatic expiry cleanup and zero impact on main records or schema.
 * ============================================================================ */

export const TRASH_RETENTION_DAYS = 30;
const TRASH_RETENTION_MS = TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;
export const TRASH_CHANGE_EVENT = 'ghorzah:trashChange';

export type TrashItemType = 'order' | 'client';

export interface TrashBinEntry {
  id: string;
  itemType: TrashItemType;
  itemId: string;
  title: string;
  subtitle: string;
  meta?: string;
  data: Order | Client;
  deletedAt: string;
  expiresAt: string;
  deletedBy: string;
  workshopId: string;
}

function getTrashKey(workshopId: string): string {
  const safeId = (workshopId || 'default').trim() || 'default';
  return `ghorzah_trash_bin_v1_${safeId}`;
}

function emitTrashChange(workshopId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(TRASH_CHANGE_EVENT, { detail: { workshopId } }));
  } catch {
    // ignore event errors
  }
}

function saveEntries(workshopId: string, entries: TrashBinEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    const key = getTrashKey(workshopId);
    const serialized = JSON.stringify(entries);
    localStorage.setItem(key, serialized);
    scheduleMirrorKey(key, serialized);
    emitTrashChange(workshopId);
  } catch {
    // storage quota fallback: trim oldest entries if needed
    try {
      const trimmed = entries.slice(0, Math.max(10, Math.floor(entries.length / 2)));
      const key = getTrashKey(workshopId);
      const serialized = JSON.stringify(trimmed);
      localStorage.setItem(key, serialized);
      scheduleMirrorKey(key, serialized);
      emitTrashChange(workshopId);
    } catch {
      // ignore
    }
  }
}

export function getTrashEntries(workshopId: string): TrashBinEntry[] {
  if (typeof window === 'undefined' || !workshopId) return [];
  try {
    const raw = localStorage.getItem(getTrashKey(workshopId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const now = Date.now();
    const valid: TrashBinEntry[] = [];
    let purgedExpired = false;

    for (const item of parsed) {
      if (!item || typeof item !== 'object' || !item.id || !item.itemType || !item.data) {
        purgedExpired = true;
        continue;
      }
      const expMs = Date.parse(item.expiresAt);
      if (Number.isFinite(expMs) && expMs <= now) {
        purgedExpired = true;
        continue;
      }
      valid.push(item as TrashBinEntry);
    }

    valid.sort((a, b) => Date.parse(b.deletedAt) - Date.parse(a.deletedAt));

    if (purgedExpired) {
      const key = getTrashKey(workshopId);
      const serialized = JSON.stringify(valid);
      localStorage.setItem(key, serialized);
      scheduleMirrorKey(key, serialized);
    }

    return valid;
  } catch {
    return [];
  }
}

export function getTrashCount(workshopId: string): number {
  return getTrashEntries(workshopId).length;
}

export function moveOrderToTrash(
  order: Order,
  workshopId: string,
  deletedBy = 'مدير المشغل'
): TrashBinEntry {
  const now = Date.now();
  const currency = getCurrencySymbol();
  const entry: TrashBinEntry = {
    id: `trash-ord-${order.id}-${now}`,
    itemType: 'order',
    itemId: order.id,
    title: `#${order.orderNumber || order.id} · ${order.clientName || 'عميل'}`,
    subtitle: `${order.garmentType || 'طلب تفصيل'} · ${Number(order.totalPrice || 0).toLocaleString('en-US')} ${currency}`,
    meta: order.deliveryDate ? `موعد التسليم: ${order.deliveryDate}` : undefined,
    data: order,
    deletedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + TRASH_RETENTION_MS).toISOString(),
    deletedBy,
    workshopId,
  };

  const existing = getTrashEntries(workshopId).filter(
    (e) => !(e.itemType === 'order' && e.itemId === order.id)
  );
  saveEntries(workshopId, [entry, ...existing]);
  return entry;
}

export function moveClientToTrash(
  client: Client,
  workshopId: string,
  deletedBy = 'مدير المشغل'
): TrashBinEntry {
  const now = Date.now();
  const entry: TrashBinEntry = {
    id: `trash-cli-${client.id}-${now}`,
    itemType: 'client',
    itemId: client.id,
    title: client.name || 'عميل بدون اسم',
    subtitle: client.phone ? `الجوال: ${client.phone}` : 'بدون رقم جوال',
    meta: client.city || client.address || undefined,
    data: client,
    deletedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + TRASH_RETENTION_MS).toISOString(),
    deletedBy,
    workshopId,
  };

  const existing = getTrashEntries(workshopId).filter(
    (e) => !(e.itemType === 'client' && e.itemId === client.id)
  );
  saveEntries(workshopId, [entry, ...existing]);
  return entry;
}

export function removeTrashEntry(workshopId: string, entryId: string): TrashBinEntry[] {
  const next = getTrashEntries(workshopId).filter((e) => e.id !== entryId);
  saveEntries(workshopId, next);
  return next;
}

export function clearAllTrash(workshopId: string): void {
  saveEntries(workshopId, []);
}

export function getTrashRemainingDays(expiresAt: string): number {
  const diff = Date.parse(expiresAt) - Date.now();
  if (!Number.isFinite(diff) || diff <= 0) return 0;
  return Math.max(1, Math.ceil(diff / (24 * 60 * 60 * 1000)));
}
