import { Order, OrderStatus } from '../types';
import { isYalakOrder } from '../data/yalakModels';
import { isShirtOrder } from '../data/shirtOptions';
import { isPantsOrder } from '../data/pantsOptions';
import { isSuitOrder } from '../data/suitOptions';
import { isNecktieOrder } from './necktieHelpers';
import { calculateOrderFinancials } from './orderFinancials';

export interface ProductionStepMeta {
  status: OrderStatus;
  shortLabel: string;
  label: string;
}

export const PRODUCTION_STEPS_META: ProductionStepMeta[] = [
  { status: 'received', shortLabel: 'استلام', label: 'استلام الطلب' },
  { status: 'cutting', shortLabel: 'قص', label: 'مرحلة القص' },
  { status: 'sewing', shortLabel: 'خياطة', label: 'الخياطة' },
  { status: 'fitting', shortLabel: 'بروفة', label: 'البروفة' },
  { status: 'ready', shortLabel: 'جاهز', label: 'جاهز للاستلام' },
  { status: 'delivered', shortLabel: 'تسليم', label: 'تم التسليم' },
];

export interface DeliveryScheduleInfo {
  label: string;
  diffDays: number | null;
  isOverdue: boolean;
  isDueToday: boolean;
  isDueSoon: boolean;
  tone: 'rose' | 'amber' | 'sky' | 'emerald' | 'neutral';
}

function parseIsoDayUtc(dateStr: string): number | null {
  const clean = dateStr.slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const [y, m, d] = parts;
  return Date.UTC(y, m - 1, d);
}

function formatArabicDaysCount(absDays: number): string {
  if (absDays === 1) return 'يوم واحد';
  if (absDays === 2) return 'يومين';
  if (absDays >= 3 && absDays <= 10) return `${absDays} أيام`;
  return `${absDays} يوماً`;
}

export function getDeliveryScheduleInfo(
  deliveryDate: string | undefined,
  status: OrderStatus,
  todayStr: string
): DeliveryScheduleInfo {
  if (status === 'cancelled') {
    return {
      label: 'طلب ملغي',
      diffDays: null,
      isOverdue: false,
      isDueToday: false,
      isDueSoon: false,
      tone: 'neutral',
    };
  }

  if (status === 'delivered') {
    return {
      label: 'تم التسليم',
      diffDays: null,
      isOverdue: false,
      isDueToday: false,
      isDueSoon: false,
      tone: 'emerald',
    };
  }

  const targetMs = deliveryDate ? parseIsoDayUtc(deliveryDate) : null;
  const todayMs = parseIsoDayUtc(todayStr);

  if (targetMs === null || todayMs === null) {
    return {
      label: deliveryDate || 'غير محدد',
      diffDays: null,
      isOverdue: false,
      isDueToday: false,
      isDueSoon: false,
      tone: 'neutral',
    };
  }

  const diffDays = Math.round((targetMs - todayMs) / 86_400_000);

  if (diffDays < 0) {
    const lateDays = Math.abs(diffDays);
    return {
      label: lateDays === 1 ? 'متأخر يوم' : `متأخر ${formatArabicDaysCount(lateDays)}`,
      diffDays,
      isOverdue: true,
      isDueToday: false,
      isDueSoon: false,
      tone: 'rose',
    };
  }

  if (diffDays === 0) {
    return {
      label: 'يسلّم اليوم',
      diffDays: 0,
      isOverdue: false,
      isDueToday: true,
      isDueSoon: true,
      tone: 'amber',
    };
  }

  if (diffDays === 1) {
    return {
      label: 'يسلّم غداً',
      diffDays: 1,
      isOverdue: false,
      isDueToday: false,
      isDueSoon: true,
      tone: 'amber',
    };
  }

  if (diffDays <= 3) {
    return {
      label: `بعد ${formatArabicDaysCount(diffDays)}`,
      diffDays,
      isOverdue: false,
      isDueToday: false,
      isDueSoon: true,
      tone: 'sky',
    };
  }

  return {
    label: `بعد ${formatArabicDaysCount(diffDays)}`,
    diffDays,
    isOverdue: false,
    isDueToday: false,
    isDueSoon: false,
    tone: 'neutral',
  };
}

export interface FittingScheduleInfo {
  label: string;
  dateStr: string;
  diffDays: number;
  tone: 'rose' | 'amber' | 'sky' | 'neutral';
  isUrgent: boolean;
}

