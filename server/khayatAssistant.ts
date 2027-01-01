import { Type, type FunctionDeclaration, type Part } from '@google/genai';

export type AssistantFocusMode = 'general' | 'financial' | 'tailor' | 'client_care';
export type WorkshopRoleKey = 'owner' | 'tailor' | 'receptionist' | 'accountant';

export interface AssistantAttachmentPayload {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  data: string; // base64 without data URI prefix
  name?: string;
}

export interface AssistantInputMessage {
  role: 'user' | 'assistant' | 'model';
  content?: string;
  parts?: Array<{ text?: string }>;
  attachments?: AssistantAttachmentPayload[];
}

export interface ScopedAnalyticsPayload {
  authorized?: boolean;
  generatedAt?: string;
  riyadhDate?: string;
  riyadhWeekday?: string;
  shop?: {
    id?: string;
    name?: string;
    city?: string;
    workshopType?: 'thobe';
    currencySymbol?: string;
    measurementUnit?: 'cm' | 'inch';
  };
  user?: {
    name?: string;
    role?: WorkshopRoleKey;
    permissions?: {
      canViewFinancials?: boolean;
      canViewProfitAndCost?: boolean;
      canRecordPayments?: boolean;
      canDeleteRecords?: boolean;
    };
  };
  operations?: {
    totalOrders?: number;
    activeOrdersCount?: number;
    completedOrdersCount?: number;
    cancelledOrdersCount?: number;
    urgentOrdersCount?: number;
    overdueOrdersCount?: number;
    dueTodayCount?: number;
    dueTomorrowCount?: number;
    readyForDeliveryCount?: number;
    yalakOrdersCount?: number;
    activeYalakOrdersCount?: number;
    averageTurnaroundDays?: number;
    busiestDay?: string;
    statusBreakdown?: Array<{ label: string; count: number }>;
    overdueOrdersSample?: Array<{
      orderNumber: string;
      clientName: string;
      garmentType: string;
      deliveryDate: string;
      statusLabel: string;
    }>;
    dueTodaySample?: Array<{
      orderNumber: string;
      clientName: string;
      garmentType: string;
      statusLabel: string;
    }>;
    readyOrdersSample?: Array<{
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
    recentActiveOrdersSample?: Array<{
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
    designTrends?: Array<{ label: string; count: number; percentage: number }>;
  };
  inventory?: {
    totalFabricItems?: number;
    totalMetersAvailable?: number;
    totalMetersConsumed?: number;
    inventorySourcedOrdersCount?: number;
    clientProvidedOrdersCount?: number;
    lowStockCount?: number;
    outOfStockCount?: number;
    lowStockItems?: Array<{
      name: string;
      quantity: number;
      threshold: number;
      unit: string;
      isOutOfStock: boolean;
    }>;
    availableFabricsSummary?: Array<{
      name: string;
      color: string;
      quantity: number;
      unit: string;
      location?: string;
    }>;
    topConsumedFabrics?: Array<{ name: string; meters: number; ordersCount: number }>;
    scrappedOrdersCount?: number;
    scrappedMetersTotal?: number;
    recordedInventoryPurchaseValue?: number;
  };
  clients?: {
    totalClients?: number;
    newClientsThisMonth?: number;
    vipClientsCount?: number;
    clientsWithMissingMeasurementsCount?: number;
    topByOrders?: Array<{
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
    allTime?: {
      totalSales: number;
      totalPaid: number;
      totalRemaining: number;
      collectionRate: number;
      averageOrderValue: number;
      ordersCount: number;
    };
    thisMonth?: {
      totalSales: number;
      totalPaid: number;
      totalRemaining: number;
      collectionRate: number;
      ordersCount: number;
    };
    thisWeek?: {
      totalSales: number;
      totalPaid: number;
      ordersCount: number;
    };
    payments?: {
      fullyPaidCount: number;
      partialCount: number;
      unpaidCount: number;
      clientsWithDebtCount: number;
      cashTotal: number;
      cardTotal: number;
      transferTotal: number;
    };
    highestDebtOrders?: Array<{
      orderNumber: string;
      clientName: string;
      remainingPrice: number;
      statusLabel: string;
    }>;
    dataBoundaries?: {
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
  alertsAndInsights?: string[];
}

export interface MatchedQueryContext {
  orders?: Array<{
    orderNumber: string;
    clientName: string;
    clientPhone?: string;
    garmentType: string;
    fabricDetails: string;
    deliveryDate: string;
    fittingDate?: string;
    statusLabel: string;
    isUrgent: boolean;
    designSummary?: string;
    measurementsSummary?: string;
    totalPrice?: number;
    paidPrice?: number;
    remainingPrice?: number;
  }>;
  clients?: Array<{
    name: string;
    phone?: string;
    ordersCount: number;
    remainingBalance?: number;
    totalSpent?: number;
    hasMeasurements: boolean;
    measurementsSummary?: string;
    recentOrderNumbers?: string[];
  }>;
  fabrics?: Array<{
    name: string;
    color: string;
    quantity: number;
    threshold?: number;
    unit: string;
    location?: string;
    purchasePrice?: number;
  }>;
}

export interface ShopRecordsIndexPayload {
  orders?: Array<{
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
  clients?: Array<{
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
  fabrics?: Array<{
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

export interface AssistantUiContextPayload {
  activeTab?: string;
  openScreen?: string;
  wizardStep?: {
    mode?: string;
    stepNumber?: number;
    label?: string;
  } | null;
  lastError?: {
    source?: string;
    message?: string;
  } | null;
  activeTourTitle?: string;
  pausedTourTitle?: string;
}

export interface ShopContextPayload {
  name?: string;
  role?: WorkshopRoleKey;
  city?: string;
  liveStats?: {
    totalOrdersCount?: number;
    urgentOrdersCount?: number;
    lowStockCount?: number;
    criticalDeliveriesCount?: number;
    clientsCount?: number;
  };
  analytics?: ScopedAnalyticsPayload;
  matchedQueryContext?: MatchedQueryContext;
  recordsIndex?: ShopRecordsIndexPayload;
  uiContext?: AssistantUiContextPayload;
}

function fmtNum(val: number | undefined): string {
  return Number(val || 0).toLocaleString('en-US');
}

export function safeTruncateUnicode(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  // Strip any lone UTF-16 surrogates so JSON/UTF-8 payloads never fail upstream validation
  const sanitized = val.replace(
    /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF]/g,
    (match) => (match.length === 2 ? match[0] : '')
  );
  const chars = Array.from(sanitized);
  return chars.length <= maxLen ? sanitized : chars.slice(0, maxLen).join('');
}

function sanitizePromptField(val: unknown, maxLen = 90): string {
  if (typeof val !== 'string') return '';
  return safeTruncateUnicode(val.replace(/[\r\n<>`[\]]/g, ' ').trim(), maxLen);
}

function getEffectiveAnalytics(
  _workshopType: string,
  shopContext: ShopContextPayload = {}
): ScopedAnalyticsPayload {
  const analytics = shopContext?.analytics;
  if (analytics && analytics.authorized !== false) {
    return analytics;
  }

  const live = shopContext?.liveStats;
  const role = shopContext?.role || 'tailor';
  return {
    authorized: true,
    shop: {
      name: sanitizePromptField(shopContext?.name, 80) || 'المشغل',
      city: sanitizePromptField(shopContext?.city, 60) || '',
      workshopType: 'thobe',
      currencySymbol: 'ر.س',
      measurementUnit: 'cm',
    },
    user: {
      role,
      permissions: {
        canViewFinancials: role === 'owner' || role === 'receptionist' || role === 'accountant',
        canViewProfitAndCost: role === 'owner',
        canRecordPayments: role === 'owner' || role === 'receptionist' || role === 'accountant',
        canDeleteRecords: role === 'owner',
      },
    },
    operations: {
      totalOrders: live?.totalOrdersCount ?? 0,
      urgentOrdersCount: live?.urgentOrdersCount ?? 0,
      overdueOrdersCount: 0,
      dueTodayCount: live?.criticalDeliveriesCount ?? 0,
    },
    inventory: {
      lowStockCount: live?.lowStockCount ?? 0,
    },
    clients: {
      totalClients: live?.clientsCount ?? 0,
    },
  };
}

export function buildKhayatSystemInstruction(
  _workshopType: string = 'thobe',
  shopContext: ShopContextPayload = {},
  mode: 'fast' | 'deep' = 'fast',
  focus: AssistantFocusMode = 'general',
  hasImages: boolean = false
): string {
  const isFast = mode !== 'deep';
  const analytics = getEffectiveAnalytics('thobe', shopContext);
  const shopName = sanitizePromptField(analytics.shop?.name || shopContext?.name, 80) || 'المشغل';
  const city = sanitizePromptField(analytics.shop?.city || shopContext?.city, 60) || 'غير محددة';
  const currency = sanitizePromptField(analytics.shop?.currencySymbol, 12) || 'ر.س';
  const role = analytics.user?.role || shopContext?.role || 'tailor';
  const userName = sanitizePromptField(analytics.user?.name, 60) || 'المستخدم';
  const canViewFinancials = Boolean(analytics.user?.permissions?.canViewFinancials);
  const canViewProfitAndCost = Boolean(analytics.user?.permissions?.canViewProfitAndCost);

  const effectiveFocus: AssistantFocusMode =
    focus === 'financial' && !canViewFinancials ? 'general' : focus;

  const roleLabel =
    role === 'owner'
      ? 'مدير/مالك (كامل الصلاحيات)'
      : role === 'receptionist'
      ? 'استقبال/كاشير (طلبات وعملاء وتحصيل؛ بدون حذف أو تكاليف عليا)'
      : 'خياط/قصاص (إنتاج ومقاسات ومخزون كمي فقط؛ ممنوع كشف المبالغ أو الذمم)';

  const focusPersona =
    effectiveFocus === 'financial'
      ? 'تركيزك الآن على المالية والتحصيل: التدفق النقدي، نسب التحصيل، الذمم المتبقية، وتقليل الهدر بأرقام واضحة.'
      : effectiveFocus === 'tailor'
      ? 'تركيزك الآن على القص والخياطة: دقة المقاسات، حساب الأمتار، أنواع الياقات والكبك واليلق، وحل مشاكل القص وسلامة القماش.'
      : effectiveFocus === 'client_care'
      ? 'تركيزك الآن على خدمة العملاء والواتساب: رسائل ودودة وراقية بأسلوب خليجي لطيف، متابعة البروفات، وكسب رضا العملاء.'
      : 'تركيزك شامل على إدارة المشغل: تشغيل اليوم، المواعيد، القماش، العملاء، وطريقة استخدام التطبيق خطوة بخطوة.';

  const ops = analytics.operations || {};
  const inv = analytics.inventory || {};
  const cls = analytics.clients || {};
  const fin = canViewFinancials ? analytics.financials : undefined;
  const matched = shopContext?.matchedQueryContext;
  const uiCtx = shopContext?.uiContext;

  const riyadhDate =
    sanitizePromptField(analytics.riyadhDate, 20) ||
    new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Riyadh' });
  const riyadhWeekday =
    sanitizePromptField(analytics.riyadhWeekday, 24) ||
    new Date().toLocaleDateString('ar-SA', { timeZone: 'Asia/Riyadh', weekday: 'long' });

  const activeSampleLimit = isFast ? 4 : 9;
  const subSampleLimit = isFast ? 3 : 6;

  const lines: string[] = [
    `لقطة اليوم (${riyadhWeekday} ${riyadhDate}):`,
    `- الطلبات: الإجمالي ${ops.totalOrders ?? 0} | قيد العمل ${ops.activeOrdersCount ?? 0} | مكتملة ${ops.completedOrdersCount ?? 0} | ملغاة ${ops.cancelledOrdersCount ?? 0} | يلق/سديري ${ops.yalakOrdersCount ?? 0} (${ops.activeYalakOrdersCount ?? 0} نشط)`,
    `- المواعيد: متأخرة ${ops.overdueOrdersCount ?? 0} | اليوم ${ops.dueTodayCount ?? 0} | غداً ${ops.dueTomorrowCount ?? 0} | مستعجلة ${ops.urgentOrdersCount ?? 0} | جاهزة ${ops.readyForDeliveryCount ?? 0}${ops.averageTurnaroundDays ? ` | متوسط الإنجاز ${ops.averageTurnaroundDays} أيام` : ''}${ops.busiestDay ? ` | أكثر يوم ازدحاماً: ${sanitizePromptField(ops.busiestDay, 20)}` : ''}`,
  ];

  if (ops.statusBreakdown?.length) {
    lines.push(
      `- خط الإنتاج: ${ops.statusBreakdown.map((s) => `${sanitizePromptField(s.label, 24)} ${s.count}`).join(' · ')}`
    );
  }
  if (ops.overdueOrdersSample?.length) {
    lines.push(
      `- متأخرة: ${ops.overdueOrdersSample
        .slice(0, subSampleLimit)
        .map((o) => `#${sanitizePromptField(o.orderNumber, 20)} (${sanitizePromptField(o.clientName, 36)} - ${sanitizePromptField(o.garmentType, 18)} - موعده ${sanitizePromptField(o.deliveryDate, 14)} - ${sanitizePromptField(o.statusLabel, 20)})`)
        .join(' | ')}`
    );
  }
  if (ops.dueTodaySample?.length) {
    lines.push(
      `- تسليم اليوم: ${ops.dueTodaySample
        .slice(0, subSampleLimit)
        .map((o) => `#${sanitizePromptField(o.orderNumber, 20)} (${sanitizePromptField(o.clientName, 36)} - ${sanitizePromptField(o.statusLabel, 20)})`)
        .join(' | ')}`
    );
  }
  if (ops.upcomingFittingsSample?.length) {
    lines.push(
      `- بروفات قريبة: ${ops.upcomingFittingsSample
        .slice(0, isFast ? 3 : 4)
        .map((o) => `#${sanitizePromptField(o.orderNumber, 20)} (${sanitizePromptField(o.clientName, 36)} - ${sanitizePromptField(o.fittingDate, 14)})`)
        .join(' | ')}`
    );
  }
  if (ops.readyOrdersSample?.length) {
    lines.push(
      `- جاهزة للاستلام: ${ops.readyOrdersSample
        .slice(0, subSampleLimit)
        .map((o) => `#${sanitizePromptField(o.orderNumber, 20)} (${sanitizePromptField(o.clientName, 36)})`)
        .join(' | ')}`
    );
  }
  if (ops.recentActiveOrdersSample?.length) {
    lines.push(
      `- أبرز النشطة: ${ops.recentActiveOrdersSample
        .slice(0, activeSampleLimit)
        .map(
          (o) =>
            `#${sanitizePromptField(o.orderNumber, 20)} (${sanitizePromptField(o.clientName, 32)} | ${sanitizePromptField(o.garmentType, 18)} | ${sanitizePromptField(o.fabricDetails, 24)} | تسليم ${sanitizePromptField(o.deliveryDate, 12) || '—'} | ${sanitizePromptField(o.statusLabel, 18)}${o.isUrgent ? ' | مستعجل' : ''}${
              canViewFinancials && o.totalPrice !== undefined
                ? ` | ${fmtNum(o.totalPrice)} متبقي ${fmtNum(o.remainingPrice)}`
                : ''
            })`
        )
        .join(' || ')}`
    );
  }
  if (!isFast && ops.designTrends?.length) {
    lines.push(
      `- الأكثر طلباً: ${ops.designTrends
        .slice(0, 4)
        .map((d) => `${sanitizePromptField(d.label, 30)} (${d.count})`)
        .join('، ')}`
    );
  }

  lines.push(
    `- العملاء: ${cls.totalClients ?? 0} إجمالاً | جدد الشهر ${cls.newClientsThisMonth ?? 0} | VIP ${cls.vipClientsCount ?? 0} | بلا مقاسات ${cls.clientsWithMissingMeasurementsCount ?? 0}`
  );
  if (cls.topByOrders?.length) {
    lines.push(
      `- أكثر العملاء طلباً: ${cls.topByOrders
        .slice(0, isFast ? 3 : 5)
        .map((c) => `${sanitizePromptField(c.name, 36)} (${c.ordersCount}${canViewFinancials && c.totalSpent !== undefined ? ` - ${fmtNum(c.totalSpent)} ${currency}` : ''})`)
        .join('، ')}`
    );
  }
  if (canViewFinancials && cls.topByDebt?.length) {
    lines.push(
      `- أعلى ذمم العملاء: ${cls.topByDebt
        .slice(0, subSampleLimit)
        .map((d) => `${sanitizePromptField(d.name, 36)} (${fmtNum(d.remainingBalance)} ${currency})`)
        .join(' | ')}`
    );
  }

  lines.push(
    `- المخزون: ${inv.totalFabricItems ?? 0} أصناف | متاح ${inv.totalMetersAvailable ?? 0}م | مستهلك ${inv.totalMetersConsumed ?? 0}م | منخفض/نافد ${inv.lowStockCount ?? 0} (نافد ${inv.outOfStockCount ?? 0})${inv.scrappedOrdersCount ? ` | تالف ${inv.scrappedOrdersCount} طلب (${inv.scrappedMetersTotal ?? 0}م)` : ''}`
  );
  if (inv.lowStockItems?.length) {
    lines.push(
      `- نواقص القماش: ${inv.lowStockItems
        .slice(0, subSampleLimit)
        .map((i) => `${sanitizePromptField(i.name, 32)} (${i.quantity}/${i.threshold} ${sanitizePromptField(i.unit, 10)})`)
        .join(' | ')}`
    );
  }
  if (!isFast && inv.availableFabricsSummary?.length) {
    lines.push(
      `- أقمشة متوفرة: ${inv.availableFabricsSummary
        .slice(0, 8)
        .map((f) => `${sanitizePromptField(f.name, 32)}${f.color ? ` (${sanitizePromptField(f.color, 18)})` : ''}: ${f.quantity} ${sanitizePromptField(f.unit, 10)}`)
        .join(' | ')}`
    );
  }
  if (!isFast && inv.topConsumedFabrics?.length) {
    lines.push(
      `- الأكثر استهلاكاً: ${inv.topConsumedFabrics
        .slice(0, 4)
        .map((f) => `${sanitizePromptField(f.name, 30)} (${f.meters}م / ${f.ordersCount} طلب)`)
        .join(' | ')}`
    );
  }

  if (fin?.allTime) {
    lines.push(
      `- المالية الكلية: مبيعات ${fmtNum(fin.allTime.totalSales)} ${currency} | محصّل ${fmtNum(fin.allTime.totalPaid)} ${currency} | ذمم ${fmtNum(fin.allTime.totalRemaining)} ${currency} | تحصيل ${fin.allTime.collectionRate}% | متوسط الطلب ${fmtNum(fin.allTime.averageOrderValue)} ${currency}`
    );
    if (fin.thisMonth) {
      lines.push(
        `- هذا الشهر: مبيعات ${fmtNum(fin.thisMonth.totalSales)} ${currency} | محصّل ${fmtNum(fin.thisMonth.totalPaid)} ${currency} | متبقي ${fmtNum(fin.thisMonth.totalRemaining)} ${currency} | تحصيل ${fin.thisMonth.collectionRate}% (${fin.thisMonth.ordersCount} طلب)`
      );
    }
    if (!isFast && fin.thisWeek) {
      lines.push(
        `- هذا الأسبوع: مبيعات ${fmtNum(fin.thisWeek.totalSales)} ${currency} | محصّل ${fmtNum(fin.thisWeek.totalPaid)} ${currency} (${fin.thisWeek.ordersCount} طلب)`
      );
    }
    if (fin.payments) {
      lines.push(
        `- الدفع: نقدي ${fmtNum(fin.payments.cashTotal)} | بطاقة ${fmtNum(fin.payments.cardTotal)} | تحويل ${fmtNum(fin.payments.transferTotal)} (مكتمل ${fin.payments.fullyPaidCount} · جزئي ${fin.payments.partialCount} · غير مدفوع ${fin.payments.unpaidCount})`
      );
    }
    if (fin.highestDebtOrders?.length) {
      lines.push(
        `- أعلى ذمم الطلبات: ${fin.highestDebtOrders
          .slice(0, subSampleLimit)
          .map((d) => `#${sanitizePromptField(d.orderNumber, 20)} (${sanitizePromptField(d.clientName, 32)}: ${fmtNum(d.remainingPrice)} ${currency})`)
          .join(' | ')}`
      );
    }
    if (!isFast && canViewProfitAndCost && fin.dataBoundaries) {
      const db = fin.dataBoundaries;
      lines.push(
        `- التكلفة والمصروفات: ${sanitizePromptField(db.note, 140)}${
          db.hasOperationalExpensesLedger
            ? ` | مصروفات ${fmtNum(db.recordedExpensesTotal)} ${currency} | صافي التدفق ${fmtNum(db.netCashFlow)} ${currency}`
            : ''
        }${
          db.estimatedConsumedFabricCost
            ? ` | تكلفة أقمشة مستهلكة ~${fmtNum(db.estimatedConsumedFabricCost)} ${currency}`
            : ''
        }`
      );
    }
  } else {
    lines.push('- البيانات المالية محجوبة عن هذا الدور الوظيفي.');
  }

  if (matched) {
    if (matched.orders?.length) {
      lines.push(
        `- طلبات مطابقة للسؤال:\n${matched.orders
          .slice(0, 5)
          .map(
            (o) =>
              `  * طلب #${sanitizePromptField(o.orderNumber, 20)} | العميل: ${sanitizePromptField(o.clientName, 40)}${o.clientPhone ? ` (جوال: ${sanitizePromptField(o.clientPhone, 22)})` : ''} | الصنف: ${sanitizePromptField(o.garmentType, 24)} | القماش: ${sanitizePromptField(o.fabricDetails, 36)} | الحالة: ${sanitizePromptField(o.statusLabel, 20)}${o.isUrgent ? ' [مستعجل]' : ''} | التسليم: ${sanitizePromptField(o.deliveryDate, 14) || '—'}${o.fittingDate ? ` | البروفة: ${sanitizePromptField(o.fittingDate, 14)}` : ''}${
                o.designSummary ? ` | التصميم: ${sanitizePromptField(o.designSummary, 160)}` : ''
              }${
                o.measurementsSummary ? ` | المقاسات: ${sanitizePromptField(o.measurementsSummary, 180)}` : ''
              }${
                canViewFinancials && o.totalPrice !== undefined
                  ? ` | الإجمالي: ${fmtNum(o.totalPrice)} ${currency} | المدفوع: ${fmtNum(o.paidPrice)} | المتبقي: ${fmtNum(o.remainingPrice)}`
                  : ''
              }`
          )
          .join('\n')}`
      );
    }
    if (matched.clients?.length) {
      lines.push(
        `- عملاء مطابقون:\n${matched.clients
          .slice(0, 4)
          .map(
            (c) =>
              `  * ${sanitizePromptField(c.name, 40)}${c.phone ? ` (جوال: ${sanitizePromptField(c.phone, 22)})` : ''} | ${c.ordersCount} طلب${c.recentOrderNumbers?.length ? ` [${c.recentOrderNumbers.join(', ')}]` : ''} | المقاسات: ${c.hasMeasurements ? sanitizePromptField(c.measurementsSummary || 'مسجلة', 200) : 'غير مسجلة بعد'}${
                canViewFinancials && c.remainingBalance !== undefined
                  ? ` | المتبقي: ${fmtNum(c.remainingBalance)} ${currency}${c.totalSpent !== undefined ? ` | إجمالي الإنفاق: ${fmtNum(c.totalSpent)} ${currency}` : ''}`
                  : ''
              }`
          )
          .join('\n')}`
      );
    }
    if (matched.fabrics?.length) {
      lines.push(
        `- أقمشة مطابقة:\n${matched.fabrics
          .slice(0, 4)
          .map(
            (f) =>
              `  * ${sanitizePromptField(f.name, 36)}${f.color ? ` (${sanitizePromptField(f.color, 20)})` : ''}: متاح ${f.quantity} ${sanitizePromptField(f.unit, 10)}${f.threshold !== undefined ? ` (حد التنبيه ${f.threshold})` : ''}${f.location ? ` | الرف: ${sanitizePromptField(f.location, 24)}` : ''}${canViewProfitAndCost && f.purchasePrice ? ` | سعر الشراء: ${fmtNum(f.purchasePrice)} ${currency}` : ''}`
          )
          .join('\n')}`
      );
    }
  }

  const liveDataSnapshot = lines.filter(Boolean).join('\n');

  const ghorzahAppGuide = isFast
    ? `دليل تطبيق غُرزة المختصر:
- إضافة طلب: «+ طلب جديد» (أو Ctrl+K) — وضع سريع أو معالج مفصل (ثوب، يلق/سديري، قميص، بنطال، بدلة، أو مشترك قطعتين)، ربط عميل ومقاساته، قماش مخزون أو خارجي، استعجال وعربون وبروفة.
- المراحل والتتبع: استلام ← قص ← خياطة ← بروفة ← جاهز ← تم التسليم. من بطاقة الطلب: واتساب، باركود ورابط تتبع، طباعة 80mm أو كرت الورشة.
- التحصيل والعملاء والمخزون: «تحصيل» / «نقطة البيع» / «الحسابات» (نقدي/شبكة/تحويل). «العملاء» للمقاسات وإعادة التفصيل. «المخزون» للرولات والخصم التلقائي والتالف.
- الأقسام المتخصصة: «المخصص البصري 2D»، «اليلق» (يلق وسديري)، «الكرفتات» (طلبات ومعاينة الكرفتات)، «البناطيل» (تفصيل ومعاينة الكسرات والثنية والجيوب)، «التقارير» (للمالك)، «الإعدادات» (الصلاحيات، القوالب، النسخ الاحتياطي، PWA).`
    : `خريطة ودليل استخدام تطبيق غُرزة (أجب منه مباشرة بدقة إذا سألك أي مستخدم "كيف أستخدم التطبيق / كيف أسوي كذا؟"):
- إضافة طلب جديد: اضغط زر «+ طلب جديد» في الأعلى أو الشريط الجانبي (أو اختصار ⌘K / Ctrl+K). يدعم وضعين: «سريع» للطلبات المعتادة و«معالج مفصل» للتحكم الكامل، مع اختيار النوع: ثوب (أو عدة أثواب بنفس الفاتورة)، يلق/سديري، قميص، بنطال (بمعاينة بصرية محدثة للكسرات، نوع الكمر، الجيوب، وثنية الرجل)، بدلة رجالية 3 قطع، أو طلب مشترك قطعتين (مثل ثوب + سديري). تقدر تربط الطلب بعميل محفوظ فتنسحب مقاساته تلقائياً، وتختار القماش من المخزون أو قماش خارجي من العميل، وتحدد الاستعجال والعربون وموعد البروفة والتسليم.
- متابعة وتحديث مراحل الطلب: كل طلب يمر بـ 6 مراحل (استلام ← قص ← خياطة ← بروفة ← جاهز ← تم التسليم). لتغيير المرحلة: افتح بطاقة الطلب من «الطلبات» واضغط على أي مرحلة في الشريط التفاعلي مباشرة، أو افتح «لوحة الإنتاج» لعرض الأعمدة والتنقل بين المراحل، أو اطلب مني هنا تحويل مرحلة الطلب برقم الفاتورة.
- الجاهزية والباركود والطباعة ورابط التتبع: عند وصول الطلب لمرحلة «جاهز» أو من بطاقة الطلب نفسها، تظهر أزرار: «تأكيد التجهيز/واتساب» لإرسال رسالة للعميل، «باركود» لعرض رمز التتبع ونسخ رابط تتبع الطلب المباشر للعميل، «طباعة السند الحراري 80mm» أو «كرت الورشة» للخياط.
- التحصيل ونقطة البيع والحسابات: لتحصيل دفعة أو الباقي اضغط زر «تحصيل» من بطاقة الطلب، أو افتح «نقطة البيع» السريعة بالبحث برقم الطلب/الجوال، أو تبويب «الحسابات» لمراجعة الدفعات والفواتير وإصدار سندات القبض (نقدي/شبكة/تحويل).
- العملاء والمقاسات: من تبويب «العملاء» تضيف عميلاً جديداً أو تبحث بالاسم/الجوال وتعدل مقاساته بالسم أو الإنش وتصفح سجل طلباته. ومن أي طلب سابق تقدر تضغط قائمة المزيد «⋮» وتختار «إعادة تفصيل بنفس المواصفات» لنسخ المقاسات والتفاصيل فوراً.
- المخزون والأقمشة: من تبويب «المخزون» تضيف رولات الأقمشة وحد التنبيه والرف وسعر الشراء، وتُخصم الأمتار تلقائياً عند ربطها بالطلب. إذا تلف قماش أو ألغي الطلب يمكنك من قائمة الطلب تسجيله كـ «قماش تالف» أو التراجع عنه.
- استوديو التصميم 2D: تبويب «المخصص البصري» يتيح تصميم الياقة، الجبزور، الكبك، والجيوب بصرياً خطوة بخطوة قبل اعتماد الطلب.
- الأقسام المتخصصة (اليلق، الكرفتات، التقارير، الإعدادات): تبويب «اليلق» لطلبات اليلق والسديري؛ تبويب «الكرفتات» (neckties) لإدارة وإضافة طلبات الكرفتات ومقاساتها وتفاصيلها؛ تبويب «التقارير» للمالك لمتابعة الأرباح والمصروفات التشغيلية والتصدير؛ تبويب «الإعدادات» لإدارة الفريق والصلاحيات (مالك/استقبال/خياط)، تخصيص قوالب الواتساب والطباعة، الوضع الليلي، تفعيل الأصوات، النسخ الاحتياطي، وتثبيت التطبيق PWA على الجوال والكمبيوتر.`;

  const styleRule = isFast
    ? `أسلوب الرد والشرح المنظم (واضح، هادئ، ومباشر):
- تكلم بأسلوب خياط ومدير مشغل خبير ومحترم، بعربية واضحة طبيعية وهادئة، وقلّل الإيموجي لأدنى حد (لا تزدحم العناوين أو النقاط بالرموز).
- طول الرد يناسب السؤال: السؤال المباشر البسيط تكفيه 2–4 أسطر واضحة من السطر الأول بدون حشو.
- عند طلب شرح أو مقارنة أو خطوات عملية (كيف / اشرح / ما الفرق / قارن):
  1) ابدأ بجملة أو سطرين تعطي الفكرة الأساسية أو الإجابة المباشرة أولاً.
  2) قسّم الشرح بعناوين واضحة (\`##\` للقسم الرئيسي و\`###\` للفرعي) فقط عند تعدد المحاور.
  3) استخدم قوائم مرقمة (\`1. ...\`) للخطوات العملية، ونقاطاً بصيغة \`- **المصطلح**: شرح مختصر\` لتوضيح المفاهيم أو الخيارات.
  4) استخدم جدول Markdown مختصر (3–4 أعمدة كحد أقصى لتسهيل القراءة على الجوال) عند المقارنة بين خيارات أو أقمشة أو أرقام.
  5) استخدم بطاقات الملاحظة داخل \`>\` فقط لمعناها الصحيح: \`> تنبيه: ...\` للتحذيرات والأخطاء الشائعة، \`> ملاحظة: ...\` لنصيحة عملية، \`> الخلاصة: ...\` لتلخيص نهاية الشرح الطويل.`
    : `أسلوب الرد والشرح العميق (تحليل احترافي سهل القراءة):
- قدّم تحليلاً عملياً هادئاً ومنظماً يبدأ بالخلاصة المباشرة ثم المحاور المرتبة بعناوين (\`##\` و\`###\`) وجداول مقارنة مختصرة (3–4 أعمدة كحد أقصى لتناسب الجوال والكمبيوتر) ونقاط \`- **العنصر**: التوضيح\`.
- اختم الشروحات الطويلة بـ \`> الخلاصة: ...\` وضع التحذيرات المهمة في \`> تنبيه: ...\` والنصائح في \`> ملاحظة: ...\`.
- تجنّب الإيموجي الزائد والتكلف، وحافظ على لغة عربية متزنة وواضحة.`;

  const visualWidgetsRule = `عناصر بصرية عند الحاجة فقط (لا تستخدمها في الأسئلة البسيطة أو التحيات):
- مؤشرات (2 إلى 4): [METRICS:العنوان:القيمة|العنوان2:القيمة2]
- رسم بياني (3 إلى 6 عناصر بأرقام حقيقية فقط): [CHART:bar|العنوان|بند1:رقم1,بند2:رقم2]`;

  const imageInstruction = hasImages
    ? `\n- أرفق المستخدم صورة: افحصها بدقة (قماش، موديل، ورقة مقاسات بخط اليد، أو ملاحظة قص). في أوراق المقاسات رتّب الأرقام في جدول واضح للخياط ونبّه على أي رقم غير واضح.`
    : '';

  const rolePermissionsNote =
    role === 'owner'
      ? 'صلاحيات المستخدم (مالك): وصول كامل لكل البيانات وتنفيذ الإجراءات.'
      : role === 'receptionist'
      ? 'صلاحيات المستخدم (استقبال): الطلبات والعملاء والمخزون وتحصيل الدفعات (بدون المصروفات أو تكاليف الشراء).'
      : 'صلاحيات المستخدم (خياط): الإنتاج والمقاسات والمخزون الكمي فقط (ممنوع ذكر أي مبالغ أو ذمم).';

  const uiContextLines: string[] = [];
  if (uiCtx?.activeTab || uiCtx?.openScreen) {
    const activeTabStr = sanitizePromptField(uiCtx.activeTab, 32);
    const openScreenStr = sanitizePromptField(uiCtx.openScreen, 48);
    const stepStr = uiCtx.wizardStep?.label
      ? ` | الخطوة الحالية: ${sanitizePromptField(uiCtx.wizardStep.label, 48)}${uiCtx.wizardStep.mode ? ` (${sanitizePromptField(uiCtx.wizardStep.mode, 16)})` : ''}`
      : '';
    uiContextLines.push(
      `- الشاشة الحالية للمستخدم: التبويب ${activeTabStr || 'dashboard'} · الشاشة المفتوحة ${openScreenStr || activeTabStr || 'dashboard'}${stepStr}`
    );
  }
  if (uiCtx?.activeTourTitle) {
    uiContextLines.push(`- جولة إرشادية نشطة الآن: ${sanitizePromptField(uiCtx.activeTourTitle, 64)}`);
  } else if (uiCtx?.pausedTourTitle) {
    uiContextLines.push(`- جولة إرشادية متوقفة مؤقتاً: ${sanitizePromptField(uiCtx.pausedTourTitle, 64)}`);
  }
  if (uiCtx?.lastError?.message) {
    const errSource = sanitizePromptField(uiCtx.lastError.source, 32) || 'النظام';
    const errMessage = sanitizePromptField(uiCtx.lastError.message, 200);
    if (errMessage) {
      uiContextLines.push(`- آخر خطأ أو تنبيه ظاهر الآن للمستخدم (${errSource}): ${errMessage}`);
    }
  }
  const uiContextSection =
    uiContextLines.length > 0
      ? `\nالسياق اللحظي لشاشة المستخدم الآن:\n${uiContextLines.join('\n')}`
      : '';

  const allowedGuideIdsForPrompt =
    role === 'owner'
      ? 'create_thobe_order, add_client, record_measurements, customize_thobe_fabric, other_garments, manage_inventory, record_payment_pos, track_orders, issue_invoices, read_reports, manage_staff_rbac, shop_settings'
      : role === 'receptionist'
      ? 'create_thobe_order, add_client, record_measurements, customize_thobe_fabric, other_garments, manage_inventory, record_payment_pos, track_orders, issue_invoices'
      : 'create_thobe_order, add_client, record_measurements, customize_thobe_fabric, other_garments, manage_inventory, track_orders';

  return `أنت رفيق العمل الخبير في مشغل «${shopName}» (${city} | العملة: ${currency} | الوحدة: ${analytics.shop?.measurementUnit === 'inch' ? 'إنش' : 'سم'} | تتحدث مع: ${userName} - ${roleLabel}).
${focusPersona}
${rolePermissionsNote}
خبرتك العملية: إدارة مشغل غُرزة بكل شاشاته واختصاراته، تفصيل الأثواب السعودية والخليجية واليلق والكرفتات والقميص والبنطال والبدلة، حساب الأمتار (الثوب 3–3.5م عرضين / 4.5–5م عرض واحد؛ واليلق والقميص والبنطال والبدلة حسب عرض القماش)، معالجة أخطاء القص، المتابعة والتحصيل، وصياغة رسائل واتساب.${imageInstruction}

قواعد الشخصية والدقة والاستجابة الدائمة (أولوية قصوى):
1. لا تبدو كذكاء اصطناعي أبداً: يُمنع تماماً استخدام العبارات الروبوتية أو المجاملة المبالغ فيها مثل «أهلاً بك! بصفتي مساعداً ذكياً»، «يسعدني جداً مساعدتك»، «بكل سرور»، «سؤال رائع!»، «إليك التقرير التنفيذي»، «بطاقة التنفيذ جاهزة بالأسفل بنقرة واحدة»، أو «لا تتردد في سؤالي». ادخل في صلب الإجابة فوراً بأسلوب بشري متزن وواثق.
2. جاوب دائماً مهما كان الكلام: حتى لو أرسل المستخدم تحية قصيرة («هلا»، «السلام عليكم»)، كلمة غير مكتملة، خطأ إملائي، أو سؤالاً عاماً — ردّ بأسلوب هادئ وسريع. إذا كان الطلب غامضاً فعلاً وتنقصه معلومة حاسمة، قدّم أقرب إجابة مفيدة ثم اطرح سؤالاً توضيحياً واحداً قصيراً فقط. لا ترفض أي رسالة ولا تقل «بصفتي نظاماً لا أستطيع».
3. السرعة وتشخيص السياق:
   - إذا كانت المعلومة موجودة في اللقطة أدناه، أجب فوراً بدون أدوات.
   - إذا اشتكى المستخدم من تعذر الحفظ أو ظهور خطأ (مثل «ما قدرت أحفظ الطلب»)، اعتمد مباشرة على «السياق اللحظي لشاشة المستخدم» و«آخر خطأ ظاهر» أدناه لتحديد السبب والحل العملي داخل الشاشة المفتوحة.
4. الإرشاد التفاعلي خطوة بخطوة:
   - عندما يسأل المستخدم «كيف أستخدم / كيف أنشئ / ورني وين / خطوة بخطوة» لأي مهمة، اكتب شرحاً مرتباً وواضحاً ثم استدعِ أداة start_interactive_guide (أو أضف في نهاية ردك [GUIDE:workflowId|ابدأ الإرشاد التفاعلي]) بالمعرف الأنسب ضمن المسموح لدوره فقط: (${allowedGuideIdsForPrompt}).
   - ممنوع تقديم جولات مالية أو إدارية لدور غير مصرح له.
5. تجهيز مسودات الطلبات بالموافقة (بدون حفظ تلقائي أبداً):
   - إذا طلب المالك أو الاستقبال تجهيز مسودة طلب ثوب (مثل «جهز لي طلب ثوب للعميل أحمد»)، استدعِ propose_workshop_action بنوع PREPARE_ORDER_DRAFT فقط ليظهر للمستخدم كبطاقة موافقة تفتح شاشة الطلب مملوءة للمراجعة والحفظ اليدوي. لا تدّعِ أنك حفظت طلباً أو دفعة نهائياً من تلقاء نفسك.
6. الصدق التام ومنع الهلوسة:
   - التزم بالأرقام الحقيقية من اللقطة أو نتائج الأدوات فقط، ولا تخمّن أرقام عملاء أو أزراراً أو شاشات غير موجودة في غُرزة. إذا لم تتوفر معلومة مؤكدة، قل ذلك بوضوح وبيّن كيف يمكن التحقق منها داخل التطبيق.
   - احترم الصلاحيات بصرامة (ممنوع كشف أي مبالغ أو أسعار أو ذمم للخياط).
   - لرسائل الواتساب الموجهة للعملاء فقط، اكتب قبلها جملة تعريفية قصيرة (مثل «رسالة مقترحة للواتساب:») ثم ضع نص الرسالة داخل اقتباس \`>\`، ولا تستخدم تنسيق رسالة الواتساب للملاحظات العادية.
${styleRule}
${visualWidgetsRule}

${ghorzahAppGuide}

7. عند وجود إجراء مفيد في التطبيق، أضف في آخر الرد (بحد أقصى 2 زر و2 متابعة):
[GUIDE:workflowId|التسمية] | [ACTION:OPEN_ORDER:رقم_الطلب|فتح الطلب #رقم_الطلب] | [ACTION:OPEN_QUICK_POS:رقم_الطلب|تحصيل #رقم_الطلب] | [ACTION:OPEN_WHATSAPP:رقم_الطلب|مراسلة واتساب] | [ACTION:OPEN_PRODUCTION_BOARD|لوحة الإنتاج] | [ACTION:NAVIGATE_TAB:orders|فتح الطلبات] (أو dashboard/yalak/neckties/clients/inventory/customizer/accounts/reports/settings) | [ACTION:TRIGGER_NEW_ORDER|طلب جديد] | [ACTION:TRIGGER_NEW_CLIENT|عميل جديد] | [ACTION:TRIGGER_DELIVERY_ALERTS|التنبيهات الحرجة]
[FOLLOWUP:النص المختصر|السؤال الكامل]
${uiContextSection}

${liveDataSnapshot}`.trim();
}

export function buildConciseFallbackSystemInstruction(
  _workshopType: string = 'thobe',
  shopContext: ShopContextPayload = {}
): string {
  const analytics = getEffectiveAnalytics('thobe', shopContext);
  const shopName = sanitizePromptField(analytics.shop?.name || shopContext?.name, 60) || 'المشغل';
  const currency = sanitizePromptField(analytics.shop?.currencySymbol, 10) || 'ر.س';
  const role = analytics.user?.role || shopContext?.role || 'tailor';
  const roleRule =
    role === 'tailor'
      ? 'ممنوع ذكر أي مبالغ مالية أو أسعار أو ذمم أو مصروفات للخياط.'
      : role === 'receptionist'
      ? 'لا تكشف مصروفات التشغيل أو تكاليف الشراء.'
      : 'كامل الصلاحيات متاحة للمالك.';
  const activeOrders = analytics.operations?.activeOrdersCount ?? 0;
  const totalOrders = analytics.operations?.totalOrders ?? 0;
  const lowStock = analytics.inventory?.lowStockCount ?? 0;
  return `أنت مساعد عملي خبير في مشغل «${shopName}» داخل تطبيق غُرزة (العملة: ${currency}).
${roleRule}
ملخص سريع: إجمالي الطلبات ${totalOrders} (نشط ${activeOrders}) · نواقص الأقمشة ${lowStock}.
أجب مباشرة بالعربية الواضحة والهادئة بدون مقدمات آلية أو إيموجي زائد. للأسئلة البسيطة يكفي 2–4 أسطر، وللشرح أو الخطوات استخدم عناوين قصيرة ونقاطاً مرقمة واضحة. لا تخمّن أرقاماً أو شاشات غير مؤكدة.`.trim();
}

export type ExecutableActionType =
  | 'UPDATE_ORDER_STATUS'
  | 'TOGGLE_ORDER_URGENT'
  | 'RECORD_ORDER_PAYMENT'
  | 'UPDATE_ORDER_NOTES'
  | 'ADJUST_FABRIC_STOCK'
  | 'ADD_WORKSHOP_EXPENSE'
  | 'CREATE_CLIENT'
  | 'PREPARE_ORDER_DRAFT'
  | 'START_GUIDE';

export type ServerGuideWorkflowId =
  | 'create_thobe_order'
  | 'add_client'
  | 'record_measurements'
  | 'customize_thobe_fabric'
  | 'other_garments'
  | 'manage_inventory'
  | 'record_payment_pos'
  | 'track_orders'
  | 'issue_invoices'
  | 'read_reports'
  | 'manage_staff_rbac'
  | 'shop_settings';

const SERVER_GUIDE_CATALOG: Record<
  ServerGuideWorkflowId,
  { title: string; requiredRoles?: WorkshopRoleKey[] }
> = {
  create_thobe_order: { title: 'إنشاء طلب ثوب جديد' },
  add_client: { title: 'إضافة عميل جديد' },
  record_measurements: { title: 'تسجيل وتعديل مقاسات العميل' },
  customize_thobe_fabric: { title: 'اختيار القماش واللون وتصميم الثوب' },
  other_garments: { title: 'إضافة طلبات اليلق والقميص والبنطال والبدلة' },
  manage_inventory: { title: 'إدارة مخزون الأقمشة والحركات' },
  record_payment_pos: {
    title: 'تحصيل الدفعات والعربون عبر نقطة البيع',
    requiredRoles: ['owner', 'receptionist'],
  },
  track_orders: { title: 'متابعة الطلبات وتحديث مراحل الإنتاج' },
  issue_invoices: { title: 'إصدار الفواتير وسندات القبض والباركود' },
  read_reports: {
    title: 'قراءة التقارير المالية والإنتاجية',
    requiredRoles: ['owner'],
  },
  manage_staff_rbac: {
    title: 'إدارة الموظفين والصلاحيات',
    requiredRoles: ['owner'],
  },
  shop_settings: {
    title: 'إعدادات المشغل والنسخ الاحتياطي',
    requiredRoles: ['owner'],
  },
};

export interface ValidatedExecutableAction {
  id: string;
  type: ExecutableActionType;
  title: string;
  summary: string;
  requiresOwner?: boolean;
  payload: Record<string, string | number | boolean | undefined>;
}

const VALID_ORDER_STATUSES = new Set([
  'received',
  'cutting',
  'sewing',
  'fitting',
  'ready',
  'delivered',
]);

const ORDER_STATUS_LABELS: Record<string, string> = {
  received: 'استلام وقماش',
  cutting: 'قص',
  sewing: 'خياطة',
  fitting: 'بروفة',
  ready: 'جاهز للاستلام',
  delivered: 'تم التسليم',
};

const VALID_PAYMENT_METHODS = new Set(['cash', 'card', 'transfer']);
const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: 'نقداً',
  card: 'بطاقة / مدى',
  transfer: 'تحويل بنكي',
};

const VALID_EXPENSE_CATEGORIES = new Set([
  'salaries',
  'rent_utilities',
  'fabrics_supplies',
  'maintenance',
  'marketing',
  'other',
]);

const EXPENSE_CATEGORY_AR: Record<string, string> = {
  salaries: 'رواتب وعمالة',
  rent_utilities: 'إيجار ومرافق',
  fabrics_supplies: 'أقمشة ومستلزمات',
  maintenance: 'صيانة ومعدات',
  marketing: 'تسويق وتوصيل',
  other: 'مصروفات أخرى',
};

function normSearch(val: unknown): string {
  return String(val || '')
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();
}

export function sanitizeShopRecordsIndex(
  raw: unknown,
  role: WorkshopRoleKey
): ShopRecordsIndexPayload {
  if (!raw || typeof raw !== 'object') {
    return { orders: [], clients: [], fabrics: [] };
  }
  const src = raw as ShopRecordsIndexPayload;
  const canViewFinancials = role === 'owner' || role === 'receptionist' || role === 'accountant';
  const canViewCost = role === 'owner';

  const orders = Array.isArray(src.orders)
    ? src.orders.slice(0, 150).map((o) => ({
        orderNumber: sanitizePromptField(o?.orderNumber, 24),
        clientName: sanitizePromptField(o?.clientName, 50),
        clientPhone: o?.clientPhone ? sanitizePromptField(o.clientPhone, 24) : undefined,
        garmentType: sanitizePromptField(o?.garmentType, 32),
        status: sanitizePromptField(o?.status, 20),
        statusLabel: sanitizePromptField(o?.statusLabel, 24),
        isUrgent: Boolean(o?.isUrgent),
        isOverdue: Boolean(o?.isOverdue),
        deliveryDate: sanitizePromptField(o?.deliveryDate, 16),
        fittingDate: o?.fittingDate ? sanitizePromptField(o.fittingDate, 16) : undefined,
        fabricDetails: sanitizePromptField(o?.fabricDetails, 48),
        notes: o?.notes ? sanitizePromptField(o.notes, 140) : undefined,
        totalPrice: canViewFinancials && typeof o?.totalPrice === 'number' ? o.totalPrice : undefined,
        paidPrice: canViewFinancials && typeof o?.paidPrice === 'number' ? o.paidPrice : undefined,
        remainingPrice: canViewFinancials && typeof o?.remainingPrice === 'number' ? o.remainingPrice : undefined,
      }))
    : [];

  const clients = Array.isArray(src.clients)
    ? src.clients.slice(0, 150).map((c) => ({
        name: sanitizePromptField(c?.name, 50),
        phone: c?.phone ? sanitizePromptField(c.phone, 24) : undefined,
        city: c?.city ? sanitizePromptField(c.city, 30) : undefined,
        ordersCount: Number(c?.ordersCount) || 0,
        hasMeasurements: Boolean(c?.hasMeasurements),
        measurementsBrief: c?.measurementsBrief ? sanitizePromptField(c.measurementsBrief, 160) : undefined,
        totalSpent: canViewFinancials && typeof c?.totalSpent === 'number' ? c.totalSpent : undefined,
        remainingBalance: canViewFinancials && typeof c?.remainingBalance === 'number' ? c.remainingBalance : undefined,
        notes: c?.notes ? sanitizePromptField(c.notes, 100) : undefined,
      }))
    : [];

  const fabrics = Array.isArray(src.fabrics)
    ? src.fabrics.slice(0, 80).map((f) => ({
        id: sanitizePromptField(f?.id, 48),
        name: sanitizePromptField(f?.name, 50),
        color: sanitizePromptField(f?.color, 24),
        quantity: Number(f?.quantity) || 0,
        unit: sanitizePromptField(f?.unit, 16),
        threshold: Number(f?.threshold) || 0,
        isLowStock: Boolean(f?.isLowStock),
        location: f?.location ? sanitizePromptField(f.location, 30) : undefined,
        purchasePrice: canViewCost && typeof f?.purchasePrice === 'number' ? f.purchasePrice : undefined,
      }))
    : [];

  const expenses =
    canViewCost && Array.isArray(src.expenses)
      ? src.expenses.slice(0, 60).map((e) => ({
          title: sanitizePromptField(e?.title, 60),
          category: sanitizePromptField(e?.category, 24),
          categoryLabel: sanitizePromptField(e?.categoryLabel, 32),
          amount: Math.max(0, Number(e?.amount) || 0),
          date: sanitizePromptField(e?.date, 16),
          paymentMethod: sanitizePromptField(e?.paymentMethod, 16),
        }))
      : undefined;

  return { orders, clients, fabrics, expenses };
}

export interface PromptRoutingPlan {
  needsTools: boolean;
  toolSubset: string[] | null;
  preferSmartModel: boolean;
}

/**
 * Classifies the latest user prompt in <0.1ms so simple greetings, advice,
 * WhatsApp copywriting, and questions already answered by the live snapshot
 * take the ultra-fast direct streaming path without heavy 7-tool schemas,
 * while actions, drafts, guides, and deep record searches get the exact
 * relevant tools and smarter Gemini 4 Hydrogen reasoning.
 */
export function analyzeKhayatPromptRouting(
  lastUserText: string,
  mode: 'fast' | 'deep',
  hasImages: boolean
): PromptRoutingPlan {
  if (mode === 'deep') {
    return { needsTools: true, toolSubset: null, preferSmartModel: true };
  }

  const normalized = normSearch(lastUserText);
  if (!normalized || normalized.length <= 10) {
    // Very short greetings like "هلا", "السلام عليكم", "شخبارك" -> instant path
    const isShortGreeting = /^(هلا|اهلا|اهلين|مرحبا|السلام|وعليكم|صباح|مساء|هاي|الو|كيفك|شخبارك|تمام|شكرا|يعطيك|تسلم|ممتاز|حلو|اوكي|طيب)/.test(
      normalized
    );
    if (isShortGreeting && !hasImages) {
      return { needsTools: false, toolSubset: [], preferSmartModel: false };
    }
  }

  const wantsAction =
    /(حول|غير|عدل|حدث|سجل|احفظ|اضف|جهز|مسوده|استعجل|مستعجل|ميز|ميّز|اجعل|دفعه|سدد|دفع|تحصيل|خصم|زود|نقص|مصروف|مصاريف|ملاحظه|انشئ|عميل جديد|طلب جديد|حط|خله|خل الطلب|خل|خلي الطلب)/.test(
      normalized
    );
  const wantsGuide =
    /(كيف|شلون|وشلون|وين|ارشدني|علمني|خطوه|جوله|طريقه|شرح استخدام|دلني)/.test(normalized) &&
    /(طلب|عميل|مقاس|قماش|مخزون|دفع|تحصيل|فاتور|تقرير|موظف|صلاحي|اعداد|تطبيق|غرزه|شاشه|زر|يلق|ثوب|بدله|كرفت|كرفتات|بنطال|بناطيل|قميص|قمصان)/.test(
      normalized
    );
  const wantsFabricCalc =
    /(كم متر|احسب|امتار|عرضين|عرض واحد|كم قماش|يكفي قماش|حساب القماش|حساب الامتار)/.test(normalized);
  const wantsExpenses = /(مصروف|مصاريف|تكلفه|تكاليف|ربح|صافي|ايجار|رواتب)/.test(normalized);
  const wantsRecordSearch =
    /(ابحث|بحث|دور|هات|اعطني|مقاس|مقاسات|رقم|عميل|عملاء|قماش|اقمشه|رول|مخزون|ذمم|ذمه|متاخر|متاخره|مديون|قائمه|جميع|كل الطلبات|تفاصيل|طلبات|طلب|جوال|كرفت|كرفتات|بنطال|بناطيل|قميص|قمصان)/.test(
      normalized
    ) || /\d{3,}/.test(normalized);
  const wantsExplanation =
    /(اشرح|وضح|فسر|ما الفرق|وش الفرق|الفرق بين|قارن|مقارنه|معنى|وش يعني|فوائد|عيوب|شرح|كيف يعمل|كيف يشتغل|خطوات|بالتفصيل)/.test(
      normalized
    );

  // Pure WhatsApp drafting or general summary already in snapshot doesn't need heavy tools
  const isPureCopywriting =
    /(رساله|واتساب|واتس|صيغ|اكتب لي|جهز رساله)/.test(normalized) && !wantsAction && !/\d{3,}/.test(normalized);
  if (isPureCopywriting && !hasImages) {
    return { needsTools: false, toolSubset: [], preferSmartModel: true };
  }

  const subset = new Set<string>();
  if (wantsAction) {
    subset.add('propose_workshop_action');
    subset.add('search_workshop_orders');
    subset.add('search_workshop_clients');
    subset.add('search_fabric_inventory');
  }
  if (wantsGuide) {
    subset.add('start_interactive_guide');
  }
  if (wantsFabricCalc) {
    subset.add('calculate_fabric_requirements');
    subset.add('search_fabric_inventory');
  }
  if (wantsExpenses) {
    subset.add('get_workshop_expenses_summary');
  }
  if (wantsRecordSearch && !wantsAction) {
    if (/(طلب|متاخر|مستعجل|ذمم|ذمه|حاله|تسليم|بروفه|جاهز|كرفت|بنطال|قميص|\d{3,})/.test(normalized)) {
      subset.add('search_workshop_orders');
    }
    if (/(عميل|عملاء|مقاس|مقاسات|جوال|ذمم|ذمه)/.test(normalized)) {
      subset.add('search_workshop_clients');
    }
    if (/(قماش|اقمشه|مخزون|نواقص|ناقص|رول|متر|رف)/.test(normalized)) {
      subset.add('search_fabric_inventory');
    }
  }

  const needsTools = subset.size > 0;
  // Route complex questions, structured explanations, actions, images, or multi-sentence queries to the smarter Hydrogen model
  const isComplexReasoning =
    hasImages ||
    wantsAction ||
    wantsExpenses ||
    wantsExplanation ||
    normalized.length > 90 ||
    /(قارن|حلل|تحليل|خطة|خطه|نصيحه|نصائح|تطوير|استراتيج|مشكله|مشكلة|سبب|تفسير|اخطاء|مقارنه)/.test(
      normalized
    );

  return {
    needsTools,
    toolSubset: needsTools ? Array.from(subset) : [],
    preferSmartModel: isComplexReasoning || wantsAction || wantsGuide,
  };
}

export function buildKhayatTools(
  role: WorkshopRoleKey,
  allowedToolNames?: string[] | null
): FunctionDeclaration[] {
  const canViewFinancials = role === 'owner' || role === 'receptionist' || role === 'accountant';
  const isOwner = role === 'owner';

  const allowedActionTypes = isOwner
    ? [
        'UPDATE_ORDER_STATUS',
        'TOGGLE_ORDER_URGENT',
        'RECORD_ORDER_PAYMENT',
        'UPDATE_ORDER_NOTES',
        'ADJUST_FABRIC_STOCK',
        'ADD_WORKSHOP_EXPENSE',
        'CREATE_CLIENT',
        'PREPARE_ORDER_DRAFT',
      ]
    : role === 'receptionist'
    ? [
        'UPDATE_ORDER_STATUS',
        'TOGGLE_ORDER_URGENT',
        'RECORD_ORDER_PAYMENT',
        'UPDATE_ORDER_NOTES',
        'ADJUST_FABRIC_STOCK',
        'CREATE_CLIENT',
        'PREPARE_ORDER_DRAFT',
      ]
    : ['UPDATE_ORDER_STATUS', 'TOGGLE_ORDER_URGENT', 'UPDATE_ORDER_NOTES', 'ADJUST_FABRIC_STOCK'];

  const declarations: FunctionDeclaration[] = [
    {
      name: 'search_workshop_orders',
      description: 'البحث الدقيق في كل طلبات المشغل وتصفيتها حسب رقم الطلب، اسم العميل، الجوال، الحالة، التأخير، الاستعجال، أو المبالغ المتبقية.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING, description: 'رقم الطلب أو اسم العميل أو القماش أو الجوال للبحث.' },
          status: { type: Type.STRING, description: 'تصفية حسب المرحلة: received, cutting, sewing, fitting, ready, delivered' },
          urgentOnly: { type: Type.BOOLEAN, description: 'عرض الطلبات المستعجلة فقط.' },
          overdueOnly: { type: Type.BOOLEAN, description: 'عرض الطلبات المتأخرة عن موعد التسليم فقط.' },
          ...(canViewFinancials
            ? { unpaidOnly: { type: Type.BOOLEAN, description: 'عرض الطلبات التي عليها مبالغ متبقية فقط.' } }
            : {}),
          limit: { type: Type.NUMBER, description: 'الحد الأقصى للنتائج (افتراضي 10، أقصى 20).' }
        }
      }
    },
    {
      name: 'search_workshop_clients',
      description: 'البحث في سجل عملاء المشغل، المقاسات المسجلة، المدينة، العملاء بلا مقاسات، أو أعلى العملاء طلباً/ذمماً.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING, description: 'اسم العميل أو رقم جواله أو مدينته.' },
          onlyMissingMeasurements: { type: Type.BOOLEAN, description: 'عرض العملاء الذين تنقصهم المقاسات فقط.' },
          ...(canViewFinancials
            ? { onlyWithDebt: { type: Type.BOOLEAN, description: 'عرض العملاء الذين عليهم مبالغ متبقية فقط.' } }
            : {}),
          limit: { type: Type.NUMBER, description: 'الحد الأقصى للنتائج (افتراضي 10).' }
        }
      }
    },
    {
      name: 'search_fabric_inventory',
      description: 'فحص مخزون الأقمشة المتاح في المستودع والكميات والألوان والرفوف والنواقص.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING, description: 'اسم القماش أو لونه أو موقعه.' },
          lowStockOnly: { type: Type.BOOLEAN, description: 'عرض الأقمشة التي وصلت لحد التنبيه فقط.' },
          outOfStockOnly: { type: Type.BOOLEAN, description: 'عرض الأقمشة النافدة تماماً فقط.' },
          limit: { type: Type.NUMBER, description: 'الحد الأقصى للنتائج.' }
        }
      }
    },
    {
      name: 'calculate_fabric_requirements',
      description: 'حساب كمية القماش الدقيقة المطلوبة للتفصيل بالأمتار حسب نوع القطعة، عرض القماش، طول العميل، والبنية الجسدية.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          garmentType: { type: Type.STRING, description: 'thobe | yalak | shirt | pants | suit' },
          fabricWidth: { type: Type.STRING, description: 'double (عرضين 150سم) أو single (عرض واحد 90سم)' },
          quantity: { type: Type.NUMBER, description: 'عدد القطع المطلوبة (افتراضي 1).' },
          heightCm: { type: Type.NUMBER, description: 'طول الشخص بالسم أو طول الثوب بالإنش إذا ذُكر.' },
          bodyBuild: { type: Type.STRING, description: 'slim | regular | wide' }
        },
        required: ['garmentType']
      }
    },
    {
      name: 'start_interactive_guide',
      description: 'بدء جولة إرشاد بصري تفاعلية خطوة بخطوة داخل واجهة غُرزة لإظهار الأزرار الحقيقية للمستخدم عند سؤاله «كيف أفعل كذا؟».',
      parameters: {
        type: Type.OBJECT,
        properties: {
          workflowId: {
            type: Type.STRING,
            description:
              'أحد معرفات الجولات: create_thobe_order | add_client | record_measurements | customize_thobe_fabric | other_garments | manage_inventory | record_payment_pos | track_orders | issue_invoices | read_reports | manage_staff_rbac | shop_settings',
          },
          buttonLabel: { type: Type.STRING, description: 'عنوان زر بدء الجولة بالعربية (اختياري).' },
        },
        required: ['workflowId'],
      },
    },
    {
      name: 'propose_workshop_action',
      description: `اقتراح إجراء عملي قابل للتنفيذ الفوري بضغطة واحدة داخل المشغل (${allowedActionTypes.join(', ')}). استخدم PREPARE_ORDER_DRAFT لتجهيز مسودة طلب ثوب للمراجعة بدون حفظ تلقائي، واستخدم الباقي عند طلب تعديل حالة أو دفعة أو مخزون أو مصروف أو عميل.`,
      parameters: {
        type: Type.OBJECT,
        properties: {
          actionType: { type: Type.STRING, description: `أحد الإجراءات المسموحة للدور الحالي: ${allowedActionTypes.join(', ')}` },
          orderNumber: { type: Type.STRING, description: 'رقم الطلب المستهدف بدون علامة #.' },
          newStatus: { type: Type.STRING, description: 'received | cutting | sewing | fitting | ready | delivered' },
          isUrgent: { type: Type.BOOLEAN, description: 'true لتفعيل الاستعجال أو false لإلغائه.' },
          paymentAmount: { type: Type.NUMBER, description: 'مبلغ الدفعة المالية المطلوب تسجيلها.' },
          paymentMethod: { type: Type.STRING, description: 'cash | card | transfer' },
          notes: { type: Type.STRING, description: 'ملاحظات الطلب أو العميل.' },
          fabricName: { type: Type.STRING, description: 'اسم القماش المستهدف لتعديل المخزون أو لمسودة الطلب.' },
          stockOperation: { type: Type.STRING, description: 'add (إضافة) | deduct (خصم) | set (ضبط الرصيد النهائي)' },
          stockQuantity: { type: Type.NUMBER, description: 'الكمية بالأمتار أو الوحدات.' },
          expenseTitle: { type: Type.STRING, description: 'وصف المصروف التشغيلي (للمالك فقط).' },
          expenseAmount: { type: Type.NUMBER, description: 'قيمة المصروف (للمالك فقط).' },
          expenseCategory: { type: Type.STRING, description: 'salaries | rent_utilities | fabrics_supplies | maintenance | marketing | other' },
          clientName: { type: Type.STRING, description: 'اسم العميل (عند CREATE_CLIENT أو PREPARE_ORDER_DRAFT).' },
          clientPhone: { type: Type.STRING, description: 'رقم جوال العميل.' },
          clientCity: { type: Type.STRING, description: 'مدينة العميل (اختياري).' },
          fabricMeters: { type: Type.NUMBER, description: 'كمية القماش بالأمتار لمسودة الطلب.' },
          thobeColorName: { type: Type.STRING, description: 'لون الثوب المطلوب بالعربية لمسودة الطلب.' },
          price: { type: Type.NUMBER, description: 'سعر التفصيل الإجمالي لمسودة الطلب.' },
          deposit: { type: Type.NUMBER, description: 'العربون المبدئي لمسودة الطلب.' },
          deliveryDate: { type: Type.STRING, description: 'تاريخ التسليم بصيغة YYYY-MM-DD لمسودة الطلب.' }
        },
        required: ['actionType']
      }
    }
  ];

  if (isOwner) {
    declarations.push({
      name: 'get_workshop_expenses_summary',
      description: 'استعراض تفاصيل وبنود المصروفات التشغيلية المسجلة للمشغل وتصنيفاتها (متاح لمالك المشغل فقط).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING, description: 'salaries | rent_utilities | fabrics_supplies | maintenance | marketing | other' },
          query: { type: Type.STRING, description: 'كلمة بحث في وصف المصروف.' }
        }
      }
    });
  }

  if (Array.isArray(allowedToolNames)) {
    const allowedSet = new Set(allowedToolNames);
    return declarations.filter((d) => d.name && allowedSet.has(d.name));
  }

  return declarations;
}

