/**
 * أدوات تصدير بيانات المشغل إلى ملفات CSV متوافقة 100% مع Microsoft Excel واللغة العربية
 */
import { Order, Client, InventoryFabric } from '../types';
import { calculateOrderFinancials } from './orderFinancials';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { isYalakOrder } from '../data/yalakModels';
import { isShirtOrder } from '../data/shirtOptions';
import { isPantsOrder } from '../data/pantsOptions';
import { isSuitOrder } from '../data/suitOptions';

/**
 * تنزيل نص CSV مشفر بـ UTF-8 مع BOM لضمان عرض اللغة العربية بشكل سليم في إكسل
 */
function downloadCsvFile(content: string, filename: string) {
  // UTF-8 BOM (\uFEFF) يخبر مايكروسوفت إكسل بأن الملف مرمّز بـ UTF-8 مباشرة
  const bom = '\uFEFF';
  const blob = new Blob([bom + content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(cell: any): string {
  if (cell === null || cell === undefined) return '""';
  let str = String(cell);
  const isPlainSignedNumber = /^-\d+(\.\d+)?$/.test(str);
  if (!isPlainSignedNumber && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * 1. تصدير كشف الطلبات والمبيعات المفصل
 */
export function exportOrdersDetailedCSV(orders: Order[], shopName: string = 'مشغل الخياطة') {
  const dateStr = new Date().toISOString().slice(0, 10);
  const filename = `تقرير_طلبات_${shopName.replace(/\s+/g, '_')}_${dateStr}.csv`;

  const headers = [
    'رقم الطلب',
    'اسم العميل',
    'رقم الجوال',
    'نوع الملبوس',
    'تفاصيل القماش',
    'حالة الطلب',
    'مستعجل VIP',
    'تاريخ الاستلام',
    'تاريخ التسليم',
    'المبلغ الإجمالي',
    'المدفوع / العربون',
    'المتبقي للتحصيل',
    'حالة السداد',
    'طريقة الدفع',
    'ملاحظات'
  ];

  const rows = orders.map(order => {
    const fin = calculateOrderFinancials(order);
    const statusCfg = ORDER_STATUS_CONFIG[order.status];
    const statusLabel = statusCfg?.label || order.status;
    const isPaid = fin.remainingPrice <= 0 ? 'مدفوع بالكامل' : 'متبقي ذمة';

    const garmentLabel = isYalakOrder(order)
      ? `يلق (سديري) — ${order.yalakDetails?.modelName || order.garmentType || 'كلاسيكي'}`
      : isShirtOrder(order)
      ? `قميص رجالي — ${order.shirtDetails?.collarName || order.garmentType || 'كلاسيكي'}`
      : isSuitOrder(order)
      ? `بدلة رجالية (${order.suitDetails?.hasVest ? '3 قطع' : 'قطعتان'})`
      : isPantsOrder(order)
      ? `بنطال رجالي — ${order.pantsDetails?.cutName || order.garmentType || 'كلاسيكي'}`
      : (order.garmentType || 'ثوب رجالي');

    return [
      escapeCsvCell(order.orderNumber),
      escapeCsvCell(order.clientName),
      escapeCsvCell(order.clientPhone || '—'),
      escapeCsvCell(garmentLabel),
      escapeCsvCell(order.fabricDetails || order.inventoryFabricName || '—'),
      escapeCsvCell(statusLabel),
      escapeCsvCell(order.isUrgent ? 'نعم' : 'لا'),
      escapeCsvCell(order.receivedDate || '—'),
      escapeCsvCell(order.deliveryDate || '—'),
      escapeCsvCell(fin.totalPrice),
      escapeCsvCell(fin.totalPaid),
      escapeCsvCell(fin.remainingPrice),
      escapeCsvCell(isPaid),
      escapeCsvCell(order.paymentMethod || 'نقداً'),
      escapeCsvCell(order.notes || '')
    ].join(',');
  });

  const csvContent = [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
  downloadCsvFile(csvContent, filename);
}

/**
 * 2. تصدير كشف سجل العملاء والمقاسات
 */
export function exportClientsDetailedCSV(clients: Client[], shopName: string = 'مشغل الخياطة') {
  const dateStr = new Date().toISOString().slice(0, 10);
  const filename = `سجل_العملاء_${shopName.replace(/\s+/g, '_')}_${dateStr}.csv`;

  const headers = [
    'معرف العميل',
    'اسم العميل',
    'رقم الجوال',
    'المدينة',
    'التصنيف',
    'طول الثوب',
    'الكتف',
    'الصدر',
    'الخصر',
    'طول الكم',
    'تاريخ التسجيل',
    'ملاحظات العميل'
  ];

  const rows = clients.map(c => {
    const m = c.measurements;

    const length = m?.thobeFrontLength || m?.totalLength || '—';
    const shoulder = m?.shoulder || '—';
    const chest = m?.chest || '—';
    const waist = m?.waist || '—';
    const sleeve = m?.sleeveLength || '—';

    return [
      escapeCsvCell(c.id),
      escapeCsvCell(c.name),
      escapeCsvCell(c.phone || '—'),
      escapeCsvCell(c.city || '—'),
      escapeCsvCell('خياطة وتفصيل'),
      escapeCsvCell(length),
      escapeCsvCell(shoulder),
      escapeCsvCell(chest),
      escapeCsvCell(waist),
      escapeCsvCell(sleeve),
      escapeCsvCell(c.createdAt || '—'),
      escapeCsvCell(c.notes || '')
    ].join(',');
  });

  const csvContent = [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
  downloadCsvFile(csvContent, filename);
}

/**
 * 3. تصدير كشف مخزون الأقمشة وجرد المواد
 */
export function exportFabricsInventoryCSV(fabrics: InventoryFabric[], shopName: string = 'مشغل الخياطة') {
  const dateStr = new Date().toISOString().slice(0, 10);
  const filename = `جرد_مخزون_الأقمشة_${shopName.replace(/\s+/g, '_')}_${dateStr}.csv`;

  const headers = [
    'رمز الصنف',
    'اسم القماش',
    'التصنيف',
    'اللون',
    'الكمية المتوفرة',
    'الوحدة',
    'سعر الشراء للوحدة',
    'القيمة الإجمالية للمخزون',
    'حد التنبيه',
    'حالة المخزون',
    'موقع التخزين / الرف',
    'ملاحظات'
  ];

  const rows = fabrics.map(f => {
    const isLow = f.quantity <= f.minAlertThreshold;
    const isOut = f.quantity <= 0;
    const stockStatus = isOut ? 'نفد من المخزون' : isLow ? 'منخفض (بحاجة لتوريد)' : 'متوفر بكفاية';
    const purchase = f.purchasePrice || 0;
    const totalVal = (f.quantity * purchase).toFixed(2);

    return [
      escapeCsvCell(f.id),
      escapeCsvCell(f.name),
      escapeCsvCell(f.category || 'أقمشة فاخرة'),
      escapeCsvCell(f.color || '—'),
      escapeCsvCell(f.quantity),
      escapeCsvCell(f.unit === 'meter' ? 'متر' : f.unit === 'yard' ? 'طاقة/وار' : f.unit),
      escapeCsvCell(purchase),
      escapeCsvCell(totalVal),
      escapeCsvCell(f.minAlertThreshold),
      escapeCsvCell(stockStatus),
      escapeCsvCell(f.location || 'المستودع الرئيسي'),
      escapeCsvCell(f.notes || '')
    ].join(',');
  });

  const csvContent = [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
  downloadCsvFile(csvContent, filename);
}

/**
 * 4. تصدير كشف الحركات وسندات القبض المالية
 */
export function exportPaymentVouchersCSV(orders: Order[], shopName: string = 'مشغل الخياطة') {
  const dateStr = new Date().toISOString().slice(0, 10);
  const filename = `سندات_القبض_والحركات_المالية_${shopName.replace(/\s+/g, '_')}_${dateStr}.csv`;

  const headers = [
    'رقم السند',
    'رقم الطلب',
    'اسم العميل',
    'رقم الهاتف',
    'المبلغ المقبوض',
    'تاريخ السداد',
    'طريقة الدفع',
    'المستلم / المحاسب',
    'نوع الدفعة',
    'ملاحظات'
  ];

  const rows: string[] = [];

  orders.forEach(order => {
    const payments = order.payments && order.payments.length > 0 ? order.payments : [];
    
    // إذا لم تكن هناك دفعات مسجلة ولكن يوجد عربون مسجل في الطلب
    if (payments.length === 0 && (order.deposit > 0 || (order.paidAmount || 0) > 0)) {
      const depAmount = order.deposit || order.paidAmount || 0;
      rows.push([
        escapeCsvCell(`REC-${order.orderNumber}-01`),
        escapeCsvCell(order.orderNumber),
        escapeCsvCell(order.clientName),
        escapeCsvCell(order.clientPhone || '—'),
        escapeCsvCell(depAmount),
        escapeCsvCell(order.receivedDate || dateStr),
        escapeCsvCell(order.paymentMethod || 'نقداً'),
        escapeCsvCell('المشغل'),
        escapeCsvCell('عربون مقدم'),
        escapeCsvCell(order.notes || '')
      ].join(','));
    } else {
      const sortedPayments = [...payments].sort((a, b) =>
        (a.createdAt || a.date || '').localeCompare(b.createdAt || b.date || '')
      );
      sortedPayments.forEach((p, idx) => {
        const vNum = p.voucherNumber || `REC-${order.orderNumber}-${String(idx + 1).padStart(2, '0')}`;
        const pType = p.isInitialDeposit || idx === 0 ? 'عربون مقدم' : 'دفعة سداد / استلام';
        rows.push([
          escapeCsvCell(vNum),
          escapeCsvCell(order.orderNumber),
          escapeCsvCell(order.clientName),
          escapeCsvCell(order.clientPhone || '—'),
          escapeCsvCell(p.amount),
          escapeCsvCell(p.date ? p.date.slice(0, 10) : dateStr),
          escapeCsvCell(p.paymentMethod || order.paymentMethod || 'نقداً'),
          escapeCsvCell(p.receiverName || p.recordedBy || 'المشغل'),
          escapeCsvCell(pType),
          escapeCsvCell(p.note || '')
        ].join(','));
      });
    }
  });

  const csvContent = [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
  downloadCsvFile(csvContent, filename);
}

/**
 * 5. تصدير كشف الذمم والمبالغ المتبقية لدى العملاء
 */
export function exportReceivablesDetailedCSV(orders: Order[], shopName: string = 'مشغل الخياطة') {
  const dateStr = new Date().toISOString().slice(0, 10);
  const filename = `كشف_الذمم_المستحقة_${shopName.replace(/\s+/g, '_')}_${dateStr}.csv`;

  const headers = [
    'رقم الطلب',
    'اسم العميل',
    'رقم الجوال',
    'حالة الطلب',
    'تاريخ الاستلام',
    'موعد التسليم',
    'القيمة الإجمالية',
    'المبلغ المدفوع',
    'المبلغ المتبقي المستحق',
    'نسبة السداد'
  ];

  const rows = orders
    .filter(o => o.status !== 'cancelled')
    .map(order => ({ order, fin: calculateOrderFinancials(order) }))
    .filter(item => item.fin.remainingPrice > 0)
    .sort((a, b) => b.fin.remainingPrice - a.fin.remainingPrice)
    .map(({ order, fin }) => {
      const statusCfg = ORDER_STATUS_CONFIG[order.status];
      const pct = fin.totalPrice > 0 ? Math.round((fin.totalPaid / fin.totalPrice) * 100) : 0;
      return [
        escapeCsvCell(order.orderNumber),
        escapeCsvCell(order.clientName),
        escapeCsvCell(order.clientPhone || '—'),
        escapeCsvCell(statusCfg?.label || order.status),
        escapeCsvCell(order.receivedDate || '—'),
        escapeCsvCell(order.deliveryDate || '—'),
        escapeCsvCell(fin.totalPrice),
        escapeCsvCell(fin.totalPaid),
        escapeCsvCell(fin.remainingPrice),
        escapeCsvCell(`${pct}%`)
      ].join(',');
    });

  const csvContent = [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
  downloadCsvFile(csvContent, filename);
}

/**
 * 6. تصدير دفتر المصروفات التشغيلية للمشغل
 */
export function exportExpensesDetailedCSV(
  expenses: Array<{
    title: string;
    category: string;
    amount: number;
    date: string;
    paymentMethod: string;
    referenceNumber?: string;
    recordedBy?: string;
    note?: string;
  }>,
  shopName: string = 'مشغل الخياطة'
) {
  const dateStr = new Date().toISOString().slice(0, 10);
  const filename = `دفتر_المصروفات_التشغيلية_${shopName.replace(/\s+/g, '_')}_${dateStr}.csv`;

  const categoryLabels: Record<string, string> = {
    salaries: 'رواتب وعمالة الخياطين',
    rent_utilities: 'إيجار وكهرباء ومرافق',
    fabrics_supplies: 'مشتريات أقمشة ومستلزمات',
    maintenance: 'صيانة مكائن ومعدات',
    marketing: 'تسويق وتغليف وتوصيل',
    other: 'مصروفات تشغيلية أخرى',
  };

  const methodLabels: Record<string, string> = {
    cash: 'نقداً (كاش)',
    card: 'بطاقة / شبكة مدى',
    transfer: 'تحويل بنكي',
  };

  const headers = [
    'التاريخ',
    'البند / البيان',
    'التصنيف',
    'المبلغ',
    'طريقة الدفع',
    'رقم المرجع / الفاتورة',
    'المسؤول',
    'ملاحظات'
  ];

  const rows = expenses.map(e => [
    escapeCsvCell(e.date),
    escapeCsvCell(e.title),
    escapeCsvCell(categoryLabels[e.category] || e.category),
    escapeCsvCell(e.amount),
    escapeCsvCell(methodLabels[e.paymentMethod] || e.paymentMethod),
    escapeCsvCell(e.referenceNumber || '—'),
    escapeCsvCell(e.recordedBy || 'الإدارة'),
    escapeCsvCell(e.note || '')
  ].join(','));

  const csvContent = [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
  downloadCsvFile(csvContent, filename);
}

