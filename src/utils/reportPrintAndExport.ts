import { Client, InventoryFabric, Order, TailorShop, WorkshopType } from '../types';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { calculateOrderFinancials } from './orderFinancials';
import { getCurrencySymbol } from './currency';
import { isYalakOrder } from '../data/yalakModels';
import { isShirtOrder } from '../data/shirtOptions';
import { isPantsOrder } from '../data/pantsOptions';
import { isSuitOrder } from '../data/suitOptions';
import {
  computeExpensesSummary,
  EXPENSE_CATEGORY_LABELS,
  EXPENSE_PAYMENT_METHOD_LABELS,
  WorkshopExpense,
} from './workshopExpensesStorage';

export interface ReportSectionsSelection {
  summaryAndMethods: boolean;
  productBreakdown?: boolean;
  ordersList: boolean;
  paymentsLedger: boolean;
  receivablesList: boolean;
  expensesLedger: boolean;
  inventorySummary: boolean;
}

export interface ReportExportPayload {
  shop?: TailorShop | null;
  workshopType: WorkshopType;
  reportTitle: string;
  periodLabel: string;
  customNote?: string;
  preparedBy?: string;
  orders: Order[];
  clients?: Client[];
  fabrics?: InventoryFabric[];
  expenses?: WorkshopExpense[];
  sections?: Partial<ReportSectionsSelection>;
}

export interface FlattenedPaymentEntry {
  voucherNumber: string;
  orderNumber: string;
  clientName: string;
  clientPhone: string;
  amount: number;
  date: string;
  paymentMethod: string;
  recordedBy: string;
  note: string;
}

export interface GarmentBreakdownEntry {
  key: 'thobe' | 'yalak' | 'suit' | 'shirt' | 'pants' | 'necktie';
  label: string;
  ordersCount: number;
  totalSales: number;
  sharePct: number;
}

function neutralizeSpreadsheetFormula(val: unknown): string {
  const str = String(val ?? '');
  if (!str) return '';
  if (/^-\d+(\.\d+)?$/.test(str)) return str;
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}

