import { Order, TailorShop } from '../types';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { calculateOrderFinancials } from './orderFinancials';
import { getCurrencySymbol } from './currency';
import { scheduleMirrorKey } from './unifiedStorageAdapter';

/* ============================================================================
 * Family & Occasion Group Orders Storage + Unified Invoice Exporter (#33)
 * Links multiple orders/people under one unified group for weddings, Eid,
 * family tailoring, or corporate orders — with combined financial tracking,
 * batch progress, WhatsApp summary, and high-DPI unified PNG invoice.
 * ============================================================================ */

export const FAMILY_GROUPS_CHANGE_EVENT = 'ghorzah:familyGroupsChange';

export type FamilyGroupOccasion = 'wedding' | 'eid' | 'family' | 'corporate' | 'other';

export const FAMILY_OCCASION_LABELS: Record<FamilyGroupOccasion, string> = {
  wedding: 'مناسبة زواج',
  eid: 'تفصيل عيد',
  family: 'طلبات عائلة',
  corporate: 'مجموعة / جهة',
  other: 'مناسبة خاصة',
};

export interface FamilyOrderGroup {
  id: string;
  workshopId: string;
  branchId?: string;
  name: string;
  occasion: FamilyGroupOccasion;
  leadClientName: string;
  leadClientPhone?: string;
  targetDeliveryDate?: string;
  orderIds: string[];
  discountAmount?: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FamilyGroupSummary {
  linkedOrders: Order[];
  ordersCount: number;
  readyOrDeliveredCount: number;
  deliveredCount: number;
  progressPercent: number;
  subtotal: number;
  discountAmount: number;
  netTotal: number;
  totalPaid: number;
  remainingAmount: number;
}

function getStorageKey(workshopId: string): string {
  const safe = (workshopId || 'default').trim() || 'default';
  return `ghorzah_family_groups_v1_${safe}`;
}

function emitGroupsChange(workshopId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(FAMILY_GROUPS_CHANGE_EVENT, { detail: { workshopId } }));
  } catch {
    // ignore
  }
}

