import React, { useState, useEffect, useMemo } from 'react';
import {
  Wallet,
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
import { formatNumber, getCurrencySymbol } from '../utils/currency';
import { addOrderPayment, calculateOrderFinancials } from '../utils/orderFinancials';
import { getEffectiveWorkshopId } from '../utils/workshopAccessLayer';
import { getWhatsAppDirectUrl, normalizePhoneDigits } from '../utils/phoneUtils';
import { normalizeArabicText } from '../utils/searchUtils';
import { openSafeExternalUrl } from '../utils/navigationUtils';
import { savePendingWhatsAppMessage } from '../utils/whatsAppStorage';
import { toast } from './ui/ToastNotification';
import { PaymentVoucherModal } from './PaymentVoucherModal';
import { isShopFeatureEnabled } from '../utils/featureFlags';
import { Button, EmptyState, ModalShell, MoneyDisplay, OptionTile, StatStrip, StatusBadge } from './ui/DesignSystem';
import { GarmentMiniGlyph, resolveOrderGarmentKind } from './ui/GhurzahAestheticArt';
import posCashierBannerImg from '../assets/images/ghurza_pos_cashier_4k_1798351349738.jpg';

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
      `*المتبقي على الطلب:* ${remainingAfter > 0 ? `${formatNumber(remainingAfter)} ${currency}` : 'مدفوع بالكامل'}\n` +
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
        badge={<StatusBadge tone="amber" size="xs">كاشير المشغل</StatusBadge>}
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
            <div className="bg-[#E6ECEF]/55 dark:bg-[#264B53]/28 border border-[#B8C6CE] dark:border-[#345E67]/35 p-3 rounded-2xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-[#264B53] dark:text-[#A9B7C0] shrink-0" />
                <div className="text-xs">
                  <span className="font-black text-[#1E2B33] dark:text-[#F2F4F5]">
                    تم تسجيل السند بنجاح!
                  </span>
                  <span className="text-[#264B53] dark:text-[#A9B7C0] block text-[11px] font-bold">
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
            <div className="flex justify-center bg-stone-100 dark:bg-[#1E2B33] p-2.5 sm:p-6 rounded-2xl border border-stone-200 dark:border-[#334448]">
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
                    <span className={`tabular-nums inline-flex items-center gap-1 ${savedReceipt.remainingAfter > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                      {savedReceipt.remainingAfter > 0 ? (
                        `${formatNumber(savedReceipt.remainingAfter)} ${currency}`
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5 shrink-0" />
                          <span>مدفوع بالكامل</span>
                        </>
                      )}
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
            {/* 4K Luxury Concierge Cashier Banner (Split Uncropped Showcase) */}
            <div className="atelier-royal-stage group relative rounded-2xl overflow-hidden border border-[#E08A3C]/45 grid grid-cols-1 sm:grid-cols-12 items-stretch">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 inset-x-8 h-[1.5px] z-30 atelier-gold-hairline opacity-90"
              />
              <div className="order-2 sm:order-1 sm:col-span-8 relative z-10 px-4 py-3.5 sm:px-5 sm:py-4 flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <span className="inline-flex items-center gap-1.5 text-[10.5px] font-black tracking-wide text-[#F4BC78]">
                    <Wallet className="w-3.5 h-3.5 shrink-0" />
                    منضدة التحصيل الفوري — {effectiveShop?.name || 'دار غُرزة'}
                  </span>
                  <p className="text-xs sm:text-sm font-black text-[#FFFDF8] leading-snug line-clamp-2">
                    {selectedOrder
                      ? `تحصيل دفعة للعميل ${selectedOrder.clientName} (#${selectedOrder.orderNumber})`
                      : 'اختر طلباً لتحصيل الدفعة وإصدار سند قبض معتمد'}
                  </p>
                </div>
                <div className="shrink-0 rounded-xl bg-[#0C1920]/85 border border-[#F0A85E]/45 px-3 py-2 text-left">
                  <span className="block text-[10px] font-bold text-[#B3C4CC]">
                    {selectedOrder ? 'المتبقي للتحصيل' : 'طلبات بذمم مفتوحة'}
                  </span>
                  <strong className="text-xs sm:text-sm font-black text-[#F4BC78] tabular-nums">
                    {selectedOrder
                      ? `${formatNumber(fin.remainingPrice)} ${currency}`
                      : `${filteredOrders.length} طلب`}
                  </strong>
                </div>
              </div>
              <div className="order-1 sm:order-2 sm:col-span-4 atelier-gallery-stage relative aspect-[16/9] sm:aspect-auto sm:min-h-[126px] overflow-hidden shrink-0">
                <img
                  src={posCashierBannerImg}
                  alt="منضدة التحصيل والكاشير الفاخرة في الدار"
                  loading="eager"
                  decoding="async"
                  className="atelier-photo-crisp w-full h-full object-cover object-center group-hover:scale-[1.04]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none hidden sm:block absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#18323B] via-[#18323B]/45 to-transparent"
                />
                <span aria-hidden="true" className="atelier-gallery-mat z-10" />
              </div>
            </div>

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
                  <Search className="w-4 h-4 text-stone-400 dark:text-[#A9B7C0] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="مسح البحث"
                      className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg text-stone-400 hover:text-stone-700 dark:text-[#A9B7C0] dark:hover:text-white hover:bg-stone-200/70 dark:hover:bg-[#22353E] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="text-xs font-bold text-stone-700 dark:text-[#A9B7C0] flex flex-wrap items-center justify-between gap-2">
                  <span>الطلبات التي عليها رصيد متبقي:</span>
                  <span className="text-[11px] text-stone-400 dark:text-[#A9B7C0] font-normal">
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
                          className="w-full text-right p-3 bg-[#FFFCF5] dark:bg-[#244951] hover:bg-[#F5E9D0]/75 dark:hover:bg-[#264B53] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C]/75 dark:hover:border-[#E08A3C]/65 transition-colors motion-reduce:transition-none cursor-pointer flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 shadow-2xs"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="w-10 h-10 rounded-xl bg-[#1E2B33] border border-[#E08A3C]/45 text-[#F4DC9F] flex items-center justify-center shrink-0">
                              <GarmentMiniGlyph kind={resolveOrderGarmentKind(ord)} className="w-5 h-5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-black text-[#1E2B33] dark:text-white flex flex-wrap items-center gap-1.5">
                                <span className="break-words">{ord.clientName}</span>
                                <bdi dir="ltr" className="px-1.5 py-0.5 rounded-md bg-[#F0E2C6] dark:bg-[#141E26] text-[10px] text-[#1E2B33] dark:text-[#F0A85E] font-bold font-mono">
                                  #{ord.orderNumber}
                                </bdi>
                              </div>
                              <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0] flex flex-wrap items-center gap-2 mt-0.5">
                                <span>{ord.garmentType}</span>
                                <bdi className="font-mono text-xs" dir="ltr">
                                  {ord.clientPhone}
                                </bdi>
                              </div>
                            </div>
                          </div>

                          <div className="text-left shrink-0 tabular-nums">
                            <div className="text-xs font-black text-[#B94A58] dark:text-[#E87E8B]">
                              متبقي: <MoneyDisplay amount={ordFin.remainingPrice} unitClassName="text-xs font-bold" />
                            </div>
                            <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0]">
                              الإجمالي: <MoneyDisplay amount={ordFin.totalPrice} unitClassName="text-xs font-bold" />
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
                <div className="bg-[#FFFCF5] dark:bg-[#244951] p-3.5 rounded-2xl border border-[#E08A3C]/35 dark:border-[#345E67] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-xl bg-[#1E2B33] border border-[#E08A3C]/55 text-[#F4DC9F] flex items-center justify-center shrink-0">
                      <GarmentMiniGlyph kind={resolveOrderGarmentKind(selectedOrder)} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[#1E2B33] dark:text-white flex flex-wrap items-center gap-2">
                        <span className="break-words">{selectedOrder.clientName}</span>
                        <bdi dir="ltr" className="px-2 py-0.5 bg-[#F0E2C6] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#F0A85E] border border-[#DECDA6] dark:border-[#345E67] rounded-lg text-xs font-bold font-mono shrink-0">
                          #{selectedOrder.orderNumber}
                        </bdi>
                      </div>
                      <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0] mt-0.5 flex flex-wrap items-center gap-2">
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
                  columnsClassName="grid-cols-2 sm:grid-cols-3"
                  items={[
                    { label: 'إجمالي القيمة', value: <MoneyDisplay amount={fin.totalPrice} unitClassName="text-xs font-bold" /> },
                    { label: 'المدفوع مسبقاً', value: <MoneyDisplay amount={fin.totalPaid} unitClassName="text-xs font-bold" />, tone: 'emerald' },
                    { label: 'المتبقي المطلوب', value: <MoneyDisplay amount={fin.remainingPrice} unitClassName="text-xs font-bold" />, tone: fin.remainingPrice > 0 ? 'rose' : 'emerald' },
                  ]}
                />

                {/* Payment Amount Input + Quick Shortcuts */}
                <div id="guide-pos-amount-section" className="space-y-2 bg-[#FFFCF5] dark:bg-[#244951] p-4 rounded-2xl border border-[#DECDA6] dark:border-[#345E67]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-black text-[#1E2B33] dark:text-white">
                      مبلغ الدفعة المستلمة حالياً ({currency}):
                    </label>
                    {fin.remainingPrice > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleQuickAmount('full')}
                          className="!min-h-[44px] !px-3.5 !py-1.5 !text-xs !font-black !bg-[#E08A3C]/18 hover:!bg-[#E08A3C]/28 !text-[#7E5514] dark:!text-[#F4DC9F] !border-[#E08A3C]/70"
                        >
                          المبلغ كاملاً ({formatNumber(fin.remainingPrice)})
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleQuickAmount('half')}
                          className="!min-h-[44px] !px-3.5 !py-1.5 !text-xs"
                        >
                          50%
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleQuickAmount('quarter')}
                          className="!min-h-[44px] !px-3.5 !py-1.5 !text-xs"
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
                      className="kh-input w-full pl-12 pr-3 py-2.5 text-sm font-black font-mono tabular-nums focus:!border-[#E08A3C] focus:!ring-2 focus:!ring-[#E08A3C]/30"
                      autoFocus
                    />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-500 dark:text-[#A6BAC4]">
                      {currency}
                    </span>
                  </div>

                  {fin.remainingPrice > 0 && (
                    <div className="pt-1">
                      {paymentAmountError ? (
                        <div className="atelier-field-shake flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-300">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{paymentAmountError}</span>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between text-xs font-bold text-[#264B53] dark:text-[#A9B7C0] tabular-nums">
                          <span>المتبقي على العميل بعد هذه الدفعة:</span>
                          <span>
                            {remainingAfterPreview <= 0 ? (
                              <span className="inline-flex items-center gap-1">
                                <span>0 — سيصبح الطلب مسدداً بالكامل</span>
                                <Check className="w-3.5 h-3.5 shrink-0" />
                              </span>
                            ) : (
                              <MoneyDisplay amount={remainingAfterPreview} />
                            )}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-[#1E2B33] dark:text-white block">
                    طريقة الدفع:
                  </label>
                  <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'card', label: 'مدى / شبكة', icon: CreditCard },
                      { id: 'cash', label: 'نقداً (كاش)', icon: Wallet },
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
                          <Icon className={`w-3.5 h-3.5 shrink-0 ${isSel ? 'text-amber-400' : 'text-stone-500 dark:text-[#A9B7C0]'}`} />
                          <span>{method.label}</span>
                        </OptionTile>
                      );
                    })}
                  </div>
                </div>

                {/* Transaction Ref & Notes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0] block mb-1">
                      رقم العملية / المرجع (اختياري):
                    </label>
                    <input
                      type="text"
                      value={transactionRef}
                      onChange={(e) => setTransactionRef(e.target.value)}
                      placeholder="مثال: رقم تفويض الشبكة أو الحوالة"
                      className="kh-input w-full px-3 py-2 text-xs min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0] block mb-1">
                      ملاحظات أو بيان السند:
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="مثال: دفعة استلام، تسوية حساب"
                      className="kh-input w-full px-3 py-2 text-xs min-h-[44px]"
                    />
                  </div>
                </div>

                {/* Compact Pre-Confirmation Thermal Receipt Preview Strip (~64px) */}
                {fin.remainingPrice > 0 && (
                  <div
                    data-testid="quickpos-preconfirm-slip"
                    className="rounded-xl border border-dashed border-[#E08A3C]/70 dark:border-[#E08A3C]/45 bg-[#FBF3E2]/80 dark:bg-[#141E26] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 tabular-nums"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-[#1E2B33] text-[#F4DC9F] flex items-center justify-center shrink-0">
                        <Receipt className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-[#1E2B33] dark:text-[#F2F4F5] flex items-center gap-1.5 flex-wrap">
                          <span>معاينة السند الفوري</span>
                          <bdi dir="ltr" className="font-mono text-[#A65C1B] dark:text-[#F0A85E]">
                            #{selectedOrder.orderNumber}
                          </bdi>
                        </div>
                        <div className="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0] truncate">
                          الوسيلة:{' '}
                          {paymentMethod === 'card'
                            ? 'مدى / شبكة'
                            : paymentMethod === 'cash'
                            ? 'نقداً (كاش)'
                            : paymentMethod === 'transfer'
                            ? 'تحويل بنكي'
                            : 'تمارا / تابي'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 text-xs">
                      <div className="text-left">
                        <span className="block text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]">
                          المدفوع الآن
                        </span>
                        <strong className="text-sm font-black text-[#264B53] dark:text-[#A9B7C0]">
                          <MoneyDisplay amount={numericPaymentAmount} unitClassName="text-xs font-bold" />
                        </strong>
                      </div>
                      <span className="h-6 w-px bg-[#E08A3C]/40" aria-hidden="true" />
                      <div className="text-left">
                        <span className="block text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]">
                          المتبقي بعده
                        </span>
                        <strong
                          className={`text-sm font-black ${
                            remainingAfterPreview <= 0
                              ? 'text-[#264B53] dark:text-[#A9B7C0]'
                              : 'text-[#A65C1B] dark:text-[#F4DC9F]'
                          }`}
                        >
                          <MoneyDisplay amount={remainingAfterPreview} unitClassName="text-xs font-bold" />
                        </strong>
                      </div>
                    </div>
                  </div>
                )}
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