function escapeHtml(val: unknown, neutralizeFormula: boolean = false): string {
  const str = neutralizeFormula ? neutralizeSpreadsheetFormula(val) : String(val ?? '');
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeImageUrl(url?: string | null): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^https:\/\/[^\s"'<>]+$/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function triggerFileDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function normalizePaymentMethodLabel(method?: string): string {
  switch (method) {
    case 'cash':
      return 'نقداً (كاش)';
    case 'card':
      return 'بطاقة / مدى';
    case 'transfer':
      return 'تحويل بنكي';
    case 'tamara':
      return 'تمارا / أقساط';
    case 'tabby':
      return 'تابي / أقساط';
    default:
      return 'نقداً (كاش)';
  }
}

export function extractFlattenedPayments(orders: Order[]): FlattenedPaymentEntry[] {
  const entries: FlattenedPaymentEntry[] = [];

  for (const order of orders) {
    if (Array.isArray(order.payments) && order.payments.length > 0) {
      order.payments.forEach((p, idx) => {
        entries.push({
          voucherNumber: p.voucherNumber || `REC-${order.orderNumber}-${String(idx + 1).padStart(2, '0')}`,
          orderNumber: order.orderNumber,
          clientName: order.clientName,
          clientPhone: order.clientPhone || '—',
          amount: Number(p.amount) || 0,
          date: (p.date || order.receivedDate || '').slice(0, 10) || '—',
          paymentMethod: p.paymentMethod || order.paymentMethod || 'cash',
          recordedBy: p.receiverName || p.recordedBy || 'استقبال المشغل',
          note: p.note || (p.isInitialDeposit || idx === 0 ? 'عربون مقدم' : 'دفعة سداد'),
        });
      });
    } else {
      const initialPaid = Number(order.deposit || order.paidAmount || 0);
      if (initialPaid > 0) {
        entries.push({
          voucherNumber: `REC-${order.orderNumber}-01`,
          orderNumber: order.orderNumber,
          clientName: order.clientName,
          clientPhone: order.clientPhone || '—',
          amount: initialPaid,
          date: (order.receivedDate || '').slice(0, 10) || '—',
          paymentMethod: order.paymentMethod || 'cash',
          recordedBy: 'استقبال المشغل',
          note: 'عربون مقدم',
        });
      }
    }
  }

  entries.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return entries;
}

function isNecktieOrderLite(order: Order): boolean {
  return (
    Boolean(order.necktieDetails) ||
    (typeof order.garmentType === 'string' && order.garmentType.includes('ربطة'))
  );
}

function resolveOrderGarmentCategory(order: Order): GarmentBreakdownEntry['key'] {
  if (isYalakOrder(order)) return 'yalak';
  if (isSuitOrder(order)) return 'suit';
  if (isShirtOrder(order)) return 'shirt';
  if (isPantsOrder(order)) return 'pants';
  if (isNecktieOrderLite(order)) return 'necktie';
  return 'thobe';
}

function resolveOrderTypeLabel(order: Order): string {
  if (isYalakOrder(order)) return `يلك (${order.yalakDetails?.modelName || 'سديري'})`;
  if (isShirtOrder(order)) return `قميص (${order.shirtDetails?.collarName || 'رجالي'})`;
  if (isSuitOrder(order)) return `بدلة رجالية (${order.suitDetails?.hasVest ? '3 قطع' : 'قطعتان'})`;
  if (isPantsOrder(order)) return `بنطال (${order.pantsDetails?.cutName || 'رجالي'})`;
  if (isNecktieOrderLite(order)) return 'ربطة عنق';
  return order.garmentType || 'ثوب';
}

function getStatusBadgeClass(status: Order['status']): string {
  switch (status) {
    case 'delivered':
    case 'ready':
      return 'badge-emerald';
    case 'cancelled':
      return 'badge-rose';
    case 'sewing':
    case 'cutting':
      return 'badge-amber';
    default:
      return 'badge-petrol';
  }
}

export function computeFinancialSnapshot(orders: Order[], expenses: WorkshopExpense[] = []) {
  let totalSales = 0;
  let totalCollected = 0;
  let totalReceivables = 0;
  let activeOrdersCount = 0;
  let cancelledOrdersCount = 0;

  const methodTotals: Record<'cash' | 'card' | 'transfer' | 'installments', { amount: number; count: number }> = {
    cash: { amount: 0, count: 0 },
    card: { amount: 0, count: 0 },
    transfer: { amount: 0, count: 0 },
    installments: { amount: 0, count: 0 },
  };

  const garmentAccumulator: Record<
    GarmentBreakdownEntry['key'],
    { label: string; ordersCount: number; totalSales: number }
  > = {
    thobe: { label: 'الأثواب الرجالية', ordersCount: 0, totalSales: 0 },
    yalak: { label: 'اليلك / السديري', ordersCount: 0, totalSales: 0 },
    suit: { label: 'البدل الرسمية', ordersCount: 0, totalSales: 0 },
    shirt: { label: 'القمصان', ordersCount: 0, totalSales: 0 },
    pants: { label: 'البناطيل', ordersCount: 0, totalSales: 0 },
    necktie: { label: 'ربطات العنق', ordersCount: 0, totalSales: 0 },
  };

  const receivables: Array<{ order: Order; totalPrice: number; totalPaid: number; remainingPrice: number }> = [];

  for (const order of orders) {
    if (order.status === 'cancelled') {
      cancelledOrdersCount += 1;
      continue;
    }
    activeOrdersCount += 1;
    const fin = calculateOrderFinancials(order);
    totalSales += fin.totalPrice;
    totalCollected += fin.totalPaid;
    totalReceivables += fin.remainingPrice;

    const catKey = resolveOrderGarmentCategory(order);
    garmentAccumulator[catKey].ordersCount += 1;
    garmentAccumulator[catKey].totalSales += fin.totalPrice;

    if (fin.remainingPrice > 0) {
      receivables.push({
        order,
        totalPrice: fin.totalPrice,
        totalPaid: fin.totalPaid,
        remainingPrice: fin.remainingPrice,
      });
    }
  }

  receivables.sort((a, b) => b.remainingPrice - a.remainingPrice);

  const garmentBreakdown: GarmentBreakdownEntry[] = (
    Object.keys(garmentAccumulator) as GarmentBreakdownEntry['key'][]
  )
    .map((key) => {
      const item = garmentAccumulator[key];
      return {
        key,
        label: item.label,
        ordersCount: item.ordersCount,
        totalSales: Math.round(item.totalSales * 100) / 100,
        sharePct: activeOrdersCount > 0 ? Math.round((item.ordersCount / activeOrdersCount) * 100) : 0,
      };
    })
    .filter((entry) => entry.ordersCount > 0)
    .sort((a, b) => b.ordersCount - a.ordersCount);

  const payments = extractFlattenedPayments(orders.filter((o) => o.status !== 'cancelled'));
  for (const p of payments) {
    const key =
      p.paymentMethod === 'card'
        ? 'card'
        : p.paymentMethod === 'transfer'
        ? 'transfer'
        : p.paymentMethod === 'tamara' || p.paymentMethod === 'tabby'
        ? 'installments'
        : 'cash';
    methodTotals[key].amount += p.amount;
    methodTotals[key].count += 1;
  }

  const expensesSummary = computeExpensesSummary(expenses);
  const netCashFlow = Math.round((totalCollected - expensesSummary.totalExpenses) * 100) / 100;
  const collectionRate = totalSales > 0 ? Math.round((totalCollected / totalSales) * 100) : 100;
  const averageOrderValue = activeOrdersCount > 0 ? Math.round((totalSales / activeOrdersCount) * 100) / 100 : 0;

  return {
    totalSales: Math.round(totalSales * 100) / 100,
    totalCollected: Math.round(totalCollected * 100) / 100,
    totalReceivables: Math.round(totalReceivables * 100) / 100,
    collectionRate,
    averageOrderValue,
    activeOrdersCount,
    cancelledOrdersCount,
    totalExpenses: expensesSummary.totalExpenses,
    expensesCount: expensesSummary.count,
    expensesByCategory: expensesSummary.byCategory,
    netCashFlow,
    methodTotals,
    garmentBreakdown,
    payments,
    receivables,
  };
}

interface ResolvedReportContext {
  sections: Required<ReportSectionsSelection>;
  currency: string;
  snap: ReturnType<typeof computeFinancialSnapshot>;
  issuedDate: string;
  issuedTime: string;
  refCode: string;
  shopName: string;
  workshopLabel: string;
  safeLogoUrl: string | null;
  totalPaymentsAmount: number;
  ordersTotalPriceSum: number;
  ordersTotalPaidSum: number;
  ordersTotalRemainingSum: number;
  paymentsTotalSum: number;
  receivablesTotalPriceSum: number;
  receivablesTotalPaidSum: number;
  receivablesRemainingSum: number;
  expensesTotalSum: number;
  lowStockCount: number;
  outOfStockCount: number;
}

function buildReportContext(payload: ReportExportPayload): ResolvedReportContext {
  const { shop, orders, fabrics = [], expenses = [] } = payload;
  const sections: Required<ReportSectionsSelection> = {
    summaryAndMethods: true,
    productBreakdown: true,
    ordersList: true,
    paymentsLedger: true,
    receivablesList: true,
    expensesLedger: expenses.length > 0,
    inventorySummary: false,
    ...payload.sections,
  };

  const currency = getCurrencySymbol();
  const snap = computeFinancialSnapshot(orders, expenses);
  const now = new Date();
  const issuedDate = now.toISOString().slice(0, 10);
  const issuedTime = now.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
  const refCode = `GHZ-${issuedDate.replace(/-/g, '')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
  const shopName = shop?.name || 'مشغل الخياطة';
  const workshopLabel = 'دار خياطة وتفصيل رجالي فاخر';
  const shopWithOptionalLogo = shop as (TailorShop & { logo?: string; logoUrl?: string }) | null | undefined;
  const safeLogoUrl = sanitizeImageUrl(shopWithOptionalLogo?.logoUrl || shopWithOptionalLogo?.logo);

  const totalPaymentsAmount =
    snap.methodTotals.cash.amount +
    snap.methodTotals.card.amount +
    snap.methodTotals.transfer.amount +
    snap.methodTotals.installments.amount;

  let ordersTotalPriceSum = 0;
  let ordersTotalPaidSum = 0;
  let ordersTotalRemainingSum = 0;
  for (const o of orders) {
    if (o.status === 'cancelled') continue;
    const fin = calculateOrderFinancials(o);
    ordersTotalPriceSum += fin.totalPrice;
    ordersTotalPaidSum += fin.totalPaid;
    ordersTotalRemainingSum += fin.remainingPrice;
  }

  const paymentsTotalSum = snap.payments.reduce((sum, p) => sum + p.amount, 0);
  const receivablesTotalPriceSum = snap.receivables.reduce((sum, r) => sum + r.totalPrice, 0);
  const receivablesTotalPaidSum = snap.receivables.reduce((sum, r) => sum + r.totalPaid, 0);
  const receivablesRemainingSum = snap.receivables.reduce((sum, r) => sum + r.remainingPrice, 0);
  const expensesTotalSum = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const outOfStockCount = fabrics.filter((f) => f.quantity <= 0).length;
  const lowStockCount = fabrics.filter((f) => f.quantity > 0 && f.quantity <= f.minAlertThreshold).length;

  return {
    sections,
    currency,
    snap,
    issuedDate,
    issuedTime,
    refCode,
    shopName,
    workshopLabel,
    safeLogoUrl,
    totalPaymentsAmount,
    ordersTotalPriceSum: Math.round(ordersTotalPriceSum * 100) / 100,
    ordersTotalPaidSum: Math.round(ordersTotalPaidSum * 100) / 100,
    ordersTotalRemainingSum: Math.round(ordersTotalRemainingSum * 100) / 100,
    paymentsTotalSum: Math.round(paymentsTotalSum * 100) / 100,
    receivablesTotalPriceSum: Math.round(receivablesTotalPriceSum * 100) / 100,
    receivablesTotalPaidSum: Math.round(receivablesTotalPaidSum * 100) / 100,
    receivablesRemainingSum: Math.round(receivablesRemainingSum * 100) / 100,
    expensesTotalSum: Math.round(expensesTotalSum * 100) / 100,
    lowStockCount,
    outOfStockCount,
  };
}

/**
 * Pure HTML-table executive workbook builder specifically tuned for Microsoft Excel & Google Sheets (RTL).
 * Avoids CSS Grid/Flexbox which Excel flattens poorly, uses explicit mso-number-format,
 * Ghurza Royal Petroleum headers + champagne gold section banners + grand-total footer rows,
 * and neutralizes spreadsheet formulas on every text cell.
 */
function buildExcelNativeReportHtml(payload: ReportExportPayload, ctx: ResolvedReportContext): string {
  const esc = (v: unknown) => escapeHtml(v, true);
  const { shop, reportTitle, periodLabel, customNote, preparedBy, orders, fabrics = [], expenses = [] } = payload;
  const { sections, currency, snap, issuedDate, issuedTime, refCode, shopName, totalPaymentsAmount } = ctx;
  const fmtNum = (n: number) => Number(n || 0).toFixed(2);
  const pct = (part: number) => (totalPaymentsAmount > 0 ? Math.round((part / totalPaymentsAmount) * 100) : 0);

  const ordersRows = orders
    .map((o, i) => {
      const fin = calculateOrderFinancials(o);
      const statusLabel = ORDER_STATUS_CONFIG[o.status]?.label || o.status;
      const bg = i % 2 === 1 ? '#FBF6EB' : '#FFFFFF';
      return `<tr style="background:${bg};">
        <td class="txt-bold">#${esc(o.orderNumber)}</td>
        <td>${esc(o.clientName)}</td>
        <td class="txt-code">${esc(o.clientPhone || '—')}</td>
        <td>${esc(resolveOrderTypeLabel(o))}</td>
        <td>${esc(statusLabel)}</td>
        <td class="txt-code">${esc(o.receivedDate || '—')}</td>
        <td class="txt-code">${esc(o.deliveryDate || '—')}</td>
        <td class="num">${fmtNum(fin.totalPrice)}</td>
        <td class="num num-green">${fmtNum(fin.totalPaid)}</td>
        <td class="num ${fin.remainingPrice > 0 ? 'num-amber' : 'num-muted'}">${fmtNum(fin.remainingPrice)}</td>
      </tr>`;
    })
    .join('');

  const paymentsRows = snap.payments
    .map((p, i) => {
      const bg = i % 2 === 1 ? '#FBF6EB' : '#FFFFFF';
      return `<tr style="background:${bg};">
        <td class="txt-code txt-bold">${esc(p.voucherNumber)}</td>
        <td class="txt-code">#${esc(p.orderNumber)}</td>
        <td>${esc(p.clientName)}</td>
        <td class="txt-code">${esc(p.date)}</td>
        <td>${esc(normalizePaymentMethodLabel(p.paymentMethod))}</td>
        <td>${esc(p.recordedBy)}</td>
        <td>${esc(p.note)}</td>
        <td class="num num-green txt-bold">${fmtNum(p.amount)}</td>
      </tr>`;
    })
    .join('');

  const receivablesRows = snap.receivables
    .map(({ order, totalPrice, totalPaid, remainingPrice }, i) => {
      const bg = i % 2 === 1 ? '#FBF6EB' : '#FFFFFF';
      return `<tr style="background:${bg};">
        <td class="txt-code txt-bold">#${esc(order.orderNumber)}</td>
        <td>${esc(order.clientName)}</td>
        <td class="txt-code">${esc(order.clientPhone || '—')}</td>
        <td>${esc(ORDER_STATUS_CONFIG[order.status]?.label || order.status)}</td>
        <td class="txt-code">${esc(order.deliveryDate || '—')}</td>
        <td class="num">${fmtNum(totalPrice)}</td>
        <td class="num num-green">${fmtNum(totalPaid)}</td>
        <td class="num num-amber txt-bold">${fmtNum(remainingPrice)}</td>
      </tr>`;
    })
    .join('');

  const expensesRows = expenses
    .map((e, i) => {
      const bg = i % 2 === 1 ? '#FBF6EB' : '#FFFFFF';
      return `<tr style="background:${bg};">
        <td class="txt-code">${esc(e.date)}</td>
        <td class="txt-bold">${esc(e.title)}</td>
        <td>${esc(EXPENSE_CATEGORY_LABELS[e.category] || e.category)}</td>
        <td>${esc(EXPENSE_PAYMENT_METHOD_LABELS[e.paymentMethod] || e.paymentMethod)}</td>
        <td class="txt-code">${esc(e.referenceNumber || '—')}</td>
        <td>${esc(e.note || '—')}</td>
        <td class="num num-rose txt-bold">${fmtNum(Number(e.amount) || 0)}</td>
      </tr>`;
    })
    .join('');

  const fabricsRows = fabrics
    .map((f, i) => {
      const status = f.quantity <= 0 ? 'نفد' : f.quantity <= f.minAlertThreshold ? 'منخفض' : 'متوفر';
      const cls = f.quantity <= 0 ? 'num-rose' : f.quantity <= f.minAlertThreshold ? 'num-amber' : 'num-green';
      const bg = i % 2 === 1 ? '#FBF6EB' : '#FFFFFF';
      return `<tr style="background:${bg};">
        <td class="txt-bold">${esc(f.name)}</td>
        <td>${esc(f.category || 'أقمشة')}</td>
        <td>${esc(f.color || '—')}</td>
        <td class="num txt-bold">${fmtNum(f.quantity)}</td>
        <td>${esc(f.unit === 'meter' ? 'متر' : f.unit === 'yard' ? 'طاقة' : f.unit)}</td>
        <td class="num">${fmtNum(f.minAlertThreshold)}</td>
        <td class="${cls} txt-bold">${status}</td>
      </tr>`;
    })
    .join('');

  const garmentRows = snap.garmentBreakdown
    .map((g, i) => {
      const bg = i % 2 === 1 ? '#FBF6EB' : '#FFFFFF';
      return `<tr style="background:${bg};">
        <td class="txt-bold">${esc(g.label)}</td>
        <td class="num-int">${g.ordersCount}</td>
        <td class="num-int">${g.sharePct}%</td>
        <td class="num txt-bold">${fmtNum(g.totalSales)}</td>
      </tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:x="urn:schemas-microsoft-com:office:excel"
      xmlns="http://www.w3.org/TR/REC-html40"
      lang="ar" dir="rtl">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <title>${esc(reportTitle)} - ${esc(shopName)}</title>
  <!--[if gte mso 9]>
  <xml>
    <x:ExcelWorkbook>
      <x:ExcelWorksheets>
        <x:ExcelWorksheet>
          <x:Name>تقرير المشغل المالي</x:Name>
          <x:WorksheetOptions>
            <x:DisplayRightToLeft/>
            <x:Print>
              <x:ValidPrinterInfo/>
              <x:PaperSizeIndex>9</x:PaperSizeIndex>
            </x:Print>
          </x:WorksheetOptions>
        </x:ExcelWorksheet>
      </x:ExcelWorksheets>
    </x:ExcelWorkbook>
  </xml>
  <![endif]-->
  <style>
    body { font-family: 'Cairo', 'Tajawal', 'Segoe UI', Tahoma, Arial, sans-serif; direction: rtl; color: #1E2B33; background: #FFFFFF; }
    table { border-collapse: collapse; width: 100%; margin-bottom: 18px; }
    th, td { border: 1px solid #D8C7A6; padding: 7px 10px; font-size: 11pt; vertical-align: middle; text-align: right; }
    .banner-main { background: #141E26; color: #F0A85E; font-size: 16pt; font-weight: 800; padding: 14px 12px; border: 1px solid #141E26; }
    .banner-sub { background: #1E2B33; color: #F5ECD7; font-size: 10.5pt; padding: 8px 12px; border: 1px solid #264B53; }
    .section-head { background: #F5E9D0; color: #141E26; font-size: 12pt; font-weight: 800; border: 1px solid #C8A974; padding: 9px 10px; }
    .tbl-head th { background: #1E2B33; color: #F5ECD7; font-weight: 700; border: 1px solid #2D434D; white-space: nowrap; }
    .total-row td { background: #EFE1C2; color: #141E26; font-weight: 800; border-top: 2px solid #C88A3B; border-bottom: 2px solid #1E2B33; }
    .note-cell { background: #FFF8E6; color: #6E4711; font-weight: 600; border: 1px solid #E2BD78; }
    .txt-bold { font-weight: 700; }
    .txt-code { mso-number-format:"\\@"; font-family: Consolas, 'Courier New', monospace; }
    .num { mso-number-format:"\\#\\,\\#\\#0\\.00"; text-align: left; font-family: Consolas, 'Courier New', monospace; }
    .num-int { mso-number-format:"\\#\\,\\#\\#0"; text-align: left; font-family: Consolas, 'Courier New', monospace; }
    .num-green { color: #166534; }
    .num-amber { color: #9A5512; }
    .num-rose { color: #9F1239; }
    .num-muted { color: #64748B; }
    .spacer td { border: none; height: 12px; background: #FFFFFF; }
  </style>
</head>
<body>
  <table>
    <tr>
      <td colspan="10" class="banner-main">${esc(shopName)} — ${esc(reportTitle)}</td>
    </tr>
    <tr>
      <td colspan="5" class="banner-sub">الفترة: ${esc(periodLabel)}${shop?.city ? ` · ${esc(shop.city)}` : ''}${shop?.phone ? ` · هاتف: ${esc(shop.phone)}` : ''}</td>
      <td colspan="5" class="banner-sub">المرجع: ${esc(refCode)} · تاريخ الإصدار: ${esc(issuedDate)} (${esc(issuedTime)}) · العملة: ${esc(currency)}</td>
    </tr>
    ${
      shop?.commercialReg || shop?.taxNumber
        ? `<tr><td colspan="10" class="banner-sub">${shop?.commercialReg ? `السجل التجاري: ${esc(shop.commercialReg)}` : ''}${shop?.commercialReg && shop?.taxNumber ? ' · ' : ''}${shop?.taxNumber ? `الرقم الضريبي: ${esc(shop.taxNumber)}` : ''}</td></tr>`
        : ''
    }
    ${
      customNote?.trim()
        ? `<tr><td colspan="10" class="note-cell">ملاحظة التقرير: ${esc(customNote.trim())}</td></tr>`
        : ''
    }
  </table>

  ${
    sections.summaryAndMethods
      ? `<table>
    <tr><td colspan="4" class="section-head">1. الملخص المالي التنفيذي (${esc(currency)})</td></tr>
    <tr class="tbl-head">
      <th>المؤشر المالي</th>
      <th>القيمة (${esc(currency)})</th>
      <th>النسبة / العدد</th>
      <th>ملاحظات تفصيلية</th>
    </tr>
    <tr>
      <td class="txt-bold">إجمالي المبيعات المعتمدة</td>
      <td class="num txt-bold">${fmtNum(snap.totalSales)}</td>
      <td class="num-int">${snap.activeOrdersCount} طلب</td>
      <td>متوسط قيمة الطلب: ${fmtNum(snap.averageOrderValue)} ${esc(currency)}${snap.cancelledOrdersCount > 0 ? ` · (${snap.cancelledOrdersCount} طلب ملغي مستبعد)` : ''}</td>
    </tr>
    <tr style="background:#FBF6EB;">
      <td class="txt-bold">إجمالي المبالغ المقبوضة (المحصّل)</td>
      <td class="num num-green txt-bold">${fmtNum(snap.totalCollected)}</td>
      <td class="num-int">${snap.collectionRate}%</td>
      <td>عدد سندات وحركات القبض: ${snap.payments.length} سند</td>
    </tr>
    <tr>
      <td class="txt-bold">إجمالي الذمم المتبقية على العملاء</td>
      <td class="num num-amber txt-bold">${fmtNum(snap.totalReceivables)}</td>
      <td class="num-int">${snap.receivables.length} طلب</td>
      <td>${snap.receivables.length > 0 ? 'طلبات مستحقة السداد ومتابعة التحصيل' : 'جميع المبيعات محصّلة بالكامل'}</td>
    </tr>
    <tr style="background:#FBF6EB;">
      <td class="txt-bold">إجمالي المصروفات التشغيلية</td>
      <td class="num num-rose txt-bold">${fmtNum(snap.totalExpenses)}</td>
      <td class="num-int">${snap.expensesCount} بند</td>
      <td>مصروفات الفترة المختارة</td>
    </tr>
    <tr class="total-row">
      <td>صافي التدفق النقدي (المحصّل − المصروفات)</td>
      <td class="num ${snap.netCashFlow >= 0 ? 'num-green' : 'num-rose'}">${fmtNum(snap.netCashFlow)}</td>
      <td>—</td>
      <td>صافي السيولة التشغيلية الفعلية خلال الفترة</td>
    </tr>
  </table>

  <table>
    <tr><td colspan="4" class="section-head">2. توزيع المقبوضات حسب طرق الدفع</td></tr>
    <tr class="tbl-head">
      <th>طريقة الدفع</th>
      <th>عدد العمليات</th>
      <th>النسبة من المقبوضات</th>
      <th>المبلغ المحصّل (${esc(currency)})</th>
    </tr>
    <tr>
      <td class="txt-bold">نقداً (كاش)</td>
      <td class="num-int">${snap.methodTotals.cash.count}</td>
      <td class="num-int">${pct(snap.methodTotals.cash.amount)}%</td>
      <td class="num">${fmtNum(snap.methodTotals.cash.amount)}</td>
    </tr>
    <tr style="background:#FBF6EB;">
      <td class="txt-bold">بطاقة / مدى (الشبكة)</td>
      <td class="num-int">${snap.methodTotals.card.count}</td>
      <td class="num-int">${pct(snap.methodTotals.card.amount)}%</td>
      <td class="num">${fmtNum(snap.methodTotals.card.amount)}</td>
    </tr>
    <tr>
      <td class="txt-bold">تحويل بنكي</td>
      <td class="num-int">${snap.methodTotals.transfer.count}</td>
      <td class="num-int">${pct(snap.methodTotals.transfer.amount)}%</td>
      <td class="num">${fmtNum(snap.methodTotals.transfer.amount)}</td>
    </tr>
    <tr style="background:#FBF6EB;">
      <td class="txt-bold">أقساط (تمارا / تابي)</td>
      <td class="num-int">${snap.methodTotals.installments.count}</td>
      <td class="num-int">${pct(snap.methodTotals.installments.amount)}%</td>
      <td class="num">${fmtNum(snap.methodTotals.installments.amount)}</td>
    </tr>
    <tr class="total-row">
      <td>الإجمالي الكلي للمقبوضات</td>
      <td class="num-int">${snap.payments.length}</td>
      <td class="num-int">100%</td>
      <td class="num num-green">${fmtNum(totalPaymentsAmount)}</td>
    </tr>
  </table>`
      : ''
  }

  ${
    sections.productBreakdown && snap.garmentBreakdown.length > 0
      ? `<table>
    <tr><td colspan="4" class="section-head">توزيع الطلبات والمبيعات حسب نوع التفصيل</td></tr>
    <tr class="tbl-head">
      <th>نوع التفصيل</th>
      <th>عدد الطلبات</th>
      <th>الحصة من الطلبات</th>
      <th>إجمالي المبيعات (${esc(currency)})</th>
    </tr>
    ${garmentRows}
    <tr class="total-row">
      <td>الإجمالي</td>
      <td class="num-int">${snap.activeOrdersCount}</td>
      <td class="num-int">100%</td>
      <td class="num">${fmtNum(snap.totalSales)}</td>
    </tr>
  </table>`
      : ''
  }

  ${
    sections.ordersList
      ? `<table>
    <tr><td colspan="10" class="section-head">كشف الطلبات والمبيعات (${orders.length} طلب)</td></tr>
    <tr class="tbl-head">
      <th>رقم الطلب</th>
      <th>اسم العميل</th>
      <th>رقم الجوال</th>
      <th>نوع التفصيل</th>
      <th>الحالة</th>
      <th>تاريخ الاستلام</th>
      <th>موعد التسليم</th>
      <th>الإجمالي (${esc(currency)})</th>
      <th>المدفوع (${esc(currency)})</th>
      <th>المتبقي (${esc(currency)})</th>
    </tr>
    ${ordersRows || `<tr><td colspan="10" style="text-align:center;">لا توجد طلبات مسجلة في هذه الفترة</td></tr>`}
    ${
      orders.length > 0
        ? `<tr class="total-row">
      <td colspan="7">الإجمالي المعتمد (${snap.activeOrdersCount} طلب نشط)</td>
      <td class="num">${fmtNum(ctx.ordersTotalPriceSum)}</td>
      <td class="num num-green">${fmtNum(ctx.ordersTotalPaidSum)}</td>
      <td class="num num-amber">${fmtNum(ctx.ordersTotalRemainingSum)}</td>
    </tr>`
        : ''
    }
  </table>`
      : ''
  }

  ${
    sections.paymentsLedger
      ? `<table>
    <tr><td colspan="8" class="section-head">سجل المقبوضات وسندات القبض (${snap.payments.length} سند)</td></tr>
    <tr class="tbl-head">
      <th>رقم السند</th>
      <th>رقم الطلب</th>
      <th>العميل</th>
      <th>التاريخ</th>
      <th>طريقة الدفع</th>
      <th>المستلم</th>
      <th>البيان</th>
      <th>المبلغ (${esc(currency)})</th>
    </tr>
    ${paymentsRows || `<tr><td colspan="8" style="text-align:center;">لا توجد حركات قبض مسجلة في هذه الفترة</td></tr>`}
    ${
      snap.payments.length > 0
        ? `<tr class="total-row">
      <td colspan="7">إجمالي المقبوضات (${snap.payments.length} حركة سداد)</td>
      <td class="num num-green">${fmtNum(ctx.paymentsTotalSum)}</td>
    </tr>`
        : ''
    }
  </table>`
      : ''
  }

  ${
    sections.receivablesList
      ? `<table>
    <tr><td colspan="8" class="section-head">كشف الذمم والمبالغ المتبقية على العملاء (${snap.receivables.length} ذمة)</td></tr>
    <tr class="tbl-head">
      <th>رقم الطلب</th>
      <th>العميل</th>
      <th>الجوال</th>
      <th>الحالة</th>
      <th>موعد التسليم</th>
      <th>الإجمالي (${esc(currency)})</th>
      <th>المدفوع (${esc(currency)})</th>
      <th>المتبقي المستحق (${esc(currency)})</th>
    </tr>
    ${receivablesRows || `<tr><td colspan="8" style="text-align:center;">لا توجد مبالغ متبقية مستحقة لدى العملاء</td></tr>`}
    ${
      snap.receivables.length > 0
        ? `<tr class="total-row">
      <td colspan="5">إجمالي الذمم المفتوحة (${snap.receivables.length} طلب)</td>
      <td class="num">${fmtNum(ctx.receivablesTotalPriceSum)}</td>
      <td class="num num-green">${fmtNum(ctx.receivablesTotalPaidSum)}</td>
      <td class="num num-amber">${fmtNum(ctx.receivablesRemainingSum)}</td>
    </tr>`
        : ''
    }
  </table>`
      : ''
  }

  ${
    sections.expensesLedger
      ? `<table>
    <tr><td colspan="7" class="section-head">دفتر المصروفات التشغيلية (${expenses.length} بند)</td></tr>
    <tr class="tbl-head">
      <th>التاريخ</th>
      <th>البند</th>
      <th>التصنيف</th>
      <th>طريقة الدفع</th>
      <th>المرجع</th>
      <th>ملاحظات</th>
      <th>المبلغ (${esc(currency)})</th>
    </tr>
    ${expensesRows || `<tr><td colspan="7" style="text-align:center;">لا توجد مصروفات تشغيلية مسجلة في هذه الفترة</td></tr>`}
    ${
      expenses.length > 0
        ? `<tr class="total-row">
      <td colspan="6">إجمالي المصروفات التشغيلية (${expenses.length} بند)</td>
      <td class="num num-rose">${fmtNum(ctx.expensesTotalSum)}</td>
    </tr>`
        : ''
    }
  </table>`
      : ''
  }

  ${
    sections.inventorySummary
      ? `<table>
    <tr><td colspan="7" class="section-head">حالة مخزون الأقمشة والمواد (${fabrics.length} صنف)</td></tr>
    <tr class="tbl-head">
      <th>الصنف</th>
      <th>التصنيف</th>
      <th>اللون</th>
      <th>الرصيد المتاح</th>
      <th>الوحدة</th>
      <th>حد التنبيه</th>
      <th>الحالة</th>
    </tr>
    ${fabricsRows || `<tr><td colspan="7" style="text-align:center;">لا توجد أصناف مخزون مسجلة</td></tr>`}
    ${
      fabrics.length > 0
        ? `<tr class="total-row">
      <td colspan="7">ملخص المخزون: ${fabrics.length} صنف إجمالي · ${ctx.lowStockCount} منخفض · ${ctx.outOfStockCount} نفد</td>
    </tr>`
        : ''
    }
  </table>`
      : ''
  }

  <table>
    <tr>
      <td colspan="3" class="banner-sub">أعدّ التقرير: ${esc(preparedBy || 'محاسب / إدارة المشغل')}</td>
      <td colspan="3" class="banner-sub">مراجعة المدير المالي: ________________</td>
      <td colspan="4" class="banner-sub">اعتماد وختم المشغل: ${esc(shopName)}</td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Builds the bespoke luxury Ghurza Royal Atelier HTML/A4 document for print, PDF, preview, or standalone HTML export.
 */
function buildRoyalEditorialReportHtml(
  payload: ReportExportPayload,
  ctx: ResolvedReportContext,
  options: { standaloneInteractive?: boolean } = {}
): string {
  const esc = (v: unknown) => escapeHtml(v, false);
  const { shop, reportTitle, periodLabel, customNote, preparedBy, orders, fabrics = [], expenses = [] } = payload;
  const { sections, currency, snap, issuedDate, issuedTime, refCode, shopName, workshopLabel, safeLogoUrl, totalPaymentsAmount } = ctx;

  const fmt = (n: number) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const pct = (part: number) => (totalPaymentsAmount > 0 ? Math.round((part / totalPaymentsAmount) * 100) : 0);
  const paidPct = Math.min(100, Math.max(0, snap.collectionRate));
  const remainPct = Math.max(0, 100 - paidPct);

  const ordersRowsHtml = orders
    .map((o) => {
      const fin = calculateOrderFinancials(o);
      const statusLabel = ORDER_STATUS_CONFIG[o.status]?.label || o.status;
      const statusCls = getStatusBadgeClass(o.status);
      return `
        <tr>
          <td class="mono bold">#${esc(o.orderNumber)}</td>
          <td class="bold">${esc(o.clientName)}</td>
          <td class="mono" dir="ltr">${esc(o.clientPhone || '—')}</td>
          <td>${esc(resolveOrderTypeLabel(o))}</td>
          <td><span class="badge ${statusCls}">${esc(statusLabel)}</span></td>
          <td class="mono">${esc(o.receivedDate || '—')}</td>
          <td class="mono">${esc(o.deliveryDate || '—')}</td>
          <td class="num bold">${fmt(fin.totalPrice)}</td>
          <td class="num green">${fmt(fin.totalPaid)}</td>
          <td class="num ${fin.remainingPrice > 0 ? 'amber bold' : 'muted'}">${fmt(fin.remainingPrice)}</td>
        </tr>`;
    })
    .join('');

  const paymentsRowsHtml = snap.payments
    .map(
      (p) => `
        <tr>
          <td class="mono bold">${esc(p.voucherNumber)}</td>
          <td class="mono">#${esc(p.orderNumber)}</td>
          <td class="bold">${esc(p.clientName)}</td>
          <td class="mono">${esc(p.date)}</td>
          <td><span class="badge badge-petrol">${esc(normalizePaymentMethodLabel(p.paymentMethod))}</span></td>
          <td>${esc(p.recordedBy)}</td>
          <td class="muted">${esc(p.note)}</td>
          <td class="num green bold">+${fmt(p.amount)}</td>
        </tr>`
    )
    .join('');

  const receivablesRowsHtml = snap.receivables
    .map(
      ({ order, totalPrice, totalPaid, remainingPrice }) => `
        <tr>
          <td class="mono bold">#${esc(order.orderNumber)}</td>
          <td class="bold">${esc(order.clientName)}</td>
          <td class="mono" dir="ltr">${esc(order.clientPhone || '—')}</td>
          <td><span class="badge ${getStatusBadgeClass(order.status)}">${esc(ORDER_STATUS_CONFIG[order.status]?.label || order.status)}</span></td>
          <td class="mono">${esc(order.deliveryDate || '—')}</td>
          <td class="num">${fmt(totalPrice)}</td>
          <td class="num green">${fmt(totalPaid)}</td>
          <td class="num amber bold">${fmt(remainingPrice)}</td>
        </tr>`
    )
    .join('');

  const expensesRowsHtml = expenses
    .map(
      (e) => `
        <tr>
          <td class="mono">${esc(e.date)}</td>
          <td class="bold">${esc(e.title)}</td>
          <td><span class="badge badge-cream">${esc(EXPENSE_CATEGORY_LABELS[e.category] || e.category)}</span></td>
          <td>${esc(EXPENSE_PAYMENT_METHOD_LABELS[e.paymentMethod] || e.paymentMethod)}</td>
          <td class="mono">${esc(e.referenceNumber || '—')}</td>
          <td class="muted">${esc(e.note || '—')}</td>
          <td class="num rose bold">${fmt(e.amount)}</td>
        </tr>`
    )
    .join('');

  const fabricsRowsHtml = fabrics
    .map((f) => {
      const status = f.quantity <= 0 ? 'نفد' : f.quantity <= f.minAlertThreshold ? 'منخفض' : 'متوفر';
      const badgeCls = f.quantity <= 0 ? 'badge-rose' : f.quantity <= f.minAlertThreshold ? 'badge-amber' : 'badge-emerald';
      return `
        <tr>
          <td class="bold">${esc(f.name)}</td>
          <td>${esc(f.category || 'أقمشة')}</td>
          <td>${esc(f.color || '—')}</td>
          <td class="num bold">${fmt(f.quantity)}</td>
          <td>${esc(f.unit === 'meter' ? 'متر' : f.unit === 'yard' ? 'طاقة' : f.unit)}</td>
          <td class="num muted">${fmt(f.minAlertThreshold)}</td>
          <td><span class="badge ${badgeCls}">${status}</span></td>
        </tr>`;
    })
    .join('');

  const garmentBreakdownHtml = snap.garmentBreakdown
    .map(
      (g) => `
        <div class="garment-row">
          <div class="garment-row-top">
            <span class="garment-name">${esc(g.label)}</span>
            <span class="garment-metrics">
              <strong>${g.ordersCount} طلب</strong>
              <span class="sep">·</span>
              <span>${g.sharePct}%</span>
              <span class="sep">·</span>
              <span class="mono bold">${fmt(g.totalSales)} ${esc(currency)}</span>
            </span>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width:${Math.max(4, g.sharePct)}%"></div>
          </div>
        </div>`
    )
    .join('');

  const logoVisualHtml = safeLogoUrl
    ? `<img src="${esc(safeLogoUrl)}" alt="${esc(shopName)}" class="logo-img" />`
    : `<svg viewBox="0 0 48 48" width="34" height="34" fill="none" aria-hidden="true">
         <rect x="3" y="3" width="42" height="42" rx="10" stroke="#F0A85E" stroke-width="1.6" stroke-dasharray="3 2.5" opacity="0.75"/>
         <path d="M24 10L34 24L24 38L14 24L24 10Z" stroke="#F0A85E" stroke-width="1.8" fill="rgba(240,168,94,0.12)"/>
         <circle cx="24" cy="24" r="4" fill="#F0A85E"/>
       </svg>`;

  const methodCards = [
    { label: 'نقداً (كاش)', data: snap.methodTotals.cash, fillClass: 'bar-petrol' },
    { label: 'شبكة / مدى', data: snap.methodTotals.card, fillClass: 'bar-gold' },
    { label: 'تحويل بنكي', data: snap.methodTotals.transfer, fillClass: 'bar-emerald' },
    { label: 'أقساط (تمارا/تابي)', data: snap.methodTotals.installments, fillClass: 'bar-copper' },
  ];

  const interactiveToolbarHtml = options.standaloneInteractive
    ? `
    <div class="standalone-toolbar no-print">
      <div class="toolbar-brand">
        <span class="toolbar-dot"></span>
        <span>${esc(shopName)} — ${esc(reportTitle)}</span>
      </div>
      <button type="button" class="toolbar-print-btn" onclick="window.print()">
        طباعة / حفظ بصيغة PDF
      </button>
    </div>`
    : '';

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(reportTitle)} - ${esc(shopName)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 11mm 11mm 13mm 11mm;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: ${options.standaloneInteractive ? '#EDE3D0' : '#FFFFFF'};
      color: #1E2B33;
      font-family: 'Cairo', 'Tajawal', 'Segoe UI', Tahoma, Arial, sans-serif;
      font-size: 11.5px;
      line-height: 1.55;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .standalone-toolbar {
      position: sticky;
      top: 0;
      z-index: 50;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 18px;
      background: linear-gradient(90deg, #141E26, #1E2B33, #264B53);
      border-bottom: 2px solid #E08A3C;
      color: #FFFCF5;
      box-shadow: 0 8px 24px rgba(20, 30, 38, 0.25);
    }
    .toolbar-brand {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 800;
      font-size: 13px;
      min-width: 0;
    }
    .toolbar-dot {
      width: 9px;
      height: 9px;
      border-radius: 999px;
      background: #F0A85E;
      flex-shrink: 0;
    }
    .toolbar-print-btn {
      appearance: none;
      border: 1px solid #F0A85E;
      background: linear-gradient(135deg, #E08A3C, #C87129);
      color: #FFFFFF;
      font-family: inherit;
      font-size: 12px;
      font-weight: 800;
      padding: 8px 16px;
      border-radius: 10px;
      cursor: pointer;
      white-space: nowrap;
      box-shadow: 0 4px 12px rgba(224, 138, 60, 0.3);
    }
    .toolbar-print-btn:hover { filter: brightness(1.06); }
    .sheet {
      max-width: 210mm;
      margin: ${options.standaloneInteractive ? '18px auto 28px' : '0 auto'};
      padding: 18px 22px 26px;
      background: #FFFFFF;
      ${options.standaloneInteractive ? 'border-radius: 16px; border: 1px solid #D6C39E; box-shadow: 0 22px 54px -20px rgba(20,30,38,0.28);' : ''}
    }
    /* Royal Header Banner */
    .royal-header {
      position: relative;
      background: linear-gradient(135deg, #141E26 0%, #1E2B33 55%, #264B53 100%);
      color: #FFFCF5;
      border-radius: 14px;
      padding: 16px 18px;
      border: 1.5px solid #C89B54;
      margin-bottom: 16px;
      display: flex;
      justify-content: space-between;
      align-items: stretch;
      gap: 14px;
      overflow: hidden;
    }
    .royal-header::before {
      content: '';
      position: absolute;
      top: 0;
      left: 16px;
      right: 16px;
      height: 2px;
      background: linear-gradient(90deg, transparent, #F0A85E, transparent);
    }
    .brand-col {
      display: flex;
      align-items: center;
      gap: 13px;
      min-width: 0;
      flex: 1;
    }
    .logo-frame {
      width: 54px;
      height: 54px;
      border-radius: 12px;
      background: linear-gradient(145deg, #1B2C35, #111A21);
      border: 1.5px solid #E08A3C;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      flex-shrink: 0;
      box-shadow: 0 6px 14px rgba(0, 0, 0, 0.25);
    }
    .logo-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .brand-eyebrow {
      font-size: 9.5px;
      font-weight: 700;
      color: #F0A85E;
      letter-spacing: 0.4px;
      margin-bottom: 2px;
    }
    .shop-name {
      font-size: 18px;
      font-weight: 900;
      color: #FFFCF5;
      margin: 0;
      line-height: 1.25;
    }
    .shop-meta {
      font-size: 10.5px;
      color: #D7E1E6;
      margin-top: 3px;
    }
    .shop-reg {
      font-size: 10px;
      color: #E7D2A8;
      margin-top: 2px;
    }
    .doc-card {
      background: rgba(255, 252, 245, 0.08);
      border: 1px solid rgba(240, 168, 94, 0.45);
      border-radius: 10px;
      padding: 9px 13px;
      min-width: 205px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      text-align: right;
    }
    .doc-title {
      font-size: 13px;
      font-weight: 900;
      color: #F0A85E;
      margin: 0 0 4px;
    }
    .doc-line {
      font-size: 10px;
      color: #EFF4F7;
      display: flex;
      justify-content: space-between;
      gap: 8px;
      margin-top: 1.5px;
    }
    .doc-line span:first-child { color: #B8C7CF; }
    .note-box {
      background: linear-gradient(90deg, #FFFBF0, #FAF0D7);
      border: 1px solid #DFBE82;
      border-right: 4px solid #C88A3B;
      border-radius: 10px;
      padding: 9px 13px;
      margin-bottom: 14px;
      font-size: 11px;
      color: #5E3F13;
    }
    /* Executive KPI Strip */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 12px;
    }
    .kpi-card {
      position: relative;
      border: 1px solid #E0D0B0;
      border-top: 3px solid #264B53;
      border-radius: 11px;
      padding: 10px 12px;
      background: linear-gradient(180deg, #FFFCF5 0%, #FBF4E5 100%);
      break-inside: avoid;
    }
    .kpi-card.kpi-gold { border-top-color: #E08A3C; }
    .kpi-card.kpi-emerald { border-top-color: #1F7A5E; }
    .kpi-card.kpi-amber { border-top-color: #B96B28; }
    .kpi-label {
      font-size: 10px;
      font-weight: 800;
      color: #6B5C43;
    }
    .kpi-value {
      font-size: 15.5px;
      font-weight: 900;
      color: #141E26;
      margin-top: 4px;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.2px;
    }
    .kpi-sub {
      font-size: 9.5px;
      color: #7A6A50;
      margin-top: 3px;
    }
    /* Collection Progress Bar Box */
    .collection-box {
      background: #FFFCF5;
      border: 1px solid #E0D0B0;
      border-radius: 11px;
      padding: 10px 13px;
      margin-bottom: 12px;
      break-inside: avoid;
    }
    .collection-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;
      font-size: 10.5px;
      font-weight: 800;
      color: #1E2B33;
    }
    .collection-bar {
      width: 100%;
      height: 10px;
      border-radius: 999px;
      background: #EFE3C8;
      overflow: hidden;
      display: flex;
    }
    .collection-fill-paid {
      height: 100%;
      background: linear-gradient(90deg, #E08A3C, #264B53);
    }
    .collection-fill-rem {
      height: 100%;
      background: #C58364;
    }
    .collection-legend {
      display: flex;
      justify-content: space-between;
      margin-top: 5px;
      font-size: 9.5px;
      color: #6B5C43;
    }
    /* Payment Methods Grid */
    .methods-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 9px;
      margin-bottom: 16px;
    }
    .method-card {
      border: 1px solid #E5D7BC;
      border-radius: 10px;
      padding: 8px 10px;
      background: #FFFFFF;
      break-inside: avoid;
    }
    .method-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 4px;
      font-size: 9.5px;
      font-weight: 700;
      color: #6B5C43;
    }
    .method-val {
      font-size: 13px;
      font-weight: 900;
      color: #141E26;
      font-variant-numeric: tabular-nums;
      margin-top: 3px;
    }
    .method-bar {
      width: 100%;
      height: 4px;
      border-radius: 999px;
      background: #F1E6CE;
      overflow: hidden;
      margin-top: 6px;
    }
    .method-bar > div { height: 100%; border-radius: 999px; }
    .bar-petrol { background: #264B53; }
    .bar-gold { background: #E08A3C; }
    .bar-emerald { background: #1F7A5E; }
    .bar-copper { background: #A35C38; }
    /* Garment Breakdown */
    .garment-card {
      background: #FFFCF5;
      border: 1px solid #E0D0B0;
      border-radius: 11px;
      padding: 11px 14px;
      margin-bottom: 14px;
      break-inside: avoid;
    }
    .garment-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 9px 18px;
      margin-top: 8px;
    }
    .garment-row-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 10.5px;
      margin-bottom: 4px;
    }
    .garment-name { font-weight: 800; color: #1E2B33; }
    .garment-metrics { color: #6B5C43; font-size: 10px; }
    .garment-metrics .sep { margin: 0 3px; opacity: 0.55; }
    .bar-track {
      width: 100%;
      height: 6px;
      border-radius: 999px;
      background: #EFE3C8;
      overflow: hidden;
    }
    .bar-fill {
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #E08A3C, #264B53);
    }
    /* Sections & Tables */
    .section { margin-top: 16px; break-inside: auto; }
    .section-title {
      font-size: 12.5px;
      font-weight: 900;
      color: #141E26;
      background: linear-gradient(90deg, #FFFCF5, #F5E9D0);
      border: 1px solid #DFCCAA;
      border-right: 4px solid #E08A3C;
      border-radius: 9px;
      padding: 6.5px 11px;
      margin: 0 0 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      page-break-after: avoid;
    }
    .section-count {
      font-size: 10px;
      font-weight: 700;
      color: #6B5C43;
      background: #FFFFFF;
      border: 1px solid #DFCCAA;
      border-radius: 6px;
      padding: 1.5px 7px;
    }
    .table-wrap { width: 100%; overflow-x: auto; }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 10px;
      margin-bottom: 4px;
      border: 1px solid #D9C8A9;
    }
    thead { display: table-header-group; }
    tfoot { display: table-row-group; }
    th {
      background: #1E2B33;
      color: #F7EFE0;
      font-weight: 700;
      text-align: right;
      padding: 6.5px 7px;
      border: 1px solid #2D434D;
      white-space: nowrap;
      font-size: 10px;
    }
    td {
      padding: 5.5px 7px;
      border: 1px solid #E8DEC8;
      color: #1E2B33;
      vertical-align: middle;
    }
    tr { break-inside: avoid; }
    tbody tr:nth-child(even) { background: #FBF7EE; }
    tfoot td {
      background: #F4E7CC;
      color: #141E26;
      font-weight: 900;
      border-top: 2px solid #C88A3B;
      border-bottom: 1.5px solid #1E2B33;
      padding: 7px 7px;
    }
    .num {
      font-variant-numeric: tabular-nums;
      font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace;
      white-space: nowrap;
      text-align: left;
    }
    .mono {
      font-variant-numeric: tabular-nums;
      font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace;
    }
    .bold { font-weight: 800; }
    .green { color: #166B4F; }
    .amber { color: #9A5512; }
    .rose { color: #A62639; }
    .muted { color: #786A54; }
    .empty {
      text-align: center;
      color: #786A54;
      padding: 16px;
      font-style: italic;
      background: #FFFCF5;
    }
    /* Semantic Status Badges */
    .badge {
      display: inline-block;
      padding: 1.5px 7px;
      border-radius: 6px;
      font-size: 9.2px;
      font-weight: 800;
      white-space: nowrap;
      border: 1px solid transparent;
    }
    .badge-emerald { background: #E6F6F0; color: #166B4F; border-color: #B4E2D0; }
    .badge-amber { background: #FDF1DD; color: #8B4E10; border-color: #EBC892; }
    .badge-rose { background: #FBE9EC; color: #9E2436; border-color: #EAB8C0; }
    .badge-petrol { background: #EBF1F4; color: #1E3E47; border-color: #C4D4DC; }
    .badge-cream { background: #F6ECD8; color: #5E4A2C; border-color: #DECAA4; }
    /* Royal Signatures & Seal Footer */
    .signatures-panel {
      margin-top: 24px;
      padding: 14px 16px 12px;
      border: 1px solid #DFCCAA;
      border-radius: 12px;
      background: linear-gradient(180deg, #FFFCF5, #F8EEDB);
      break-inside: avoid;
    }
    .signatures {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;
    }
    .sig-box { text-align: center; font-size: 10.5px; color: #4A3E2C; font-weight: 700; }
    .sig-line {
      margin-top: 26px;
      border-top: 1px dashed #B59C72;
      padding-top: 5px;
      font-size: 10px;
      color: #6B5C43;
      font-weight: 600;
    }
    .doc-footer-imprint {
      margin-top: 12px;
      padding-top: 8px;
      border-top: 1px solid #E6D8BC;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 9.5px;
      color: #7A6B50;
    }
    @media (max-width: 680px) {
      .sheet { padding: 12px; margin: 8px; border-radius: 12px; }
      .royal-header { flex-direction: column; }
      .doc-card { min-width: 0; }
      .kpi-grid { grid-template-columns: repeat(2, 1fr); }
      .methods-grid { grid-template-columns: repeat(2, 1fr); }
      .garment-grid { grid-template-columns: 1fr; }
      .signatures { grid-template-columns: 1fr; gap: 10px; }
      .doc-footer-imprint { flex-direction: column; gap: 4px; text-align: center; }
    }
    @media print {
      html, body { background: #FFFFFF !important; }
      .no-print { display: none !important; }
      .sheet {
        padding: 0;
        margin: 0;
        max-width: none;
        border: none !important;
        border-radius: 0 !important;
        box-shadow: none !important;
      }
      .table-wrap { overflow: visible !important; }
    }
  </style>
</head>
<body>
  ${interactiveToolbarHtml}
  <div class="sheet">
    <div class="royal-header">
      <div class="brand-col">
        <div class="logo-frame">${logoVisualHtml}</div>
        <div>
          <div class="brand-eyebrow">وثيقة مالية وإدارية رسمية · منصة غُرزة</div>
          <h1 class="shop-name">${esc(shopName)}</h1>
          <div class="shop-meta">
            ${esc(workshopLabel)}
            ${shop?.city ? ` · ${esc(shop.city)}` : ''}
            ${shop?.phone ? ` · هاتف: <span dir="ltr">${esc(shop.phone)}</span>` : ''}
          </div>
          ${
            shop?.commercialReg || shop?.taxNumber
              ? `<div class="shop-reg mono">
                  ${shop?.commercialReg ? `س.ت: ${esc(shop.commercialReg)}` : ''}
                  ${shop?.commercialReg && shop?.taxNumber ? ' · ' : ''}
                  ${shop?.taxNumber ? `الرقم الضريبي: ${esc(shop.taxNumber)}` : ''}
                </div>`
              : ''
          }
        </div>
      </div>

      <div class="doc-card">
        <div class="doc-title">${esc(reportTitle)}</div>
        <div class="doc-line"><span>الفترة:</span><strong>${esc(periodLabel)}</strong></div>
        <div class="doc-line mono"><span>المرجع:</span><strong>${esc(refCode)}</strong></div>
        <div class="doc-line mono"><span>الإصدار:</span><strong>${esc(issuedDate)} · ${esc(issuedTime)}</strong></div>
      </div>
    </div>

    ${
      customNote?.trim()
        ? `<div class="note-box"><strong>ملاحظة واعتماد التقرير:</strong> ${esc(customNote.trim())}</div>`
        : ''
    }

    ${
      sections.summaryAndMethods
        ? `
      <div class="kpi-grid">
        <div class="kpi-card kpi-gold">
          <div class="kpi-label">إجمالي المبيعات المعتمدة</div>
          <div class="kpi-value">${fmt(snap.totalSales)} ${esc(currency)}</div>
          <div class="kpi-sub">${snap.activeOrdersCount} طلب نشط · متوسط ${fmt(snap.averageOrderValue)}</div>
        </div>
        <div class="kpi-card kpi-emerald">
          <div class="kpi-label">المبالغ المقبوضة (المحصّل)</div>
          <div class="kpi-value green">${fmt(snap.totalCollected)} ${esc(currency)}</div>
          <div class="kpi-sub">نسبة التحصيل ${snap.collectionRate}% · ${snap.payments.length} سند قبض</div>
        </div>
        <div class="kpi-card kpi-amber">
          <div class="kpi-label">الذمم المتبقية للتحصيل</div>
          <div class="kpi-value amber">${fmt(snap.totalReceivables)} ${esc(currency)}</div>
          <div class="kpi-sub">${snap.receivables.length > 0 ? `${snap.receivables.length} طلب مستحق السداد` : 'لا توجد ذمم مفتوحة'}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${snap.expensesCount > 0 ? 'صافي التدفق بعد المصروفات' : 'صافي التدفق المحصّل'}</div>
          <div class="kpi-value ${snap.netCashFlow >= 0 ? 'green' : 'rose'}">${fmt(snap.netCashFlow)} ${esc(currency)}</div>
          <div class="kpi-sub">${
            snap.expensesCount > 0
              ? `المصروفات: ${fmt(snap.totalExpenses)} (${snap.expensesCount} بند)`
              : 'لا توجد مصروفات مسجّلة بالفترة'
          }</div>
        </div>
      </div>

      ${
        snap.totalSales > 0
          ? `<div class="collection-box">
              <div class="collection-top">
                <span>مؤشر التحصيل الفعلي مقابل الذمم المتبقية</span>
                <span class="mono green">نسبة التحصيل ${paidPct}%</span>
              </div>
              <div class="collection-bar">
                ${paidPct > 0 ? `<div class="collection-fill-paid" style="width:${paidPct}%"></div>` : ''}
                ${remainPct > 0 ? `<div class="collection-fill-rem" style="width:${remainPct}%"></div>` : ''}
              </div>
              <div class="collection-legend">
                <span>المحصّل: <strong class="green mono">${fmt(snap.totalCollected)} ${esc(currency)}</strong></span>
                <span>المتبقي: <strong class="amber mono">${fmt(snap.totalReceivables)} ${esc(currency)}</strong></span>
              </div>
            </div>`
          : ''
      }

      <div class="methods-grid">
        ${methodCards
          .map((m) => {
            const share = pct(m.data.amount);
            return `
              <div class="method-card">
                <div class="method-head">
                  <span>${esc(m.label)}</span>
                  <span class="mono bold">${share}%</span>
                </div>
                <div class="method-val">${fmt(m.data.amount)} ${esc(currency)}</div>
                <div class="kpi-sub">${m.data.count} عملية سداد</div>
                <div class="method-bar"><div class="${m.fillClass}" style="width:${share > 0 ? Math.max(6, share) : 0}%"></div></div>
              </div>`;
          })
          .join('')}
      </div>
    `
        : ''
    }

    ${
      sections.productBreakdown && snap.garmentBreakdown.length > 0
        ? `
      <div class="garment-card">
        <div class="collection-top" style="margin-bottom:2px;">
          <span>توزيع الطلبات حسب نوع التفصيل والأكثر طلباً</span>
          <span class="mono muted">${snap.activeOrdersCount} طلب نشط</span>
        </div>
        <div class="garment-grid">
          ${garmentBreakdownHtml}
        </div>
      </div>
    `
        : ''
    }

    ${
      sections.ordersList
        ? `
      <div class="section">
        <h2 class="section-title">
          <span>كشف الطلبات والمبيعات (${esc(periodLabel)})</span>
          <span class="section-count">${orders.length} طلب</span>
        </h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>رقم الطلب</th>
                <th>العميل</th>
                <th>الجوال</th>
                <th>النوع</th>
                <th>الحالة</th>
                <th>الاستلام</th>
                <th>التسليم</th>
                <th>الإجمالي (${esc(currency)})</th>
                <th>المدفوع</th>
                <th>المتبقي</th>
              </tr>
            </thead>
            <tbody>
              ${ordersRowsHtml || `<tr><td colspan="10" class="empty">لا توجد طلبات مسجلة في هذه الفترة</td></tr>`}
            </tbody>
            ${
              orders.length > 0
                ? `<tfoot>
                    <tr>
                      <td colspan="7">الإجمالي المعتمد (${snap.activeOrdersCount} طلب نشط${snap.cancelledOrdersCount > 0 ? ` · مستبعد ${snap.cancelledOrdersCount} ملغي` : ''})</td>
                      <td class="num">${fmt(ctx.ordersTotalPriceSum)}</td>
                      <td class="num green">${fmt(ctx.ordersTotalPaidSum)}</td>
                      <td class="num amber">${fmt(ctx.ordersTotalRemainingSum)}</td>
                    </tr>
                  </tfoot>`
                : ''
            }
          </table>
        </div>
      </div>
    `
        : ''
    }

    ${
      sections.paymentsLedger
        ? `
      <div class="section">
        <h2 class="section-title">
          <span>سجل المقبوضات وسندات القبض</span>
          <span class="section-count">${snap.payments.length} حركة سداد</span>
        </h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>رقم السند</th>
                <th>رقم الطلب</th>
                <th>العميل</th>
                <th>التاريخ</th>
                <th>طريقة الدفع</th>
                <th>المستلم</th>
                <th>البيان</th>
                <th>المبلغ (${esc(currency)})</th>
              </tr>
            </thead>
            <tbody>
              ${paymentsRowsHtml || `<tr><td colspan="8" class="empty">لا توجد حركات قبض مسجلة في هذه الفترة</td></tr>`}
            </tbody>
            ${
              snap.payments.length > 0
                ? `<tfoot>
                    <tr>
                      <td colspan="7">إجمالي المقبوضات المعتمدة (${snap.payments.length} سند قبض)</td>
                      <td class="num green">+${fmt(ctx.paymentsTotalSum)}</td>
                    </tr>
                  </tfoot>`
                : ''
            }
          </table>
        </div>
      </div>
    `
        : ''
    }

    ${
      sections.receivablesList
        ? `
      <div class="section">
        <h2 class="section-title">
          <span>كشف الذمم والمبالغ المتبقية على العملاء</span>
          <span class="section-count">${snap.receivables.length} ذمة مفتوحة · ${fmt(snap.totalReceivables)} ${esc(currency)}</span>
        </h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>رقم الطلب</th>
                <th>العميل</th>
                <th>الجوال</th>
                <th>الحالة</th>
                <th>موعد التسليم</th>
                <th>الإجمالي</th>
                <th>المدفوع</th>
                <th>المتبقي المستحق (${esc(currency)})</th>
              </tr>
            </thead>
            <tbody>
              ${receivablesRowsHtml || `<tr><td colspan="8" class="empty">لا توجد مبالغ متبقية مستحقة لدى العملاء</td></tr>`}
            </tbody>
            ${
              snap.receivables.length > 0
                ? `<tfoot>
                    <tr>
                      <td colspan="5">إجمالي الذمم المفتوحة (${snap.receivables.length} طلب)</td>
                      <td class="num">${fmt(ctx.receivablesTotalPriceSum)}</td>
                      <td class="num green">${fmt(ctx.receivablesTotalPaidSum)}</td>
                      <td class="num amber">${fmt(ctx.receivablesRemainingSum)}</td>
                    </tr>
                  </tfoot>`
                : ''
            }
          </table>
        </div>
      </div>
    `
        : ''
    }

    ${
      sections.expensesLedger
        ? `
      <div class="section">
        <h2 class="section-title">
          <span>دفتر المصروفات التشغيلية</span>
          <span class="section-count">${expenses.length} بند · ${fmt(snap.totalExpenses)} ${esc(currency)}</span>
        </h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>التاريخ</th>
                <th>البند</th>
                <th>التصنيف</th>
                <th>طريقة الدفع</th>
                <th>المرجع</th>
                <th>ملاحظات</th>
                <th>المبلغ (${esc(currency)})</th>
              </tr>
            </thead>
            <tbody>
              ${expensesRowsHtml || `<tr><td colspan="7" class="empty">لا توجد مصروفات تشغيلية مسجلة في هذه الفترة</td></tr>`}
            </tbody>
            ${
              expenses.length > 0
                ? `<tfoot>
                    <tr>
                      <td colspan="6">إجمالي المصروفات التشغيلية (${expenses.length} بند)</td>
                      <td class="num rose">${fmt(ctx.expensesTotalSum)}</td>
                    </tr>
                  </tfoot>`
                : ''
            }
          </table>
        </div>
      </div>
    `
        : ''
    }

    ${
      sections.inventorySummary
        ? `
      <div class="section">
        <h2 class="section-title">
          <span>حالة مخزون الأقمشة والمواد</span>
          <span class="section-count">${fabrics.length} صنف</span>
        </h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>الصنف</th>
                <th>التصنيف</th>
                <th>اللون</th>
                <th>الرصيد المتاح</th>
                <th>الوحدة</th>
                <th>حد التنبيه</th>
                <th>الحالة</th>
              </tr>
            </thead>
            <tbody>
              ${fabricsRowsHtml || `<tr><td colspan="7" class="empty">لا توجد أصناف مخزون مسجلة</td></tr>`}
            </tbody>
            ${
              fabrics.length > 0
                ? `<tfoot>
                    <tr>
                      <td colspan="7">إجمالي الأصناف: ${fabrics.length} · منخفض المخزون: ${ctx.lowStockCount} · نفد من المستودع: ${ctx.outOfStockCount}</td>
                    </tr>
                  </tfoot>`
                : ''
            }
          </table>
        </div>
      </div>
    `
        : ''
    }

    <div class="signatures-panel">
      <div class="signatures">
        <div class="sig-box">
          <div>أعدّ التقرير</div>
          <div class="sig-line">${esc(preparedBy || 'محاسب / إدارة المشغل')}</div>
        </div>
        <div class="sig-box">
          <div>مراجعة المدير المالي</div>
          <div class="sig-line">الاسم والتوقيع</div>
        </div>
        <div class="sig-box">
          <div>اعتماد وختم المشغل</div>
          <div class="sig-line">${esc(shopName)}</div>
        </div>
      </div>
      <div class="doc-footer-imprint">
        <span>صادر إلكترونياً عبر منصة غُرزة السحابية لإدارة دور الخياطة الراقية</span>
        <span class="mono">المرجع: ${esc(refCode)} · ${esc(issuedDate)}</span>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function buildFormalReportHtml(payload: ReportExportPayload, excelMode: boolean = false): string {
  const ctx = buildReportContext(payload);
  if (excelMode) {
    return buildExcelNativeReportHtml(payload, ctx);
  }
  return buildRoyalEditorialReportHtml(payload, ctx, { standaloneInteractive: false });
}

export function printReportHtmlDocument(html: string): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.left = '-9999px';
    iframe.style.top = '0';
    iframe.style.width = '794px';
    iframe.style.height = '1123px';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.setAttribute('sandbox', 'allow-modals allow-same-origin');

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }, 600);
    };

    iframe.onload = () => {
      try {
        const win = iframe.contentWindow;
        if (!win) {
          cleanup();
          return;
        }
        win.onafterprint = cleanup;
        win.focus();
        setTimeout(() => {
          try {
            win.print();
          } catch {
            window.print();
          }
          setTimeout(cleanup, 60000);
        }, 80);
      } catch {
        cleanup();
      }
    };

    iframe.srcdoc = html;
    document.body.appendChild(iframe);
    return true;
  } catch {
    return false;
  }
}

export function exportWorkshopReportExcelXls(payload: ReportExportPayload) {
  const excelHtml = buildFormalReportHtml(payload, true);
  const shopSlug = (payload.shop?.name || 'المشغل').replace(/\s+/g, '_');
  const dateStr = new Date().toISOString().slice(0, 10);
  const blob = new Blob(['\uFEFF' + excelHtml], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  triggerFileDownload(blob, `تقرير_${shopSlug}_${dateStr}.xls`);
}

export function exportWorkshopReportHtml(payload: ReportExportPayload) {
  const ctx = buildReportContext(payload);
  const html = buildRoyalEditorialReportHtml(payload, ctx, { standaloneInteractive: true });
  const shopSlug = (payload.shop?.name || 'المشغل').replace(/\s+/g, '_');
  const dateStr = new Date().toISOString().slice(0, 10);
  const blob = new Blob(['\uFEFF' + html], {
    type: 'text/html;charset=utf-8;',
  });
  triggerFileDownload(blob, `تقرير_${shopSlug}_${dateStr}.html`);
}

export function exportWorkshopReportJson(payload: ReportExportPayload) {
  const snap = computeFinancialSnapshot(payload.orders, payload.expenses || []);
  const shopSlug = (payload.shop?.name || 'المشغل').replace(/\s+/g, '_');
  const dateStr = new Date().toISOString().slice(0, 10);

  const exportObject = {
    meta: {
      system: 'غُرزة / GHORZAH',
      reportTitle: payload.reportTitle,
      periodLabel: payload.periodLabel,
      workshopName: payload.shop?.name || 'مشغل الخياطة',
      workshopType: payload.workshopType,
      currency: getCurrencySymbol(),
      exportedAt: new Date().toISOString(),
    },
    financialSummary: {
      totalSales: snap.totalSales,
      totalCollected: snap.totalCollected,
      totalReceivables: snap.totalReceivables,
      collectionRatePercent: snap.collectionRate,
      averageOrderValue: snap.averageOrderValue,
      totalExpenses: snap.totalExpenses,
      netCashFlow: snap.netCashFlow,
      paymentMethods: snap.methodTotals,
      garmentBreakdown: snap.garmentBreakdown,
    },
    orders: payload.orders.map((o) => {
      const fin = calculateOrderFinancials(o);
      return {
        orderNumber: o.orderNumber,
        clientName: o.clientName,
        clientPhone: o.clientPhone,
        garmentType: o.garmentType,
        status: o.status,
        receivedDate: o.receivedDate,
        deliveryDate: o.deliveryDate,
        totalPrice: fin.totalPrice,
        totalPaid: fin.totalPaid,
        remainingPrice: fin.remainingPrice,
      };
    }),
    payments: snap.payments,
    receivables: snap.receivables.map((r) => ({
      orderNumber: r.order.orderNumber,
      clientName: r.order.clientName,
      clientPhone: r.order.clientPhone,
      totalPrice: r.totalPrice,
      totalPaid: r.totalPaid,
      remainingPrice: r.remainingPrice,
      deliveryDate: r.order.deliveryDate,
    })),
    expenses: payload.expenses || [],
  };

  const blob = new Blob([JSON.stringify(exportObject, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  triggerFileDownload(blob, `بيانات_${shopSlug}_${dateStr}.json`);
}
