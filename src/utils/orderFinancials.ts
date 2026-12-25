// ============================================================================
// ORDER FINANCIAL & PAYMENT LEDGER ENGINE
// Provides:
// 1. Accurate per-order financial summary (totalPrice, totalPaid, remainingPrice).
// 2. Order Payments ledger, installment history, and remaining balance math.
// 3. Tenant isolation scoped by workshopId.
// ============================================================================

import { Order, OrderPaymentRecord } from '../types';
import { assertWorkshopAccess } from './workshopAccessLayer';

/**
 * Calculates financial figures accurately for any order:
 * Guarantees:
 * - Remaining Price = Math.max(0, Total - Sum(Payments))
 * - Never negative unless explicitly permitted
 * - Cancelled orders carry 0 remaining balance
 */
export function calculateOrderFinancials(order: Order): {
  totalPrice: number;
  totalPaid: number;
  remainingPrice: number;
  isFullyPaid: boolean;
  paymentsCount: number;
  paymentProgress: number;
} {
  const totalPrice = Math.max(0, parseFloat((Number(order.totalPrice) || 0).toFixed(2)));

  let totalPaid = 0;
  let paymentsCount = 0;

  if (Array.isArray(order.payments)) {
    totalPaid = order.payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    paymentsCount = order.payments.length;
  } else {
    totalPaid = Math.max(0, Number(order.deposit) || 0);
    paymentsCount = totalPaid > 0 ? 1 : 0;
  }
  totalPaid = parseFloat(totalPaid.toFixed(2));

  const isCancelled = order.status === 'cancelled';
  const remainingPrice = isCancelled ? 0 : Math.max(0, parseFloat((totalPrice - totalPaid).toFixed(2)));
  const isFullyPaid = (remainingPrice <= 0 && totalPrice > 0) || isCancelled;
  const paymentProgress = totalPrice > 0 ? Math.min(100, Math.round((totalPaid / totalPrice) * 100)) : 100;

  return {
    totalPrice,
    totalPaid,
    remainingPrice,
    isFullyPaid,
    paymentsCount,
    paymentProgress
  };
}

/**
 * Formats a short, polite Arabic reminder message containing ONLY:
 * client name, order number, and remaining balance (for clipboard copy only).
 */
export function formatRemainingBalanceReminderText({
  clientName,
  orderNumber,
  remainingAmount,
  currencySymbol,
}: {
  clientName: string;
  orderNumber: string | number;
  remainingAmount: number;
  currencySymbol: string;
}): string {
  const cleanName = (clientName || '').trim() || 'عميلنا العزيز';
  const cleanRemaining = Number.isFinite(remainingAmount)
    ? Math.max(0, parseFloat(remainingAmount.toFixed(2)))
    : 0;
  const formattedAmount = cleanRemaining.toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(cleanRemaining) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `السلام عليكم ${cleanName}، تذكير لطيف بخصوص الطلب رقم #${orderNumber}، المبلغ المتبقي: ${formattedAmount} ${currencySymbol}. نسعد بخدمتكم دائماً.`;
}

/**
 * Recalculates and synchronizes order financial state.
 * Guarantees: Remaining = Math.max(0, Total - Paid).
 */
export function recalculateOrderFinancials(order: Order): Order {
  const fin = calculateOrderFinancials(order);
  const payments = Array.isArray(order.payments) && order.payments.length > 0
    ? order.payments
    : fin.totalPaid > 0
      ? [{
          id: `pay-init-${order.id}`,
          orderId: order.id,
          amount: fin.totalPaid,
          date: order.receivedDate || new Date().toISOString().slice(0, 10),
          paymentMethod: order.paymentMethod || 'card',
          recordedBy: 'استقبال المشغل',
          note: 'العربون الافتتاحي للطلب',
          createdAt: `${order.receivedDate || new Date().toISOString().slice(0, 10)} 10:00`
        }]
      : [];

  return {
    ...order,
    totalPrice: fin.totalPrice,
    deposit: fin.totalPaid,
    paidAmount: fin.totalPaid,
    remainingPrice: fin.remainingPrice,
    payments,
    updatedAt: new Date().toISOString()
  };
}

/**
 * Records a new payment installment for an order.
 * Accurately updates order's payment history, paid amount, and remaining balance.
 */
