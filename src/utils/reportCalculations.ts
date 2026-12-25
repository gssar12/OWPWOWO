import { 
  Order, 
  Client, 
  InventoryFabric, 
  WorkshopType 
} from '../types';
import { calculateOrderFinancials } from './orderFinancials';
import { isYalakOrder } from '../data/yalakModels';
import { isShirtOrder } from '../data/shirtOptions';
import { isPantsOrder } from '../data/pantsOptions';
import { isSuitOrder } from '../data/suitOptions';
import { isNecktieOrder } from './necktieHelpers';

export type ReportPeriodPreset = 
  | 'today' 
  | 'week' 
  | 'month' 
  | 'quarter' 
  | 'year' 
  | 'all' 
  | 'custom';

export interface DateRange {
  from: string; // YYYY-MM-DD
  to: string;   // YYYY-MM-DD
}

/**
 * Format a Date object to YYYY-MM-DD in local time
 */
export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns date range boundaries for preset period
 */
export function getDateRangeForPreset(
  preset: ReportPeriodPreset, 
  customFrom?: string, 
  customTo?: string
): DateRange {
  const now = new Date();
  const todayStr = formatDateISO(now);

  switch (preset) {
    case 'today':
      return { from: todayStr, to: todayStr };

    case 'week': {
      // Last 7 days including today
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      return { from: formatDateISO(start), to: todayStr };
    }

    case 'month': {
      // First day of current month to today
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { from: formatDateISO(start), to: todayStr };
    }

    case 'quarter': {
      // Last 90 days
      const start = new Date(now);
      start.setDate(start.getDate() - 89);
      return { from: formatDateISO(start), to: todayStr };
    }

    case 'year': {
      // Start of current calendar year
      const start = new Date(now.getFullYear(), 0, 1);
      return { from: formatDateISO(start), to: todayStr };
    }

    case 'custom':
      return {
        from: customFrom || todayStr,
        to: customTo || todayStr
      };

    case 'all':
    default:
      return { from: '2020-01-01', to: '2099-12-31' };
  }
}

/**
 * Extract clean YYYY-MM-DD from order date strings
 */
export function extractOrderDate(order: Order): string {
  const raw = order.receivedDate || order.createdAt || '';
  if (!raw) return '';
  return raw.slice(0, 10);
}

/**
 * Filter orders strictly within the date range
 */
export function filterOrdersByDateRange(orders: Order[], range: DateRange): Order[] {
  if (range.from <= '2020-01-01' && range.to >= '2099-12-31') {
    return orders;
  }
  return orders.filter(order => {
    const oDate = extractOrderDate(order);
    if (!oDate) return true; // Keep if no date available
    return oDate >= range.from && oDate <= range.to;
  });
}

/**
 * Checks if an order is overdue
 */
export function isOrderOverdue(order: Order): boolean {
  if (order.status === 'delivered' || order.status === 'cancelled') {
    return false;
  }
  if (!order.deliveryDate) return false;
  const delivery = order.deliveryDate.slice(0, 10);
  const today = formatDateISO(new Date());
  return delivery < today;
}

/**
 * Filter clients who registered or placed their first order in range
 */
export function filterClientsByDateRange(
  clients: Client[], 
  orders: Order[], 
  range: DateRange
): Client[] {
  if (range.from <= '2020-01-01' && range.to >= '2099-12-31') {
    return clients;
  }

  // Pre-index earliest order date per client in O(orders) instead of O(clients * orders)
  const earliestOrderDateByClient = new Map<string, string>();
  for (const o of orders) {
    const d = extractOrderDate(o);
    if (!d) continue;
    const ids = [o.clientId, o.customerId].filter(Boolean) as string[];
    for (const cid of ids) {
      const prev = earliestOrderDateByClient.get(cid);
      if (!prev || d < prev) {
        earliestOrderDateByClient.set(cid, d);
      }
    }
  }

  return clients.filter(c => {
    if (c.createdAt) {
      const cDate = c.createdAt.slice(0, 10);
      if (cDate >= range.from && cDate <= range.to) return true;
    }

    const firstOrderDate = earliestOrderDateByClient.get(c.id);
    if (firstOrderDate && firstOrderDate >= range.from && firstOrderDate <= range.to) {
      return true;
    }

    return false;
  });
}

/**
 * Computes Sales and Revenue Metrics
 */
export interface SalesSummaryMetrics {
  totalSales: number;
  totalPaid: number;
  totalRemaining: number;
  ordersCount: number;
  averageOrderValue: number;
  collectionRate: number;
}