export function getFittingScheduleInfo(
  fittingDate: string | undefined,
  status: OrderStatus,
  todayStr: string
): FittingScheduleInfo | null {
  if (
    !fittingDate ||
    status === 'ready' ||
    status === 'delivered' ||
    status === 'cancelled'
  ) {
    return null;
  }
  const dateStr = fittingDate.slice(0, 10);
  const targetMs = parseIsoDayUtc(dateStr);
  const todayMs = parseIsoDayUtc(todayStr);
  if (targetMs === null || todayMs === null) return null;

  const diffDays = Math.round((targetMs - todayMs) / 86_400_000);
  if (diffDays < 0) {
    const lateDays = Math.abs(diffDays);
    return {
      label: lateDays === 1 ? 'بروفة متأخرة يوم' : `بروفة متأخرة ${formatArabicDaysCount(lateDays)}`,
      dateStr,
      diffDays,
      tone: 'rose',
      isUrgent: true,
    };
  }
  if (diffDays === 0) {
    return { label: 'بروفة اليوم', dateStr, diffDays: 0, tone: 'amber', isUrgent: true };
  }
  if (diffDays === 1) {
    return { label: 'بروفة غداً', dateStr, diffDays: 1, tone: 'amber', isUrgent: true };
  }
  if (diffDays <= 3) {
    return {
      label: `بروفة بعد ${formatArabicDaysCount(diffDays)}`,
      dateStr,
      diffDays,
      tone: 'sky',
      isUrgent: false,
    };
  }
  return { label: 'موعد بروفة', dateStr, diffDays, tone: 'neutral', isUrgent: false };
}

export interface OrderSwatchColors {
  primaryColor: string;
  secondaryColor?: string;
  colorName: string;
  isReversible: boolean;
}

export function getOrderSwatchColors(order: Order): OrderSwatchColors {
  if (isYalakOrder(order) && order.yalakDetails) {
    return {
      primaryColor: order.yalakDetails.faceOneColor || '#1E293B',
      secondaryColor: order.yalakDetails.isReversible
        ? order.yalakDetails.faceTwoColor || '#C8B294'
        : undefined,
      colorName: order.yalakDetails.isReversible
        ? `${order.yalakDetails.faceOneColorName} / ${order.yalakDetails.faceTwoColorName || 'وجه ثانٍ'}`
        : order.yalakDetails.faceOneColorName || 'يلق',
      isReversible: Boolean(order.yalakDetails.isReversible),
    };
  }

  if (isShirtOrder(order) && order.shirtDetails) {
    return {
      primaryColor: order.shirtDetails.fabricColor || '#FFFFFF',
      colorName: order.shirtDetails.fabricColorName || 'قميص',
      isReversible: false,
    };
  }

  if (isSuitOrder(order) && order.suitDetails) {
    const jColor = order.suitDetails.jacket?.design?.fabricColor || '#1B2D48';
    const pColor = order.suitDetails.pants?.design?.fabricColor;
    const colorName = order.suitDetails.jacket?.design?.fabricColorName || 'بدلة';
    return {
      primaryColor: jColor,
      secondaryColor: pColor && pColor.toLowerCase() !== jColor.toLowerCase() ? pColor : undefined,
      colorName: `بدلة (${colorName})`,
      isReversible: false,
    };
  }

  if (isPantsOrder(order) && order.pantsDetails) {
    return {
      primaryColor: order.pantsDetails.fabricColor || '#1B2D48',
      colorName: order.pantsDetails.fabricColorName || 'بنطال',
      isReversible: false,
    };
  }

  if (isNecktieOrder(order) && order.necktieDetails) {
    return {
      primaryColor: order.necktieDetails.colorHex || '#18345E',
      colorName: order.necktieDetails.colorName || 'كرفتة',
      isReversible: false,
    };
  }

  return {
    primaryColor: order.thobeDesign?.thobeColor || '#F7F5F0',
    colorName: order.thobeDesign?.thobeColorName || 'لون القماش',
    isReversible: false,
  };
}

/* ============================================================================
 * Order Sorting & Grouping Utilities
 * ============================================================================ */
export type SortOrderKey =
  | 'smart_priority'
  | 'newest'
  | 'delivery_soon'
  | 'highest_due'
  | 'order_number'
  | 'client_name';

export type SortDirection = 'asc' | 'desc';
export type OrderGroupMode = 'none' | 'priority' | 'stage';

export interface OrderGroupBucket {
  id: string;
  title: string;
  subtitle: string;
  tone: 'rose' | 'amber' | 'sky' | 'emerald' | 'neutral';
  orders: Order[];
  totalRemaining: number;
  defaultCollapsed?: boolean;
}

export function getOrderSortDefaultDirection(sortBy: SortOrderKey): SortDirection {
  switch (sortBy) {
    case 'newest':
    case 'highest_due':
    case 'order_number':
      return 'desc';
    case 'smart_priority':
    case 'delivery_soon':
    case 'client_name':
    default:
      return 'asc';
  }
}

