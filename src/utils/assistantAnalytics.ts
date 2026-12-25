import {
  Order,
  Client,
  InventoryFabric,
  TailorShop,
  User,
  WorkshopType,
  UserRole,
} from '../types';
import { calculateOrderFinancials } from './orderFinancials';
import { getCurrencySymbol } from './currency';
import { getWorkshopPreferences } from './themeStorage';
import { validateWorkshopAccess } from './workshopAccessLayer';
import {
  formatDateISO,
  getDateRangeForPreset,
  filterOrdersByDateRange,
  filterClientsByDateRange,
  computeSalesSummary,
  computeOrdersKPIs,
  computePaymentsAnalytics,
  computeCustomerAnalytics,
  computeInventoryAnalytics,
  computeDesignAnalytics,
  isOrderOverdue,
} from './reportCalculations';
import { isYalakOrder } from '../data/yalakModels';
import { isShirtOrder } from '../data/shirtOptions';
import { isPantsOrder } from '../data/pantsOptions';
import { isSuitOrder } from '../data/suitOptions';
import { getWorkshopExpenses, computeExpensesSummary, EXPENSE_CATEGORY_LABELS } from './workshopExpensesStorage';

export interface AssistantScopedAnalytics {
  authorized: boolean;
  generatedAt: string;
  riyadhDate?: string;
  riyadhWeekday?: string;
  shop: {
    id: string;
    name: string;
    city: string;
    workshopType: WorkshopType;
    currencySymbol: string;
    measurementUnit: 'cm' | 'inch';
  };
  user: {
    name: string;
    role: UserRole;
    permissions: {
      canViewFinancials: boolean;
      canViewProfitAndCost: boolean;
      canRecordPayments: boolean;
      canDeleteRecords: boolean;
    };
  };
  operations: {
    totalOrders: number;
    activeOrdersCount: number;
    completedOrdersCount: number;
    cancelledOrdersCount: number;
    urgentOrdersCount: number;
    overdueOrdersCount: number;
    dueTodayCount: number;
    dueTomorrowCount: number;
    readyForDeliveryCount: number;
    yalakOrdersCount: number;
    activeYalakOrdersCount: number;
    averageTurnaroundDays: number;
    busiestDay: string;
    statusBreakdown: Array<{ label: string; count: number }>;
    overdueOrdersSample: Array<{
      orderNumber: string;
      clientName: string;
      garmentType: string;
      deliveryDate: string;
      statusLabel: string;
    }>;
    dueTodaySample: Array<{
      orderNumber: string;
      clientName: string;
      garmentType: string;
      statusLabel: string;
    }>;
    readyOrdersSample: Array<{
      orderNumber: string;
      clientName: string;
      garmentType: string;
    }>;
    upcomingFittingsSample?: Array<{
      orderNumber: string;
      clientName: string;
      fittingDate: string;
      statusLabel: string;
    }>;
    recentActiveOrdersSample: Array<{
      orderNumber: string;
      clientName: string;
      garmentType: string;
      fabricDetails: string;
      deliveryDate: string;
      statusLabel: string;
      isUrgent: boolean;
      totalPrice?: number;
      remainingPrice?: number;
    }>;
    designTrends: Array<{ label: string; count: number; percentage: number }>;
  };
  inventory: {
    totalFabricItems: number;
    totalMetersAvailable: number;
    totalMetersConsumed: number;
    inventorySourcedOrdersCount: number;
    clientProvidedOrdersCount: number;
    lowStockCount: number;
    outOfStockCount: number;
    lowStockItems: Array<{
      name: string;
      quantity: number;
      threshold: number;
      unit: string;
      isOutOfStock: boolean;
    }>;
    availableFabricsSummary: Array<{
      name: string;
      color: string;
      quantity: number;
      unit: string;
      location?: string;
    }>;
    topConsumedFabrics: Array<{ name: string; meters: number; ordersCount: number }>;
    scrappedOrdersCount: number;
    scrappedMetersTotal: number;
    recordedInventoryPurchaseValue?: number;
  };
  clients: {
    totalClients: number;
    newClientsThisMonth: number;
    vipClientsCount: number;
    clientsWithMissingMeasurementsCount: number;
    topByOrders: Array<{
      name: string;
      ordersCount: number;
      totalSpent?: number;
    }>;
    topByDebt?: Array<{
      name: string;
      remainingBalance: number;
      ordersCount: number;
    }>;
  };
  financials?: {
    allTime: {
      totalSales: number;
      totalPaid: number;
      totalRemaining: number;
      collectionRate: number;
      averageOrderValue: number;
      ordersCount: number;
    };
    thisMonth: {
      totalSales: number;
      totalPaid: number;
      totalRemaining: number;
      collectionRate: number;
      ordersCount: number;
    };
    thisWeek: {
      totalSales: number;
      totalPaid: number;
      ordersCount: number;
    };
    payments: {
      fullyPaidCount: number;
      partialCount: number;
      unpaidCount: number;
      clientsWithDebtCount: number;
      cashTotal: number;
      cardTotal: number;
      transferTotal: number;
    };
    highestDebtOrders: Array<{
      orderNumber: string;
      clientName: string;
      remainingPrice: number;
      statusLabel: string;
    }>;
    dataBoundaries: {
      hasOperationalExpensesLedger: boolean;
      recordedExpensesTotal?: number;
      recordedExpensesCount?: number;
      netCashFlow?: number;
      recordedFabricCostsAvailable: boolean;
      estimatedConsumedFabricCost?: number;
      scrappedFabricEstimatedLoss?: number;
      note: string;
    };
  };
  alertsAndInsights: string[];
}

