import React, { useState, useEffect, useMemo } from 'react';
import {
  DollarSign,
  CreditCard,
  Printer,
  Search,
  Check,
  MessageCircle,
  Receipt,
  ArrowLeft,
  Sparkles,
  Layers,
  CheckCircle2,
  X,
  AlertCircle,
} from 'lucide-react';
import { Order, OrderPaymentRecord, TailorShop } from '../types';
import { getShopProfile, getCurrentUser } from '../utils/authStorage';
import { getCurrencySymbol } from '../utils/currency';
import { addOrderPayment, calculateOrderFinancials } from '../utils/orderFinancials';
import { getEffectiveWorkshopId } from '../utils/workshopAccessLayer';
import { getWhatsAppDirectUrl, normalizePhoneDigits } from '../utils/phoneUtils';
import { normalizeArabicText } from '../utils/searchUtils';
import { openSafeExternalUrl } from '../utils/navigationUtils';
import { savePendingWhatsAppMessage } from '../utils/whatsAppStorage';
import { toast } from './ui/ToastNotification';
import { PaymentVoucherModal } from './PaymentVoucherModal';
import { isShopFeatureEnabled } from '../utils/featureFlags';
import { Button, EmptyState, ModalShell, OptionTile, StatStrip, StatusBadge } from './ui/DesignSystem';

interface QuickPosModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders: Order[];
  onUpdateOrders: (updatedOrders: Order[]) => void;
  initialOrder?: Order | null;
  shop?: TailorShop;
}