function getOrderCreatedTimestamp(order: Order): number {
  const candidates = [order.createdAt, order.receivedDate, order.updatedAt];
  for (const val of candidates) {
    if (!val) continue;
    const parsed = Date.parse(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  const idDigits = order.id?.match(/\d{10,13}/)?.[0];
  if (idDigits) {
    const num = Number(idDigits);
    if (Number.isFinite(num)) return num;
  }
  return 0;
}

function getSmartPriorityTier(order: Order, todayStr: string): number {
  if (order.status === 'cancelled') return 5;
  if (order.status === 'delivered') return 4;
  const dDate = (order.deliveryDate || '').slice(0, 10);
  const isOverdue = Boolean(dDate && dDate < todayStr);
  if (isOverdue) return 0;
  if (order.isUrgent) return 1;
  if (dDate && dDate === todayStr) return 2;
  return 3;
}

export function sortOrdersList(
  orders: Order[],
  sortBy: SortOrderKey,
  direction: SortDirection,
  todayStr: string
): Order[] {
  const sorted = [...orders];
  const dirMul = direction === 'asc' ? 1 : -1;

  sorted.sort((a, b) => {
    if (sortBy === 'smart_priority') {
      const aTier = getSmartPriorityTier(a, todayStr);
      const bTier = getSmartPriorityTier(b, todayStr);
      if (aTier !== bTier) return (aTier - bTier) * dirMul;

      // For finished tiers, show most recent first
      if (aTier >= 4) {
        const cmpDate = (b.updatedAt || b.deliveryDate || '').localeCompare(
          a.updatedAt || a.deliveryDate || ''
        );
        if (cmpDate !== 0) return cmpDate * dirMul;
      }

      const aDel = a.deliveryDate || '9999-12-31';
      const bDel = b.deliveryDate || '9999-12-31';
      if (aDel !== bDel) return aDel.localeCompare(bDel) * dirMul;

      const timeDiff = getOrderCreatedTimestamp(b) - getOrderCreatedTimestamp(a);
      if (timeDiff !== 0) return timeDiff;
      return (b.orderNumber || '').localeCompare(a.orderNumber || '', undefined, { numeric: true });
    }

    if (sortBy === 'newest') {
      const timeDiff = getOrderCreatedTimestamp(a) - getOrderCreatedTimestamp(b);
      if (timeDiff !== 0) return timeDiff * dirMul;
      return (a.orderNumber || '').localeCompare(b.orderNumber || '', undefined, { numeric: true }) * dirMul;
    }

    if (sortBy === 'delivery_soon') {
      const aDone = a.status === 'delivered' || a.status === 'cancelled';
      const bDone = b.status === 'delivered' || b.status === 'cancelled';
      if (aDone !== bDone) return aDone ? 1 : -1;
      const aDel = a.deliveryDate || '9999-12-31';
      const bDel = b.deliveryDate || '9999-12-31';
      const cmp = aDel.localeCompare(bDel);
      if (cmp !== 0) return cmp * dirMul;
      if (Boolean(a.isUrgent) !== Boolean(b.isUrgent)) return a.isUrgent ? -1 : 1;
      return (b.orderNumber || '').localeCompare(a.orderNumber || '', undefined, { numeric: true });
    }

    if (sortBy === 'highest_due') {
      const aRem = a.status === 'cancelled' ? 0 : calculateOrderFinancials(a).remainingPrice;
      const bRem = b.status === 'cancelled' ? 0 : calculateOrderFinancials(b).remainingPrice;
      if (aRem !== bRem) return (aRem - bRem) * dirMul;
      const aDone = a.status === 'delivered' || a.status === 'cancelled';
      const bDone = b.status === 'delivered' || b.status === 'cancelled';
      if (aDone !== bDone) return aDone ? 1 : -1;
      return (a.deliveryDate || '9999-12-31').localeCompare(b.deliveryDate || '9999-12-31');
    }

    if (sortBy === 'order_number') {
      const cmp = (a.orderNumber || '').localeCompare(b.orderNumber || '', undefined, {
        numeric: true,
      });
      if (cmp !== 0) return cmp * dirMul;
      return getOrderCreatedTimestamp(b) - getOrderCreatedTimestamp(a);
    }

    if (sortBy === 'client_name') {
      const cmp = (a.clientName || '').localeCompare(b.clientName || '', 'ar');
      if (cmp !== 0) return cmp * dirMul;
      return (b.orderNumber || '').localeCompare(a.orderNumber || '', undefined, { numeric: true });
    }

    return 0;
  });

  return sorted;
}

const STAGE_GROUP_META: Array<{
  status: OrderStatus;
  title: string;
  subtitle: string;
  tone: OrderGroupBucket['tone'];
  defaultCollapsed?: boolean;
}> = [
  { status: 'received', title: 'استلام الطلبات الجديدة', subtitle: 'بانتظار بدء القص', tone: 'amber' },
  { status: 'cutting', title: 'مرحلة القص', subtitle: 'جاري تجهيز الأقمشة والقص', tone: 'sky' },
  { status: 'sewing', title: 'قيد الخياطة والتفصيل', subtitle: 'على خط الخياطة', tone: 'sky' },
  { status: 'fitting', title: 'جاهز للبروفة والقياس', subtitle: 'بانتظار مراجعة العميل', tone: 'amber' },
  { status: 'ready', title: 'جاهز للاستلام والتسليم', subtitle: 'مكتمل بانتظار تسليم العميل', tone: 'emerald' },
  { status: 'delivered', title: 'طلبات تم تسليمها', subtitle: 'سجل الطلبات المسلّمة', tone: 'neutral', defaultCollapsed: true },
  { status: 'cancelled', title: 'طلبات ملغاة', subtitle: 'طلبات تم إلغاؤها', tone: 'neutral', defaultCollapsed: true },
];

export function groupOrdersList(
  sortedOrders: Order[],
  groupBy: OrderGroupMode,
  todayStr: string
): OrderGroupBucket[] {
  if (groupBy === 'none' || sortedOrders.length === 0) {
    return [];
  }

  if (groupBy === 'stage') {
    const buckets = new Map<OrderStatus, Order[]>();
    STAGE_GROUP_META.forEach((m) => buckets.set(m.status, []));
    for (const order of sortedOrders) {
      const list = buckets.get(order.status);
      if (list) list.push(order);
    }

    return STAGE_GROUP_META.map((meta) => {
      const list = buckets.get(meta.status) || [];
      const totalRemaining = list.reduce(
        (sum, ord) => sum + (ord.status === 'cancelled' ? 0 : calculateOrderFinancials(ord).remainingPrice),
        0
      );
      return {
        id: `stage-${meta.status}`,
        title: meta.title,
        subtitle: meta.subtitle,
        tone: meta.tone,
        orders: list,
        totalRemaining,
        defaultCollapsed: meta.defaultCollapsed,
      };
    }).filter((b) => b.orders.length > 0);
  }

  // Priority grouping
  const urgentOrOverdue: Order[] = [];
  const dueTodayOrSoon: Order[] = [];
  const readyOrders: Order[] = [];
  const scheduledActive: Order[] = [];
  const finishedOrders: Order[] = [];

  for (const order of sortedOrders) {
    if (order.status === 'delivered' || order.status === 'cancelled') {
      finishedOrders.push(order);
      continue;
    }

    const schedule = getDeliveryScheduleInfo(order.deliveryDate, order.status, todayStr);
    if (schedule.isOverdue || order.isUrgent) {
      urgentOrOverdue.push(order);
    } else if (order.status === 'ready') {
      readyOrders.push(order);
    } else if (schedule.isDueToday || schedule.isDueSoon) {
      dueTodayOrSoon.push(order);
    } else {
      scheduledActive.push(order);
    }
  }

  const makeBucket = (
    id: string,
    title: string,
    subtitle: string,
    tone: OrderGroupBucket['tone'],
    list: Order[],
    defaultCollapsed = false
  ): OrderGroupBucket => ({
    id,
    title,
    subtitle,
    tone,
    orders: list,
    totalRemaining: list.reduce(
      (sum, ord) => sum + (ord.status === 'cancelled' ? 0 : calculateOrderFinancials(ord).remainingPrice),
      0
    ),
    defaultCollapsed,
  });

  const hasAnyActive =
    urgentOrOverdue.length + dueTodayOrSoon.length + readyOrders.length + scheduledActive.length > 0;

  return [
    makeBucket(
      'priority-urgent-overdue',
      'أولوية قصوى · متأخرة ومستعجلة',
      'طلبات تتطلب متابعة فورية أو تسليماً عاجلاً',
      'rose',
      urgentOrOverdue
    ),
    makeBucket(
      'priority-due-soon',
      'تسليم اليوم وخلال ٣ أيام',
      'طلبات اقترب موعد تسليمها وتحتاج إنجازاً',
      'amber',
      dueTodayOrSoon
    ),
    makeBucket(
      'priority-ready',
      'جاهزة لاستلام العميل',
      'طلبات مكتملة بانتظار التنبيه والتسليم',
      'emerald',
      readyOrders
    ),
    makeBucket(
      'priority-scheduled',
      'قيد التفصيل المجدول',
      'طلبات نشطة تسير ضمن الجدول الزمني',
      'sky',
      scheduledActive
    ),
    makeBucket(
      'priority-finished',
      'الطلبات المسلّمة والملغاة',
      'طلبات مكتملة ومؤرشفة بعيداً عن ضغط التشغيل اليومي',
      'neutral',
      finishedOrders,
      hasAnyActive
    ),
  ].filter((b) => b.orders.length > 0);
}