const STATUS_LABELS: Record<string, string> = {
  received: 'استلام وقماش',
  cutting: 'قص',
  sewing: 'خياطة',
  fitting: 'بروفة',
  ready: 'جاهز للاستلام',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
};

export function buildAssistantScopedAnalytics(params: {
  shop: TailorShop;
  workshopType: WorkshopType;
  currentUser: User | null;
  orders: Order[];
  clients: Client[];
  fabrics: InventoryFabric[];
}): AssistantScopedAnalytics {
  const { shop, workshopType, currentUser, orders, clients, fabrics } = params;

  const access = validateWorkshopAccess(shop?.id || '');
  const role: UserRole = currentUser?.role || 'owner';
  const currencySymbol = getCurrencySymbol();
  const prefs = getWorkshopPreferences();
  const measurementUnit = prefs.measurementUnit === 'inch' ? 'inch' : 'cm';

  if (!access.authorized || !shop?.id) {
    return {
      authorized: false,
      generatedAt: new Date().toISOString(),
      shop: {
        id: shop?.id || '',
        name: shop?.name || 'المشغل',
        city: shop?.city || '',
        workshopType,
        currencySymbol,
        measurementUnit,
      },
      user: {
        name: currentUser?.name || 'مستخدم',
        role,
        permissions: {
          canViewFinancials: false,
          canViewProfitAndCost: false,
          canRecordPayments: false,
          canDeleteRecords: false,
        },
      },
      operations: {
        totalOrders: 0,
        activeOrdersCount: 0,
        completedOrdersCount: 0,
        cancelledOrdersCount: 0,
        urgentOrdersCount: 0,
        overdueOrdersCount: 0,
        dueTodayCount: 0,
        dueTomorrowCount: 0,
        readyForDeliveryCount: 0,
        yalakOrdersCount: 0,
        activeYalakOrdersCount: 0,
        averageTurnaroundDays: 0,
        busiestDay: 'غير محدد',
        statusBreakdown: [],
        overdueOrdersSample: [],
        dueTodaySample: [],
        readyOrdersSample: [],
        recentActiveOrdersSample: [],
        designTrends: [],
      },
      inventory: {
        totalFabricItems: 0,
        totalMetersAvailable: 0,
        totalMetersConsumed: 0,
        inventorySourcedOrdersCount: 0,
        clientProvidedOrdersCount: 0,
        lowStockCount: 0,
        outOfStockCount: 0,
        lowStockItems: [],
        availableFabricsSummary: [],
        topConsumedFabrics: [],
        scrappedOrdersCount: 0,
        scrappedMetersTotal: 0,
      },
      clients: {
        totalClients: 0,
        newClientsThisMonth: 0,
        vipClientsCount: 0,
        clientsWithMissingMeasurementsCount: 0,
        topByOrders: [],
      },
      alertsAndInsights: [],
    };
  }

  // Strictly enforce tenant isolation
  const scopedOrders = orders.filter((o) => !o.workshopId || o.workshopId === shop.id);
  const scopedClients = clients.filter((c) => !c.workshopId || c.workshopId === shop.id);
  const scopedThobeFabrics = fabrics.filter((f) => !f.workshopId || f.workshopId === shop.id);

  const todayISO = formatDateISO(new Date());
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowISO = formatDateISO(tomorrowDate);

  const orderKPIs = computeOrdersKPIs(scopedOrders);
  const statusCounts = new Map<string, number>();
  for (const o of scopedOrders) {
    const lbl = STATUS_LABELS[o.status] || o.status;
    statusCounts.set(lbl, (statusCounts.get(lbl) || 0) + 1);
  }
  const statusBreakdown = Array.from(statusCounts.entries()).map(([label, count]) => ({ label, count }));

  const activeNonDelivered = scopedOrders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled');
  const overdueOrders = scopedOrders.filter(isOrderOverdue);
  const dueTodayOrders = activeNonDelivered.filter((o) => o.deliveryDate?.slice(0, 10) === todayISO);
  const dueTomorrowOrders = activeNonDelivered.filter((o) => o.deliveryDate?.slice(0, 10) === tomorrowISO);
  const readyOrders = scopedOrders.filter((o) => o.status === 'ready');
  const upcomingFittingOrders = activeNonDelivered
    .filter((o) => {
      const fd = o.fittingDate?.slice(0, 10);
      return Boolean(fd && fd >= todayISO && fd <= tomorrowISO);
    })
    .slice(0, 5);
  const yalakOrders = scopedOrders.filter((o) => o.type === 'yalak' || o.category === 'yalak');
  const activeYalakOrders = activeNonDelivered.filter((o) => o.type === 'yalak' || o.category === 'yalak');

  const designAnalytics = computeDesignAnalytics(scopedOrders, workshopType);
  const inventoryAnalytics = computeInventoryAnalytics(scopedOrders, scopedThobeFabrics);

  const totalMetersAvailable = scopedThobeFabrics.reduce((sum, f) => sum + (Number(f.quantity) || 0), 0);
  const outOfStockCount = scopedThobeFabrics.filter((f) => f.quantity <= 0).length;

  const scrappedOrders = scopedOrders.filter((o) => o.isFabricScrapped);
  const scrappedMetersTotal = parseFloat(
    scrappedOrders.reduce((sum, o) => sum + (Number(o.scrappedQuantity || o.inventoryUsedQuantity || o.fabricMeters || 0)), 0).toFixed(1)
  );

  // Role-based permissions
  const canViewFinancials = role === 'owner' || role === 'receptionist';
  const canViewProfitAndCost = role === 'owner';
  const canRecordPayments = role === 'owner' || role === 'receptionist';
  const canDeleteRecords = role === 'owner';

  const monthRange = getDateRangeForPreset('month');
  const weekRange = getDateRangeForPreset('week');
  const monthOrders = filterOrdersByDateRange(scopedOrders, monthRange);
  const weekOrders = filterOrdersByDateRange(scopedOrders, weekRange);
  const newClientsMonth = filterClientsByDateRange(scopedClients, scopedOrders, monthRange);
  const customerAnalytics = computeCustomerAnalytics(scopedClients, scopedOrders, newClientsMonth);

  // Build financial section strictly for permitted roles
  let financialsSection: AssistantScopedAnalytics['financials'] = undefined;
  let recordedInventoryPurchaseValue: number | undefined = undefined;

  if (canViewFinancials) {
    const allSales = computeSalesSummary(scopedOrders);
    const monthSales = computeSalesSummary(monthOrders);
    const weekSales = computeSalesSummary(weekOrders);
    const paymentsAnalytics = computePaymentsAnalytics(scopedOrders);

    // Check if purchasePrice exists on inventory items (owner cost insight)
    let hasPurchasePrices = false;
    let invValue = 0;
    let estimatedConsumedCost = 0;
    let scrappedLoss = 0;

    if (canViewProfitAndCost) {
      const fabricPriceById = new Map<string, number>();
      const fabricPriceByName = new Map<string, number>();

      for (const fab of scopedThobeFabrics) {
        const price = Number(fab.purchasePrice || 0);
        if (price > 0) {
          hasPurchasePrices = true;
          invValue += price * (Number(fab.quantity) || 0);
          fabricPriceById.set(fab.id, price);
          fabricPriceByName.set(fab.name.trim(), price);
        }
      }

      if (hasPurchasePrices) {
        recordedInventoryPurchaseValue = Math.round(invValue);
        for (const o of scopedOrders) {
          if (o.status === 'cancelled' && !o.isFabricScrapped) continue;
          const unitCost =
            (o.inventoryFabricId && fabricPriceById.get(o.inventoryFabricId)) ||
            (o.inventoryFabricName && fabricPriceByName.get(o.inventoryFabricName.trim())) ||
            0;
          if (unitCost > 0) {
            const fallbackMeters = isSuitOrder(o)
              ? (o.suitDetails?.hasVest ? 4.1 : 3.35)
              : isPantsOrder(o)
                ? 1.45
                : isShirtOrder(o)
                  ? 1.75
                  : isYalakOrder(o)
                    ? 1.5
                    : 3.5;
            const meters = Number(o.scrappedQuantity || o.inventoryUsedQuantity || o.fabricMeters || fallbackMeters);
            if (o.isFabricScrapped) {
              scrappedLoss += unitCost * meters;
            } else {
              estimatedConsumedCost += unitCost * meters;
            }
          }
        }
      }
    }

    financialsSection = {
      allTime: {
        totalSales: allSales.totalSales,
        totalPaid: allSales.totalPaid,
        totalRemaining: allSales.totalRemaining,
        collectionRate: allSales.collectionRate,
        averageOrderValue: allSales.averageOrderValue,
        ordersCount: allSales.ordersCount,
      },
      thisMonth: {
        totalSales: monthSales.totalSales,
        totalPaid: monthSales.totalPaid,
        totalRemaining: monthSales.totalRemaining,
        collectionRate: monthSales.collectionRate,
        ordersCount: monthSales.ordersCount,
      },
      thisWeek: {
        totalSales: weekSales.totalSales,
        totalPaid: weekSales.totalPaid,
        ordersCount: weekSales.ordersCount,
      },
      payments: {
        fullyPaidCount: paymentsAnalytics.fullyPaidCount,
        partialCount: paymentsAnalytics.partialCount,
        unpaidCount: paymentsAnalytics.unpaidCount,
        clientsWithDebtCount: paymentsAnalytics.clientsWithDebtCount,
        cashTotal: paymentsAnalytics.methodStats.cash.total,
        cardTotal: paymentsAnalytics.methodStats.card.total,
        transferTotal: paymentsAnalytics.methodStats.transfer.total,
      },
      highestDebtOrders: paymentsAnalytics.highestDebtOrders.slice(0, 5).map((o) => ({
        orderNumber: o.orderNumber,
        clientName: o.clientName,
        remainingPrice: calculateOrderFinancials(o).remainingPrice,
        statusLabel: STATUS_LABELS[o.status] || o.status,
      })),
      dataBoundaries: (() => {
        const workshopExpenses = getWorkshopExpenses(shop?.id);
        const expSummary = computeExpensesSummary(workshopExpenses);
        const hasExp = expSummary.count > 0;
        return {
          hasOperationalExpensesLedger: hasExp,
          recordedExpensesTotal: hasExp ? expSummary.totalExpenses : undefined,
          recordedExpensesCount: hasExp ? expSummary.count : undefined,
          netCashFlow: hasExp ? Math.round((allSales.totalPaid - expSummary.totalExpenses) * 100) / 100 : undefined,
          recordedFabricCostsAvailable: hasPurchasePrices,
          estimatedConsumedFabricCost: hasPurchasePrices ? Math.round(estimatedConsumedCost) : undefined,
          scrappedFabricEstimatedLoss: hasPurchasePrices && scrappedLoss > 0 ? Math.round(scrappedLoss) : undefined,
          note: hasExp
            ? `يتوفر سجل مصروفات تشغيلية مسجل (${expSummary.count} بنود بإجمالي ${expSummary.totalExpenses} ${currencySymbol}) بالإضافة إلى المبيعات والمدفوعات والذمم وأسعار الأقمشة المسجلة.`
            : 'النظام يسجل المبيعات والمدفوعات والذمم وأسعار شراء الأقمشة المسجلة وتالف القص، كما يتوفر دفتر مصروفات تشغيلية ضمن قسم الحسابات والمالية (لم تسجل فيه بنود بعد).',
        };
      })(),
    };
  }

  // Generate factual alerts and insights
  const alertsAndInsights: string[] = [];
  if (overdueOrders.length > 0) {
    alertsAndInsights.push(`يوجد ${overdueOrders.length} طلبات متأخرة عن موعد التسليم.`);
  }
  if (dueTodayOrders.length > 0) {
    alertsAndInsights.push(`يوجد ${dueTodayOrders.length} طلبات موعد تسليمها اليوم.`);
  }
  if (readyOrders.length > 0) {
    alertsAndInsights.push(`يوجد ${readyOrders.length} طلبات جاهزة للاستلام بانتظار تسليمها للعملاء.`);
  }
  if (inventoryAnalytics.lowStockItems.length > 0) {
    alertsAndInsights.push(`يوجد ${inventoryAnalytics.lowStockItems.length} أصناف قماش وصلت لحد التنبيه أو نفدت.`);
  }
  if (scrappedOrders.length > 0) {
    alertsAndInsights.push(`تم تسجيل إتلاف/هدر قماش في ${scrappedOrders.length} طلب بإجمالي ${scrappedMetersTotal} متر.`);
  }
  if (financialsSection && financialsSection.allTime.totalRemaining > 0) {
    alertsAndInsights.push(
      `نسبة التحصيل الإجمالية ${financialsSection.allTime.collectionRate}%، والمبالغ المتبقية لدى العملاء ${financialsSection.allTime.totalRemaining.toLocaleString()} ${currencySymbol}.`
    );
  }

  // Compute VIP, missing measurements, and top client debts (single O(O) pass)
  const getOrderFin = (() => {
    const cache = new Map<string, ReturnType<typeof calculateOrderFinancials>>();
    return (order: Order) => {
      let cached = cache.get(order.id);
      if (!cached) {
        cached = calculateOrderFinancials(order);
        cache.set(order.id, cached);
      }
      return cached;
    };
  })();

  const clientAggMap = new Map<string, { name: string; ordersCount: number; totalSpent: number; remaining: number }>();
  for (const c of scopedClients) {
    clientAggMap.set(c.id, {
      name: c.name,
      ordersCount: 0,
      totalSpent: 0,
      remaining: 0,
    });
  }
  for (const o of scopedOrders) {
    if (o.status === 'cancelled') continue;
    const fin = canViewFinancials ? getOrderFin(o) : null;
    const key = o.clientId || o.clientName;
    const existing = clientAggMap.get(key) || {
      name: o.clientName,
      ordersCount: 0,
      totalSpent: 0,
      remaining: 0,
    };
    existing.ordersCount += 1;
    if (fin) {
      existing.totalSpent += fin.totalPrice;
      existing.remaining += fin.remainingPrice;
    }
    clientAggMap.set(key, existing);
  }

  let vipClientsCount = 0;
  for (const entry of clientAggMap.values()) {
    if (entry.ordersCount >= 3 || (canViewFinancials && entry.totalSpent >= 1500)) {
      vipClientsCount += 1;
    }
  }

  const clientsWithMissingMeasurementsCount = scopedClients.filter((c) => {
    const m = c.measurements;
    const ym = c.yalakMeasurements;
    const sm = c.shirtMeasurements;
    const pm = c.pantsMeasurements;
    const sjm = c.suitJacketMeasurements;
    const svm = c.suitVestMeasurements;
    const hasThobe = Boolean(m && (Number(m.totalLength) > 0 || Number(m.shoulder) > 0 || Number(m.chest) > 0));
    const hasYalak = Boolean(ym && (Number(ym.length) > 0 || Number(ym.chest) > 0));
    const hasShirt = Boolean(sm && (Number(sm.chest) > 0 || Number(sm.length) > 0 || Number(sm.neck) > 0));
    const hasPants = Boolean(pm && (Number(pm.waist) > 0 || Number(pm.length) > 0 || Number(pm.hips) > 0));
    const hasSuit = Boolean(
      (sjm && (Number(sjm.chest) > 0 || Number(sjm.shoulder) > 0 || Number(sjm.length) > 0)) ||
      (svm && (Number(svm.chest) > 0 || Number(svm.length) > 0))
    );
    return !hasThobe && !hasYalak && !hasShirt && !hasPants && !hasSuit;
  }).length;

  const topByDebt = canViewFinancials
    ? Array.from(clientAggMap.values())
        .filter((e) => e.remaining > 0)
        .sort((a, b) => b.remaining - a.remaining)
        .slice(0, 6)
        .map((e) => ({
          name: e.name,
          remainingBalance: Math.round(e.remaining * 100) / 100,
          ordersCount: e.ordersCount,
        }))
    : undefined;

  const recentActiveOrdersSample = [...activeNonDelivered]
    .sort((a, b) => {
      if (a.isUrgent !== b.isUrgent) return a.isUrgent ? -1 : 1;
      return String(a.deliveryDate || '9999-12-31').localeCompare(String(b.deliveryDate || '9999-12-31'));
    })
    .slice(0, 12)
    .map((o) => {
      const fin = canViewFinancials ? getOrderFin(o) : undefined;
      return {
        orderNumber: o.orderNumber,
        clientName: o.clientName,
        garmentType:
          o.garmentType ||
          o.thobeModelName ||
          (o.type === 'yalak'
            ? 'يلق'
            : isSuitOrder(o)
              ? 'بدلة رجالية'
              : isShirtOrder(o)
                ? 'قميص رجالي'
                : isPantsOrder(o)
                  ? 'بنطال رجالي'
                  : 'ثوب'),
        fabricDetails: o.inventoryFabricName || o.fabricDetails || 'غير محدد',
        deliveryDate: o.deliveryDate?.slice(0, 10) || '',
        statusLabel: STATUS_LABELS[o.status] || o.status,
        isUrgent: Boolean(o.isUrgent),
        totalPrice: fin ? fin.totalPrice : undefined,
        remainingPrice: fin ? fin.remainingPrice : undefined,
      };
    });

  const availableFabricsSummary = [...scopedThobeFabrics]
    .sort((a, b) => Number(b.quantity || 0) - Number(a.quantity || 0))
    .slice(0, 12)
    .map((f) => ({
      name: f.name,
      color: f.color || '',
      quantity: Number(f.quantity) || 0,
      unit: f.unit === 'meter' ? 'متر' : f.unit === 'yard' ? 'ياردة' : f.unit === 'roll' ? 'طاقة' : 'قطعة',
      location: f.location,
    }));

  const now = new Date();
  const riyadhDate = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Riyadh' });
  const riyadhWeekday = now.toLocaleDateString('ar-SA', { timeZone: 'Asia/Riyadh', weekday: 'long' });

  return {
    authorized: true,
    generatedAt: now.toISOString(),
    riyadhDate,
    riyadhWeekday,
    shop: {
      id: shop.id,
      name: shop.name,
      city: shop.city || '',
      workshopType,
      currencySymbol,
      measurementUnit,
    },
    user: {
      name: currentUser?.name || shop.ownerName || 'مستخدم المشغل',
      role,
      permissions: {
        canViewFinancials,
        canViewProfitAndCost,
        canRecordPayments,
        canDeleteRecords,
      },
    },
    operations: {
      totalOrders: orderKPIs.totalOrders,
      activeOrdersCount: orderKPIs.inProgressOrders,
      completedOrdersCount: orderKPIs.completedOrders,
      cancelledOrdersCount: orderKPIs.cancelledOrders,
      urgentOrdersCount: orderKPIs.urgentOrders,
      overdueOrdersCount: orderKPIs.overdueOrders,
      dueTodayCount: dueTodayOrders.length,
      dueTomorrowCount: dueTomorrowOrders.length,
      readyForDeliveryCount: readyOrders.length,
      yalakOrdersCount: yalakOrders.length,
      activeYalakOrdersCount: activeYalakOrders.length,
      averageTurnaroundDays: orderKPIs.averageTurnaroundDays,
      busiestDay: designAnalytics.busiestDay,
      statusBreakdown,
      overdueOrdersSample: overdueOrders.slice(0, 5).map((o) => ({
        orderNumber: o.orderNumber,
        clientName: o.clientName,
        garmentType: o.garmentType || o.thobeModelName || 'ثوب',
        deliveryDate: o.deliveryDate?.slice(0, 10) || '',
        statusLabel: STATUS_LABELS[o.status] || o.status,
      })),
      dueTodaySample: dueTodayOrders.slice(0, 5).map((o) => ({
        orderNumber: o.orderNumber,
        clientName: o.clientName,
        garmentType: o.garmentType || o.thobeModelName || 'ثوب',
        statusLabel: STATUS_LABELS[o.status] || o.status,
      })),
      readyOrdersSample: readyOrders.slice(0, 5).map((o) => ({
        orderNumber: o.orderNumber,
        clientName: o.clientName,
        garmentType: o.garmentType || o.thobeModelName || 'ثوب',
      })),
      upcomingFittingsSample: upcomingFittingOrders.map((o) => ({
        orderNumber: o.orderNumber,
        clientName: o.clientName,
        fittingDate: o.fittingDate?.slice(0, 10) || '',
        statusLabel: STATUS_LABELS[o.status] || o.status,
      })),
      recentActiveOrdersSample,
      designTrends: designAnalytics.topItems.slice(0, 4),
    },
    inventory: {
      totalFabricItems: inventoryAnalytics.totalFabricsInStock,
      totalMetersAvailable: parseFloat(totalMetersAvailable.toFixed(1)),
      totalMetersConsumed: inventoryAnalytics.totalMetersConsumed,
      inventorySourcedOrdersCount: inventoryAnalytics.inventorySourcedOrdersCount,
      clientProvidedOrdersCount: inventoryAnalytics.clientProvidedOrdersCount,
      lowStockCount: inventoryAnalytics.lowStockItems.length,
      outOfStockCount,
      lowStockItems: inventoryAnalytics.lowStockItems.slice(0, 8).map((item) => ({
        name: item.name,
        quantity: item.quantity,
        threshold: item.threshold,
        unit: item.unit,
        isOutOfStock: item.quantity <= 0,
      })),
      availableFabricsSummary,
      topConsumedFabrics: inventoryAnalytics.topConsumedFabrics.slice(0, 5),
      scrappedOrdersCount: scrappedOrders.length,
      scrappedMetersTotal,
      recordedInventoryPurchaseValue,
    },
    clients: {
      totalClients: customerAnalytics.totalClients,
      newClientsThisMonth: customerAnalytics.newClientsCount,
      vipClientsCount,
      clientsWithMissingMeasurementsCount,
      topByOrders: customerAnalytics.topByOrders.slice(0, 6).map((entry) => ({
        name: entry.client.name,
        ordersCount: entry.ordersCount,
        totalSpent: canViewFinancials ? entry.totalSpent : undefined,
      })),
      topByDebt,
    },
    financials: financialsSection,
    alertsAndInsights,
  };
}