export function computeSalesSummary(orders: Order[]): SalesSummaryMetrics {
  const activeOrders = orders.filter(o => o.status !== 'cancelled');
  let totalSales = 0;
  let totalPaid = 0;
  let totalRemaining = 0;

  for (const o of activeOrders) {
    const fin = calculateOrderFinancials(o);
    totalSales += fin.totalPrice;
    totalPaid += fin.totalPaid;
    totalRemaining += fin.remainingPrice;
  }

  totalSales = parseFloat(totalSales.toFixed(2));
  totalPaid = parseFloat(totalPaid.toFixed(2));
  totalRemaining = parseFloat(totalRemaining.toFixed(2));

  const ordersCount = activeOrders.length;
  const averageOrderValue = ordersCount > 0 ? parseFloat((totalSales / ordersCount).toFixed(2)) : 0;
  const collectionRate = totalSales > 0 ? Math.min(100, Math.round((totalPaid / totalSales) * 100)) : 100;

  return {
    totalSales,
    totalPaid,
    totalRemaining,
    ordersCount,
    averageOrderValue,
    collectionRate
  };
}

/**
 * Computes Orders & Production KPIs
 */
export interface OrdersKPIMetrics {
  totalOrders: number;
  completedOrders: number;
  inProgressOrders: number;
  overdueOrders: number;
  urgentOrders: number;
  cancelledOrders: number;
  averageTurnaroundDays: number;
}

export function computeOrdersKPIs(orders: Order[]): OrdersKPIMetrics {
  const totalOrders = orders.length;
  const cancelledOrders = orders.filter(o => o.status === 'cancelled').length;
  const completedOrders = orders.filter(o => o.status === 'delivered').length;
  const overdueOrders = orders.filter(isOrderOverdue).length;
  const urgentOrders = orders.filter(o => o.isUrgent && o.status !== 'delivered' && o.status !== 'cancelled').length;

  const inProgressOrders = orders.filter(o => 
    o.status !== 'delivered' && o.status !== 'cancelled'
  ).length;

  // Average turnaround calculation (days from received to delivery for completed orders)
  let totalDays = 0;
  let measuredOrders = 0;

  for (const o of orders) {
    if (o.status === 'delivered' && o.receivedDate && o.deliveryDate) {
      try {
        const start = new Date(o.receivedDate.slice(0, 10)).getTime();
        const end = new Date(o.deliveryDate.slice(0, 10)).getTime();
        const diffDays = Math.round((end - start) / (1000 * 60 * 60 * 24));
        if (diffDays >= 0 && diffDays <= 120) {
          totalDays += diffDays;
          measuredOrders++;
        }
      } catch {
        // Safe fallback
      }
    }
  }

  const averageTurnaroundDays = measuredOrders > 0 ? Math.round(totalDays / measuredOrders) : 0;

  return {
    totalOrders,
    completedOrders,
    inProgressOrders,
    overdueOrders,
    urgentOrders,
    cancelledOrders,
    averageTurnaroundDays
  };
}

/**
 * Status mapping for Thobe workshop
 */
export interface StatusBreakdownItem {
  key: string;
  label: string;
  count: number;
  percentage: number;
  colorClass: string;
  bgClass: string;
}