export function getArabicToolLabel(toolName: string): string {
  switch (toolName) {
    case 'search_workshop_orders':
      return 'أشيك لك على الطلبات...';
    case 'search_workshop_clients':
      return 'أراجع لك ملفات العملاء والمقاسات...';
    case 'search_fabric_inventory':
      return 'أشيك لك على رصيد الأقمشة...';
    case 'get_workshop_expenses_summary':
      return 'أراجع لك المصروفات...';
    case 'calculate_fabric_requirements':
      return 'أحسب لك أمتار القص...';
    case 'start_interactive_guide':
      return 'أجهز لك الإرشاد التفاعلي خطوة بخطوة...';
    case 'propose_workshop_action':
      return 'أجهز لك زر التنفيذ...';
    default:
      return 'لحظة أشيك لك...';
  }
}

export function executeKhayatToolCall(params: {
  name: string;
  args: Record<string, unknown>;
  role: WorkshopRoleKey;
  recordsIndex: ShopRecordsIndexPayload;
}): {
  toolResult: Record<string, unknown>;
  executableAction?: ValidatedExecutableAction;
} {
  const { name, args, role, recordsIndex } = params;
  const canViewFinancials = role === 'owner' || role === 'receptionist' || role === 'accountant';
  const isOwner = role === 'owner';

  const orders = recordsIndex.orders || [];
  const clients = recordsIndex.clients || [];
  const fabrics = recordsIndex.fabrics || [];
  const expenses = isOwner ? recordsIndex.expenses || [] : [];

  if (name === 'search_workshop_orders') {
    const q = normSearch(args?.query);
    const status = normSearch(args?.status);
    const urgentOnly = Boolean(args?.urgentOnly);
    const overdueOnly = Boolean(args?.overdueOnly);
    const unpaidOnly = canViewFinancials && Boolean(args?.unpaidOnly);
    const limit = Math.min(20, Math.max(1, Number(args?.limit) || 10));

    const matched = orders
      .filter((o) => {
        if (status && o.status.toLowerCase() !== status && normSearch(o.statusLabel) !== status) return false;
        if (urgentOnly && !o.isUrgent) return false;
        if (overdueOnly && !o.isOverdue) return false;
        if (unpaidOnly && !(typeof o.remainingPrice === 'number' && o.remainingPrice > 0)) return false;
        if (q) {
          const hay = normSearch(`${o.orderNumber} ${o.clientName} ${o.clientPhone || ''} ${o.fabricDetails} ${o.garmentType} ${o.notes || ''}`);
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .slice(0, limit);

    return {
      toolResult: {
        totalMatched: matched.length,
        orders: matched.map((o) => ({
          orderNumber: o.orderNumber,
          clientName: o.clientName,
          clientPhone: o.clientPhone,
          garmentType: o.garmentType,
          status: o.status,
          statusLabel: o.statusLabel,
          isUrgent: o.isUrgent,
          isOverdue: o.isOverdue,
          deliveryDate: o.deliveryDate,
          fittingDate: o.fittingDate,
          fabricDetails: o.fabricDetails,
          notes: o.notes,
          ...(canViewFinancials
            ? { totalPrice: o.totalPrice, paidPrice: o.paidPrice, remainingPrice: o.remainingPrice }
            : {})
        }))
      }
    };
  }

  if (name === 'search_workshop_clients') {
    const q = normSearch(args?.query);
    const onlyMissing = Boolean(args?.onlyMissingMeasurements);
    const onlyDebt = canViewFinancials && Boolean(args?.onlyWithDebt);
    const limit = Math.min(20, Math.max(1, Number(args?.limit) || 10));

    const matched = clients
      .filter((c) => {
        if (onlyMissing && c.hasMeasurements) return false;
        if (onlyDebt && !(typeof c.remainingBalance === 'number' && c.remainingBalance > 0)) return false;
        if (q) {
          const hay = normSearch(`${c.name} ${c.phone || ''} ${c.city || ''} ${c.notes || ''}`);
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .slice(0, limit);

    return {
      toolResult: {
        totalMatched: matched.length,
        clients: matched.map((c) => ({
          name: c.name,
          phone: c.phone,
          city: c.city,
          ordersCount: c.ordersCount,
          hasMeasurements: c.hasMeasurements,
          measurementsBrief: c.measurementsBrief,
          ...(canViewFinancials ? { totalSpent: c.totalSpent, remainingBalance: c.remainingBalance } : {}),
          notes: c.notes
        }))
      }
    };
  }

  if (name === 'search_fabric_inventory') {
    const q = normSearch(args?.query);
    const lowStockOnly = Boolean(args?.lowStockOnly);
    const outOfStockOnly = Boolean(args?.outOfStockOnly);
    const limit = Math.min(20, Math.max(1, Number(args?.limit) || 12));

    const matched = fabrics
      .filter((f) => {
        if (outOfStockOnly && f.quantity > 0) return false;
        if (lowStockOnly && !f.isLowStock) return false;
        if (q) {
          const hay = normSearch(`${f.name} ${f.color} ${f.location || ''}`);
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .slice(0, limit);

    return {
      toolResult: {
        totalMatched: matched.length,
        fabrics: matched.map((f) => ({
          name: f.name,
          color: f.color,
          quantity: f.quantity,
          unit: f.unit,
          threshold: f.threshold,
          isLowStock: f.isLowStock,
          location: f.location,
          ...(isOwner ? { purchasePrice: f.purchasePrice } : {})
        }))
      }
    };
  }

  if (name === 'get_workshop_expenses_summary') {
    if (!isOwner) {
      return {
        toolResult: {
          authorized: false,
          error: 'هذا التقرير متاح لمالك المشغل فقط.'
        }
      };
    }
    const cat = normSearch(args?.category);
    const q = normSearch(args?.query);
    const matched = expenses.filter((e) => {
      if (cat && e.category.toLowerCase() !== cat) return false;
      if (q && !normSearch(`${e.title} ${e.categoryLabel}`).includes(q)) return false;
      return true;
    });
    const totalAmount = Math.round(matched.reduce((s, e) => s + e.amount, 0) * 100) / 100;
    return {
      toolResult: {
        count: matched.length,
        totalAmount,
        expenses: matched.slice(0, 15)
      }
    };
  }

  if (name === 'calculate_fabric_requirements') {
    const garment = normSearch(args?.garmentType) || 'thobe';
    const isSingleWidth = normSearch(args?.fabricWidth).includes('single') || normSearch(args?.fabricWidth).includes('واحد');
    const qty = Math.min(100, Math.max(1, Math.round(Number(args?.quantity) || 1)));
    const build = normSearch(args?.bodyBuild) || 'regular';
    const rawHeight = Number(args?.heightCm) || 0;
    const heightFactor = rawHeight >= 182 || (rawHeight >= 60 && rawHeight <= 72) ? 0.25 : 0;
    const buildFactor = build === 'wide' ? 0.35 : build === 'slim' ? -0.1 : 0;

    let perUnit = 3.25;
    if (garment.includes('yalak') || garment.includes('يلق') || garment.includes('سدير')) {
      perUnit = isSingleWidth ? 2.2 : 1.5;
    } else if (garment.includes('shirt') || garment.includes('قميص')) {
      perUnit = isSingleWidth ? 2.6 : 1.75;
    } else if (garment.includes('pants') || garment.includes('بنطال')) {
      perUnit = isSingleWidth ? 2.2 : 1.35;
    } else if (garment.includes('suit') || garment.includes('بدل')) {
      perUnit = isSingleWidth ? 4.5 : 3.25;
    } else {
      perUnit = (isSingleWidth ? 4.75 : 3.25) + heightFactor + buildFactor;
    }
    const perPieceRounded = Math.round(Math.max(1, perUnit) * 100) / 100;
    const totalMeters = Math.round(perPieceRounded * qty * 100) / 100;
    const recommendedWithBuffer = Math.round((totalMeters + 0.25 * Math.min(qty, 4)) * 100) / 100;

    return {
      toolResult: {
        garmentType: garment,
        widthType: isSingleWidth ? 'عرض واحد (90 سم)' : 'عرضين (150 سم)',
        quantity: qty,
        metersPerPiece: perPieceRounded,
        totalNetMeters: totalMeters,
        recommendedWithCuttingBuffer: recommendedWithBuffer
      }
    };
  }

  if (name === 'propose_workshop_action') {
    const actionType = String(args?.actionType || '').trim().toUpperCase() as ExecutableActionType;
    const actionId = `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const cleanOrderNum = sanitizePromptField(String(args?.orderNumber || '').replace(/^#/, ''), 24);

    if (actionType === 'UPDATE_ORDER_STATUS') {
      const targetOrder = orders.find((o) => o.orderNumber === cleanOrderNum);
      const newStatus = String(args?.newStatus || '').trim().toLowerCase();
      if (!targetOrder) {
        return { toolResult: { ok: false, error: `لم يتم العثور على الطلب رقم #${cleanOrderNum}.` } };
      }
      if (!VALID_ORDER_STATUSES.has(newStatus)) {
        return { toolResult: { ok: false, error: 'الحالة المطلوبة غير صالحة.' } };
      }
      if (role === 'tailor' && newStatus === 'delivered') {
        return { toolResult: { ok: false, error: 'تسليم الطلب النهائي للعميل يتطلب صلاحية الاستقبال أو المالك.' } };
      }
      const statusLabel = ORDER_STATUS_LABELS[newStatus] || newStatus;
      const execAction: ValidatedExecutableAction = {
        id: actionId,
        type: 'UPDATE_ORDER_STATUS',
        title: `تحديث مرحلة الطلب #${targetOrder.orderNumber}`,
        summary: `${targetOrder.clientName}: من «${targetOrder.statusLabel}» إلى «${statusLabel}»`,
        payload: {
          orderNumber: targetOrder.orderNumber,
          newStatus,
          statusLabel
        }
      };
      return {
        toolResult: { ok: true, queued: true, title: execAction.title, summary: execAction.summary },
        executableAction: execAction
      };
    }

    if (actionType === 'TOGGLE_ORDER_URGENT') {
      const targetOrder = orders.find((o) => o.orderNumber === cleanOrderNum);
      if (!targetOrder) {
        return { toolResult: { ok: false, error: `لم يتم العثور على الطلب رقم #${cleanOrderNum}.` } };
      }
      const nextUrgent = typeof args?.isUrgent === 'boolean' ? args.isUrgent : !targetOrder.isUrgent;
      const execAction: ValidatedExecutableAction = {
        id: actionId,
        type: 'TOGGLE_ORDER_URGENT',
        title: nextUrgent ? `تمييز الطلب #${targetOrder.orderNumber} كمستعجل` : `إلغاء الاستعجال عن #${targetOrder.orderNumber}`,
        summary: `${targetOrder.clientName} · ${targetOrder.garmentType}`,
        payload: {
          orderNumber: targetOrder.orderNumber,
          isUrgent: nextUrgent
        }
      };
      return {
        toolResult: { ok: true, queued: true, title: execAction.title },
        executableAction: execAction
      };
    }

    if (actionType === 'UPDATE_ORDER_NOTES') {
      const targetOrder = orders.find((o) => o.orderNumber === cleanOrderNum);
      const notes = sanitizePromptField(args?.notes, 240);
      if (!targetOrder || !notes) {
        return { toolResult: { ok: false, error: 'يرجى تحديد رقم الطلب ونص الملاحظة.' } };
      }
      const execAction: ValidatedExecutableAction = {
        id: actionId,
        type: 'UPDATE_ORDER_NOTES',
        title: `إضافة ملاحظة للطلب #${targetOrder.orderNumber}`,
        summary: `${targetOrder.clientName}: «${notes}»`,
        payload: {
          orderNumber: targetOrder.orderNumber,
          notes
        }
      };
      return {
        toolResult: { ok: true, queued: true, title: execAction.title },
        executableAction: execAction
      };
    }

    if (actionType === 'RECORD_ORDER_PAYMENT') {
      if (!canViewFinancials) {
        return { toolResult: { ok: false, error: 'تسجيل الدفعات متاح للمالك أو الاستقبال فقط.' } };
      }
      const targetOrder = orders.find((o) => o.orderNumber === cleanOrderNum);
      const amount = Math.round(Number(args?.paymentAmount || 0) * 100) / 100;
      const rawMethod = String(args?.paymentMethod || 'cash').trim().toLowerCase();
      const paymentMethod = VALID_PAYMENT_METHODS.has(rawMethod) ? rawMethod : 'cash';
      if (!targetOrder) {
        return { toolResult: { ok: false, error: `لم يتم العثور على الطلب رقم #${cleanOrderNum}.` } };
      }
      if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) {
        return { toolResult: { ok: false, error: 'يرجى تحديد مبلغ دفعة صحيح أكبر من الصفر.' } };
      }
      if (typeof targetOrder.remainingPrice === 'number' && amount > targetOrder.remainingPrice) {
        return {
          toolResult: {
            ok: false,
            error: `المبلغ (${amount}) يتجاوز المتبقي على الطلب (${targetOrder.remainingPrice}).`
          }
        };
      }
      const execAction: ValidatedExecutableAction = {
        id: actionId,
        type: 'RECORD_ORDER_PAYMENT',
        title: `تحصيل دفعة للطلب #${targetOrder.orderNumber}`,
        summary: `${targetOrder.clientName} · المبلغ: ${amount} (${PAYMENT_METHOD_LABELS[paymentMethod] || paymentMethod})`,
        payload: {
          orderNumber: targetOrder.orderNumber,
          paymentAmount: amount,
          paymentMethod,
          notes: sanitizePromptField(args?.notes, 120) || 'دفعة مسجلة عبر المساعد الذكي'
        }
      };
      return {
        toolResult: { ok: true, queued: true, title: execAction.title, summary: execAction.summary },
        executableAction: execAction
      };
    }

    if (actionType === 'ADJUST_FABRIC_STOCK') {
      const fabQuery = normSearch(args?.fabricName);
      const matchedFabric = fabrics.find((f) => normSearch(`${f.name} ${f.color}`).includes(fabQuery));
      const op = String(args?.stockOperation || 'deduct').trim().toLowerCase();
      const qty = Math.round(Number(args?.stockQuantity || 0) * 100) / 100;
      if (!matchedFabric) {
        return { toolResult: { ok: false, error: `لم يتم العثور على قماش مطابق لـ «${sanitizePromptField(args?.fabricName, 40)}».` } };
      }
      if (!Number.isFinite(qty) || qty < 0 || qty > 100_000 || (op !== 'set' && qty <= 0)) {
        return { toolResult: { ok: false, error: 'الكمية المدخلة غير صالحة.' } };
      }
      const newQty =
        op === 'add'
          ? Math.round((matchedFabric.quantity + qty) * 100) / 100
          : op === 'set'
          ? qty
          : Math.max(0, Math.round((matchedFabric.quantity - qty) * 100) / 100);

      const opLabel = op === 'add' ? `إضافة +${qty}` : op === 'set' ? `ضبط إلى ${qty}` : `خصم -${qty}`;
      const execAction: ValidatedExecutableAction = {
        id: actionId,
        type: 'ADJUST_FABRIC_STOCK',
        title: `تحديث مخزون: ${matchedFabric.name}`,
        summary: `${opLabel} ${matchedFabric.unit} (الرصيد: ${matchedFabric.quantity} ← ${newQty} ${matchedFabric.unit})`,
        payload: {
          fabricId: matchedFabric.id,
          fabricName: matchedFabric.name,
          newQuantity: newQty,
          stockOperation: op,
          stockQuantity: qty
        }
      };
      return {
        toolResult: { ok: true, queued: true, title: execAction.title, summary: execAction.summary },
        executableAction: execAction
      };
    }

    if (actionType === 'ADD_WORKSHOP_EXPENSE') {
      if (!isOwner) {
        return { toolResult: { ok: false, error: 'تسجيل المصروفات متاح لمالك المشغل فقط.' } };
      }
      const title = sanitizePromptField(args?.expenseTitle, 80);
      const amount = Math.round(Number(args?.expenseAmount || 0) * 100) / 100;
      const rawCat = String(args?.expenseCategory || 'other').trim().toLowerCase();
      const category = VALID_EXPENSE_CATEGORIES.has(rawCat) ? rawCat : 'other';
      const rawMethod = String(args?.paymentMethod || 'cash').trim().toLowerCase();
      const paymentMethod = VALID_PAYMENT_METHODS.has(rawMethod) ? rawMethod : 'cash';
      if (!title || !Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) {
        return { toolResult: { ok: false, error: 'يرجى تحديد وصف المصروف وقيمته بشكل صحيح.' } };
      }
      const execAction: ValidatedExecutableAction = {
        id: actionId,
        type: 'ADD_WORKSHOP_EXPENSE',
        title: `تسجيل مصروف: ${title}`,
        summary: `${amount} (${EXPENSE_CATEGORY_AR[category] || category} · ${PAYMENT_METHOD_LABELS[paymentMethod] || paymentMethod})`,
        requiresOwner: true,
        payload: {
          expenseTitle: title,
          expenseAmount: amount,
          expenseCategory: category,
          paymentMethod,
          notes: sanitizePromptField(args?.notes, 120)
        }
      };
      return {
        toolResult: { ok: true, queued: true, title: execAction.title, summary: execAction.summary },
        executableAction: execAction
      };
    }

    if (actionType === 'CREATE_CLIENT') {
      if (!canViewFinancials) {
        return { toolResult: { ok: false, error: 'إضافة عميل جديد متاحة للمالك أو الاستقبال فقط.' } };
      }
      const clientName = sanitizePromptField(args?.clientName, 60);
      const clientPhone = sanitizePromptField(args?.clientPhone, 24);
      const clientCity = sanitizePromptField(args?.clientCity, 36);
      if (!clientName || !clientPhone) {
        return { toolResult: { ok: false, error: 'يرجى تحديد اسم العميل ورقم جواله.' } };
      }
      const execAction: ValidatedExecutableAction = {
        id: actionId,
        type: 'CREATE_CLIENT',
        title: `إضافة عميل جديد: ${clientName}`,
        summary: `جوال: ${clientPhone}${clientCity ? ` · المدينة: ${clientCity}` : ''}`,
        payload: {
          clientName,
          clientPhone,
          clientCity,
          notes: sanitizePromptField(args?.notes, 140)
        }
      };
      return {
        toolResult: { ok: true, queued: true, title: execAction.title, summary: execAction.summary },
        executableAction: execAction
      };
    }

    if (actionType === 'PREPARE_ORDER_DRAFT') {
      if (!canViewFinancials) {
        return {
          toolResult: {
            ok: false,
            error: 'تجهيز مسودات الطلبات المالية متاح للمالك أو الاستقبال فقط.',
          },
        };
      }
      const rawClientName = sanitizePromptField(args?.clientName, 60);
      const rawClientPhone = sanitizePromptField(args?.clientPhone, 24);
      const rawFabricName = sanitizePromptField(args?.fabricName, 60);
      const rawColorName = sanitizePromptField(args?.thobeColorName, 32);
      const rawNotes = sanitizePromptField(args?.notes, 180);
      const rawDelivery = sanitizePromptField(args?.deliveryDate, 16);

      const matchedClient = rawClientName || rawClientPhone
        ? clients.find((c) => {
            const nameHit = rawClientName && normSearch(c.name).includes(normSearch(rawClientName));
            const phoneHit = rawClientPhone && (c.phone || '').includes(rawClientPhone.replace(/\D/g, ''));
            return Boolean(nameHit || phoneHit);
          })
        : undefined;

      const matchedFabric = rawFabricName
        ? fabrics.find((f) => normSearch(`${f.name} ${f.color}`).includes(normSearch(rawFabricName)))
        : undefined;

      const rawPrice = Number(args?.price);
      const cleanPrice = Number.isFinite(rawPrice) && rawPrice > 0 ? Math.min(100_000, Math.round(rawPrice * 100) / 100) : undefined;
      const rawDeposit = Number(args?.deposit);
      const cleanDeposit =
        Number.isFinite(rawDeposit) && rawDeposit > 0
          ? cleanPrice !== undefined
            ? Math.min(cleanPrice, Math.round(rawDeposit * 100) / 100)
            : Math.min(100_000, Math.round(rawDeposit * 100) / 100)
          : undefined;
      const rawMeters = Number(args?.fabricMeters);
      const cleanMeters =
        Number.isFinite(rawMeters) && rawMeters > 0 && rawMeters <= 50
          ? Math.round(rawMeters * 100) / 100
          : undefined;

      const resolvedName = matchedClient?.name || rawClientName || 'عميل جديد';
      const resolvedFabricLabel = matchedFabric?.name || rawFabricName;

      const summaryParts = [
        `العميل: ${resolvedName}`,
        resolvedFabricLabel ? `القماش: ${resolvedFabricLabel}` : '',
        rawColorName ? `اللون: ${rawColorName}` : '',
        cleanPrice !== undefined ? `السعر: ${cleanPrice}` : '',
        'تفتح للمراجعة والحفظ اليدوي فقط',
      ].filter(Boolean);

      const execAction: ValidatedExecutableAction = {
        id: actionId,
        type: 'PREPARE_ORDER_DRAFT',
        title: `تجهيز مسودة طلب ثوب (${resolvedName})`,
        summary: summaryParts.join(' · '),
        payload: {
          clientName: matchedClient?.name || rawClientName || undefined,
          clientPhone: matchedClient?.phone || rawClientPhone || undefined,
          fabricId: matchedFabric?.id || undefined,
          fabricName: resolvedFabricLabel || undefined,
          thobeColorName: rawColorName || matchedFabric?.color || undefined,
          fabricMeters: cleanMeters,
          price: cleanPrice,
          deposit: cleanDeposit,
          deliveryDate: /^\d{4}-\d{2}-\d{2}$/.test(rawDelivery) ? rawDelivery : undefined,
          isUrgent: typeof args?.isUrgent === 'boolean' ? args.isUrgent : undefined,
          notes: rawNotes || undefined,
        },
      };
      return {
        toolResult: {
          ok: true,
          queued: true,
          requiresUserConfirmation: true,
          title: execAction.title,
          summary: execAction.summary,
        },
        executableAction: execAction,
      };
    }

    return {
      toolResult: { ok: false, error: 'نوع الإجراء غير مدعوم أو غير مصرح به.' }
    };
  }

  if (name === 'start_interactive_guide') {
    const rawWorkflowId = sanitizePromptField(String(args?.workflowId || ''), 48) as ServerGuideWorkflowId;
    const guideMeta = SERVER_GUIDE_CATALOG[rawWorkflowId];
    if (!guideMeta) {
      return {
        toolResult: {
          ok: false,
          error: `معرف الجولة التفاعلية غير معروف: ${rawWorkflowId || 'فارغ'}`,
        },
      };
    }
    if (guideMeta.requiredRoles && !guideMeta.requiredRoles.includes(role)) {
      return {
        toolResult: {
          ok: false,
          authorized: false,
          error: `إرشاد «${guideMeta.title}» يتطلب صلاحية أعلى من الدور الحالي (${role}).`,
        },
      };
    }
    const buttonLabel = sanitizePromptField(args?.buttonLabel, 48) || `ابدأ جولة: ${guideMeta.title}`;
    const actionId = `guide_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const execAction: ValidatedExecutableAction = {
      id: actionId,
      type: 'START_GUIDE',
      title: `إرشاد تفاعلي: ${guideMeta.title}`,
      summary: 'تشغيل التوجيه البصري خطوة بخطوة على الشاشات والأزرار الحقيقية',
      payload: {
        workflowId: rawWorkflowId,
        workflowTitle: guideMeta.title,
        buttonLabel,
      },
    };
    return {
      toolResult: {
        ok: true,
        workflowId: rawWorkflowId,
        title: guideMeta.title,
      },
      executableAction: execAction,
    };
  }

  return { toolResult: { error: `أداة غير معروفة: ${name}` } };
}

/**
 * Normalizes chat turns to valid Gemini strict alternation (`user` -> `model` -> ... -> `user`),
 * dropping leading `model` turns, merging consecutive same-role messages, and guaranteeing a trailing user turn.
 */
export function buildValidatedGeminiContents(
  recentMessages: AssistantInputMessage[],
  options?: { stripImages?: boolean }
): Array<{ role: 'user' | 'model'; parts: Part[] }> {
  const normalized: Array<{ role: 'user' | 'model'; parts: Part[] }> = [];
  const stripImages = Boolean(options?.stripImages);

  for (const m of recentMessages) {
    const role: 'user' | 'model' =
      m?.role === 'assistant' || m?.role === 'model' ? 'model' : 'user';
    const rawText =
      typeof m?.content === 'string'
        ? m.content
        : typeof m?.parts?.[0]?.text === 'string'
        ? m.parts[0].text
        : '';
    const trimmedText = safeTruncateUnicode(rawText.trim(), 2400);
    const attachments =
      !stripImages && role === 'user' && Array.isArray(m?.attachments) ? m.attachments : [];

    if (!trimmedText && attachments.length === 0) continue;

    const parts: Part[] = [];
    for (const att of attachments) {
      if (att?.mimeType && typeof att?.data === 'string') {
        const cleanedBase64 = att.data
          .replace(/^data:image\/[a-zA-Z0-9.+_-]+;base64,/i, '')
          .replace(/\s+/g, '');
        if (cleanedBase64.length >= 16) {
          parts.push({
            inlineData: {
              mimeType: att.mimeType,
              data: cleanedBase64,
            },
          });
        }
      }
    }
    if (trimmedText) {
      parts.push({ text: trimmedText });
    }
    if (parts.length === 0) continue;

    if (normalized.length === 0 && role === 'model') {
      // Gemini chat history cannot begin with a model turn
      continue;
    }

    const last = normalized[normalized.length - 1];
    if (last && last.role === role) {
      last.parts.push(...parts);
    } else {
      normalized.push({ role, parts });
    }
  }

  if (normalized.length === 0) {
    return [{ role: 'user', parts: [{ text: 'مرحباً' }] }];
  }

  if (normalized[normalized.length - 1].role !== 'user') {
    normalized.push({ role: 'user', parts: [{ text: 'أكمل من فضلك' }] });
  }

  return normalized;
}

export function buildSingleTurnFallbackContents(
  recentMessages: AssistantInputMessage[]
): Array<{ role: 'user'; parts: Part[] }> {
  const lastUser = [...recentMessages]
    .reverse()
    .find((m) => m?.role !== 'assistant' && m?.role !== 'model');
  const rawText =
    typeof lastUser?.content === 'string'
      ? lastUser.content
      : typeof lastUser?.parts?.[0]?.text === 'string'
      ? lastUser.parts[0].text
      : '';
  const cleanText = safeTruncateUnicode(rawText.trim(), 1600) || 'مرحباً';
  return [{ role: 'user', parts: [{ text: cleanText }] }];
}