export interface AssistantRecordsIndex {
  orders: Array<{
    orderNumber: string;
    clientName: string;
    clientPhone?: string;
    garmentType: string;
    status: string;
    statusLabel: string;
    isUrgent: boolean;
    isOverdue: boolean;
    deliveryDate: string;
    fittingDate?: string;
    fabricDetails: string;
    notes?: string;
    totalPrice?: number;
    paidPrice?: number;
    remainingPrice?: number;
  }>;
  clients: Array<{
    name: string;
    phone?: string;
    city?: string;
    ordersCount: number;
    hasMeasurements: boolean;
    measurementsBrief?: string;
    totalSpent?: number;
    remainingBalance?: number;
    notes?: string;
  }>;
  fabrics: Array<{
    id: string;
    name: string;
    color: string;
    quantity: number;
    unit: string;
    threshold: number;
    isLowStock: boolean;
    location?: string;
    purchasePrice?: number;
  }>;
  expenses?: Array<{
    title: string;
    category: string;
    categoryLabel: string;
    amount: number;
    date: string;
    paymentMethod: string;
  }>;
}

export function buildAssistantRecordsIndex(params: {
  shop: TailorShop;
  currentUser: User | null;
  orders: Order[];
  clients: Client[];
  fabrics: InventoryFabric[];
}): AssistantRecordsIndex {
  const { shop, currentUser, orders, clients, fabrics } = params;
  const access = validateWorkshopAccess(shop?.id || '');
  const role: UserRole = currentUser?.role || 'owner';
  const canViewFinancials = access.authorized && (role === 'owner' || role === 'receptionist');
  const canViewProfitAndCost = access.authorized && role === 'owner';

  if (!access.authorized || !shop?.id) {
    return { orders: [], clients: [], fabrics: [] };
  }

  const scopedOrders = orders
    .filter((o) => !o.workshopId || o.workshopId === shop.id)
    .slice()
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    .slice(0, 150);

  const scopedClients = clients
    .filter((c) => !c.workshopId || c.workshopId === shop.id)
    .slice(0, 150);

  const scopedFabrics = fabrics
    .filter((f) => !f.workshopId || f.workshopId === shop.id)
    .slice(0, 80);

  const clientTotalsById = new Map<string, { ordersCount: number; totalSpent: number; remainingBalance: number }>();
  const clientTotalsByName = new Map<string, { ordersCount: number; totalSpent: number; remainingBalance: number }>();

  const mappedOrders = scopedOrders.map((o) => {
    const fin = canViewFinancials ? calculateOrderFinancials(o) : undefined;
    if (o.status !== 'cancelled') {
      if (o.clientId) {
        const entry = clientTotalsById.get(o.clientId) || { ordersCount: 0, totalSpent: 0, remainingBalance: 0 };
        entry.ordersCount += 1;
        if (fin) {
          entry.totalSpent += fin.totalPrice;
          entry.remainingBalance += fin.remainingPrice;
        }
        clientTotalsById.set(o.clientId, entry);
      } else if (o.clientName) {
        const entry = clientTotalsByName.get(o.clientName) || { ordersCount: 0, totalSpent: 0, remainingBalance: 0 };
        entry.ordersCount += 1;
        if (fin) {
          entry.totalSpent += fin.totalPrice;
          entry.remainingBalance += fin.remainingPrice;
        }
        clientTotalsByName.set(o.clientName, entry);
      }
    }
    const garmentType =
      o.garmentType ||
      o.thobeModelName ||
      (isYalakOrder(o)
        ? 'يلق / سديري'
        : isSuitOrder(o)
        ? 'بدلة رجالية'
        : isShirtOrder(o)
        ? 'قميص رجالي'
        : isPantsOrder(o)
        ? 'بنطال رجالي'
        : 'ثوب');

    return {
      orderNumber: String(o.orderNumber || ''),
      clientName: o.clientName || 'عميل',
      clientPhone: o.clientPhone || undefined,
      garmentType,
      status: o.status,
      statusLabel: STATUS_LABELS[o.status] || o.status,
      isUrgent: Boolean(o.isUrgent),
      isOverdue: isOrderOverdue(o),
      deliveryDate: o.deliveryDate?.slice(0, 10) || '',
      fittingDate: o.fittingDate?.slice(0, 10) || undefined,
      fabricDetails: o.inventoryFabricName || o.fabricDetails || 'غير محدد',
      notes: o.notes ? o.notes.slice(0, 120) : undefined,
      totalPrice: fin ? fin.totalPrice : undefined,
      paidPrice: fin ? fin.totalPaid : undefined,
      remainingPrice: fin ? fin.remainingPrice : undefined,
    };
  });

  const mappedClients = scopedClients.map((c) => {
    const byId = clientTotalsById.get(c.id);
    const byName = clientTotalsByName.get(c.name);
    const ordersCount = (byId?.ordersCount || 0) + (byName?.ordersCount || 0);
    const m = c.measurements;
    const briefParts: string[] = [];
    if (m?.totalLength) briefParts.push(`الطول ${m.totalLength}`);
    if (m?.shoulder) briefParts.push(`الكتف ${m.shoulder}`);
    if (m?.sleeveLength) briefParts.push(`الكم ${m.sleeveLength}`);
    if (m?.chest) briefParts.push(`الصدر ${m.chest}`);
    if (m?.neck) briefParts.push(`الرقبة ${m.neck}`);
    const hasMeasurements = Boolean(
      briefParts.length > 0 ||
        c.yalakMeasurements?.length ||
        c.shirtMeasurements?.length ||
        c.pantsMeasurements?.length ||
        c.suitJacketMeasurements?.length
    );

    const remainingBalance = canViewFinancials
      ? Math.round(((byId?.remainingBalance || 0) + (byName?.remainingBalance || 0)) * 100) / 100
      : undefined;
    const totalSpent = canViewFinancials
      ? Math.round(((byId?.totalSpent || 0) + (byName?.totalSpent || 0)) * 100) / 100
      : undefined;

    return {
      name: c.name,
      phone: c.phone || undefined,
      city: c.city || undefined,
      ordersCount,
      hasMeasurements,
      measurementsBrief: briefParts.length > 0 ? briefParts.join(' · ') : undefined,
      totalSpent,
      remainingBalance,
      notes: c.notes ? c.notes.slice(0, 100) : undefined,
    };
  });

  const mappedFabrics = scopedFabrics.map((f) => {
    const qty = Number(f.quantity) || 0;
    const threshold = typeof f.minAlertThreshold === 'number' ? f.minAlertThreshold : 10;
    const unitLabel =
      f.unit === 'meter' ? 'متر' : f.unit === 'yard' ? 'ياردة' : f.unit === 'roll' ? 'طاقة' : 'قطعة';
    return {
      id: f.id,
      name: f.name,
      color: f.color || '',
      quantity: qty,
      unit: unitLabel,
      threshold,
      isLowStock: qty <= threshold,
      location: f.location || undefined,
      purchasePrice: canViewProfitAndCost && typeof f.purchasePrice === 'number' ? f.purchasePrice : undefined,
    };
  });

  const mappedExpenses = canViewProfitAndCost
    ? getWorkshopExpenses(shop.id)
        .slice(0, 60)
        .map((e) => ({
          title: e.title,
          category: e.category,
          categoryLabel: EXPENSE_CATEGORY_LABELS[e.category] || e.category,
          amount: Number(e.amount) || 0,
          date: e.date,
          paymentMethod: e.paymentMethod,
        }))
    : undefined;

  return {
    orders: mappedOrders,
    clients: mappedClients,
    fabrics: mappedFabrics,
    expenses: mappedExpenses,
  };
}