export const QuickPosModal: React.FC<QuickPosModalProps> = ({
  isOpen,
  onClose,
  orders,
  onUpdateOrders,
  initialOrder = null,
  shop,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(initialOrder);
  const [paymentAmount, setPaymentAmount] = useState<number | ''>('');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'cash' | 'transfer' | 'tamara' | string>('card');
  const [transactionRef, setTransactionRef] = useState('');
  const [notes, setNotes] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [savedReceipt, setSavedReceipt] = useState<{
    receiptNumber: string;
    order: Order;
    payment: OrderPaymentRecord;
    remainingAfter: number;
  } | null>(null);
  const [isOfficialVoucherOpen, setIsOfficialVoucherOpen] = useState(false);

  const effectiveShop = useMemo(() => shop || getShopProfile(), [shop]);
  const whatsappEnabled = isShopFeatureEnabled(effectiveShop, 'whatsappAlerts');
  const currency = useMemo(() => getCurrencySymbol(), []);
  const currentUser = useMemo(() => getCurrentUser(), []);

  // Sync initial order
  useEffect(() => {
    if (isOpen) {
      setSavedReceipt(null);
      if (initialOrder) {
        setSelectedOrder(initialOrder);
        const fin = calculateOrderFinancials(initialOrder);
        setPaymentAmount(fin.remainingPrice > 0 ? fin.remainingPrice : '');
      } else {
        setSelectedOrder(null);
        setPaymentAmount('');
        setSearchQuery('');
      }
      setTransactionRef('');
      setNotes('');
    }
  }, [isOpen, initialOrder]);

  // Order financial calculation
  const fin = useMemo(() => {
    if (!selectedOrder) return { totalPrice: 0, totalPaid: 0, remainingPrice: 0, isFullyPaid: true };
    return calculateOrderFinancials(selectedOrder);
  }, [selectedOrder]);

  // Search filtered orders (orders with pending balances prioritized)
  const filteredOrders = useMemo(() => {
    if (!searchQuery.trim()) {
      return orders
        .filter((o) => o.status !== 'cancelled' && calculateOrderFinancials(o).remainingPrice > 0)
        .slice(0, 8);
    }
    const qNorm = normalizeArabicText(searchQuery);
    const qDigits = normalizePhoneDigits(searchQuery).replace(/\D/g, '');
    return orders
      .filter((o) => {
        if (o.status === 'cancelled') return false;
        const ordNum = normalizeArabicText(o.orderNumber);
        const clientName = normalizeArabicText(o.clientName);
        const clientPhoneDigits = normalizePhoneDigits(o.clientPhone || '').replace(/\D/g, '');
        return (
          ordNum.includes(qNorm) ||
          clientName.includes(qNorm) ||
          (qDigits.length > 0 && clientPhoneDigits.includes(qDigits))
        );
      })
      .slice(0, 10);
  }, [orders, searchQuery]);

  const numericPaymentAmount = useMemo(() => {
    if (paymentAmount === '' || paymentAmount === null || paymentAmount === undefined) return 0;
    const n = Number(paymentAmount);
    return Number.isFinite(n) ? parseFloat(n.toFixed(2)) : 0;
  }, [paymentAmount]);

  const paymentAmountError = useMemo(() => {
    if (!selectedOrder || selectedOrder.status === 'cancelled' || fin.remainingPrice <= 0) return null;
    if (paymentAmount === '' || numericPaymentAmount <= 0) {
      return 'أدخل مبلغ الدفعة أو اختر أحد أزرار التعبئة السريعة بالأعلى';
    }
    if (numericPaymentAmount > fin.remainingPrice) {
      return `المبلغ المدخل (${numericPaymentAmount} ${currency}) أكبر من المتبقي المستحق (${fin.remainingPrice} ${currency})`;
    }
    return null;
  }, [selectedOrder, fin.remainingPrice, paymentAmount, numericPaymentAmount, currency]);

  const remainingAfterPreview = useMemo(() => {
    return Math.max(0, parseFloat((fin.remainingPrice - numericPaymentAmount).toFixed(2)));
  }, [fin.remainingPrice, numericPaymentAmount]);

  const handleSelectOrder = (order: Order) => {
    setSelectedOrder(order);
    const orderFin = calculateOrderFinancials(order);
    setPaymentAmount(orderFin.remainingPrice > 0 ? orderFin.remainingPrice : '');
    setSavedReceipt(null);
  };

  const handleQuickAmount = (type: 'full' | 'half' | 'quarter') => {
    if (!selectedOrder) return;
    const remaining = fin.remainingPrice;
    if (remaining <= 0) return;

    if (type === 'full') {
      setPaymentAmount(remaining);
    } else if (type === 'half') {
      setPaymentAmount(Math.round((remaining / 2) * 100) / 100);
    } else if (type === 'quarter') {
      setPaymentAmount(Math.round((remaining / 4) * 100) / 100);
    }
  };

  const handleProcessPayment = () => {
    if (isProcessing) return;
    if (!selectedOrder) {
      toast.error('يرجى تحديد الطلب المراد سداد الدفعة له');
      return;
    }

    if (selectedOrder.status === 'cancelled') {
      toast.error('لا يمكن إضافة دفعات مالية لطلب ملغي');
      return;
    }

    if (fin.remainingPrice <= 0) {
      toast.error('هذا الطلب مسدد بالكامل بالفعل؛ لا يوجد متبقي للتحصيل');
      return;
    }

    const amountNum = parseFloat((Number(paymentAmount) || 0).toFixed(2));
    if (!amountNum || amountNum <= 0) {
      toast.error('يرجى إدخال مبلغ دفع صحيح أكبر من صفر');
      return;
    }

    if (amountNum > fin.remainingPrice) {
      toast.error(
        `المبلغ المدخل (${amountNum} ${currency}) يتجاوز المبلغ المتبقي المستحق (${fin.remainingPrice} ${currency})`
      );
      return;
    }

    setIsProcessing(true);

    try {
      const targetWorkshopId = selectedOrder.workshopId || getEffectiveWorkshopId(effectiveShop);
      const composedNote = notes.trim()
        ? `${notes.trim()}${transactionRef.trim() ? ` (مرجع: ${transactionRef.trim()})` : ''}`
        : transactionRef.trim()
        ? `رقم العملية: ${transactionRef.trim()}`
        : 'سداد عبر نقطة البيع السريعة';

      const result = addOrderPayment({
        workshopId: targetWorkshopId,
        order: selectedOrder,
        amount: amountNum,
        paymentMethod,
        recordedBy: currentUser?.name || effectiveShop?.ownerName || 'أمين الصندوق',
        note: composedNote,
      });

      if (!result.success || !result.payment) {
        toast.error(result.message || 'تعذر تسجيل الدفعة المالية');
        return;
      }

      const updatedOrder = result.updatedOrder;
      const updatedFin = calculateOrderFinancials(updatedOrder);
      const receiptNum =
        result.payment.voucherNumber || `REC-${Date.now().toString().slice(-6)}`;

      const updatedOrdersList = orders.map((o) =>
        o.id === selectedOrder.id ? updatedOrder : o
      );
      onUpdateOrders(updatedOrdersList);

      setSavedReceipt({
        receiptNumber: receiptNum,
        order: updatedOrder,
        payment: result.payment,
        remainingAfter: updatedFin.remainingPrice,
      });

      toast.success(`تم تسجيل سند القبض بمبلغ ${amountNum} ${currency} بنجاح!`);
    } catch (err: any) {
      toast.error(err?.message || 'غير مصرح بتسجيل هذه الدفعة المالية');
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePrintThermalReceipt = () => {
    window.print();
  };

  const handleSendWhatsAppReceipt = () => {
    if (!whatsappEnabled) {
      toast.error('ميزة تنبيهات ورسائل واتساب غير مفعّلة في باقة المشغل الحالية');
      return;
    }
    if (!savedReceipt) return;
    const { order, payment, remainingAfter } = savedReceipt;
    const clientPhone = order.clientPhone;
    if (!clientPhone) {
      toast.error('رقم هاتف العميل غير متوفر');
      return;
    }

    const methodLabels: Record<string, string> = {
      card: 'بطاقة مدى / شبكة',
      cash: 'نقداً (كاش)',
      transfer: 'تحويل بنكي',
      tamara: 'تمارا / تابي',
    };

    const msg =
      `*سند قبض إلكتروني - ${effectiveShop?.name || 'مشغل الخياطة'}*\n` +
      `--------------------------------\n` +
      `سند رقم: #${savedReceipt.receiptNumber}\n` +
      `العميل: ${order.clientName}\n` +
      `طلب رقم: #${order.orderNumber} (${order.garmentType})\n` +
      `التاريخ: ${payment.date}\n` +
      `--------------------------------\n` +
      `*المبلغ المستلم:* ${payment.amount} ${currency}\n` +
      `طريقة الدفع: ${methodLabels[payment.paymentMethod || 'card'] || payment.paymentMethod}\n` +
      `*المتبقي على الطلب:* ${remainingAfter > 0 ? `${remainingAfter} ${currency}` : 'مدفوع بالكامل ✓'}\n` +
      `--------------------------------\n` +
      `نشكركم لتعاملكم معنا ويسعدنا دائماً خدمتكم.`;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      savePendingWhatsAppMessage({
        orderId: order.id,
        orderNumber: order.orderNumber,
        clientName: order.clientName,
        clientPhone,
        message: msg,
        templateLabel: 'سند قبض سريع',
        workshopId: effectiveShop?.id,
      });
      toast.info('لا يوجد اتصال بالإنترنت — تم حفظ سند القبض في صندوق انتظار الواتساب');
      return;
    }

    const url = getWhatsAppDirectUrl(clientPhone, msg);
    if (url) {
      openSafeExternalUrl(url);
      toast.success('تم فتح واتساب لإرسال السند للعميل!');
    }
  };

  return (
    <>
      <ModalShell
        isOpen={isOpen}
        onClose={onClose}
        portal
        printable={Boolean(savedReceipt)}
        title={savedReceipt ? 'سند القبض الحراري المعتمد' : 'نقطة البيع وسندات القبض السريعة (POS)'}
        subtitle={
          savedReceipt
            ? 'تم تسجيل الدفعة بنجاح في حسابات المشغل والطلب'
            : 'تحصيل سريع للدفعات والمتبقي المالي مع إصدار فوري لسند 80mm'
        }
        icon={<Receipt className="w-5 h-5" />}
        badge={<StatusBadge tone="emerald" size="xs">كاشير المشغل ⚡</StatusBadge>}
        headerTone="navy"
        size="2xl"
        mobileFullScreen
        bodyClassName="p-3.5 sm:p-5 space-y-4"
        footer={
          !savedReceipt ? (
            <div className="w-full flex flex-col-reverse sm:flex-row items-center justify-between gap-2.5">
              <Button variant="secondary" size="md" onClick={onClose} className="w-full sm:w-auto">
                إلغاء
              </Button>
              {selectedOrder && (
                <Button
                  id="btn-pos-confirm-payment"
                  variant="success"
                  size="md"
                  loading={isProcessing}
                  disabled={
                    selectedOrder.status === 'cancelled' ||
                    fin.remainingPrice <= 0 ||
                    Boolean(paymentAmountError)
                  }
                  onClick={handleProcessPayment}
                  leftIcon={<Check className="w-4 h-4" />}
                  className="w-full sm:w-auto"
                >
                  {isProcessing
                    ? 'جاري تسجيل السند...'
                    : selectedOrder.status === 'cancelled'
                    ? 'الطلب ملغي'
                    : fin.remainingPrice <= 0
                    ? 'مسدد بالكامل'
                    : `تأكيد السداد وإصدار السند (${numericPaymentAmount} ${currency})`}
                </Button>
              )}
            </div>
          ) : undefined
        }
      >
        {/* VIEW 1: SUCCESSFUL THERMAL RECEIPT DISPLAY */}
        {savedReceipt ? (
          <div className="space-y-4">
            {/* Action Toolbar */}
            <div className="bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 p-3 rounded-2xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="text-xs">
                  <span className="font-black text-emerald-900 dark:text-emerald-200">
                    تم تسجيل السند بنجاح!
                  </span>
                  <span className="text-emerald-700 dark:text-emerald-300 block text-[11px]">
                    سند رقم #{savedReceipt.receiptNumber}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {whatsappEnabled && (
                  <Button
                    variant="success"
                    size="sm"
                    onClick={handleSendWhatsAppReceipt}
                    leftIcon={<MessageCircle className="w-4 h-4" />}
                    className="flex-1 sm:flex-none"
                  >
                    إرسال واتساب
                  </Button>
                )}
                <Button
                  variant="luxury"
                  size="sm"
                  onClick={() => setIsOfficialVoucherOpen(true)}
                  leftIcon={<Receipt className="w-4 h-4" />}
                  title="طباعة سند قبض مالي رسمي ومعتمد A4"
                  className="flex-1 sm:flex-none"
                >
                  سند قبض رسمي
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handlePrintThermalReceipt}
                  leftIcon={<Printer className="w-4 h-4 text-amber-400" />}
                  className="flex-1 sm:flex-none"
                >
                  طباعة 80mm
                </Button>
              </div>
            </div>

            {/* Thermal 80mm Receipt Box (Crisp White Paper Preserved for Print Fidelity) */}
            <div className="flex justify-center bg-stone-100 dark:bg-[#0F1B23] p-2.5 sm:p-6 rounded-2xl border border-stone-200 dark:border-[#334448]">
              <div
                id="tailor-thermal-receipt-print"
                className="thermal-receipt-paper bg-white border-2 border-dashed border-stone-400 p-3.5 sm:p-5 w-full max-w-[300px] shadow-md text-stone-900 font-mono text-xs flex flex-col space-y-2.5 rounded-lg"
                style={{ direction: 'rtl' }}
              >
                {/* Shop Header */}
                <div className="text-center border-b border-stone-300 pb-2.5 space-y-0.5">
                  <div className="font-black text-sm tracking-tight">{effectiveShop?.name || 'مشغل الخياطة'}</div>
                  <div className="text-[10px] text-stone-600">{effectiveShop?.address || 'مقر المشغل'}</div>
                  {effectiveShop?.phone && <div className="text-[10px] text-stone-600" dir="ltr">{effectiveShop.phone}</div>}
                  <div className="font-black text-xs text-stone-800 pt-1">*** سند قبض مالي ***</div>
                </div>

                {/* Receipt Meta */}
                <div className="text-[11px] space-y-1 border-b border-stone-300 pb-2">
                  <div className="flex justify-between">
                    <span className="text-stone-500">رقم السند:</span>
                    <span className="font-bold">#{savedReceipt.receiptNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">التاريخ:</span>
                    <span>{savedReceipt.payment.date}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">العميل:</span>
                    <span className="font-bold">{savedReceipt.order.clientName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">رقم الطلب:</span>
                    <span className="font-bold">#{savedReceipt.order.orderNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">الملبوس:</span>
                    <span>{savedReceipt.order.garmentType}</span>
                  </div>
                </div>

                {/* Payment Details */}
                <div className="bg-stone-50 p-2.5 rounded border border-stone-200 space-y-1.5 text-xs">
                  <div className="flex justify-between font-bold">
                    <span>المبلغ المستلم:</span>
                    <span className="text-emerald-700 text-sm font-black tabular-nums">{savedReceipt.payment.amount} {currency}</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-stone-600">
                    <span>طريقة الدفع:</span>
                    <span>
                      {savedReceipt.payment.paymentMethod === 'card'
                        ? 'بطاقة مدى / شبكة'
                        : savedReceipt.payment.paymentMethod === 'cash'
                        ? 'نقداً (كاش)'
                        : savedReceipt.payment.paymentMethod === 'transfer'
                        ? 'تحويل بنكي'
                        : savedReceipt.payment.paymentMethod === 'tamara'
                        ? 'تمارا / تابي'
                        : savedReceipt.payment.paymentMethod}
                    </span>
                  </div>
                  {savedReceipt.payment.note && (
                    <div className="text-[10px] text-stone-500 pt-1 border-t border-stone-200">
                      البيان: {savedReceipt.payment.note}
                    </div>
                  )}
                </div>

                {/* Summary of Order Balance */}
                <div className="text-[11px] space-y-1 border-b border-stone-300 pb-2">
                  <div className="flex justify-between text-stone-600">
                    <span>إجمالي الطلب:</span>
                    <span className="tabular-nums">{savedReceipt.order.totalPrice} {currency}</span>
                  </div>
                  <div className="flex justify-between text-stone-600">
                    <span>إجمالي المدفوع:</span>
                    <span className="tabular-nums">{savedReceipt.order.deposit} {currency}</span>
                  </div>
                  <div className="flex justify-between font-black text-xs pt-1 border-t border-stone-200">
                    <span>المتبقي بعد الدفعة:</span>
                    <span className={`tabular-nums ${savedReceipt.remainingAfter > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                      {savedReceipt.remainingAfter > 0 ? `${savedReceipt.remainingAfter} ${currency}` : 'مدفوع بالكامل ✓'}
                    </span>
                  </div>
                </div>

                {/* Cashier & Footer */}
                <div className="text-center text-[10px] text-stone-500 space-y-1 pt-1">
                  <div>أمين الصندوق: {savedReceipt.payment.recordedBy}</div>
                  <div className="font-bold text-stone-700">شكراً لاختياركم {effectiveShop?.name || 'مشغلنا'}</div>
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-2 pt-2">
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  setSavedReceipt(null);
                  setSelectedOrder(null);
                  setPaymentAmount('');
                }}
                leftIcon={<ArrowLeft className="w-4 h-4" />}
                className="w-full sm:w-auto"
              >
                تسجيل دفعة لطلب آخر
              </Button>
              <Button variant="primary" size="md" onClick={onClose} className="w-full sm:w-auto">
                إغلاق النافذة
              </Button>
            </div>
          </div>
        ) : (
          /* VIEW 2: ORDER SELECTION & PAYMENT FORM */
          <div className="space-y-4">
            {/* Order Selection / Search (If no order selected) */}
            {!selectedOrder ? (
              <div id="guide-pos-order-select" className="space-y-3">
                <div className="relative">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث برقم الطلب، اسم العميل، أو رقم الجوال..."
                    className="kh-input w-full pl-9 pr-10 py-2.5 text-xs sm:text-sm font-medium"
                    autoFocus
                  />
                  <Search className="w-4 h-4 text-stone-400 dark:text-[#93A1AA] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="مسح البحث"
                      className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg text-stone-400 hover:text-stone-700 dark:text-[#93A1AA] dark:hover:text-white hover:bg-stone-200/70 dark:hover:bg-[#22353E] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="text-xs font-bold text-stone-700 dark:text-[#C5CDD2] flex flex-wrap items-center justify-between gap-2">
                  <span>الطلبات التي عليها رصيد متبقي:</span>
                  <span className="text-[11px] text-stone-400 dark:text-[#93A1AA] font-normal">
                    اختر الطلب لتحصيل الدفعة
                  </span>
                </div>

                <div className="space-y-2 max-h-[320px] overflow-y-auto overscroll-contain">
                  {filteredOrders.length > 0 ? (
                    filteredOrders.map((ord) => {
                      const ordFin = calculateOrderFinancials(ord);
                      return (
                        <button
                          key={ord.id}
                          type="button"
                          onClick={() => handleSelectOrder(ord)}
                          className="w-full text-right p-3 bg-[#F9F3E6] dark:bg-[#0F1B23] hover:bg-amber-50/90 dark:hover:bg-[#22353E] rounded-2xl border border-[#C9B99B] dark:border-[#304750] hover:border-[#CC7233]/75 dark:hover:border-[#E5944D]/65 transition-colors motion-reduce:transition-none cursor-pointer flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 shadow-2xs"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="w-9 h-9 rounded-xl bg-[#143C42] text-amber-300 flex items-center justify-center font-bold text-xs shrink-0 tabular-nums">
                              <bdi dir="ltr">#{ord.orderNumber.slice(-3)}</bdi>
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-black text-stone-900 dark:text-white flex flex-wrap items-center gap-1.5">
                                <span className="break-words">{ord.clientName}</span>
                                <bdi dir="ltr" className="text-[10px] text-[#52585D] dark:text-[#93A1AA] font-normal font-mono">
                                  #{ord.orderNumber}
                                </bdi>
                              </div>
                              <div className="text-[11px] text-[#52585D] dark:text-[#93A1AA] flex flex-wrap items-center gap-2 mt-0.5">
                                <span>{ord.garmentType}</span>
                                <bdi className="font-mono text-[10px]" dir="ltr">
                                  {ord.clientPhone}
                                </bdi>
                              </div>
                            </div>
                          </div>

                          <div className="text-left shrink-0 tabular-nums">
                            <div className="text-xs font-black text-rose-700 dark:text-rose-400">
                              متبقي: {ordFin.remainingPrice} {currency}
                            </div>
                            <div className="text-[10px] text-[#52585D] dark:text-[#93A1AA]">
                              الإجمالي: {ordFin.totalPrice} {currency}
                            </div>
                          </div>
                        </button>
                      );
                    })
                  ) : (
                    <EmptyState
                      icon={<Receipt className="w-6 h-6" />}
                      title="لا توجد طلبات مطابقة"
                      description="لا توجد طلبات مطابقة للبحث أو جميع الطلبات مدفوعة بالكامل."
                    />
                  )}
                </div>
              </div>
            ) : (
              /* Selected Order Details & Payment inputs */
              <div className="space-y-4">
                {/* Selected Order Summary Banner */}
                <div className="bg-[#F9F3E6] dark:bg-[#0F1B23] p-3.5 rounded-2xl border border-[#CC7233]/35 dark:border-[#E5944D]/35 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-xl bg-[#154A52] text-[#F0B173] flex items-center justify-center font-bold text-xs shrink-0 tabular-nums">
                      <bdi dir="ltr">#{selectedOrder.orderNumber.slice(-3)}</bdi>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-stone-900 dark:text-white flex flex-wrap items-center gap-2">
                        <span className="break-words">{selectedOrder.clientName}</span>
                        <bdi dir="ltr" className="px-2 py-0.5 bg-[#ECE2CE] dark:bg-[#22353E] text-[#154A52] dark:text-[#F0B173] border border-[#C9B99B] dark:border-[#3E5358] rounded-lg text-[10px] font-bold font-mono shrink-0">
                          #{selectedOrder.orderNumber}
                        </bdi>
                      </div>
                      <div className="text-[11px] text-[#52585D] dark:text-[#93A1AA] mt-0.5 flex flex-wrap items-center gap-2">
                        <span>{selectedOrder.garmentType}</span>
                        <bdi className="font-mono" dir="ltr">
                          {selectedOrder.clientPhone}
                        </bdi>
                      </div>
                    </div>
                  </div>

                  {!initialOrder && (
                    <Button variant="outline" size="sm" onClick={() => setSelectedOrder(null)}>
                      تبديل الطلب
                    </Button>
                  )}
                </div>

                {/* Financial Metrics Strip */}
                <StatStrip
                  columnsClassName="grid-cols-1 xs:grid-cols-3"
                  items={[
                    { label: 'إجمالي القيمة', value: `${fin.totalPrice} ${currency}` },
                    { label: 'المدفوع مسبقاً', value: `${fin.totalPaid} ${currency}`, tone: 'emerald' },
                    { label: 'المتبقي المطلوب', value: `${fin.remainingPrice} ${currency}`, tone: fin.remainingPrice > 0 ? 'rose' : 'emerald' },
                  ]}
                />

                {/* Payment Amount Input + Quick Shortcuts */}
                <div id="guide-pos-amount-section" className="space-y-2 bg-[#F9F3E6] dark:bg-[#0F1B23] p-3.5 rounded-2xl border border-[#C9B99B] dark:border-[#304750]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-black text-stone-900 dark:text-white">
                      مبلغ الدفعة المستلمة حالياً ({currency}):
                    </label>
                    {fin.remainingPrice > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleQuickAmount('full')}
                          className="!min-h-[36px] sm:!min-h-[30px] !px-2.5 !py-1 !text-[11px] text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/35"
                        >
                          كامل المتبقي ({fin.remainingPrice})
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleQuickAmount('half')}
                          className="!min-h-[36px] sm:!min-h-[30px] !px-2.5 !py-1 !text-[11px]"
                        >
                          50%
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleQuickAmount('quarter')}
                          className="!min-h-[36px] sm:!min-h-[30px] !px-2.5 !py-1 !text-[11px]"
                        >
                          25%
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="relative">
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={paymentAmount}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '') {
                          setPaymentAmount('');
                        } else {
                          const parsed = parseFloat(raw);
                          setPaymentAmount(Number.isNaN(parsed) ? '' : Math.max(0, parsed));
                        }
                      }}
                      placeholder="أدخل المبلغ..."
                      className="kh-input w-full pl-12 pr-3 py-2.5 text-sm font-black font-mono tabular-nums"
                      autoFocus
                    />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-500 dark:text-[#93A1AA]">
                      {currency}
                    </span>
                  </div>

                  {fin.remainingPrice > 0 && (
                    <div className="pt-1">
                      {paymentAmountError ? (
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{paymentAmountError}</span>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between text-[11px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                          <span>المتبقي على العميل بعد هذه الدفعة:</span>
                          <span>
                            {remainingAfterPreview <= 0
                              ? '0 — سيصبح الطلب مسدداً بالكامل ✓'
                              : `${remainingAfterPreview} ${currency}`}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-stone-900 dark:text-white block">
                    طريقة الدفع:
                  </label>
                  <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'card', label: 'مدى / شبكة', icon: CreditCard },
                      { id: 'cash', label: 'نقداً (كاش)', icon: DollarSign },
                      { id: 'transfer', label: 'تحويل بنكي', icon: Layers },
                      { id: 'tamara', label: 'تمارا / تابي', icon: Sparkles },
                    ].map((method) => {
                      const Icon = method.icon;
                      const isSel = paymentMethod === method.id;
                      return (
                        <OptionTile
                          key={method.id}
                          selected={isSel}
                          tone="navy"
                          onClick={() => setPaymentMethod(method.id)}
                          className="p-2.5 text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                          <Icon className={`w-3.5 h-3.5 shrink-0 ${isSel ? 'text-amber-400' : 'text-stone-500 dark:text-[#93A1AA]'}`} />
                          <span>{method.label}</span>
                        </OptionTile>
                      );
                    })}
                  </div>
                </div>

                {/* Transaction Ref & Notes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-stone-600 dark:text-[#93A1AA] block mb-1">
                      رقم العملية / المرجع (اختياري):
                    </label>
                    <input
                      type="text"
                      value={transactionRef}
                      onChange={(e) => setTransactionRef(e.target.value)}
                      placeholder="مثال: رقم تفويض الشبكة أو الحوالة"
                      className="kh-input w-full px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-stone-600 dark:text-[#93A1AA] block mb-1">
                      ملاحظات أو بيان السند:
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="مثال: دفعة استلام، تسوية حساب"
                      className="kh-input w-full px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </ModalShell>

      {/* Official Payment Receipt Voucher Modal */}
      {isOfficialVoucherOpen && savedReceipt && (
        <PaymentVoucherModal
          isOpen={isOfficialVoucherOpen}
          onClose={() => setIsOfficialVoucherOpen(false)}
          order={savedReceipt.order}
          paymentRecord={savedReceipt.payment}
          shop={effectiveShop || undefined}
        />
      )}
    </>
  );
};