export function getFamilyGroups(workshopId: string): FamilyOrderGroup[] {
  if (typeof window === 'undefined' || !workshopId) return [];
  try {
    const raw = localStorage.getItem(getStorageKey(workshopId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as FamilyOrderGroup[])
      .filter((g) => g && typeof g === 'object' && g.id && g.name)
      .sort((a, b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt));
  } catch {
    return [];
  }
}

export function saveFamilyGroups(workshopId: string, groups: FamilyOrderGroup[]): void {
  if (typeof window === 'undefined' || !workshopId) return;
  try {
    const key = getStorageKey(workshopId);
    const serialized = JSON.stringify(groups);
    localStorage.setItem(key, serialized);
    scheduleMirrorKey(key, serialized);
    emitGroupsChange(workshopId);
  } catch {
    // ignore storage quota errors
  }
}

export function upsertFamilyGroup(
  workshopId: string,
  groupInput: Omit<FamilyOrderGroup, 'id' | 'workshopId' | 'createdAt' | 'updatedAt'> & {
    id?: string;
  }
): FamilyOrderGroup {
  const existing = getFamilyGroups(workshopId);
  const now = new Date().toISOString();
  const existingItem = groupInput.id ? existing.find((g) => g.id === groupInput.id) : undefined;

  const saved: FamilyOrderGroup = {
    id: existingItem?.id || `fgrp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    workshopId,
    branchId: groupInput.branchId || existingItem?.branchId,
    name: groupInput.name.trim(),
    occasion: groupInput.occasion,
    leadClientName: groupInput.leadClientName.trim(),
    leadClientPhone: groupInput.leadClientPhone?.trim() || undefined,
    targetDeliveryDate: groupInput.targetDeliveryDate || undefined,
    orderIds: Array.from(new Set(groupInput.orderIds.filter(Boolean))),
    discountAmount: Math.max(0, Number(groupInput.discountAmount || 0)),
    notes: groupInput.notes?.trim() || undefined,
    createdAt: existingItem?.createdAt || now,
    updatedAt: now,
  };

  const next = existingItem
    ? existing.map((g) => (g.id === saved.id ? saved : g))
    : [saved, ...existing];
  saveFamilyGroups(workshopId, next);
  return saved;
}

export function deleteFamilyGroup(workshopId: string, groupId: string): FamilyOrderGroup[] {
  const next = getFamilyGroups(workshopId).filter((g) => g.id !== groupId);
  saveFamilyGroups(workshopId, next);
  return next;
}

export function linkOrdersToFamilyGroup(
  workshopId: string,
  groupId: string | null | undefined,
  orderIds: string[]
): FamilyOrderGroup | null {
  if (!workshopId || !orderIds.length) return null;
  const cleanOrderIds = Array.from(new Set(orderIds.filter(Boolean)));
  if (!cleanOrderIds.length) return null;

  const existing = getFamilyGroups(workshopId);
  if (!existing.length) return null;

  const idSet = new Set(cleanOrderIds);
  const now = new Date().toISOString();
  let matchedGroup: FamilyOrderGroup | null = null;
  let changed = false;

  const next = existing.map((group) => {
    const filtered = group.orderIds.filter((id) => !idSet.has(id));
    if (groupId && group.id === groupId) {
      const merged = Array.from(new Set([...filtered, ...cleanOrderIds]));
      if (merged.length !== group.orderIds.length || merged.some((id, idx) => id !== group.orderIds[idx])) {
        changed = true;
      }
      matchedGroup = { ...group, orderIds: merged, updatedAt: now };
      return matchedGroup;
    }
    if (filtered.length !== group.orderIds.length) {
      changed = true;
      return { ...group, orderIds: filtered, updatedAt: now };
    }
    return group;
  });

  if (changed) {
    saveFamilyGroups(workshopId, next);
  }
  return matchedGroup;
}

export function buildOrderToFamilyGroupMap(
  workshopId: string
): Record<string, { id: string; name: string; occasion: FamilyGroupOccasion }> {
  const map: Record<string, { id: string; name: string; occasion: FamilyGroupOccasion }> = {};
  if (!workshopId) return map;
  const groups = getFamilyGroups(workshopId);
  for (const g of groups) {
    for (const orderId of g.orderIds) {
      if (orderId && !map[orderId]) {
        map[orderId] = { id: g.id, name: g.name, occasion: g.occasion };
      }
    }
  }
  return map;
}

export function computeFamilyGroupSummary(
  group: FamilyOrderGroup,
  allOrders: Order[]
): FamilyGroupSummary {
  const orderMap = new Map<string, Order>();
  for (const o of allOrders) {
    orderMap.set(o.id, o);
  }

  const linkedOrders: Order[] = [];
  for (const id of group.orderIds) {
    const found = orderMap.get(id);
    if (found) linkedOrders.push(found);
  }

  let subtotal = 0;
  let totalPaid = 0;
  let readyOrDeliveredCount = 0;
  let deliveredCount = 0;

  for (const order of linkedOrders) {
    const fin = calculateOrderFinancials(order);
    subtotal += fin.totalPrice;
    totalPaid += fin.totalPaid;
    if (order.status === 'ready' || order.status === 'delivered') {
      readyOrDeliveredCount++;
    }
    if (order.status === 'delivered') {
      deliveredCount++;
    }
  }

  const discountAmount = Math.min(subtotal, Math.max(0, Number(group.discountAmount || 0)));
  const netTotal = Math.max(0, subtotal - discountAmount);
  const remainingAmount = Math.max(0, netTotal - totalPaid);
  const progressPercent =
    linkedOrders.length > 0
      ? Math.round((readyOrDeliveredCount / linkedOrders.length) * 100)
      : 0;

  return {
    linkedOrders,
    ordersCount: linkedOrders.length,
    readyOrDeliveredCount,
    deliveredCount,
    progressPercent,
    subtotal,
    discountAmount,
    netTotal,
    totalPaid,
    remainingAmount,
  };
}

export function buildFamilyGroupWhatsAppSummary(
  group: FamilyOrderGroup,
  allOrders: Order[],
  shop: TailorShop
): string {
  const s = computeFamilyGroupSummary(group, allOrders);
  const cur = getCurrencySymbol();
  const lines: string[] = [
    `*${shop?.name || 'مشغل غُرزة'}* — ملخص مجموعة *${group.name}*`,
    `المناسبة: ${FAMILY_OCCASION_LABELS[group.occasion] || 'مناسبة'}`,
    `المسؤول: ${group.leadClientName}`,
    group.targetDeliveryDate ? `موعد التسليم المستهدف: ${group.targetDeliveryDate}` : '',
    `الجاهزية: ${s.readyOrDeliveredCount} من ${s.ordersCount} (${s.progressPercent}%)`,
    '——————————————',
    ...s.linkedOrders.map((o, idx) => {
      const fin = calculateOrderFinancials(o);
      const st = ORDER_STATUS_CONFIG[o.status]?.label || o.status;
      return `${idx + 1}. #${o.orderNumber} · ${o.clientName} (${o.garmentType}) — ${fin.totalPrice} ${cur} [${st}]`;
    }),
    '——————————————',
    `الإجمالي قبل الخصم: ${s.subtotal.toLocaleString('en-US')} ${cur}`,
    s.discountAmount > 0 ? `خصم المجموعة: -${s.discountAmount.toLocaleString('en-US')} ${cur}` : '',
    `*الصافي الإجمالي: ${s.netTotal.toLocaleString('en-US')} ${cur}*`,
    `المدفوع: ${s.totalPaid.toLocaleString('en-US')} ${cur}`,
    `*المتبقي عند الاستلام: ${s.remainingAmount.toLocaleString('en-US')} ${cur}*`,
  ];
  return lines.filter(Boolean).join('\n');
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export async function generateFamilyGroupInvoicePng(
  group: FamilyOrderGroup,
  allOrders: Order[],
  shop: TailorShop
): Promise<{ dataUrl: string; blob: Blob | null }> {
  const summary = computeFamilyGroupSummary(group, allOrders);
  const currency = getCurrencySymbol();
  const rows = summary.linkedOrders.slice(0, 14);

  const width = 1080;
  const pad = 52;
  const contentW = width - pad * 2;
  const rowH = 68;
  const height = Math.max(960, 680 + rows.length * rowH);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const fontStack = '"Cairo", "Tajawal", "Segoe UI", Tahoma, Arial, sans-serif';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#C97B3A';
  ctx.fillRect(0, 0, width, 10);

  // Header
  ctx.fillStyle = '#0F1B23';
  ctx.fillRect(0, 10, width, 195);

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 38px ${fontStack}`;
  ctx.fillText(shop?.name || 'مشغل غُرزة للخياطة', width - pad, 82);

  ctx.fillStyle = '#E5C39E';
  ctx.font = `700 21px ${fontStack}`;
  ctx.fillText(`فاتورة مجموعة موحدة · ${FAMILY_OCCASION_LABELS[group.occasion]}`, width - pad, 124);

  if (shop?.phone || shop?.city) {
    ctx.fillStyle = '#CBD5E1';
    ctx.font = `600 18px ${fontStack}`;
    ctx.fillText([shop.city, shop.phone].filter(Boolean).join(' · '), width - pad, 162);
  }

  // Group Badge Left
  drawRoundedRect(ctx, pad, 48, 310, 114, 18);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(229,148,77,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#F0B173';
  ctx.font = `700 19px ${fontStack}`;
  ctx.fillText('إجمالي الطلبات المرتبطة', pad + 155, 86);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 32px ${fontStack}`;
  ctx.fillText(`${summary.ordersCount} طلبات`, pad + 155, 134);

  // Group Info Card
  let y = 236;
  drawRoundedRect(ctx, pad, y, contentW, 126, 20);
  ctx.fillStyle = '#F6F1E7';
  ctx.fill();
  ctx.strokeStyle = '#D7DFE5';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.fillStyle = '#52606A';
  ctx.font = `700 18px ${fontStack}`;
  ctx.fillText('اسم المجموعة / العائلة', width - pad - 24, y + 36);
  ctx.fillStyle = '#111820';
  ctx.font = `900 28px ${fontStack}`;
  ctx.fillText(group.name, width - pad - 24, y + 76, contentW * 0.56);
  ctx.fillStyle = '#52606A';
  ctx.font = `700 18px ${fontStack}`;
  ctx.fillText(
    `المسؤول: ${group.leadClientName}${group.leadClientPhone ? ` · ${group.leadClientPhone}` : ''}`,
    width - pad - 24,
    y + 108,
    contentW * 0.56
  );

  ctx.textAlign = 'left';
  ctx.fillStyle = '#111820';
  ctx.font = `800 20px ${fontStack}`;
  ctx.fillText(
    `التسليم المستهدف: ${group.targetDeliveryDate || 'حسب كل طلب'}`,
    pad + 24,
    y + 48
  );
  ctx.fillStyle = '#C97B3A';
  ctx.font = `800 20px ${fontStack}`;
  ctx.fillText(
    `الجاهزية: ${summary.readyOrDeliveredCount} من ${summary.ordersCount} (${summary.progressPercent}%)`,
    pad + 24,
    y + 92
  );

  // Table Header
  y += 154;
  drawRoundedRect(ctx, pad, y, contentW, 52, 12);
  ctx.fillStyle = '#0F1B23';
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 19px ${fontStack}`;
  ctx.textAlign = 'right';
  ctx.fillText('العميل والتفصيل', width - pad - 20, y + 34);
  ctx.textAlign = 'center';
  ctx.fillText('رقم الطلب والحالة', pad + 310, y + 34);
  ctx.textAlign = 'left';
  ctx.fillText('المبلغ', pad + 20, y + 34);

  y += 58;

  rows.forEach((order, idx) => {
    const fin = calculateOrderFinancials(order);
    if (idx % 2 === 1) {
      drawRoundedRect(ctx, pad, y, contentW, rowH, 10);
      ctx.fillStyle = '#F6F1E7';
      ctx.fill();
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = '#111820';
    ctx.font = `800 20px ${fontStack}`;
    ctx.fillText(order.clientName || 'عميل', width - pad - 20, y + 28, 420);
    ctx.fillStyle = '#52606A';
    ctx.font = `600 16px ${fontStack}`;
    ctx.fillText(order.garmentType || 'تفصيل', width - pad - 20, y + 54, 420);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#111820';
    ctx.font = `700 17px ${fontStack}`;
    const stLabel = ORDER_STATUS_CONFIG[order.status]?.label || order.status;
    ctx.fillText(`${order.orderNumber} · ${stLabel}`, pad + 310, y + 40, 260);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#111820';
    ctx.font = `900 20px ${fontStack}`;
    ctx.fillText(`${fin.totalPrice.toLocaleString('en-US')} ${currency}`, pad + 20, y + 40);

    y += rowH;
  });

  // Combined Financial Summary
  y += 24;
  const hasDiscount = summary.discountAmount > 0;
  const sumH = hasDiscount ? 228 : 182;
  drawRoundedRect(ctx, pad, y, contentW, sumH, 20);
  ctx.fillStyle = '#F6F1E7';
  ctx.fill();
  ctx.strokeStyle = '#C97B3A';
  ctx.lineWidth = 2;
  ctx.stroke();

  const drawRow = (label: string, val: string, ry: number, bold = false, color = '#111820') => {
    ctx.textAlign = 'right';
    ctx.fillStyle = bold ? '#111820' : '#52606A';
    ctx.font = `${bold ? 900 : 700} ${bold ? 24 : 20}px ${fontStack}`;
    ctx.fillText(label, width - pad - 28, ry);

    ctx.textAlign = 'left';
    ctx.fillStyle = color;
    ctx.font = `900 ${bold ? 28 : 22}px ${fontStack}`;
    ctx.fillText(val, pad + 28, ry);
  };

  let sy = y + 46;
  if (hasDiscount) {
    drawRow('المجموع قبل الخصم', `${summary.subtotal.toLocaleString('en-US')} ${currency}`, sy);
    sy += 44;
    drawRow('خصم المجموعة', `-${summary.discountAmount.toLocaleString('en-US')} ${currency}`, sy, false, '#C97B3A');
    sy += 46;
  }
  drawRow('الصافي الإجمالي للمجموعة', `${summary.netTotal.toLocaleString('en-US')} ${currency}`, sy, true);
  sy += 48;
  drawRow('إجمالي المدفوع', `${summary.totalPaid.toLocaleString('en-US')} ${currency}`, sy, false, '#15803D');
  sy += 48;
  drawRow(
    summary.remainingAmount > 0 ? 'المتبقي عند الاستلام' : 'حالة السداد',
    summary.remainingAmount > 0
      ? `${summary.remainingAmount.toLocaleString('en-US')} ${currency}`
      : 'مسدّد بالكامل ✓',
    sy,
    true,
    summary.remainingAmount > 0 ? '#B91C1C' : '#15803D'
  );

  ctx.textAlign = 'center';
  ctx.fillStyle = '#52606A';
  ctx.font = `700 16px ${fontStack}`;
  ctx.fillText(
    `فاتورة مجموعة موحدة · نظام غُرزة · ${new Date().toLocaleDateString('ar-SA')}`,
    width / 2,
    height - 24
  );

  const dataUrl = canvas.toDataURL('image/png', 0.96);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png', 0.96)
  );
  return { dataUrl, blob };
}