export function addOrderPayment({
  workshopId,
  order,
  amount,
  paymentMethod,
  recordedBy,
  note
}: {
  workshopId: string;
  order: Order;
  amount: number;
  paymentMethod?: string;
  recordedBy: string;
  note?: string;
}): {
  success: boolean;
  message: string;
  payment?: OrderPaymentRecord;
  updatedOrder: Order;
} {
  assertWorkshopAccess(workshopId, 'تسجيل دفعة مالية للطلب');

  if (order.workshopId && order.workshopId !== workshopId) {
    return {
      success: false,
      message: `حظر أمني: هذا الطلب يتبع لمشغل آخر (${order.workshopId}) ولا يمكن تسجيل دفعات مالية له من هذا المشغل.`,
      updatedOrder: order
    };
  }

  if (order.status === 'cancelled') {
    return {
      success: false,
      message: 'لا يمكن إضافة دفعات مالية لطلب ملغي.',
      updatedOrder: order
    };
  }

  const paymentAmount = parseFloat(Number(amount).toFixed(2));
  if (isNaN(paymentAmount) || paymentAmount <= 0) {
    return {
      success: false,
      message: 'يرجى إدخال مبلغ دفعة صحيح أكبر من الصفر.',
      updatedOrder: order
    };
  }

  const { totalPrice, remainingPrice } = calculateOrderFinancials(order);

  if (remainingPrice <= 0) {
    return {
      success: false,
      message: 'هذا الطلب مسدد بالكامل بالفعل؛ لا يوجد متبقي لتحصيل دفعات جديدة.',
      updatedOrder: order
    };
  }

  if (paymentAmount > remainingPrice) {
    return {
      success: false,
      message: `المبلغ المدخل (${paymentAmount}) يتجاوز المبلغ المتبقي المستحق على الطلب (${remainingPrice}).`,
      updatedOrder: order
    };
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const timeStr = new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });

  let existingPayments: OrderPaymentRecord[] = [];
  if (Array.isArray(order.payments) && order.payments.length > 0) {
    existingPayments = [...order.payments];
  } else if (order.deposit > 0) {
    existingPayments.push({
      id: `pay-init-${order.id}`,
      orderId: order.id,
      amount: Number(order.deposit),
      date: order.receivedDate || todayStr,
      paymentMethod: order.paymentMethod || 'card',
      recordedBy: recordedBy || 'إدارة المشغل',
      note: 'العربون الافتتاحي للطلب',
      createdAt: `${order.receivedDate || todayStr} 10:00`
    });
  }

  const newPayment: OrderPaymentRecord = {
    id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    orderId: order.id,
    amount: paymentAmount,
    date: todayStr,
    paymentMethod: paymentMethod || order.paymentMethod || 'card',
    recordedBy: recordedBy || 'إدارة المشغل',
    note: note?.trim() || 'دفعة سداد للطلب',
    createdAt: `${todayStr} ${timeStr}`
  };

  const updatedPayments = [newPayment, ...existingPayments];
  const newTotalPaid = parseFloat(updatedPayments.reduce((sum, p) => sum + p.amount, 0).toFixed(2));
  const newRemaining = Math.max(0, parseFloat((totalPrice - newTotalPaid).toFixed(2)));

  const updatedOrder: Order = {
    ...order,
    totalPrice,
    deposit: newTotalPaid,
    paidAmount: newTotalPaid,
    remainingPrice: newRemaining,
    payments: updatedPayments,
    updatedAt: new Date().toISOString()
  };

  return {
    success: true,
    message: `تم تسجيل دفعة بقيمة (${paymentAmount}) بنجاح. المتبقي: (${newRemaining}).`,
    payment: newPayment,
    updatedOrder
  };
}

/**
 * Updates an existing payment record and strictly recalculates remaining balance.
 * Rule: Remaining = Math.max(0, Total - Sum(Payments))
 */
