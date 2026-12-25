import { TailorShop, Order, InventoryFabric, AdminActionLog } from '../types';
import { RegisteredAccount } from './authStorage';
import {
  getShopSubscriptionDetails,
  resolveNormalizedPlanKey,
  getAdminPlanMeta,
  PlatformAnalytics,
  WorkshopLiveStats
} from './adminStorage';

import { calculateOrderFinancials } from './orderFinancials';

export function escapeCsvCell(raw: unknown): string {
  const str = raw === null || raw === undefined ? '' : String(raw);
  const isPlainSignedNumber = /^-\d+(\.\d+)?$/.test(str);
  const needsFormulaPrefix = !isPlainSignedNumber && /^[=+\-@\t\r]/.test(str);
  const safeStr = needsFormulaPrefix ? `'${str}` : str;
  const escaped = safeStr.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function downloadCsvFile(filename: string, headers: string[], rows: Array<Array<unknown>>): boolean {
  try {
    const headerLine = headers.map(escapeCsvCell).join(',');
    const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','));
    const csvContent = '\uFEFF' + [headerLine, ...bodyLines].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

export function exportShopsToCsv(
  shops: TailorShop[],
  workshopStatsMap: Record<string, WorkshopLiveStats>
): boolean {
  const todayStr = new Date().toISOString().slice(0, 10);
  const headers = [
    'معرف المشغل',
    'اسم المشغل',
    'المالك / المسؤول',
    'اسم المستخدم',
    'المدينة',
    'رقم الهاتف',
    'الباقة',
    'الرسوم الشهرية (ر.س)',
    'حالة الاشتراك',
    'تاريخ البداية',
    'تاريخ الانتهاء',
    'التشغيل الإداري',
    'التجديد التلقائي',
    'الطاقم المسجل',
    'عدد الطلبات',
    'إجمالي المبيعات (ر.س)',
    'سبب التعليق'
  ];

  const rows = shops.map((s) => {
    const sub = getShopSubscriptionDetails(s.subscriptionEndDate);
    const planKey = resolveNormalizedPlanKey(s);
    const planMeta = getAdminPlanMeta(planKey);
    const stats = workshopStatsMap[s.id];
    return [
      s.id,
      s.name,
      s.ownerName || '',
      s.username || '',
      s.city || '',
      s.phone || '',
      planMeta.name,
      planMeta.monthlyEquivalentPrice,
      sub.label,
      s.subscriptionStartDate,
      s.subscriptionEndDate,
      s.isActive === false ? 'معلق إدارياً' : 'نشط',
      s.autoRenew ? 'مفعل' : 'يدوي',
      stats?.staffCount ?? 1,
      stats?.ordersCount ?? 0,
      stats?.totalRevenue ?? 0,
      s.isActive === false ? s.suspensionReason || '' : ''
    ];
  });

  return downloadCsvFile(`ghorzah_shops_${todayStr}`, headers, rows);
}

export function exportSubscriptionsToCsv(shops: TailorShop[]): boolean {
  const todayStr = new Date().toISOString().slice(0, 10);
  const headers = [
    'معرف المشغل',
    'اسم المشغل',
    'المدينة',
    'الهاتف',
    'الباقة',
    'القيمة الشهرية المكافئة (ر.س)',
    'نوع الفترة',
    'حالة الاشتراك',
    'الأيام المتبقية',
    'تاريخ البدء',
    'تاريخ الانتهاء',
    'التجديد التلقائي',
    'حالة الدفع',
    'الحالة التشغيلية'
  ];

  const rows = shops.map((s) => {
    const sub = getShopSubscriptionDetails(s.subscriptionEndDate);
    const planKey = resolveNormalizedPlanKey(s);
    const planMeta = getAdminPlanMeta(planKey);
    return [
      s.id,
      s.name,
      s.city || '',
      s.phone || '',
      planMeta.name,
      planMeta.monthlyEquivalentPrice,
      s.subscriptionPeriod || planMeta.period,
      sub.label,
      sub.daysRemaining,
      s.subscriptionStartDate,
      s.subscriptionEndDate,
      s.autoRenew ? 'تلقائي' : 'يدوي',
      s.paymentStatus === 'exempt'
        ? 'معفى'
        : s.paymentStatus === 'pending'
          ? 'بانتظار السداد'
          : s.isTrial
            ? 'تجريبي'
            : 'مدفوع',
      s.isActive === false ? 'معلق' : 'ساري'
    ];
  });

  return downloadCsvFile(`ghorzah_subscriptions_${todayStr}`, headers, rows);
}

export function exportUsersToCsv(
  accounts: RegisteredAccount[],
  shopsById: Record<string, TailorShop>
): boolean {
  const todayStr = new Date().toISOString().slice(0, 10);
  const roleMap: Record<string, string> = {
    owner: 'مدير مشغل',
    tailor: 'خياط / فني',
    receptionist: 'استقبال ومبيعات'
  };
  const headers = [
    'المعرف',
    'الاسم',
    'اسم المستخدم',
    'البريد الإلكتروني',
    'الهاتف',
    'الدور الوظيفي',
    'المشغل',
    'حالة المشغل',
    'حالة الحساب',
    'تاريخ التسجيل'
  ];

  const rows = accounts.map((acc) => {
    const shop = shopsById[acc.shopId];
    return [
      acc.id,
      acc.name,
      acc.username,
      acc.email || '',
      acc.phone || '',
      roleMap[acc.role] || acc.role,
      shop?.name || acc.shopName || '',
      shop ? (shop.isActive === false ? 'معلق' : 'نشط') : 'غير مرتبط',
      acc.isActive === false ? 'موقوف' : 'نشط',
      acc.createdAt || ''
    ];
  });

  return downloadCsvFile(`ghorzah_users_${todayStr}`, headers, rows);
}

const ORDER_STATUS_LABELS_AR: Record<string, string> = {
  received: 'تم الاستلام',
  cutting: 'مرحلة القص',
  sewing: 'مرحلة الخياطة',
  fitting: 'مرحلة البروفة',
  ready: 'جاهز للاستلام',
  delivered: 'تم التسليم',
  cancelled: 'ملغي'
};

export function exportOrdersToCsv(
  orders: Order[],
  shopNameMap: Record<string, string>
): boolean {
  const todayStr = new Date().toISOString().slice(0, 10);
  const headers = [
    'رقم الطلب',
    'المشغل',
    'اسم العميل',
    'جوال العميل',
    'الصنف',
    'تفاصيل القماش',
    'الحالة',
    'عاجل',
    'تاريخ الاستلام',
    'تاريخ التسليم',
    'الإجمالي (ر.س)',
    'المدفوع (ر.س)',
    'المتبقي (ر.س)'
  ];

  const rows = orders.map((o) => {
    const fin = calculateOrderFinancials(o);
    return [
      o.orderNumber,
      (o.workshopId && shopNameMap[o.workshopId]) || 'مشغل عام',
      o.clientName,
      o.clientPhone,
      o.garmentType,
      o.fabricDetails || '',
      ORDER_STATUS_LABELS_AR[o.status] || o.status,
      o.isUrgent ? 'عاجل' : 'عادي',
      o.receivedDate,
      o.deliveryDate,
      fin.totalPrice,
      fin.totalPaid,
      fin.remainingPrice
    ];
  });

  return downloadCsvFile(`ghorzah_orders_${todayStr}`, headers, rows);
}

export function exportFabricsToCsv(
  fabrics: InventoryFabric[],
  shopNameMap: Record<string, string>
): boolean {
  const todayStr = new Date().toISOString().slice(0, 10);
  const unitLabels: Record<string, string> = {
    meter: 'متر',
    yard: 'ياردة',
    roll: 'طاقة',
    piece: 'قطعة'
  };
  const headers = [
    'اسم القماش',
    'التصنيف',
    'اللون',
    'المشغل',
    'الكمية المتوفرة',
    'الوحدة',
    'حد التنبيه',
    'سعر التكلفة للوحدة (ر.س)',
    'حالة المخزون',
    'الموقع'
  ];

  const rows = fabrics.map((f) => {
    const status =
      f.quantity <= 0
        ? 'نافد'
        : f.quantity <= f.minAlertThreshold
          ? 'منخفض'
          : 'متوفر';
    return [
      f.name,
      f.category || '',
      f.color || '',
      (f.workshopId && shopNameMap[f.workshopId]) || 'مشغل عام',
      f.quantity,
      unitLabels[f.unit] || f.unit,
      f.minAlertThreshold,
      Number(f.purchasePrice || 0),
      status,
      f.location || ''
    ];
  });

  return downloadCsvFile(`ghorzah_fabrics_${todayStr}`, headers, rows);
}

export function exportAuditLogsToCsv(logs: AdminActionLog[]): boolean {
  const todayStr = new Date().toISOString().slice(0, 10);
  const headers = ['المعرف', 'الإجراء', 'المشغل / الهدف', 'التفاصيل', 'بواسطة', 'التوقيت'];
  const rows = logs.map((l) => [
    l.id,
    l.action,
    l.targetShopName,
    l.details,
    l.adminUser,
    l.timestamp
  ]);
  return downloadCsvFile(`ghorzah_audit_logs_${todayStr}`, headers, rows);
}

export function exportExecutiveReportCsv(
  analytics: PlatformAnalytics,
  shops: TailorShop[],
  orders: Order[],
  workshopStatsMap: Record<string, WorkshopLiveStats>
): boolean {
  const todayStr = new Date().toISOString().slice(0, 10);
  const totalOrdersRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + (Number(o.totalPrice) || 0), 0);
  const headers = ['القسم', 'المؤشر', 'القيمة', 'ملاحظات'];
  const rows: Array<Array<unknown>> = [
    ['الملخص التنفيذي', 'إجمالي المشاغل المسجلة', analytics.totalShops, `ساري: ${analytics.activeShops}`],
    ['الملخص التنفيذي', 'اشتراكات تنتهي قريباً', analytics.expiringSoonShops, 'خلال 7 أيام'],
    ['الملخص التنفيذي', 'اشتراكات منتهية', analytics.expiredShops, 'يتطلب تجديداً'],
    ['الملخص التنفيذي', 'مشاغل معلقة', analytics.suspendedShops, ''],
    ['الملخص التنفيذي', 'العائد الشهري المتوقع (MRR)', analytics.estimatedMRR, 'ر.س'],
    ['الملخص التنفيذي', 'العائد السنوي المتوقع (ARR)', analytics.estimatedARR, 'ر.س'],
    ['الملخص التنفيذي', 'إجمالي طلبات المنصة', orders.length, 'طلب'],
    ['الملخص التنفيذي', 'إجمالي مبيعات المشاغل', totalOrdersRevenue, 'ر.س'],
    ...analytics.planStats.map((ps) => ['توزيع الباقات', ps.name, ps.count, `MRR: ${ps.mrr} ر.س`]),
    ...analytics.cityStats.map((cs) => ['التوزيع الجغرافي', cs.city, cs.count, 'مشغل']),
    ...shops.map((s) => [
      'أداء المشاغل',
      s.name,
      workshopStatsMap[s.id]?.totalRevenue ?? 0,
      `طلبات: ${workshopStatsMap[s.id]?.ordersCount ?? 0} | عملاء: ${workshopStatsMap[s.id]?.clientsCount ?? 0}`
    ])
  ];
  return downloadCsvFile(`ghorzah_executive_report_${todayStr}`, headers, rows);
}