export function computeStatusBreakdown(orders: Order[], _workshopType?: WorkshopType): StatusBreakdownItem[] {
  const total = orders.length;
  const statuses = [
    { key: 'received', label: 'استلام وقماش', colorClass: 'text-sky-700 dark:text-sky-300', bgClass: 'bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/30' },
    { key: 'cutting', label: 'مرحلة القص', colorClass: 'text-amber-700 dark:text-amber-300', bgClass: 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30' },
    { key: 'sewing', label: 'قيد الخياطة والتجميع', colorClass: 'text-indigo-700 dark:text-indigo-300', bgClass: 'bg-indigo-50 dark:bg-indigo-500/10 border-indigo-200 dark:border-indigo-500/30' },
    { key: 'fitting', label: 'بروفة وقياس', colorClass: 'text-purple-700 dark:text-purple-300', bgClass: 'bg-purple-50 dark:bg-purple-500/10 border-purple-200 dark:border-purple-500/30' },
    { key: 'ready', label: 'جاهز للاستلام', colorClass: 'text-emerald-700 dark:text-emerald-300', bgClass: 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30' },
    { key: 'delivered', label: 'تم التسليم', colorClass: 'text-stone-700 dark:text-slate-300', bgClass: 'bg-stone-100 dark:bg-slate-800/70 border-stone-300 dark:border-slate-700' },
    { key: 'cancelled', label: 'ملغي', colorClass: 'text-rose-700 dark:text-rose-300', bgClass: 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30' },
  ];

  return statuses.map(s => {
    const count = orders.filter(o => o.status === s.key).length;
    const percentage = total > 0 ? Math.round((count / total) * 100) : 0;
    return { ...s, count, percentage };
  });
}

/**
 * Payments Breakdown
 */
export interface PaymentsAnalytics {
  fullyPaidCount: number;
  fullyPaidAmount: number;
  partialCount: number;
  partialAmount: number;
  partialTotalValue: number;
  partialCollected: number;
  unpaidCount: number;
  unpaidAmount: number;
  totalCollected: number;
  totalRemaining: number;
  clientsWithDebtCount: number;
  methodStats: {
    cash: { count: number; total: number; label: string };
    card: { count: number; total: number; label: string };
    transfer: { count: number; total: number; label: string };
  };
  highestDebtOrders: Order[];
}

export function computePaymentsAnalytics(
  orders: Order[],
  dateRange?: DateRange,
  allOrders?: Order[]
): PaymentsAnalytics {
  const activeOrders = orders.filter(o => o.status !== 'cancelled');
  const hasBoundedRange = Boolean(
    dateRange && !(dateRange.from <= '2020-01-01' && dateRange.to >= '2099-12-31')
  );

  let fullyPaidCount = 0;
  let fullyPaidAmount = 0;
  let partialCount = 0;
  let partialAmount = 0;
  let partialTotalValue = 0;
  let partialCollected = 0;
  let unpaidCount = 0;
  let unpaidAmount = 0;
  let totalCollected = 0;
  let totalRemaining = 0;

  const debtClients = new Set<string>();

  const methodStats = {
    cash: { count: 0, total: 0, label: 'نقدي (كاش)' },
    card: { count: 0, total: 0, label: 'بطاقة مدى / ائتمان' },
    transfer: { count: 0, total: 0, label: 'تحويل بنكي' }
  };

  for (const o of activeOrders) {
    const fin = calculateOrderFinancials(o);
    totalRemaining += fin.remainingPrice;

    if (fin.remainingPrice > 0) {
      debtClients.add(o.clientId || o.customerId || o.clientName);
    }

    if (fin.totalPaid >= fin.totalPrice && fin.totalPrice > 0) {
      fullyPaidCount++;
      fullyPaidAmount += fin.totalPrice;
    } else if (fin.totalPaid > 0 && fin.totalPaid < fin.totalPrice) {
      partialCount++;
      partialAmount += fin.remainingPrice;
      partialTotalValue += fin.totalPrice;
      partialCollected += fin.totalPaid;
    } else if (fin.totalPaid === 0 && fin.totalPrice > 0) {
      unpaidCount++;
      unpaidAmount += fin.totalPrice;
    }
  }

  // Cash collections and payment methods are filtered strictly by payment.date when a dateRange is supplied
  const collectionSource = (hasBoundedRange && Array.isArray(allOrders) ? allOrders : orders).filter(
    o => o.status !== 'cancelled'
  );
  const recordPaymentEntry = (amount: number, rawMethod?: string) => {
    const cleanAmt = Number(amount) || 0;
    if (cleanAmt <= 0) return;
    totalCollected += cleanAmt;
    const method = rawMethod || 'card';
    if (method === 'cash') {
      methodStats.cash.count++;
      methodStats.cash.total += cleanAmt;
    } else if (method === 'transfer') {
      methodStats.transfer.count++;
      methodStats.transfer.total += cleanAmt;
    } else {
      methodStats.card.count++;
      methodStats.card.total += cleanAmt;
    }
  };

  for (const o of collectionSource) {
    if (Array.isArray(o.payments) && o.payments.length > 0) {
      for (const p of o.payments) {
        if (hasBoundedRange && dateRange) {
          const pDate = (p.date || extractOrderDate(o) || '').slice(0, 10);
          if (pDate && (pDate < dateRange.from || pDate > dateRange.to)) {
            continue;
          }
        }
        recordPaymentEntry(Number(p.amount) || 0, p.paymentMethod);
      }
    } else if (o.deposit > 0) {
      if (hasBoundedRange && dateRange) {
        const oDate = extractOrderDate(o);
        if (oDate && (oDate < dateRange.from || oDate > dateRange.to)) {
          continue;
        }
      }
      recordPaymentEntry(Number(o.deposit) || 0, o.paymentMethod);
    }
  }

  // Highest outstanding balance orders (precompute remainingPrice once per order)
  const debtList: Array<{ order: Order; remaining: number }> = [];
  for (const o of activeOrders) {
    const rem = calculateOrderFinancials(o).remainingPrice;
    if (rem > 0) debtList.push({ order: o, remaining: rem });
  }
  debtList.sort((a, b) => b.remaining - a.remaining);
  const highestDebtOrders = debtList.slice(0, 10).map((entry) => entry.order);

  return {
    fullyPaidCount,
    fullyPaidAmount: parseFloat(fullyPaidAmount.toFixed(2)),
    partialCount,
    partialAmount: parseFloat(partialAmount.toFixed(2)),
    partialTotalValue: parseFloat(partialTotalValue.toFixed(2)),
    partialCollected: parseFloat(partialCollected.toFixed(2)),
    unpaidCount,
    unpaidAmount: parseFloat(unpaidAmount.toFixed(2)),
    totalCollected: parseFloat(totalCollected.toFixed(2)),
    totalRemaining: parseFloat(totalRemaining.toFixed(2)),
    clientsWithDebtCount: debtClients.size,
    methodStats: {
      cash: { count: methodStats.cash.count, total: parseFloat(methodStats.cash.total.toFixed(2)), label: 'نقدي (كاش)' },
      card: { count: methodStats.card.count, total: parseFloat(methodStats.card.total.toFixed(2)), label: 'بطاقة مدى / ائتمان' },
      transfer: { count: methodStats.transfer.count, total: parseFloat(methodStats.transfer.total.toFixed(2)), label: 'تحويل بنكي' }
    },
    highestDebtOrders
  };
}

/**
 * Customer Analytics
 */
export interface CustomerAnalytics {
  totalClients: number;
  newClientsCount: number;
  clientsWithRemainingCount: number;
  averageSpend: number;
  topByOrders: { client: Client; ordersCount: number; totalSpent: number }[];
  topBySpending: { client: Client; totalSpent: number; ordersCount: number }[];
  clientsWithRemaining: { client: Client; remainingBalance: number; ordersCount: number }[];
}

export function computeCustomerAnalytics(
  clients: Client[], 
  orders: Order[], 
  newClients: Client[]
): CustomerAnalytics {
  const activeOrders = orders.filter(o => o.status !== 'cancelled');

  const clientStatsMap = new Map<string, {
    ordersCount: number;
    totalSpent: number;
    totalRemaining: number;
  }>();

  for (const o of activeOrders) {
    const cId = o.clientId || o.customerId;
    if (!cId) continue;
    const fin = calculateOrderFinancials(o);

    const current = clientStatsMap.get(cId) || { ordersCount: 0, totalSpent: 0, totalRemaining: 0 };
    current.ordersCount += 1;
    current.totalSpent += fin.totalPaid;
    current.totalRemaining += fin.remainingPrice;
    clientStatsMap.set(cId, current);
  }

  // Build client enriched list strictly from period orders (no lifetime fallback pollution)
  const enriched = clients.map(client => {
    const stats = clientStatsMap.get(client.id) || {
      ordersCount: 0,
      totalSpent: 0,
      totalRemaining: 0
    };
    return {
      client,
      ordersCount: stats.ordersCount,
      totalSpent: stats.totalSpent,
      totalRemaining: stats.totalRemaining
    };
  });

  const topByOrders = [...enriched]
    .filter(e => e.ordersCount > 0)
    .sort((a, b) => b.ordersCount - a.ordersCount)
    .slice(0, 5)
    .map(e => ({ client: e.client, ordersCount: e.ordersCount, totalSpent: e.totalSpent }));

  const topBySpending = [...enriched]
    .filter(e => e.totalSpent > 0)
    .sort((a, b) => b.totalSpent - a.totalSpent)
    .slice(0, 5)
    .map(e => ({ client: e.client, totalSpent: e.totalSpent, ordersCount: e.ordersCount }));

  const clientsWithRemaining = [...enriched]
    .filter(e => e.totalRemaining > 0)
    .sort((a, b) => b.totalRemaining - a.totalRemaining)
    .map(e => ({ client: e.client, remainingBalance: e.totalRemaining, ordersCount: e.ordersCount }));

  const totalSpentAll = enriched.reduce((sum, e) => sum + e.totalSpent, 0);
  const activeClientsCount = enriched.filter(e => e.ordersCount > 0).length || clients.length || 1;
  const averageSpend = Math.round(totalSpentAll / activeClientsCount);

  return {
    totalClients: clients.length,
    newClientsCount: newClients.length,
    clientsWithRemainingCount: clientsWithRemaining.length,
    averageSpend,
    topByOrders,
    topBySpending,
    clientsWithRemaining
  };
}

/**
 * Inventory and Fabric Consumption Analytics
 */
export interface InventoryAnalytics {
  totalFabricsInStock: number;
  totalMetersConsumed: number;
  inventorySourcedOrdersCount: number;
  clientProvidedOrdersCount: number;
  topConsumedFabrics: { name: string; meters: number; ordersCount: number }[];
  lowStockItems: { name: string; quantity: number; threshold: number; unit: string }[];
}

export function computeInventoryAnalytics(
  orders: Order[], 
  fabrics: InventoryFabric[] = []
): InventoryAnalytics {
  const activeOrders = orders.filter(o => o.status !== 'cancelled');

  let totalMetersConsumed = 0;
  let inventorySourcedOrdersCount = 0;
  let clientProvidedOrdersCount = 0;

  const fabricConsumptionMap = new Map<string, { meters: number; ordersCount: number }>();

  for (const o of activeOrders) {
    if (isNecktieOrder(o)) continue;
    if (o.fabricSource === 'client_provided') {
      clientProvidedOrdersCount++;
    } else {
      inventorySourcedOrdersCount++;
    }

    const meters = Number(
      o.inventoryUsedQuantity ??
        o.fabricMeters ??
        (isSuitOrder(o)
          ? o.suitDetails?.hasVest
            ? 4.1
            : 3.35
          : isPantsOrder(o)
            ? 1.45
            : isShirtOrder(o)
              ? 1.75
              : isYalakOrder(o)
                ? 1.5
                : 3.5)
    );
    totalMetersConsumed += meters;

    const fabName = o.inventoryFabricName || o.fabricDetails || o.fabricType || 'قماش عام';
    const cleanName = fabName.trim();
    if (cleanName) {
      const cur = fabricConsumptionMap.get(cleanName) || { meters: 0, ordersCount: 0 };
      cur.meters += meters;
      cur.ordersCount += 1;
      fabricConsumptionMap.set(cleanName, cur);
    }
  }

  const topConsumedFabrics = Array.from(fabricConsumptionMap.entries())
    .map(([name, data]) => ({
      name,
      meters: parseFloat(data.meters.toFixed(1)),
      ordersCount: data.ordersCount
    }))
    .sort((a, b) => b.meters - a.meters)
    .slice(0, 5);

  const lowStockItems: { name: string; quantity: number; threshold: number; unit: string }[] = [];

  for (const f of fabrics) {
    if (f.quantity <= f.minAlertThreshold) {
      lowStockItems.push({
        name: f.name,
        quantity: f.quantity,
        threshold: f.minAlertThreshold,
        unit: f.unit === 'meter' ? 'متر' : f.unit
      });
    }
  }

  const totalFabricsInStock = fabrics.length;

  return {
    totalFabricsInStock,
    totalMetersConsumed: parseFloat(totalMetersConsumed.toFixed(1)),
    inventorySourcedOrdersCount,
    clientProvidedOrdersCount,
    topConsumedFabrics,
    lowStockItems
  };
}

/**
 * Design & Tailoring Analytics
 */
export interface DesignAnalytics {
  topItems: { label: string; count: number; percentage: number }[];
  categoryTitle: string;
  weekdayActivity: { dayName: string; dayIndex: number; count: number; totalSales: number }[];
  busiestDay: string;
  averageDailySales: number;
}

export function computeDesignAnalytics(orders: Order[], _workshopType?: WorkshopType): DesignAnalytics {
  const activeOrders = orders.filter(o => o.status !== 'cancelled');
  const thobeOrders = activeOrders.filter(
    (o) => !isYalakOrder(o) && !isShirtOrder(o) && !isSuitOrder(o) && !isPantsOrder(o) && !isNecktieOrder(o)
  );

  // Design element frequency (Thobe-only so Yalak orders never pollute Thobe collar/cuff/pocket stats)
  const featureMap = new Map<string, number>();

  for (const o of thobeOrders) {
    const collar = o.thobeDesign?.collarName || o.measurements?.collarType || 'قلاب كلاسيكي';
    featureMap.set(collar, (featureMap.get(collar) || 0) + 1);

    const cuff = o.thobeDesign?.cuffName || o.measurements?.cuffType || 'كف عادي';
    featureMap.set(cuff, (featureMap.get(cuff) || 0) + 1);

    const pocket = o.thobeDesign?.pocketName || o.measurements?.pocketType || 'جيب مخفي';
    featureMap.set(pocket, (featureMap.get(pocket) || 0) + 1);
  }

  const total = thobeOrders.length;
  const topItems = Array.from(featureMap.entries())
    .map(([label, count]) => ({
      label,
      count,
      percentage: total > 0 ? Math.round((count / total) * 100) : 0
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  // Weekday activity (0 = Sunday, 6 = Saturday)
  const arabicDays = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const dayStats = arabicDays.map((name, idx) => ({
    dayName: name,
    dayIndex: idx,
    count: 0,
    totalSales: 0
  }));

  for (const o of activeOrders) {
    const dateStr = extractOrderDate(o);
    if (dateStr) {
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
      const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(dateStr);
      if (isNaN(d.getTime())) continue;
      const dayIdx = d.getDay();
      if (dayIdx >= 0 && dayIdx < 7) {
        dayStats[dayIdx].count += 1;
        dayStats[dayIdx].totalSales += calculateOrderFinancials(o).totalPrice;
      }
    }
  }

  const busiestDayObj = [...dayStats].sort((a, b) => b.count - a.count)[0];
  const busiestDay = busiestDayObj && busiestDayObj.count > 0 ? busiestDayObj.dayName : 'متوازن';

  // Average daily sales in active days
  const activeDaysCount = dayStats.filter(d => d.count > 0).length || 1;
  const totalSales = dayStats.reduce((sum, d) => sum + d.totalSales, 0);
  const averageDailySales = Math.round(totalSales / activeDaysCount);

  return {
    topItems,
    categoryTitle: 'أكثر خيارات وتفاصيل الأثواب طلباً',
    weekdayActivity: dayStats,
    busiestDay,
    averageDailySales
  };
}

export interface ProductSegmentMetrics {
  ordersCount: number;
  completedCount: number;
  totalSales: number;
  totalPaid: number;
  totalRemaining: number;
  sharePercent: number;
}

export interface ProductSplitSummary {
  thobe: ProductSegmentMetrics;
  yalak: ProductSegmentMetrics;
  suit: ProductSegmentMetrics;
  shirt: ProductSegmentMetrics;
  pants: ProductSegmentMetrics;
  necktie: ProductSegmentMetrics;
  combinedPairsCount: number;
}

export function computeProductSplitSummary(orders: Order[]): ProductSplitSummary {
  const activeOrders = orders.filter((o) => o.status !== 'cancelled');
  const thobeBucket = { ordersCount: 0, completedCount: 0, totalSales: 0, totalPaid: 0, totalRemaining: 0 };
  const yalakBucket = { ordersCount: 0, completedCount: 0, totalSales: 0, totalPaid: 0, totalRemaining: 0 };
  const suitBucket = { ordersCount: 0, completedCount: 0, totalSales: 0, totalPaid: 0, totalRemaining: 0 };
  const shirtBucket = { ordersCount: 0, completedCount: 0, totalSales: 0, totalPaid: 0, totalRemaining: 0 };
  const pantsBucket = { ordersCount: 0, completedCount: 0, totalSales: 0, totalPaid: 0, totalRemaining: 0 };
  const necktieBucket = { ordersCount: 0, completedCount: 0, totalSales: 0, totalPaid: 0, totalRemaining: 0 };
  const combinedGroups = new Set<string>();

  for (const o of activeOrders) {
    const fin = calculateOrderFinancials(o);
    const target = isYalakOrder(o)
      ? yalakBucket
      : isShirtOrder(o)
        ? shirtBucket
        : isSuitOrder(o)
          ? suitBucket
          : isPantsOrder(o)
            ? pantsBucket
            : isNecktieOrder(o)
              ? necktieBucket
              : thobeBucket;
    target.ordersCount += 1;
    if (o.status === 'ready' || o.status === 'delivered') {
      target.completedCount += 1;
    }
    target.totalSales += fin.totalPrice;
    target.totalPaid += fin.totalPaid;
    target.totalRemaining += fin.remainingPrice;
    if (o.combinedGroupId) {
      combinedGroups.add(o.combinedGroupId);
    }
  }

  const combinedRevenue =
    thobeBucket.totalSales +
    yalakBucket.totalSales +
    suitBucket.totalSales +
    shirtBucket.totalSales +
    pantsBucket.totalSales +
    necktieBucket.totalSales;

  return {
    thobe: {
      ...thobeBucket,
      totalSales: parseFloat(thobeBucket.totalSales.toFixed(2)),
      totalPaid: parseFloat(thobeBucket.totalPaid.toFixed(2)),
      totalRemaining: parseFloat(thobeBucket.totalRemaining.toFixed(2)),
      sharePercent: combinedRevenue > 0 ? Math.round((thobeBucket.totalSales / combinedRevenue) * 100) : 0,
    },
    yalak: {
      ...yalakBucket,
      totalSales: parseFloat(yalakBucket.totalSales.toFixed(2)),
      totalPaid: parseFloat(yalakBucket.totalPaid.toFixed(2)),
      totalRemaining: parseFloat(yalakBucket.totalRemaining.toFixed(2)),
      sharePercent: combinedRevenue > 0 ? Math.round((yalakBucket.totalSales / combinedRevenue) * 100) : 0,
    },
    suit: {
      ...suitBucket,
      totalSales: parseFloat(suitBucket.totalSales.toFixed(2)),
      totalPaid: parseFloat(suitBucket.totalPaid.toFixed(2)),
      totalRemaining: parseFloat(suitBucket.totalRemaining.toFixed(2)),
      sharePercent: combinedRevenue > 0 ? Math.round((suitBucket.totalSales / combinedRevenue) * 100) : 0,
    },
    shirt: {
      ...shirtBucket,
      totalSales: parseFloat(shirtBucket.totalSales.toFixed(2)),
      totalPaid: parseFloat(shirtBucket.totalPaid.toFixed(2)),
      totalRemaining: parseFloat(shirtBucket.totalRemaining.toFixed(2)),
      sharePercent: combinedRevenue > 0 ? Math.round((shirtBucket.totalSales / combinedRevenue) * 100) : 0,
    },
    pants: {
      ...pantsBucket,
      totalSales: parseFloat(pantsBucket.totalSales.toFixed(2)),
      totalPaid: parseFloat(pantsBucket.totalPaid.toFixed(2)),
      totalRemaining: parseFloat(pantsBucket.totalRemaining.toFixed(2)),
      sharePercent: combinedRevenue > 0 ? Math.round((pantsBucket.totalSales / combinedRevenue) * 100) : 0,
    },
    necktie: {
      ...necktieBucket,
      totalSales: parseFloat(necktieBucket.totalSales.toFixed(2)),
      totalPaid: parseFloat(necktieBucket.totalPaid.toFixed(2)),
      totalRemaining: parseFloat(necktieBucket.totalRemaining.toFixed(2)),
      sharePercent: combinedRevenue > 0 ? Math.round((necktieBucket.totalSales / combinedRevenue) * 100) : 0,
    },
    combinedPairsCount: combinedGroups.size,
  };
}

export interface YalakAnalytics {
  totalOrders: number;
  activeOrders: number;
  readyOrDelivered: number;
  singleFaceCount: number;
  reversibleCount: number;
  standaloneCount: number;
  combinedCount: number;
  totalRevenue: number;
  totalPaid: number;
  totalRemaining: number;
  topModels: { name: string; count: number; percentage: number }[];
  topFaceColors: { name: string; hex: string; count: number }[];
}

export function computeYalakAnalytics(orders: Order[]): YalakAnalytics {
  const yalakOrders = orders.filter((o) => isYalakOrder(o) && o.status !== 'cancelled');
  let activeOrders = 0;
  let readyOrDelivered = 0;
  let singleFaceCount = 0;
  let reversibleCount = 0;
  let standaloneCount = 0;
  let combinedCount = 0;
  let totalRevenue = 0;
  let totalPaid = 0;
  let totalRemaining = 0;

  const modelMap = new Map<string, number>();
  const colorMap = new Map<string, { name: string; hex: string; count: number }>();

  for (const o of yalakOrders) {
    if (o.status === 'ready' || o.status === 'delivered') {
      readyOrDelivered += 1;
    } else {
      activeOrders += 1;
    }

    if (o.yalakDetails?.isReversible) {
      reversibleCount += 1;
    } else {
      singleFaceCount += 1;
    }

    if (o.combinedGroupId || o.linkedOrderId) {
      combinedCount += 1;
    } else {
      standaloneCount += 1;
    }

    const fin = calculateOrderFinancials(o);
    totalRevenue += fin.totalPrice;
    totalPaid += fin.totalPaid;
    totalRemaining += fin.remainingPrice;

    const modelName = o.yalakDetails?.modelName || 'السديري الكلاسيكي (وجه واحد)';
    modelMap.set(modelName, (modelMap.get(modelName) || 0) + 1);

    const c1Name = o.yalakDetails?.faceOneColorName?.trim();
    const c1Hex = o.yalakDetails?.faceOneColor || '#18181b';
    if (c1Name) {
      const existing = colorMap.get(c1Name) || { name: c1Name, hex: c1Hex, count: 0 };
      existing.count += 1;
      colorMap.set(c1Name, existing);
    }

    if (o.yalakDetails?.isReversible && o.yalakDetails?.faceTwoColorName?.trim()) {
      const c2Name = o.yalakDetails.faceTwoColorName.trim();
      const c2Hex = o.yalakDetails.faceTwoColor || '#525866';
      const existing = colorMap.get(c2Name) || { name: c2Name, hex: c2Hex, count: 0 };
      existing.count += 1;
      colorMap.set(c2Name, existing);
    }
  }

  const total = yalakOrders.length;
  const topModels = Array.from(modelMap.entries())
    .map(([name, count]) => ({
      name,
      count,
      percentage: total > 0 ? Math.round((count / total) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const topFaceColors = Array.from(colorMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    totalOrders: total,
    activeOrders,
    readyOrDelivered,
    singleFaceCount,
    reversibleCount,
    standaloneCount,
    combinedCount,
    totalRevenue: parseFloat(totalRevenue.toFixed(2)),
    totalPaid: parseFloat(totalPaid.toFixed(2)),
    totalRemaining: parseFloat(totalRemaining.toFixed(2)),
    topModels,
    topFaceColors,
  };
}

/**
 * Time Aggregation for SVG Chart (Daily / Weekly / Monthly)
 */
export interface TimeChartDataPoint {
  label: string;
  dateKey: string;
  sales: number;
  paid: number;
  ordersCount: number;
}

export function computeTimeAggregation(
  orders: Order[], 
  groupBy: 'daily' | 'weekly' | 'monthly'
): TimeChartDataPoint[] {
  const activeOrders = orders.filter(o => o.status !== 'cancelled');
  const groupMap = new Map<string, { label: string; sales: number; paid: number; ordersCount: number }>();

  for (const o of activeOrders) {
    const dateStr = extractOrderDate(o);
    if (!dateStr) continue;

    let key = dateStr;
    let label = dateStr;

    if (groupBy === 'daily') {
      key = dateStr;
      label = dateStr.slice(5); // MM-DD
    } else if (groupBy === 'weekly') {
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
      const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(dateStr);
      if (isNaN(d.getTime())) continue;
      const firstDayOfYear = new Date(d.getFullYear(), 0, 1);
      const pastDaysOfYear = (d.getTime() - firstDayOfYear.getTime()) / 86400000;
      const weekNum = Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
      key = `${d.getFullYear()}-W${String(weekNum).padStart(2, '0')}`;
      label = `أسبوع ${weekNum}`;
    } else if (groupBy === 'monthly') {
      key = dateStr.slice(0, 7); // YYYY-MM
      const monthNum = parseInt(dateStr.slice(5, 7), 10);
      const monthNames = [
        'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
        'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
      ];
      label = monthNames[monthNum - 1] || key;
    }

    const fin = calculateOrderFinancials(o);
    const cur = groupMap.get(key) || { label, sales: 0, paid: 0, ordersCount: 0 };
    cur.sales += fin.totalPrice;
    cur.paid += fin.totalPaid;
    cur.ordersCount += 1;
    groupMap.set(key, cur);
  }

  // Sort keys chronologically
  const sortedKeys = Array.from(groupMap.keys()).sort();
  return sortedKeys.map(key => {
    const item = groupMap.get(key)!;
    return {
      dateKey: key,
      label: item.label,
      sales: parseFloat(item.sales.toFixed(2)),
      paid: parseFloat(item.paid.toFixed(2)),
      ordersCount: item.ordersCount
    };
  });
}

/**
 * Clean CSV Exporter with UTF-8 BOM for Microsoft Excel compatibility
 */
export function exportOrdersToCSV(orders: Order[], filename: string): void {
  const headers = [
    'رقم الطلب',
    'اسم العميل',
    'رقم الهاتف',
    'نوع القطعة',
    'الحالة',
    'تاريخ الاستلام',
    'موعد التسليم',
    'القيمة الإجمالية',
    'المبلغ المدفوع',
    'المبلغ المتبقي',
    'طريقة الدفع'
  ];

  const statusLabels: Record<string, string> = {
    received: 'استلام',
    cutting: 'قص',
    sewing: 'خياطة',
    fitting: 'بروفة',
    ready: 'جاهز',
    delivered: 'تم التسليم',
    cancelled: 'ملغي'
  };

  const escapeCsvCell = (raw: unknown): string => {
    const str = raw === null || raw === undefined ? '' : String(raw);
    const isPlainSignedNumber = /^-\d+(\.\d+)?$/.test(str);
    const safeStr = !isPlainSignedNumber && /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${safeStr.replace(/"/g, '""')}"`;
  };

  const rows = orders.map(o => {
    const fin = calculateOrderFinancials(o);
    return [
      escapeCsvCell(o.orderNumber),
      escapeCsvCell(o.clientName),
      escapeCsvCell(o.clientPhone || ''),
      escapeCsvCell(o.garmentType || o.category || ''),
      escapeCsvCell(statusLabels[o.status] || o.status),
      escapeCsvCell(o.receivedDate || ''),
      escapeCsvCell(o.deliveryDate || ''),
      escapeCsvCell(fin.totalPrice),
      escapeCsvCell(fin.totalPaid),
      escapeCsvCell(fin.remainingPrice),
      escapeCsvCell(o.paymentMethod || 'بطاقة')
    ].join(',');
  });

  const csvContent = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
