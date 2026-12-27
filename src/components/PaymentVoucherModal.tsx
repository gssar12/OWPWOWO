import React, { useEffect, useState } from 'react';
import { Printer, MessageCircle, Receipt, Copy, Check, Palette } from 'lucide-react';
import { Order, OrderPaymentRecord, TailorShop } from '../types';
import { getShopProfile } from '../utils/authStorage';
import { getCurrencySymbol, getActiveCurrency, CURRENCIES } from '../utils/currency';
import {
  calculateOrderFinancials,
  formatRemainingBalanceReminderText,
} from '../utils/orderFinancials';
import { amountToArabicWords } from '../utils/arabicNumberWords';
import { getWhatsAppDirectUrl } from '../utils/phoneUtils';
import { openSafeExternalUrl } from '../utils/navigationUtils';
import { TailorLogoMark } from './AppLogo';
import {
  generatePaymentVoucherText,
  savePendingWhatsAppMessage,
} from '../utils/whatsAppStorage';
import { toast } from './ui/ToastNotification';
import { copyTextToClipboard } from '../utils/clipboard';
import { Button, ModalShell } from './ui/DesignSystem';
import { calculateVatBreakdown, generateZatcaQrDataUrl } from '../utils/zatcaQr';
import { isShopFeatureEnabled } from '../utils/featureFlags';
import { getWorkshopPreferences, WorkshopPreferences } from '../utils/themeStorage';
import { normalizePaymentMethodLabel } from '../utils/reportPrintAndExport';

type VoucherPaperTheme = 'atelier' | 'parchment' | 'monochrome';

const VOUCHER_THEME_STORAGE_KEY = 'ghorzah_invoice_theme_v1';

const VOUCHER_THEME_CONFIG: Record<
  VoucherPaperTheme,
  {
    label: string;
    paperBg: string;
    topRule: string;
    subRule: string;
    subtleSurface: string;
    bannerBg: string;
    bannerText: string;
    accentText: string;
    accentBorder: string;
    progressBar: string;
  }
> = {
  atelier: {
    label: 'كحلي وبرونزي',
    paperBg: 'bg-white',
    topRule: 'border-t-4 border-[#1E2B33]',
    subRule: 'border-b border-[#B87542]/45',
    subtleSurface: 'bg-[#F8FAFC]',
    bannerBg: 'bg-[#1E2B33]',
    bannerText: 'text-white',
    accentText: 'text-[#8B5128]',
    accentBorder: 'border-[#D4DEE5]',
    progressBar: 'bg-[#1B5363]',
  },
  parchment: {
    label: 'تراثي دافئ',
    paperBg: 'bg-[#FBF3E2]',
    topRule: 'border-t-4 border-[#4A2E1B]',
    subRule: 'border-b border-[#B87542]/50',
    subtleSurface: 'bg-[#FBF3E2]',
    bannerBg: 'bg-[#3E2723]',
    bannerText: 'text-[#FDF8F0]',
    accentText: 'text-[#78350F]',
    accentBorder: 'border-[#DDD3C3]',
    progressBar: 'bg-[#9A5B25]',
  },
  monochrome: {
    label: 'رسمي (أبيض وأسود)',
    paperBg: 'bg-white',
    topRule: 'border-t-4 border-slate-950',
    subRule: 'border-b border-slate-300',
    subtleSurface: 'bg-slate-50',
    bannerBg: 'bg-slate-900',
    bannerText: 'text-white',
    accentText: 'text-slate-900',
    accentBorder: 'border-slate-300',
    progressBar: 'bg-slate-900',
  },
};

function readSavedVoucherTheme(): VoucherPaperTheme {
  try {
    const saved = localStorage.getItem(VOUCHER_THEME_STORAGE_KEY);
    if (saved === 'atelier' || saved === 'parchment' || saved === 'monochrome') return saved;
  } catch {
    // Ignore storage read failures
  }
  return 'atelier';
}

function formatMoneyNum(amount: number): string {
  const num = Number.isFinite(amount) ? amount : 0;
  return num.toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

interface PaymentVoucherModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
  paymentRecord?: OrderPaymentRecord | null;
  amountOverride?: number;
  paymentMethodOverride?: string;
  notesOverride?: string;
  shop?: TailorShop;
}

