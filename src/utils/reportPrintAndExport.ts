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

  const payments = extractFlattenedPayments(orders.filter(o => o.status !== 'cancelled'));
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
    payments,
    receivables,
  };
}

export function buildFormalReportHtml(payload: ReportExportPayload, excelMode: boolean = false): string {
  const esc = (v: unknown) => escapeHtml(v, excelMode);
  const {
    shop,
    workshopType,
    reportTitle,
    periodLabel,
    customNote,
    preparedBy,
    orders,
    fabrics = [],
    expenses = [],
  } = payload;

  const sections: ReportSectionsSelection = {
    summaryAndMethods: true,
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
  const refCode = `RPT-${issuedDate.replace(/-/g, '')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
  const shopName = shop?.name || 'مشغل الخياطة';
  const workshopLabel = 'مشغل أثواب رجالية';

  const fmt = (n: number) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

  const ordersRowsHtml = orders
    .map((o) => {
      const fin = calculateOrderFinancials(o);
      const statusLabel = ORDER_STATUS_CONFIG[o.status]?.label || o.status;
      const typeLabel = isYalakOrder(o)
        ? `يلق (${o.yalakDetails?.modelName || 'سديري'})`
        : isShirtOrder(o)
        ? `قميص (${o.shirtDetails?.collarName || 'رجالي'})`
        : isSuitOrder(o)
        ? `بدلة رجالية (${o.suitDetails?.hasVest ? '3 قطع' : 'قطعتان'})`
        : isPantsOrder(o)
        ? `بنطال (${o.pantsDetails?.cutName || 'رجالي'})`
        : (o.garmentType || 'ثوب');
      return `
        <tr>
          <td class="mono bold">#${esc(o.orderNumber)}</td>
          <td>${esc(o.clientName)}</td>
          <td class="mono">${esc(o.clientPhone || '—')}</td>
          <td>${esc(typeLabel)}</td>
          <td>${esc(statusLabel)}</td>
          <td class="mono">${esc(o.receivedDate || '—')}</td>
          <td class="mono">${esc(o.deliveryDate || '—')}</td>
          <td class="num">${fmt(fin.totalPrice)}</td>
          <td class="num green">${fmt(fin.totalPaid)}</td>
          <td class="num ${fin.remainingPrice > 0 ? 'amber' : 'muted'}">${fmt(fin.remainingPrice)}</td>
        </tr>`;
    })
    .join('');

  const paymentsRowsHtml = snap.payments
    .map(
      (p) => `
        <tr>
          <td class="mono bold">${esc(p.voucherNumber)}</td>
          <td class="mono">#${esc(p.orderNumber)}</td>
          <td>${esc(p.clientName)}</td>
          <td class="mono">${esc(p.date)}</td>
          <td>${esc(normalizePaymentMethodLabel(p.paymentMethod))}</td>
          <td>${esc(p.recordedBy)}</td>
          <td>${esc(p.note)}</td>
          <td class="num green bold">+${fmt(p.amount)}</td>
        </tr>`
    )
    .join('');

  const receivablesRowsHtml = snap.receivables
    .map(
      ({ order, totalPrice, totalPaid, remainingPrice }) => `
        <tr>
          <td class="mono bold">#${esc(order.orderNumber)}</td>
          <td>${esc(order.clientName)}</td>
          <td class="mono">${esc(order.clientPhone || '—')}</td>
          <td>${esc(ORDER_STATUS_CONFIG[order.status]?.label || order.status)}</td>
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
          <td>${esc(EXPENSE_CATEGORY_LABELS[e.category] || e.category)}</td>
          <td>${esc(EXPENSE_PAYMENT_METHOD_LABELS[e.paymentMethod] || e.paymentMethod)}</td>
          <td class="mono">${esc(e.referenceNumber || '—')}</td>
          <td>${esc(e.note || '—')}</td>
          <td class="num rose bold">${fmt(e.amount)}</td>
        </tr>`
    )
    .join('');

  const fabricsRowsHtml = fabrics
    .map((f) => {
      const status =
        f.quantity <= 0 ? 'نفد' : f.quantity <= f.minAlertThreshold ? 'منخفض' : 'متوفر';
      const statusCls = f.quantity <= 0 ? 'rose' : f.quantity <= f.minAlertThreshold ? 'amber' : 'green';
      return `
        <tr>
          <td class="bold">${esc(f.name)}</td>
          <td>${esc(f.category || 'أقمشة')}</td>
          <td>${esc(f.color || '—')}</td>
          <td class="num bold">${fmt(f.quantity)}</td>
          <td>${esc(f.unit === 'meter' ? 'متر' : f.unit === 'yard' ? 'طاقة' : f.unit)}</td>
          <td class="num">${fmt(f.minAlertThreshold)}</td>
          <td class="${statusCls} bold">${status}</td>
        </tr>`;
    })
    .join('');

  const totalPaymentsAmount =
    snap.methodTotals.cash.amount +
    snap.methodTotals.card.amount +
    snap.methodTotals.transfer.amount +
    snap.methodTotals.installments.amount;

  const pct = (part: number) => (totalPaymentsAmount > 0 ? Math.round((part / totalPaymentsAmount) * 100) : 0);

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(reportTitle)} - ${escapeHtml(shopName)}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm 12mm 14mm 12mm; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #1c1917;
      font-family: 'Cairo', 'Tajawal', 'Segoe UI', Tahoma, Arial, sans-serif;
      font-size: 12px;
      line-height: 1.5;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      max-width: 210mm;
      margin: 0 auto;
      padding: 16px 20px 24px;
      background: #ffffff;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 12px;
      margin-bottom: 16px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .logo-badge {
      width: 44px;
      height: 44px;
      border-radius: 10px;
      background: #0f172a;
      border: 1.5px solid #d97706;
      color: #fbbf24;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 900;
      font-size: 18px;
      flex-shrink: 0;
    }
    .shop-name { font-size: 18px; font-weight: 800; color: #0f172a; margin: 0; }
    .shop-meta { font-size: 11px; color: #57534e; margin-top: 2px; }
    .doc-meta {
      text-align: left;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 8px 12px;
      min-width: 190px;
    }
    .doc-title { font-size: 13px; font-weight: 800; color: #0f172a; margin: 0 0 4px; }
    .doc-line { font-size: 10.5px; color: #475569; }
    .note-box {
      background: #fffbeb;
      border: 1px solid #fde68a;
      border-radius: 8px;
      padding: 8px 12px;
      margin-bottom: 14px;
      font-size: 11px;
      color: #78350f;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 14px;
    }
    .kpi-card {
      border: 1px solid #e7e5e4;
      border-radius: 10px;
      padding: 10px 12px;
      background: #fafaf9;
    }
    .kpi-label { font-size: 10.5px; font-weight: 700; color: #57534e; }
    .kpi-value { font-size: 16px; font-weight: 800; color: #0f172a; margin-top: 4px; font-variant-numeric: tabular-nums; }
    .kpi-sub { font-size: 10px; color: #78716c; margin-top: 2px; }
    .methods-strip {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin-bottom: 18px;
    }
    .method-box {
      border: 1px solid #e7e5e4;
      border-radius: 8px;
      padding: 8px 10px;
      background: #ffffff;
    }
    .method-name { font-size: 10px; font-weight: 700; color: #57534e; }
    .method-val { font-size: 13px; font-weight: 800; color: #0f172a; font-variant-numeric: tabular-nums; margin-top: 2px; }
    .section { margin-top: 18px; break-inside: auto; }
    .section-title {
      font-size: 13px;
      font-weight: 800;
      color: #0f172a;
      border-bottom: 1px solid #d6d3d1;
      padding-bottom: 5px;
      margin: 0 0 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      page-break-after: avoid;
    }
    .section-count { font-size: 10.5px; font-weight: 600; color: #78716c; }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 10.5px;
      margin-bottom: 6px;
    }
    thead { display: table-header-group; }
    th {
      background: #f1f5f9;
      color: #334155;
      font-weight: 700;
      text-align: right;
      padding: 6px 7px;
      border: 1px solid #cbd5e1;
      white-space: nowrap;
    }
    td {
      padding: 5.5px 7px;
      border: 1px solid #e2e8f0;
      color: #1c1917;
      vertical-align: middle;
    }
    tr { break-inside: avoid; }
    tbody tr:nth-child(even) { background: #fafaf9; }
    .num { font-variant-numeric: tabular-nums; font-family: ui-monospace, 'Cascadia Mono', monospace; white-space: nowrap; }
    .mono { font-variant-numeric: tabular-nums; font-family: ui-monospace, 'Cascadia Mono', monospace; }
    .bold { font-weight: 700; }
    .green { color: #047857; }
    .amber { color: #b45309; }
    .rose { color: #be123c; }
    .muted { color: #78716c; }
    .empty { text-align: center; color: #78716c; padding: 14px; font-style: italic; }
    .signatures {
      margin-top: 28px;
      padding-top: 14px;
      border-top: 1px dashed #cbd5e1;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;
      break-inside: avoid;
    }
    .sig-box { text-align: center; font-size: 11px; color: #475569; }
    .sig-line { margin-top: 28px; border-top: 1px solid #94a3b8; padding-top: 4px; font-size: 10px; color: #64748b; }
    @media print {
      .sheet { padding: 0; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div class="brand">
        <div class="logo-badge">غ</div>
        <div>
          <h1 class="shop-name">${escapeHtml(shopName)}</h1>
          <div class="shop-meta">
            ${escapeHtml(workshopLabel)}
            ${shop?.city ? ` · ${escapeHtml(shop.city)}` : ''}
            ${shop?.phone ? ` · هاتف: <span dir="ltr">${escapeHtml(shop.phone)}</span>` : ''}
          </div>
          ${
            shop?.commercialReg || shop?.taxNumber
              ? `<div class="shop-meta mono">
                  ${shop?.commercialReg ? `س.ت: ${escapeHtml(shop.commercialReg)}` : ''}
                  ${shop?.commercialReg && shop?.taxNumber ? ' · ' : ''}
                  ${shop?.taxNumber ? `الرقم الضريبي: ${escapeHtml(shop.taxNumber)}` : ''}
                </div>`
              : ''
          }
        </div>
      </div>

      <div class="doc-meta">
        <div class="doc-title">${escapeHtml(reportTitle)}</div>
        <div class="doc-line">الفترة: ${escapeHtml(periodLabel)}</div>
        <div class="doc-line mono">المرجع: ${escapeHtml(refCode)}</div>
        <div class="doc-line mono">الإصدار: ${escapeHtml(issuedDate)} · ${escapeHtml(issuedTime)}</div>
      </div>
    </div>

    ${
      customNote?.trim()
        ? `<div class="note-box"><strong>ملاحظة التقرير:</strong> ${escapeHtml(customNote.trim())}</div>`
        : ''
    }

    ${
      sections.summaryAndMethods
        ? `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">إجمالي المبيعات المعتمدة</div>
          <div class="kpi-value">${fmt(snap.totalSales)} ${escapeHtml(currency)}</div>
          <div class="kpi-sub">${snap.activeOrdersCount} طلب نشط · متوسط ${fmt(snap.averageOrderValue)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">المبالغ المقبوضة (المحصل)</div>
          <div class="kpi-value green">${fmt(snap.totalCollected)} ${escapeHtml(currency)}</div>
          <div class="kpi-sub">نسبة التحصيل ${snap.collectionRate}% · ${snap.payments.length} سند</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">الذمم المتبقية للتحصيل</div>
          <div class="kpi-value amber">${fmt(snap.totalReceivables)} ${escapeHtml(currency)}</div>
          <div class="kpi-sub">${snap.receivables.length} طلبات مستحقة السداد</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${snap.expensesCount > 0 ? 'المصروفات وصافي التدفق' : 'صافي التدفق المحصل'}</div>
          <div class="kpi-value ${snap.netCashFlow >= 0 ? 'green' : 'rose'}">${fmt(snap.netCashFlow)} ${escapeHtml(currency)}</div>
          <div class="kpi-sub">${
            snap.expensesCount > 0
              ? `مصروفات: ${fmt(snap.totalExpenses)} (${snap.expensesCount} بند)`
              : 'لا توجد مصروفات مسجلة بالفترة'
          }</div>
        </div>
      </div>

      <div class="methods-strip">
        <div class="method-box">
          <div class="method-name">نقداً (كاش) · ${pct(snap.methodTotals.cash.amount)}%</div>
          <div class="method-val">${fmt(snap.methodTotals.cash.amount)} ${escapeHtml(currency)}</div>
        </div>
        <div class="method-box">
          <div class="method-name">شبكة / مدى · ${pct(snap.methodTotals.card.amount)}%</div>
          <div class="method-val">${fmt(snap.methodTotals.card.amount)} ${escapeHtml(currency)}</div>
        </div>
        <div class="method-box">
          <div class="method-name">تحويل بنكي · ${pct(snap.methodTotals.transfer.amount)}%</div>
          <div class="method-val">${fmt(snap.methodTotals.transfer.amount)} ${escapeHtml(currency)}</div>
        </div>
        <div class="method-box">
          <div class="method-name">أقساط (تمارا/تابي) · ${pct(snap.methodTotals.installments.amount)}%</div>
          <div class="method-val">${fmt(snap.methodTotals.installments.amount)} ${escapeHtml(currency)}</div>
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
          <span>كشف الطلبات والمبيعات (${escapeHtml(periodLabel)})</span>
          <span class="section-count">${orders.length} طلب</span>
        </h2>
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
              <th>الإجمالي (${escapeHtml(currency)})</th>
              <th>المدفوع</th>
              <th>المتبقي</th>
            </tr>
          </thead>
          <tbody>
            ${ordersRowsHtml || `<tr><td colspan="10" class="empty">لا توجد طلبات مسجلة في هذه الفترة</td></tr>`}
          </tbody>
        </table>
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
              <th>المبلغ (${escapeHtml(currency)})</th>
            </tr>
          </thead>
          <tbody>
            ${paymentsRowsHtml || `<tr><td colspan="8" class="empty">لا توجد حركات قبض مسجلة في هذه الفترة</td></tr>`}
          </tbody>
        </table>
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
          <span class="section-count">${snap.receivables.length} ذمة مفتوحة · ${fmt(snap.totalReceivables)} ${escapeHtml(currency)}</span>
        </h2>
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
              <th>المتبقي المستحق (${escapeHtml(currency)})</th>
            </tr>
          </thead>
          <tbody>
            ${receivablesRowsHtml || `<tr><td colspan="8" class="empty">لا توجد مبالغ متبقية مستحقة لدى العملاء</td></tr>`}
          </tbody>
        </table>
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
          <span class="section-count">${expenses.length} بنود · ${fmt(snap.totalExpenses)} ${escapeHtml(currency)}</span>
        </h2>
        <table>
          <thead>
            <tr>
              <th>التاريخ</th>
              <th>البند</th>
              <th>التصنيف</th>
              <th>طريقة الدفع</th>
              <th>المرجع</th>
              <th>ملاحظات</th>
              <th>المبلغ (${escapeHtml(currency)})</th>
            </tr>
          </thead>
          <tbody>
            ${expensesRowsHtml || `<tr><td colspan="7" class="empty">لا توجد مصروفات تشغيلية مسجلة في هذه الفترة</td></tr>`}
          </tbody>
        </table>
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
        </table>
      </div>
    `
        : ''
    }

    <div class="signatures">
      <div class="sig-box">
        <div>أعدّ التقرير</div>
        <div class="sig-line">${escapeHtml(preparedBy || 'محاسب / إدارة المشغل')}</div>
      </div>
      <div class="sig-box">
        <div>مراجعة المدير المالي</div>
        <div class="sig-line">الاسم والتوقيع</div>
      </div>
      <div class="sig-box">
        <div>اعتماد وختم المشغل</div>
        <div class="sig-line">${escapeHtml(shopName)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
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
  const html = buildFormalReportHtml(payload, true);
  const excelWrapped = `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:x="urn:schemas-microsoft-com:office:excel"
      xmlns="http://www.w3.org/TR/REC-html40"
      dir="rtl" lang="ar">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <xml>
    <x:ExcelWorkbook>
      <x:ExcelWorksheets>
        <x:ExcelWorksheet>
          <x:Name>تقرير المشغل المالي</x:Name>
          <x:WorksheetOptions>
            <x:DisplayRightToLeft/>
          </x:WorksheetOptions>
        </x:ExcelWorksheet>
      </x:ExcelWorksheets>
    </x:ExcelWorkbook>
  </xml>
</head>
${html.replace(/^[\s\S]*?<body>/i, '<body>').replace(/<\/html>\s*$/i, '')}
</html>`;

  const shopSlug = (payload.shop?.name || 'المشغل').replace(/\s+/g, '_');
  const dateStr = new Date().toISOString().slice(0, 10);
  const blob = new Blob(['\uFEFF' + excelWrapped], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  triggerFileDownload(blob, `تقرير_${shopSlug}_${dateStr}.xls`);
}

export function exportWorkshopReportHtml(payload: ReportExportPayload) {
  const html = buildFormalReportHtml(payload);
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