export function updateOrderPayment({
  workshopId,
  order,
  paymentId,
  amount,
  paymentMethod,
  date,
  note,
  recordedBy
}: {
  workshopId: string;
  order: Order;
  paymentId: string;
  amount: number;
  paymentMethod?: string;
  date?: string;
  note?: string;
  recordedBy?: string;
}): {
  success: boolean;
  message: string;
  updatedOrder: Order;
} {
  assertWorkshopAccess(workshopId, 'تعديل دفعة مالية للطلب');

  if (order.workshopId && order.workshopId !== workshopId) {
    return {
      success: false,
      message: `حظر أمني: الطلب يتبع لمشغل آخر (${order.workshopId}).`,
      updatedOrder: order
    };
  }

  if (order.status === 'cancelled') {
    return {
      success: false,
      message: 'لا يمكن تعديل دفعات مالية لطلب ملغي.',
      updatedOrder: order
    };
  }

  const cleanAmount = parseFloat(Number(amount).toFixed(2));
  if (isNaN(cleanAmount) || cleanAmount <= 0) {
    return {
      success: false,
      message: 'يرجى إدخال مبلغ صحيح أكبر من الصفر للدفعة.',
      updatedOrder: order
    };
  }

  let currentPayments: OrderPaymentRecord[] = [];
  if (Array.isArray(order.payments)) {
    currentPayments = [...order.payments];
  } else if (order.deposit > 0) {
    currentPayments.push({
      id: paymentId,
      orderId: order.id,
      amount: Number(order.deposit),
      date: order.receivedDate || new Date().toISOString().slice(0, 10),
      paymentMethod: order.paymentMethod || 'card',
      recordedBy: recordedBy || 'إدارة المشغل',
      note: 'العربون الافتتاحي للطلب',
      createdAt: new Date().toISOString()
    });
  }

  const targetIdx = currentPayments.findIndex(p => p.id === paymentId);
  if (targetIdx === -1) {
    return {
      success: false,
      message: 'لم يتم العثور على سجل الدفعة المطلوب تعديلها.',
      updatedOrder: order
    };
  }

  const oldPayment = currentPayments[targetIdx];
  const totalPrice = Math.max(0, parseFloat((Number(order.totalPrice) || 0).toFixed(2)));

  const otherPaymentsSum = currentPayments
    .filter((_, idx) => idx !== targetIdx)
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const newTotalPaid = parseFloat((otherPaymentsSum + cleanAmount).toFixed(2));

  if (newTotalPaid > totalPrice) {
    const maxForThis = Math.max(0, parseFloat((totalPrice - otherPaymentsSum).toFixed(2)));
    return {
      success: false,
      message: `إجمالي المدفوع الجديد (${newTotalPaid}) سيتجاوز إجمالي سعر الطلب (${totalPrice}). الحد الأقصى لهذه الدفعة هو (${maxForThis}).`,
      updatedOrder: order
    };
  }

  const updatedTarget: OrderPaymentRecord = {
    ...oldPayment,
    amount: cleanAmount,
    date: date || oldPayment.date,
    paymentMethod: paymentMethod || oldPayment.paymentMethod,
    note: note !== undefined ? note.trim() : oldPayment.note,
    recordedBy: recordedBy || oldPayment.recordedBy
  };

  const updatedPayments = currentPayments.map((p, idx) => idx === targetIdx ? updatedTarget : p);
  const newRemaining = Math.max(0, parseFloat((totalPrice - newTotalPaid).toFixed(2)));

  const updatedOrder: Order = {
    ...order,
    totalPrice,
    deposit: newTotalPaid,
    paidAmount: newTotalPaid,
    remainingPrice: newRemaining,
    payments: updatedPayments,
    updatedAt: new Date().toISOString()
  };

  return {
    success: true,
    message: `تم تعديل الدفعة بنجاح إلى (${cleanAmount}). المتبقي الجديد: (${newRemaining}).`,
    updatedOrder
  };
}

/**
 * Deletes a payment record from an order and accurately recalculates remaining balance.
 * Rule: Remaining = Math.max(0, Total - Sum(Remaining Payments))
 */
export function deleteOrderPayment({
  workshopId,
  order,
  paymentId,
  userName = 'إدارة المشغل'
}: {
  workshopId: string;
  order: Order;
  paymentId: string;
  userName?: string;
}): {
  success: boolean;
  message: string;
  updatedOrder: Order;
} {
  assertWorkshopAccess(workshopId, 'حذف دفعة مالية من الطلب');

  if (order.workshopId && order.workshopId !== workshopId) {
    return {
      success: false,
      message: `حظر أمني: الطلب يتبع لمشغل آخر (${order.workshopId}).`,
      updatedOrder: order
    };
  }

  if (order.status === 'cancelled') {
    return {
      success: false,
      message: 'لا يمكن حذف دفعات مالية لطلب ملغي.',
      updatedOrder: order
    };
  }

  let currentPayments: OrderPaymentRecord[] = [];
  if (Array.isArray(order.payments)) {
    currentPayments = [...order.payments];
  } else if (order.deposit > 0) {
    currentPayments.push({
      id: paymentId,
      orderId: order.id,
      amount: Number(order.deposit),
      date: order.receivedDate || new Date().toISOString().slice(0, 10),
      paymentMethod: order.paymentMethod || 'card',
      recordedBy: userName,
      note: 'العربون الافتتاحي للطلب',
      createdAt: new Date().toISOString()
    });
  }

  const target = currentPayments.find(p => p.id === paymentId);
  if (!target) {
    return {
      success: false,
      message: 'لم يتم العثور على الدفعة المراد حذفها.',
      updatedOrder: order
    };
  }

  const updatedPayments = currentPayments.filter(p => p.id !== paymentId);
  const totalPrice = Math.max(0, parseFloat((Number(order.totalPrice) || 0).toFixed(2)));
  const newTotalPaid = parseFloat(updatedPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0).toFixed(2));
  const newRemaining = Math.max(0, parseFloat((totalPrice - newTotalPaid).toFixed(2)));

  const updatedOrder: Order = {
    ...order,
    totalPrice,
    deposit: newTotalPaid,
    paidAmount: newTotalPaid,
    remainingPrice: newRemaining,
    payments: updatedPayments,
    updatedAt: new Date().toISOString()
  };

  return {
    success: true,
    message: `تم حذف الدفعة (${target.amount}) بنجاح. المتبقي الجديد: (${newRemaining}).`,
    updatedOrder
  };
}