export const PaymentVoucherModal: React.FC<PaymentVoucherModalProps> = ({
  isOpen,
  onClose,
  order,
  paymentRecord,
  amountOverride,
  paymentMethodOverride,
  notesOverride,
  shop: propShop,
}) => {
  const [zatcaQrUrl, setZatcaQrUrl] = useState<string>('');
  const [paperTheme, setPaperTheme] = useState<VoucherPaperTheme>(() => readSavedVoucherTheme());
  const [copiedVoucherText, setCopiedVoucherText] = useState(false);
  const [copiedReminder, setCopiedReminder] = useState(false);
  const [workshopPrefs, setWorkshopPrefs] = useState<WorkshopPreferences>(() =>
    getWorkshopPreferences()
  );

  const shop: TailorShop | null = propShop || getShopProfile();
  const whatsappEnabled = isShopFeatureEnabled(shop, 'whatsappAlerts');
  const currency = getCurrencySymbol();
  const themeTokens = VOUCHER_THEME_CONFIG[paperTheme];

  const financials = order
    ? calculateOrderFinancials(order)
    : {
        totalPrice: 0,
        totalPaid: 0,
        remainingPrice: 0,
        isFullyPaid: true,
        paymentsCount: 0,
        paymentProgress: 100,
      };

  const voucherAmount = order
    ? amountOverride !== undefined
      ? amountOverride
      : paymentRecord
      ? paymentRecord.amount
      : financials.totalPaid || financials.totalPrice
    : 0;

  const vatInfo = calculateVatBreakdown(voucherAmount);
  const voucherDate = paymentRecord?.date || new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (isOpen) {
      setWorkshopPrefs(getWorkshopPreferences());
      setPaperTheme(readSavedVoucherTheme());
    }
    const onPrefsChange = () => setWorkshopPrefs(getWorkshopPreferences());
    window.addEventListener('workshopPrefsChange', onPrefsChange);
    return () => window.removeEventListener('workshopPrefsChange', onPrefsChange);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !order) {
      setZatcaQrUrl('');
      return;
    }
    let cancelled = false;
    generateZatcaQrDataUrl({
      sellerName: shop?.name || 'غُرزة للخياطة',
      vatNumber: shop?.taxNumber?.trim() || '300000000000003',
      timestampIso: `${voucherDate}T12:00:00Z`,
      totalWithVat: vatInfo.totalInclusive,
      vatAmount: vatInfo.vatAmount,
    })
      .then((url) => {
        if (!cancelled) setZatcaQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setZatcaQrUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    order?.id,
    voucherDate,
    shop?.name,
    shop?.taxNumber,
    vatInfo.totalInclusive,
    vatInfo.vatAmount,
  ]);

  if (!order) return null;

  const voucherMethod =
    paymentMethodOverride || paymentRecord?.paymentMethod || order.paymentMethod || 'cash';
  const voucherNumber =
    paymentRecord?.voucherNumber ||
    `REC-${order.orderNumber}-${String(order.payments?.length || 1).padStart(2, '0')}`;
  const receiverName = paymentRecord?.receiverName || paymentRecord?.recordedBy || 'محاسب المشغل';
  const voucherNotes = notesOverride || paymentRecord?.note || '';
  const paymentMethodLabel = normalizePaymentMethodLabel(voucherMethod);

  const activeCurr = getActiveCurrency();
  const currInfo = CURRENCIES[activeCurr] || CURRENCIES.YER;
  const subCurrencyName = activeCurr === 'SAR' ? 'هللة' : activeCurr === 'USD' ? 'سنت' : 'فلس';
  const arabicWords = amountToArabicWords(voucherAmount, currInfo.name, subCurrencyName);
  const hasTaxReg = Boolean(shop?.taxNumber?.trim());

  const handleSelectTheme = (nextTheme: VoucherPaperTheme) => {
    setPaperTheme(nextTheme);
    try {
      localStorage.setItem(VOUCHER_THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage write failures
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleCopyVoucherText = async () => {
    const text = generatePaymentVoucherText({
      order,
      shop,
      voucherNumber,
      voucherAmount,
      paymentMethodLabel,
      voucherDate,
    });
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedVoucherText(true);
      toast.success('تم نسخ نص سند القبض بنجاح');
      setTimeout(() => setCopiedVoucherText(false), 2000);
    } else {
      toast.error('تعذر النسخ التلقائي إلى الحافظة');
    }
  };

  const handleCopyBalanceReminder = async () => {
    if (!order || order.status === 'cancelled' || financials.remainingPrice <= 0) return;
    const text = formatRemainingBalanceReminderText({
      clientName: order.clientName,
      orderNumber: order.orderNumber,
      remainingAmount: financials.remainingPrice,
      currencySymbol: currency,
    });
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedReminder(true);
      toast.success('تم نسخ تذكير المتبقي إلى الحافظة');
      setTimeout(() => setCopiedReminder(false), 2000);
    } else {
      toast.error('تعذر النسخ التلقائي إلى الحافظة');
    }
  };

  const handleShareWhatsApp = () => {
    if (!whatsappEnabled) {
      toast.error('ميزة تنبيهات ورسائل واتساب غير مفعّلة في باقة المشغل الحالية');
      return;
    }
    if (!order.clientPhone) {
      toast.error('لا يوجد رقم جوال مسجل لهذا العميل');
      return;
    }
    const msg = generatePaymentVoucherText({
      order,
      shop,
      voucherNumber,
      voucherAmount,
      paymentMethodLabel,
      voucherDate,
    });

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      savePendingWhatsAppMessage({
        orderId: order.id,
        orderNumber: order.orderNumber,
        clientName: order.clientName,
        clientPhone: order.clientPhone,
        message: msg,
        templateLabel: 'سند قبض مالي رسمي',
        workshopId: shop?.id,
      });
      toast.info('لا يوجد اتصال بالإنترنت — تم حفظ سند القبض في صندوق انتظار الواتساب');
      return;
    }

    const url = getWhatsAppDirectUrl(order.clientPhone, msg);
    if (url) {
      openSafeExternalUrl(url);
      toast.success('جاري إرسال سند القبض الرسمي عبر واتساب...', order.clientName);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      portal
      printable
      size="2xl"
      mobileFullScreen
      headerTone="navy"
      title="سند قبض مالي رسمي ومعتمد"
      subtitle={<span className="font-mono text-amber-300/90">{voucherNumber}</span>}
      icon={<Receipt className="w-4 h-4 text-amber-400" />}
      headerActions={
        <div className="flex items-center gap-1.5 flex-wrap justify-end">
          <Button
            type="button"
            size="sm"
            variant="luxury"
            onClick={handlePrint}
            leftIcon={<Printer className="w-3.5 h-3.5" />}
            className="shrink-0 min-h-[38px] sm:min-h-0"
          >
            <span className="sm:hidden">طباعة</span>
            <span className="hidden sm:inline">طباعة السند</span>
          </Button>
          {whatsappEnabled && order.clientPhone && (
            <Button
              type="button"
              size="sm"
              variant="success"
              onClick={handleShareWhatsApp}
              leftIcon={<MessageCircle className="w-3.5 h-3.5" />}
              title="إرسال سند القبض عبر واتساب"
              className="shrink-0 min-h-[38px] sm:min-h-0"
            >
              <span>واتساب</span>
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={handleCopyVoucherText}
            leftIcon={
              copiedVoucherText ? (
                <Check className="w-3.5 h-3.5 text-emerald-300" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )
            }
            className="!bg-white/10 hover:!bg-white/20 !text-white border !border-white/15 shrink-0 min-h-[38px] sm:min-h-0"
            title="نسخ نص السند"
          >
            <span>{copiedVoucherText ? 'تم النسخ' : 'نسخ النص'}</span>
          </Button>
        </div>
      }
      bodyClassName="p-0 bg-[#E6DBC7] dark:bg-[#0B141B] print:bg-white"
    >
      {/* Interactive Theme Bar (Never Printed) */}
      <div className="no-print sm:sticky sm:top-0 z-20 px-3 sm:px-6 py-2 bg-[#F0E2C6] dark:bg-[#141E26] border-b border-[#D1BC8E] dark:border-[#345E67] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden md:inline text-xs font-bold text-[#7A6B50] dark:text-[#F2F4F5]">
            معاينة وطباعة سند القبض المالي الرسمي
          </span>
          {order.status !== 'cancelled' && financials.remainingPrice > 0 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleCopyBalanceReminder}
              leftIcon={
                copiedReminder ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#A65C1B] dark:text-[#F0A85E]" />
                )
              }
              title="نسخ تذكير لطيف بالمتبقي للحافظة فقط"
              className="min-h-[36px] sm:min-h-[32px] text-[11px] whitespace-nowrap"
            >
              {copiedReminder ? 'تم النسخ' : 'نسخ تذكير بالمتبقي'}
            </Button>
          )}
        </div>
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#DDD0B8] dark:bg-[#244951] border border-[#D1BC8E] dark:border-[#345E67] shrink-0 overflow-x-auto no-scrollbar max-w-full"
          aria-label="نمط ورق السند"
        >
          <Palette className="w-3.5 h-3.5 text-[#7A6B50] dark:text-[#A9B7C0] mr-1.5 shrink-0" />
          {(Object.keys(VOUCHER_THEME_CONFIG) as VoucherPaperTheme[]).map((themeKey) => (
            <button
              key={themeKey}
              type="button"
              onClick={() => handleSelectTheme(themeKey)}
              className={`px-2.5 py-1.5 sm:py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] sm:min-h-0 ${
                paperTheme === themeKey
                  ? 'bg-[#FFFCF5] dark:bg-[#141E26] text-[#1E2B33] dark:text-white shadow-2xs'
                  : 'text-[#7A6B50] dark:text-[#A9B7C0] hover:text-[#1E2B33] dark:hover:text-white'
              }`}
            >
              {VOUCHER_THEME_CONFIG[themeKey].label}
            </button>
          ))}
        </div>
      </div>

      {/* Printable Voucher Document */}
      <div className="p-2.5 sm:p-6 print:p-0">
        <div
          id="printable-payment-voucher"
          className={`print-paper-surface max-w-[760px] mx-auto ${themeTokens.paperBg} ${themeTokens.topRule} border border-slate-200/90 shadow-lg print:border-0 print:shadow-none text-slate-900 overflow-hidden`}
        >
          <div className="p-3.5 sm:p-8 space-y-5 sm:space-y-6">
            {/* 1. EDITORIAL VOUCHER HEADER */}
            <header
              className={`print-avoid-break pb-5 ${themeTokens.subRule} flex flex-col sm:flex-row sm:items-start justify-between gap-5`}
            >
              <div className="flex items-start gap-3.5 min-w-0 flex-1">
                {workshopPrefs.printLogo && (
                  <div
                    className="w-14 h-14 rounded-xl ghorzah-logo-box flex items-center justify-center shrink-0 border border-amber-500/70 shadow-xs"
                    style={{
                      background:
                        'linear-gradient(145deg, #071324 0%, #0F2344 60%, #050D18 100%)',
                    }}
                  >
                    <TailorLogoMark className="w-8 h-8" isDark={true} />
                  </div>
                )}
                <div className="min-w-0 space-y-1">
                  <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight break-words leading-tight">
                    {shop?.name || 'غُرزة للخياطة'}
                  </h1>
                  <p className="text-xs font-semibold text-slate-600">
                    {shop?.tagline || 'للخياطة الرفيعة والأزياء الراقية'}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-600 pt-1">
                    {(shop?.city || shop?.address) && (
                      <span>{[shop.city, shop.address].filter(Boolean).join(' · ')}</span>
                    )}
                    {shop?.phone && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-mono" dir="ltr">
                          {shop.phone}
                        </span>
                      </>
                    )}
                    {shop?.commercialReg && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-mono font-bold text-slate-800">
                          س.ت {shop.commercialReg}
                        </span>
                      </>
                    )}
                    {shop?.taxNumber && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-mono font-bold text-slate-800">
                          ضريبي {shop.taxNumber}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Voucher Metadata Ledger */}
              <div
                className={`shrink-0 sm:min-w-[245px] ${themeTokens.subtleSurface} border ${themeTokens.accentBorder} p-3.5 space-y-1.5 text-xs`}
              >
                <div className="border-b border-slate-300/70 pb-1.5 flex items-center justify-between gap-2">
                  <span className="font-black text-slate-950 text-[13px]">سند قبض مالي</span>
                  <span className="text-[10px] font-bold text-emerald-700">معتمد</span>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                  <span className="text-slate-500">رقم السند</span>
                  <strong className="font-mono text-left font-black text-slate-950 tabular-nums">
                    <bdi dir="ltr">{voucherNumber}</bdi>
                  </strong>

                  <span className="text-slate-500">تاريخ القبض</span>
                  <strong className="text-left font-bold text-slate-800 tabular-nums">
                    <bdi dir="ltr">{voucherDate}</bdi>
                  </strong>

                  <span className="text-slate-500">رقم الطلب</span>
                  <strong className={`font-mono text-left font-black tabular-nums ${themeTokens.accentText}`}>
                    <bdi dir="ltr">#{order.orderNumber}</bdi>
                  </strong>

                  <span className="text-slate-500">طريقة السداد</span>
                  <strong className="text-left font-bold text-slate-900">
                    {paymentMethodLabel}
                  </strong>
                </div>
              </div>
            </header>

            {/* 2. PROMINENT AMOUNT & ARABIC WORDS BANNER */}
            <section
              className={`print-avoid-break border ${themeTokens.accentBorder} overflow-hidden`}
            >
              <div
                className={`${themeTokens.bannerBg} ${themeTokens.bannerText} px-4 py-3.5 flex flex-wrap items-center justify-between gap-3`}
              >
                <div>
                  <span className="text-[11px] opacity-80 block font-semibold">
                    المبلغ المستلم بموجب هذا السند
                  </span>
                  <div className="text-2xl sm:text-3xl font-black font-mono tabular-nums tracking-tight mt-0.5">
                    {formatMoneyNum(voucherAmount)}{' '}
                    <span className="text-sm font-bold opacity-90">{currency}</span>
                  </div>
                </div>
                <div className="text-right sm:text-left">
                  <span className="text-[11px] opacity-80 block font-semibold">وسيلة التحصيل</span>
                  <strong className="text-sm font-black mt-0.5 block">{paymentMethodLabel}</strong>
                </div>
              </div>

              <div className={`${themeTokens.subtleSurface} px-4 py-2.5 border-t border-slate-200/70 text-xs flex flex-wrap items-baseline gap-2`}>
                <span className="font-bold text-slate-500 shrink-0">فقط وقدره (كتابةً):</span>
                <strong className="font-black text-slate-950 leading-relaxed">{arabicWords}</strong>
              </div>
            </section>

            {/* 3. LEGAL ACCOUNTING DECLARATION LINES */}
            <section className="print-avoid-break space-y-3 text-xs sm:text-sm text-slate-800">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 border-b border-dashed border-slate-300 pb-2.5">
                <span className="font-bold text-slate-500 shrink-0">استلمنا من المكرم / المكرمة:</span>
                <strong className="text-slate-950 font-black text-sm sm:text-base flex-1 min-w-[150px] break-words">
                  {order.clientName}
                </strong>
                {order.clientPhone && (
                  <span className="font-mono text-xs font-semibold text-slate-600 shrink-0" dir="ltr">
                    {order.clientPhone}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 border-b border-dashed border-slate-300 pb-2.5">
                <span className="font-bold text-slate-500 shrink-0">وذلك مقابل:</span>
                <span className="text-slate-900 font-semibold flex-1 min-w-[170px] break-words">
                  دفعة مالية لحساب طلب رقم{' '}
                  <strong className={`font-mono font-black ${themeTokens.accentText}`}>
                    <bdi dir="ltr">#{order.orderNumber}</bdi>
                  </strong>{' '}
                  — {order.garmentType || 'تفصيل وتصميم'}
                  {voucherNotes ? ` (${voucherNotes})` : ''}
                </span>
              </div>

              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 border-b border-dashed border-slate-300 pb-2.5">
                <span className="font-bold text-slate-500 shrink-0">الموظف المستلم:</span>
                <strong className="text-slate-900 font-bold">{receiverName}</strong>
              </div>
            </section>

            {/* 4. LINKED ORDER FINANCIAL STATEMENT + PROGRESS */}
            <section className={`print-avoid-break border ${themeTokens.accentBorder} bg-white`}>
              <div className="grid grid-cols-1 xs:grid-cols-3 divide-y xs:divide-y-0 xs:divide-x xs:divide-x-reverse divide-slate-200 text-center text-xs">
                <div className="p-3">
                  <span className="text-slate-500 text-[11px] block">إجمالي قيمة الطلب</span>
                  <strong className="text-slate-950 font-mono font-black text-sm sm:text-base block mt-0.5 tabular-nums">
                    {formatMoneyNum(financials.totalPrice)} {currency}
                  </strong>
                </div>

                <div className={`p-3 ${themeTokens.subtleSurface}`}>
                  <span className="text-emerald-700 text-[11px] font-bold block">
                    إجمالي المدفوع حتى الآن
                  </span>
                  <strong className="text-emerald-800 font-mono font-black text-sm sm:text-base block mt-0.5 tabular-nums">
                    {formatMoneyNum(financials.totalPaid)} {currency}
                  </strong>
                </div>

                <div className="p-3">
                  <span className="text-rose-700 text-[11px] font-bold block">
                    المتبقي بذمة الطلب
                  </span>
                  <strong
                    className={`font-mono font-black text-sm sm:text-base block mt-0.5 tabular-nums ${
                      financials.remainingPrice > 0 ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {financials.remainingPrice > 0 ? (
                      `${formatMoneyNum(financials.remainingPrice)} ${currency}`
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <span>مسدد بالكامل</span>
                        <Check className="w-3.5 h-3.5 shrink-0" />
                      </span>
                    )}
                  </strong>
                </div>
              </div>

              <div className={`px-4 py-2.5 border-t border-slate-200 ${themeTokens.subtleSurface} space-y-1.5`}>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-600">نسبة تحصيل إجمالي الطلب</span>
                  <span className="font-mono font-black text-slate-950 tabular-nums">
                    {financials.paymentProgress}%
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full ${themeTokens.progressBar}`}
                    style={{
                      width: `${Math.min(100, Math.max(0, financials.paymentProgress))}%`,
                    }}
                  />
                </div>
              </div>
            </section>

            {/* 5. VAT BREAKDOWN & ZATCA QR */}
            <section
              className={`print-avoid-break flex flex-col sm:flex-row items-stretch justify-between gap-4 ${themeTokens.subtleSurface} border ${themeTokens.accentBorder} p-3.5 text-xs`}
            >
              <div className="space-y-1.5 flex-1 flex flex-col justify-center">
                <div className="font-black text-slate-950 border-b border-slate-300/70 pb-1">
                  الإيضاح الضريبي للدفعة
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>صافي الدفعة قبل الضريبة</span>
                  <strong className="font-mono tabular-nums text-slate-950">
                    {formatMoneyNum(vatInfo.subtotal)} {currency}
                  </strong>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>ضريبة القيمة المضافة ({vatInfo.vatPercent}%)</span>
                  <strong className="font-mono tabular-nums text-slate-950">
                    {formatMoneyNum(vatInfo.vatAmount)} {currency}
                  </strong>
                </div>
                <div className="flex items-center justify-between font-black text-slate-950 border-t border-slate-300/70 pt-1">
                  <span>إجمالي الدفعة شامل الضريبة</span>
                  <strong className="font-mono tabular-nums">
                    {formatMoneyNum(vatInfo.totalInclusive)} {currency}
                  </strong>
                </div>
                <div className="text-[10px] text-slate-500 pt-0.5">
                  {hasTaxReg
                    ? `الرقم الضريبي للمنشأة: ${shop?.taxNumber}`
                    : 'الرقم الضريبي غير مسجل بعد في بيانات المشغل — الرمز للمعاينة المبدئية.'}
                </div>
              </div>

              {zatcaQrUrl && (
                <div className="shrink-0 flex flex-col items-center justify-center bg-white border border-slate-300 p-2 self-center">
                  <img
                    src={zatcaQrUrl}
                    alt="رمز التحقق الضريبي ZATCA QR"
                    className="w-20 h-20 object-contain"
                  />
                  <span className="text-[9px] font-black text-slate-700 mt-1">ZATCA QR</span>
                </div>
              )}
            </section>

            {/* 6. SIGNATURES & OFFICIAL STAMP */}
            <section className="print-avoid-break pt-4 border-t border-slate-300 grid grid-cols-1 sm:grid-cols-3 gap-6 text-center text-xs text-slate-700 items-end">
              <div className="space-y-5">
                <span className="font-bold block text-slate-500">توقيع المستلم / المحاسب</span>
                <div className="font-black text-slate-950 border-b border-dotted border-slate-400 pb-1 max-w-[170px] mx-auto">
                  {receiverName}
                </div>
              </div>

              <div className="flex flex-col items-center justify-center">
                <div className="w-28 h-16 border-2 border-dashed border-slate-300 flex flex-col items-center justify-center text-center px-2">
                  <span className="text-[10px] font-black text-slate-600 leading-tight line-clamp-1">
                    {shop?.name || 'غُرزة'}
                  </span>
                  <span className="text-[9px] font-bold text-slate-400 mt-0.5">
                    الختم الرسمي المعتمد
                  </span>
                </div>
              </div>

              <div className="space-y-5">
                <span className="font-bold block text-slate-500">توقيع العميل / الدافع</span>
                <div className="border-b border-dotted border-slate-400 h-5 max-w-[170px] mx-auto" />
              </div>
            </section>

            {/* 7. FOOTER */}
            <footer className="print-avoid-break pt-3 border-t border-slate-200 text-[10px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
              <span>{[shop?.city, shop?.address].filter(Boolean).join(' · ') || 'سند رسمي معتمد'}</span>
              <span className="font-semibold">سند قبض مالي معتمد بنظام غرزة</span>
              {shop?.phone && (
                <span className="font-mono" dir="ltr">
                  {shop.phone}
                </span>
              )}
            </footer>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
