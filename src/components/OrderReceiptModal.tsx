import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Printer,
  Scissors,
  MessageCircle,
  Ruler,
  Send,
  Copy,
  Check,
  FileText,
  Receipt,
  ClipboardList,
  Link2,
  Palette,
  Sparkles,
  Tag,
  ImageDown,
  MoreHorizontal,
} from 'lucide-react';
import { Client, Order, OrderPaymentRecord, TailorShop } from '../types';
import { getShopProfile } from '../utils/authStorage';
import { getWhatsAppDirectUrl } from '../utils/phoneUtils';
import { openSafeExternalUrl } from '../utils/navigationUtils';
import { CURRENCIES, getActiveCurrency, getCurrencySymbol } from '../utils/currency';
import { TailorLogoMark } from './AppLogo';
import {
  getQuickWhatsAppMessageForOrder,
  savePendingWhatsAppMessage,
} from '../utils/whatsAppStorage';
import { toast } from './ui/ToastNotification';
import { copyTextToClipboard } from '../utils/clipboard';
import { isYalakOrder, YALAK_MEASUREMENT_FIELDS } from '../data/yalakModels';
import { normalizeYalakDesign } from '../utils/yalakGeometry';
import { isShirtOrder, normalizeShirtDesign, SHIRT_MEASUREMENT_FIELDS } from '../data/shirtOptions';
import { isPantsOrder, normalizePantsDesign, PANTS_MEASUREMENT_FIELDS } from '../data/pantsOptions';
import {
  computeSuitOrderPricing,
  isSuitOrder,
  normalizeSuitOrderDetails,
  SUIT_JACKET_MEASUREMENT_FIELDS,
  SUIT_VEST_MEASUREMENT_FIELDS,
} from '../data/suitOptions';
import { isNecktieOrder, resolveNecktieImageSrc } from '../data/necktieOptions';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { ShirtPreviewSVG } from './ShirtPreviewSVG';
import { PantsPreviewSVG } from './PantsPreviewSVG';
import { SuitJacketPreviewSVG } from './SuitJacketPreviewSVG';
import { SuitVestPreviewSVG } from './SuitVestPreviewSVG';
import { Button, ModalShell } from './ui/DesignSystem';
import { AtelierOrnamentalDivider, AtelierQualitySeal } from './ui/AtelierCraftVectors';
import {
  GarmentMiniGlyph,
  ShopOfficialStampSVG,
  resolveOrderGarmentKind,
} from './ui/GhurzahAestheticArt';
import { calculateVatBreakdown, generateZatcaQrDataUrl } from '../utils/zatcaQr';
import { isShopFeatureEnabled } from '../utils/featureFlags';
import {
  calculateOrderFinancials,
  formatRemainingBalanceReminderText,
} from '../utils/orderFinancials';
import { amountToArabicWords } from '../utils/arabicNumberWords';
import { getWorkshopPreferences, WorkshopPreferences } from '../utils/themeStorage';
import { normalizePaymentMethodLabel } from '../utils/reportPrintAndExport';
import {
  buildOrderTrackingUrl,
  ensureOrderTrackingToken,
  generateCode128Bars,
  generateQrDataUrl,
} from '../utils/trackingUtils';

import { WhatsAppTemplateModal } from './WhatsAppTemplateModal';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { generateOrderReceiptPng } from '../utils/receiptPngExport';
import { computeFloatingMenuPosition, FloatingMenuPosition } from '../utils/floatingMenuPosition';

const LazySimple2DPreview = lazyWithRetry(() =>
  import('./Simple2DPreview').then((m) => ({ default: m.Simple2DPreview }))
);

type InvoiceDocumentMode = 'comprehensive' | 'customer' | 'thermal';
type InvoicePaperTheme = 'atelier' | 'parchment' | 'monochrome';

const INVOICE_THEME_STORAGE_KEY = 'ghorzah_invoice_theme_v1';

interface InvoiceLineItem {
  id: string;
  title: string;
  specs: string;
  qtyLabel: string;
  unitAmount: number;
  lineTotal: number;
}

interface OrderReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
  client?: Client | null;
  shop?: TailorShop;
  linkedOrder?: Order | null;
  onOpenPaymentVoucher?: (order: Order, paymentRecord?: OrderPaymentRecord) => void;
}

const DEFAULT_RECEIPT_TERMS =
  '1. يرجى إحضار هذا السند أو إبراز رمز التتبع عند الاستلام أو البروفة.\n2. الاستلام خلال 30 يوماً من تاريخ الإشعار بالجاهزية؛ والمشغل غير مسؤول بعد مضي 60 يوماً.';

const INVOICE_THEME_CONFIG: Record<
  InvoicePaperTheme,
  {
    label: string;
    paperBg: string;
    topRule: string;
    subRule: string;
    subtleSurface: string;
    tableHeadBg: string;
    tableHeadText: string;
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
    tableHeadBg: 'bg-[#1E2B33]',
    tableHeadText: 'text-white',
    accentText: 'text-[#694E28]',
    accentBorder: 'border-[#D4DEE5]',
    progressBar: 'bg-[#1E2B33]',
  },
  parchment: {
    label: 'تراثي دافئ',
    paperBg: 'bg-[#FBF9F5]',
    topRule: 'border-t-4 border-[#4A2E1B]',
    subRule: 'border-b border-[#B87542]/50',
    subtleSurface: 'bg-[#F5F0E6]',
    tableHeadBg: 'bg-[#3E2723]',
    tableHeadText: 'text-[#FDF8F0]',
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
    tableHeadBg: 'bg-slate-900',
    tableHeadText: 'text-white',
    accentText: 'text-slate-900',
    accentBorder: 'border-slate-300',
    progressBar: 'bg-slate-900',
  },
};

function readSavedInvoiceTheme(): InvoicePaperTheme {
  try {
    const saved = localStorage.getItem(INVOICE_THEME_STORAGE_KEY);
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

export const OrderReceiptModal: React.FC<OrderReceiptModalProps> = ({
  isOpen,
  onClose,
  order,
  client,
  shop: propShop,
  linkedOrder,
  onOpenPaymentVoucher,
}) => {
  const [invoiceMode, setInvoiceMode] = useState<InvoiceDocumentMode>('comprehensive');
  const [paperTheme, setPaperTheme] = useState<InvoicePaperTheme>(() => readSavedInvoiceTheme());
  const [includeMeasurementsOnCustomer, setIncludeMeasurementsOnCustomer] = useState(false);
  const [showPaymentsOnCustomer, setShowPaymentsOnCustomer] = useState(true);
  const [receiptViewSide, setReceiptViewSide] = useState<'front' | 'back'>('front');
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedReminder, setCopiedReminder] = useState(false);
  const [copiedTrackingLink, setCopiedTrackingLink] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [isReceiptMoreOpen, setIsReceiptMoreOpen] = useState(false);
  const receiptMoreAnchorRef = useRef<HTMLButtonElement | null>(null);
  const receiptMoreMenuRef = useRef<HTMLDivElement | null>(null);
  const [receiptMorePos, setReceiptMorePos] = useState<FloatingMenuPosition | null>(null);
  const [zatcaQrUrl, setZatcaQrUrl] = useState<string>('');
  const [trackingQrUrl, setTrackingQrUrl] = useState<string>('');
  const [workshopPrefs, setWorkshopPrefs] = useState<WorkshopPreferences>(() =>
    getWorkshopPreferences()
  );

  const updateReceiptMorePos = useCallback(() => {
    if (!receiptMoreAnchorRef.current || typeof window === 'undefined') return;
    setReceiptMorePos(
      computeFloatingMenuPosition({
        anchorRect: receiptMoreAnchorRef.current.getBoundingClientRect(),
        menuWidth: 240,
        menuHeight: 280,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        margin: 12,
        gap: 8,
        align: 'left',
      })
    );
  }, []);

  useEffect(() => {
    if (!isReceiptMoreOpen) {
      setReceiptMorePos(null);
      return;
    }
    updateReceiptMorePos();
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        !receiptMoreAnchorRef.current?.contains(target) &&
        !receiptMoreMenuRef.current?.contains(target)
      ) {
        setIsReceiptMoreOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsReceiptMoreOpen(false);
    };
    let rafId: number | null = null;
    const scheduleReceiptMorePos = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updateReceiptMorePos();
      });
    };
    window.addEventListener('resize', scheduleReceiptMorePos, { passive: true });
    window.addEventListener('scroll', scheduleReceiptMorePos, { capture: true, passive: true });
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown, { passive: true });
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', scheduleReceiptMorePos);
      window.removeEventListener('scroll', scheduleReceiptMorePos, true);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [isReceiptMoreOpen, updateReceiptMorePos]);

  const shop = propShop || getShopProfile();
  const currency = getCurrencySymbol();
  const activeCurr = getActiveCurrency();
  const currInfo = CURRENCIES[activeCurr] || CURRENCIES.YER;
  const subCurrencyName = activeCurr === 'SAR' ? 'هللة' : activeCurr === 'USD' ? 'سنت' : 'فلس';
  const whatsappEnabled = isShopFeatureEnabled(shop, 'whatsappAlerts');
  const themeTokens = INVOICE_THEME_CONFIG[paperTheme];

  const handleSelectPaperTheme = (nextTheme: InvoicePaperTheme) => {
    setPaperTheme(nextTheme);
    try {
      localStorage.setItem(INVOICE_THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage write failures
    }
  };

  const financials = useMemo(
    () =>
      order
        ? calculateOrderFinancials(order)
        : {
            totalPrice: 0,
            totalPaid: 0,
            remainingPrice: 0,
            isFullyPaid: true,
            paymentsCount: 0,
            paymentProgress: 100,
          },
    [order]
  );

  const linkedFinancials = useMemo(
    () => (linkedOrder ? calculateOrderFinancials(linkedOrder) : null),
    [linkedOrder]
  );

  const vatInfo = useMemo(
    () => calculateVatBreakdown(financials.totalPrice),
    [financials.totalPrice]
  );

  const trackingToken = order ? ensureOrderTrackingToken(order) : '';
  const trackingUrl = trackingToken ? buildOrderTrackingUrl(trackingToken) : '';
  const trackingBarcode = order ? generateCode128Bars(order.orderNumber || order.id) : null;

  useEffect(() => {
    if (isOpen) {
      setWorkshopPrefs(getWorkshopPreferences());
    }
    const onPrefsChange = () => setWorkshopPrefs(getWorkshopPreferences());
    window.addEventListener('workshopPrefsChange', onPrefsChange);
    return () => window.removeEventListener('workshopPrefsChange', onPrefsChange);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !order) {
      setZatcaQrUrl('');
      setTrackingQrUrl('');
      return;
    }
    let cancelled = false;
    const vatNum = shop?.taxNumber?.trim() || '300000000000003';
    const tsIso =
      order.createdAt ||
      (order.receivedDate ? `${order.receivedDate}T10:00:00Z` : new Date().toISOString());

    generateZatcaQrDataUrl({
      sellerName: shop?.name || 'غُرزة للخياطة',
      vatNumber: vatNum,
      timestampIso: tsIso,
      totalWithVat: vatInfo.totalInclusive,
      vatAmount: vatInfo.vatAmount,
    })
      .then((url) => {
        if (!cancelled) setZatcaQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setZatcaQrUrl('');
      });

    if (trackingUrl) {
      generateQrDataUrl(trackingUrl, 160)
        .then((url) => {
          if (!cancelled) setTrackingQrUrl(url);
        })
        .catch(() => {
          if (!cancelled) setTrackingQrUrl('');
        });
    }

    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    order?.id,
    order?.totalPrice,
    order?.receivedDate,
    order?.createdAt,
    shop?.name,
    shop?.taxNumber,
    trackingUrl,
    vatInfo.totalInclusive,
    vatInfo.vatAmount,
  ]);

  if (!order) return null;

  const yalakOrder = isYalakOrder(order);
  const shirtOrder = !yalakOrder && isShirtOrder(order);
  const suitOrder = !yalakOrder && !shirtOrder && isSuitOrder(order);
  const pantsOrder = !yalakOrder && !shirtOrder && !suitOrder && isPantsOrder(order);
  const necktieOrder = !yalakOrder && !shirtOrder && !suitOrder && !pantsOrder && isNecktieOrder(order);
  const necktieDetails = necktieOrder ? order.necktieDetails : undefined;

  const m = order.measurements || client?.measurements;
  const ym = order.yalakMeasurements || client?.yalakMeasurements;
  const sm = order.shirtMeasurements || client?.shirtMeasurements;
  const pm = order.pantsMeasurements || client?.pantsMeasurements;
  const yalakDesign = yalakOrder ? normalizeYalakDesign(order.yalakDetails) : null;
  const shirtDesign = shirtOrder ? normalizeShirtDesign(order.shirtDetails) : null;
  const pantsDesign = pantsOrder ? normalizePantsDesign(order.pantsDetails) : null;
  const suitDetails = suitOrder ? normalizeSuitOrderDetails(order.suitDetails, order.status) : null;
  const suitPricing = suitDetails ? computeSuitOrderPricing(suitDetails) : null;

  const unit = yalakOrder
    ? ym?.unit || 'cm'
    : shirtOrder
    ? sm?.unit || 'cm'
    : suitOrder && suitDetails
    ? suitDetails.jacket.measurements.unit || 'cm'
    : pantsOrder
    ? pm?.unit || 'cm'
    : m?.unit || 'inch';
  const unitLabel = unit === 'cm' ? 'سم' : 'إنش';

  const hasTaxReg = Boolean(shop?.taxNumber?.trim());
  const documentTitle = hasTaxReg
    ? 'فاتورة ضريبية مبسطة'
    : necktieOrder
    ? 'فاتورة مبيعات'
    : 'فاتورة تفصيل وسند استلام';
  const orderStatusCfg = ORDER_STATUS_CONFIG[order.status];

  const paymentStatusMeta =
    order.status === 'cancelled'
      ? {
          label: 'طلب ملغي',
          textClass: 'text-slate-600',
        }
      : financials.isFullyPaid
      ? {
          label: 'مسددة بالكامل',
          textClass: 'text-emerald-700',
        }
      : financials.totalPaid > 0
      ? {
          label: 'مدفوعة جزئياً (عربون)',
          textClass: 'text-amber-800',
        }
      : {
          label: 'مستحقة السداد',
          textClass: 'text-rose-700',
        };

  const garmentDisplayTitle = necktieOrder
    ? necktieDetails
      ? `ربطة عنق (كرفتة) — ${necktieDetails.productName}`
      : order.garmentType || 'ربطة عنق (كرفتة)'
    : yalakOrder
    ? `تفصيل يلق (سديري) — ${order.yalakDetails?.modelName || order.garmentType}`
    : shirtOrder
    ? `تفصيل قميص رجالي — ${shirtDesign?.collarName || order.garmentType}`
    : suitOrder && suitDetails
    ? `تفصيل بدلة رجالية (${suitDetails.hasVest ? '3 قطع: جاكيت + بنطال + صديري' : 'قطعتان: جاكيت + بنطال'})`
    : pantsOrder
    ? `تفصيل بنطال رجالي — ${pantsDesign?.cutName || order.garmentType}`
    : order.garmentType || 'تفصيل ثوب رجالي';

  const invoiceLines: InvoiceLineItem[] = (() => {
    if (necktieOrder && necktieDetails) {
      const specs = [
        necktieDetails.tieTypeLabel,
        necktieDetails.colorName,
        necktieDetails.patternName,
        necktieDetails.material,
      ]
        .filter(Boolean)
        .join(' · ');
      const lines: InvoiceLineItem[] = [
        {
          id: 'necktie-item',
          title: necktieDetails.productName,
          specs: specs || 'ربطة عنق جاهزة',
          qtyLabel: `${necktieDetails.quantity} قطعة`,
          unitAmount: necktieDetails.unitPrice,
          lineTotal: necktieDetails.subtotal,
        },
      ];
      if (necktieDetails.discount > 0) {
        lines.push({
          id: 'necktie-discount',
          title: 'خصم على المبيعات',
          specs: 'خصم مباشر على الفاتورة',
          qtyLabel: '—',
          unitAmount: -necktieDetails.discount,
          lineTotal: -necktieDetails.discount,
        });
      }
      return lines;
    }
    if (suitOrder && suitDetails && suitPricing) {
      const lines: InvoiceLineItem[] = [
        {
          id: 'suit-jacket',
          title: 'تفصيل جاكيت بدلة رسمية',
          specs: `${suitDetails.jacket.design.collarName} · ${suitDetails.jacket.design.buttonName} · ${suitDetails.jacket.design.fabricTypeName} (${suitDetails.jacket.design.fabricColorName})`,
          qtyLabel: suitDetails.jacket.fabricMeters ? `${suitDetails.jacket.fabricMeters} م` : '1 قطعة',
          unitAmount: suitPricing.jacketPrice,
          lineTotal: suitPricing.jacketPrice,
        },
        {
          id: 'suit-pants',
          title: 'تفصيل بنطال البدلة',
          specs: `${suitDetails.pants.design.cutName} · ${suitDetails.pants.design.hemName} · ${suitDetails.pants.design.fabricTypeName} (${suitDetails.pants.design.fabricColorName})`,
          qtyLabel: suitDetails.pants.fabricMeters ? `${suitDetails.pants.fabricMeters} م` : '1 قطعة',
          unitAmount: suitPricing.pantsPrice,
          lineTotal: suitPricing.pantsPrice,
        },
      ];
      if (suitDetails.hasVest && suitDetails.vest) {
        lines.push({
          id: 'suit-vest',
          title: 'تفصيل صديري البدلة',
          specs: `${suitDetails.vest.design.collarName} · ${suitDetails.vest.design.buttonName} · ${suitDetails.vest.design.fabricTypeName}`,
          qtyLabel: suitDetails.vest.fabricMeters ? `${suitDetails.vest.fabricMeters} م` : '1 قطعة',
          unitAmount: suitPricing.vestPrice,
          lineTotal: suitPricing.vestPrice,
        });
      }
      const delta = Number((financials.totalPrice - suitPricing.componentsSubtotal).toFixed(2));
      if (suitPricing.isPackagePricing && Math.abs(delta) > 0.01) {
        lines.push({
          id: 'suit-package-adj',
          title: delta < 0 ? 'خصم باقة البدلة المتكاملة' : 'تسوية باقة البدلة المتكاملة',
          specs: `اعتماد سعر الباقة الموحد بدلاً من مجموع القطع (${formatMoneyNum(suitPricing.componentsSubtotal)} ${currency})`,
          qtyLabel: 'باقة',
          unitAmount: delta,
          lineTotal: delta,
        });
      }
      return lines;
    }

    const specsParts: string[] = [];
    if (yalakOrder && yalakDesign) {
      specsParts.push(yalakDesign.modelName);
      specsParts.push(
        yalakDesign.isReversible && yalakDesign.faceTwoColorName
          ? `${yalakDesign.faceOneColorName} / ${yalakDesign.faceTwoColorName}`
          : yalakDesign.faceOneColorName
      );
      if (yalakDesign.collarName) specsParts.push(yalakDesign.collarName);
    } else if (shirtOrder && shirtDesign) {
      specsParts.push(shirtDesign.collarName, shirtDesign.cuffName, shirtDesign.fabricColorName);
    } else if (pantsOrder && pantsDesign) {
      specsParts.push(
        pantsDesign.cutName,
        pantsDesign.riseName || '',
        pantsDesign.pleatName || '',
        pantsDesign.hemName || '',
        pantsDesign.fabricColorName
      );
    } else if (order.thobeDesign) {
      specsParts.push(
        order.thobeDesign.collarName || '',
        order.thobeDesign.cuffName || '',
        order.thobeDesign.thobeColorName || ''
      );
    }

    const fabricDesc = order.fabricDetails || order.inventoryFabricName || 'قماش حسب المواصفات المعتمدة';
    const cleanSpecs = [fabricDesc, ...specsParts.filter(Boolean)].join(' · ');

    return [
      {
        id: 'main-garment',
        title: garmentDisplayTitle,
        specs: cleanSpecs,
        qtyLabel: order.fabricMeters ? `${order.fabricMeters} م` : '1 قطعة',
        unitAmount: financials.totalPrice,
        lineTotal: financials.totalPrice,
      },
    ];
  })();

  const paymentRecords: OrderPaymentRecord[] = (() => {
    if (Array.isArray(order.payments) && order.payments.length > 0) {
      return order.payments;
    }
    if (financials.totalPaid > 0) {
      return [
        {
          id: `pay-init-${order.id}`,
          orderId: order.id,
          voucherNumber: `REC-${order.orderNumber}-01`,
          amount: financials.totalPaid,
          date: order.receivedDate || new Date().toISOString().slice(0, 10),
          paymentMethod: order.paymentMethod || 'cash',
          recordedBy: 'استقبال المشغل',
          note: 'الدفعة المقدمة (العربون)',
          isInitialDeposit: true,
          createdAt: order.createdAt || '',
        },
      ];
    }
    return [];
  })();

  const resolvedTermsLines = (workshopPrefs.receiptTerms?.trim() || DEFAULT_RECEIPT_TERMS)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const arabicTotalWords = amountToArabicWords(
    financials.totalPrice,
    currInfo.name,
    subCurrencyName
  );

  const showWorkshopCard = invoiceMode === 'comprehensive';
  const showMeasurements =
    invoiceMode === 'comprehensive' ||
    (invoiceMode === 'customer' && includeMeasurementsOnCustomer);
  const showPaymentsTable =
    paymentRecords.length > 0 &&
    (invoiceMode === 'comprehensive' || showPaymentsOnCustomer);

  const handlePrint = () => {
    window.print();
  };

  const handleExportReceiptPng = async () => {
    if (!order || isExportingPng) return;
    setIsExportingPng(true);
    try {
      const { dataUrl, blob } = await generateOrderReceiptPng({
        order,
        shop,
        lineItems: invoiceLines.map((l) => ({
          title: l.title,
          specs: l.specs,
          qtyLabel: l.qtyLabel,
          lineTotal: l.lineTotal,
        })),
        trackingUrl,
        zatcaQrUrl,
        theme: paperTheme,
        termsText: resolvedTermsLines.join('\n'),
      });

      const fileName = `invoice-${order.orderNumber || order.id}.png`;
      if (blob && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const file = new File([blob], fileName, { type: 'image/png' });
        const canShareFiles =
          typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
        if (canShareFiles) {
          try {
            await navigator.share({
              title: `فاتورة الطلب #${order.orderNumber}`,
              text: `فاتورة طلب التفصيل #${order.orderNumber} — ${shop?.name || 'غُرزة'}`,
              files: [file],
            });
            toast.success('تمت مشاركة صورة الفاتورة بنجاح');
            return;
          } catch (err) {
            if ((err as Error)?.name === 'AbortError') return;
          }
        }
      }

      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success('تم حفظ الفاتورة كصورة PNG جاهزة للإرسال عبر واتساب');
    } catch {
      toast.error('تعذر إنشاء صورة الفاتورة');
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleWhatsApp = () => {
    setIsWhatsAppModalOpen(true);
  };

  const handleQuickInvoiceWhatsApp = () => {
    if (!whatsappEnabled) {
      toast.error('ميزة تنبيهات ورسائل واتساب غير مفعّلة في باقة المشغل الحالية');
      return;
    }
    if (!order.clientPhone?.trim()) {
      toast.error('لا يوجد رقم جوال مسجل لهذا العميل');
      return;
    }
    const { message, label } = getQuickWhatsAppMessageForOrder(order, shop, 'invoice_summary');
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      savePendingWhatsAppMessage({
        orderId: order.id,
        orderNumber: order.orderNumber,
        clientName: order.clientName,
        clientPhone: order.clientPhone,
        message,
        templateLabel: label || 'ملخص الفاتورة الرسمية',
        workshopId: shop?.id,
      });
      toast.info(
        'لا يوجد اتصال بالإنترنت — تم حفظ ملخص الفاتورة في صندوق انتظار الواتساب',
        order.clientName
      );
      return;
    }
    const url = getWhatsAppDirectUrl(order.clientPhone, message);
    if (url) {
      openSafeExternalUrl(url);
      toast.success('جاري إرسال ملخص الفاتورة الرسمية عبر واتساب...', order.clientName);
    }
  };

  const handleCopyInvoiceSummary = async () => {
    const { message } = getQuickWhatsAppMessageForOrder(order, shop, 'invoice_summary');
    const ok = await copyTextToClipboard(message);
    if (ok) {
      setCopiedSummary(true);
      toast.success('تم نسخ ملخص الفاتورة بنجاح');
      setTimeout(() => setCopiedSummary(false), 2000);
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

  const handleCopyTrackingLink = async () => {
    if (!trackingUrl) return;
    const ok = await copyTextToClipboard(trackingUrl);
    if (ok) {
      setCopiedTrackingLink(true);
      toast.success('تم نسخ رابط تتبع الطلب للعميل');
      setTimeout(() => setCopiedTrackingLink(false), 2000);
    } else {
      toast.error('تعذر نسخ رابط التتبع');
    }
  };

  return (
    <>
      <ModalShell
        isOpen={isOpen}
        onClose={onClose}
        portal
        printable
        size="3xl"
        mobileFullScreen
        headerTone={yalakOrder ? 'sky' : shirtOrder ? 'emerald' : pantsOrder || necktieOrder ? 'amber' : 'navy'}
        title={
          hasTaxReg
            ? 'الفاتورة الضريبية وبطاقة التفصيل'
            : necktieOrder
            ? 'فاتورة مبيعات الكرفتات'
            : 'فاتورة الطلب وبطاقة ورشة التفصيل'
        }
        subtitle={
          <span>
            طلب <bdi dir="ltr" className="font-mono font-bold">#{order.orderNumber}</bdi> · {order.clientName}
          </span>
        }
        icon={<Receipt className="w-5 h-5 text-amber-400" />}
        headerActions={
          <div className="flex items-center gap-1.5 flex-nowrap justify-end">
            <Button
              type="button"
              size="sm"
              variant="luxury"
              onClick={handlePrint}
              leftIcon={<Printer className="w-3.5 h-3.5" />}
              className="shrink-0 min-h-[44px]"
            >
              طباعة
            </Button>
            {whatsappEnabled && (
              <Button
                type="button"
                size="sm"
                variant="success"
                onClick={handleQuickInvoiceWhatsApp}
                leftIcon={<Send className="w-3.5 h-3.5" />}
                title="إرسال ملخص الفاتورة الرسمية فوراً عبر واتساب"
                className="shrink-0 min-h-[44px]"
              >
                <span className="sm:hidden">إرسال</span>
                <span className="hidden sm:inline">إرسال الفاتورة</span>
              </Button>
            )}
            <button
              ref={receiptMoreAnchorRef}
              type="button"
              onClick={() => setIsReceiptMoreOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={isReceiptMoreOpen}
              title="المزيد من خيارات الفاتورة والمشاركة"
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                isReceiptMoreOpen
                  ? 'bg-[#E08A3C] text-[#141E26] border-[#F0A85E]'
                  : 'bg-white/10 hover:bg-white/20 text-white border-white/20'
              }`}
            >
              <MoreHorizontal className="w-4 h-4 shrink-0" />
              <span>المزيد</span>
            </button>
            {isReceiptMoreOpen &&
              receiptMorePos &&
              typeof document !== 'undefined' &&
              createPortal(
                <div
                  ref={receiptMoreMenuRef}
                  dir="rtl"
                  role="menu"
                  aria-label="خيارات الفاتورة الإضافية"
                  style={{
                    position: 'fixed',
                    top: receiptMorePos.top,
                    left: receiptMorePos.left,
                    maxHeight: receiptMorePos.maxHeight,
                  }}
                  className="w-60 max-w-[calc(100vw-24px)] z-[140] overflow-y-auto overscroll-contain rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#244951] shadow-[0_20px_48px_-12px_rgba(20,30,38,0.45)] dark:shadow-[0_20px_48px_-10px_rgba(0,0,0,0.78)] p-1.5 space-y-1 animate-in fade-in"
                >
                  <button
                    type="button"
                    role="menuitem"
                    disabled={isExportingPng}
                    onClick={() => {
                      setIsReceiptMoreOpen(false);
                      handleExportReceiptPng();
                    }}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold text-right text-[#1E2B33] dark:text-[#F2F4F5] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] flex items-center gap-2.5 cursor-pointer disabled:opacity-50"
                  >
                    <ImageDown className="w-4 h-4 text-[#A65C1B] dark:text-[#F0A85E] shrink-0" />
                    <span>{isExportingPng ? 'جارٍ حفظ الصورة...' : 'حفظ صورة PNG للواتساب'}</span>
                  </button>

                  {whatsappEnabled && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsReceiptMoreOpen(false);
                        handleWhatsApp();
                      }}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold text-right text-[#264B53] dark:text-[#A9B7C0] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] flex items-center gap-2.5 cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>قوالب الواتساب الرسمية</span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsReceiptMoreOpen(false);
                      handleCopyInvoiceSummary();
                    }}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold text-right text-[#1E2B33] dark:text-[#F2F4F5] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] flex items-center gap-2.5 cursor-pointer"
                  >
                    {copiedSummary ? (
                      <Check className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0] shrink-0" />
                    ) : (
                      <Copy className="w-4 h-4 text-[#6F6046] dark:text-[#A9B7C0] shrink-0" />
                    )}
                    <span>{copiedSummary ? 'تم نسخ الملخص' : 'نسخ نص ملخص الفاتورة'}</span>
                  </button>

                  {order.status !== 'cancelled' && financials.remainingPrice > 0 && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsReceiptMoreOpen(false);
                        handleCopyBalanceReminder();
                      }}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold text-right text-[#A65C1B] dark:text-[#F0A85E] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] flex items-center gap-2.5 cursor-pointer"
                    >
                      {copiedReminder ? (
                        <Check className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0] shrink-0" />
                      ) : (
                        <Copy className="w-4 h-4 shrink-0" />
                      )}
                      <span>{copiedReminder ? 'تم نسخ التذكير' : 'نسخ تذكير بالمتبقي'}</span>
                    </button>
                  )}

                  {trackingUrl && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsReceiptMoreOpen(false);
                        handleCopyTrackingLink();
                      }}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold text-right text-[#1E2B33] dark:text-[#F2F4F5] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] flex items-center gap-2.5 cursor-pointer"
                    >
                      {copiedTrackingLink ? (
                        <Check className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0] shrink-0" />
                      ) : (
                        <Link2 className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0] shrink-0" />
                      )}
                      <span>{copiedTrackingLink ? 'تم نسخ الرابط' : 'نسخ رابط التتبع المباشر'}</span>
                    </button>
                  )}
                </div>,
                document.body
              )}
          </div>
        }
        bodyClassName="p-0 bg-[#E6DBC7] dark:bg-[#0B141B] print:bg-white"
      >
        {/* Interactive Invoice Studio Bar — Compact Single Scrollable Strip (Never Printed) */}
        <div className="no-print sm:sticky sm:top-0 z-20 relative bg-[#F3EBD9] dark:bg-[#141E26] border-b border-[#C9B99B] dark:border-[#345E67]">
          <div className="px-2.5 sm:px-5 py-1.5 flex items-center justify-between gap-2.5 overflow-x-auto no-scrollbar">
            <div
              role="tablist"
              aria-label="نمط عرض وطباعة الفاتورة"
              className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-[#DDD0B8] dark:bg-[#244951] border border-[#C9B99B] dark:border-[#345E67] shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={invoiceMode === 'comprehensive'}
                onClick={() => setInvoiceMode('comprehensive')}
                className={`min-h-[44px] px-3 py-1 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  invoiceMode === 'comprehensive'
                    ? 'bg-[#1E2B33] text-white dark:bg-[#E08A3C] dark:text-[#141E26] shadow-2xs'
                    : 'text-[#4F565B] dark:text-[#F2F4F5] hover:text-[#1E2B33] dark:hover:text-white'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                <span>فاتورة + بطاقة الورشة</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={invoiceMode === 'customer'}
                onClick={() => setInvoiceMode('customer')}
                className={`min-h-[44px] px-3 py-1 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  invoiceMode === 'customer'
                    ? 'bg-[#1E2B33] text-white dark:bg-[#E08A3C] dark:text-[#141E26] shadow-2xs'
                    : 'text-[#4F565B] dark:text-[#F2F4F5] hover:text-[#1E2B33] dark:hover:text-white'
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>فاتورة العميل</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={invoiceMode === 'thermal'}
                onClick={() => setInvoiceMode('thermal')}
                className={`min-h-[44px] px-3 py-1 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  invoiceMode === 'thermal'
                    ? 'bg-[#1E2B33] text-white dark:bg-[#E08A3C] dark:text-[#141E26] shadow-2xs'
                    : 'text-[#4F565B] dark:text-[#F2F4F5] hover:text-[#1E2B33] dark:hover:text-white'
                }`}
              >
                <Receipt className="w-3.5 h-3.5 shrink-0" />
                <span>إيصال حراري 80mm</span>
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {invoiceMode !== 'thermal' && (
                <div
                  className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-[#DDD0B8] dark:bg-[#244951] border border-[#C9B99B] dark:border-[#345E67] shrink-0"
                  aria-label="نمط الورق والطباعة"
                >
                  <Palette className="w-3.5 h-3.5 text-[#666B6E] dark:text-[#A9B7C0] mr-1 shrink-0" />
                  {(Object.keys(INVOICE_THEME_CONFIG) as InvoicePaperTheme[]).map((themeKey) => (
                    <button
                      key={themeKey}
                      type="button"
                      onClick={() => handleSelectPaperTheme(themeKey)}
                      className={`min-h-[44px] px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        paperTheme === themeKey
                          ? 'bg-[#FFFCF5] dark:bg-[#141E26] text-[#1E2B33] dark:text-white shadow-2xs'
                          : 'text-[#4F565B] dark:text-[#A9B7C0] hover:text-[#1E2B33] dark:hover:text-white'
                      }`}
                    >
                      {INVOICE_THEME_CONFIG[themeKey].label}
                    </button>
                  ))}
                </div>
              )}

              {invoiceMode === 'customer' && (
                <div className="flex items-center gap-2.5 text-xs font-bold text-[#1E2B33] dark:text-[#A9B7C0] shrink-0">
                  <label className="inline-flex items-center gap-1.5 min-h-[44px] px-2.5 rounded-lg bg-[#FFFCF5]/65 dark:bg-[#244951] border border-[#DECDA6] dark:border-[#345E67] cursor-pointer select-none whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={includeMeasurementsOnCustomer}
                      onChange={(e) => setIncludeMeasurementsOnCustomer(e.target.checked)}
                      className="w-4 h-4 rounded border-[#B2A07F] accent-[#1E2B33] cursor-pointer"
                    />
                    <span>جدول المقاسات</span>
                  </label>
                  {paymentRecords.length > 0 && (
                    <label className="inline-flex items-center gap-1.5 min-h-[44px] px-2.5 rounded-lg bg-[#FFFCF5]/65 dark:bg-[#244951] border border-[#DECDA6] dark:border-[#345E67] cursor-pointer select-none whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={showPaymentsOnCustomer}
                        onChange={(e) => setShowPaymentsOnCustomer(e.target.checked)}
                        className="w-4 h-4 rounded border-[#B2A07F] accent-[#1E2B33] cursor-pointer"
                      />
                      <span>سجل الدفعات</span>
                    </label>
                  )}
                </div>
              )}
            </div>
          </div>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-5 bg-gradient-to-r from-[#F3EBD9] dark:from-[#141E26] to-transparent sm:hidden"
          />
        </div>

        {/* MODE 3: THERMAL 80MM POS RECEIPT */}
        {invoiceMode === 'thermal' ? (
          <div className="p-3 sm:p-7 flex justify-center print:p-0 print:bg-white">
            <div
              id="tailor-thermal-receipt-print"
              className="thermal-receipt-paper bg-white border border-slate-300 p-4 w-full max-w-[320px] shadow-md text-slate-900 text-xs flex flex-col space-y-3"
              style={{ direction: 'rtl' }}
            >
              <div className="text-center border-b border-dashed border-slate-400 pb-3 space-y-1">
                {workshopPrefs.printLogo && (
                  <div className="w-10 h-10 mx-auto rounded-xl ghorzah-logo-box flex items-center justify-center border border-amber-500/60">
                    <TailorLogoMark className="w-6 h-6" isDark={true} />
                  </div>
                )}
                <div className="font-black text-sm text-slate-950">{shop?.name || 'غُرزة للخياطة'}</div>
                {(shop?.city || shop?.address) && (
                  <div className="text-[10px] text-slate-600">
                    {[shop.city, shop.address].filter(Boolean).join(' · ')}
                  </div>
                )}
                {shop?.phone && (
                  <div className="text-[10px] text-slate-600 font-mono" dir="ltr">
                    {shop.phone}
                  </div>
                )}
                {hasTaxReg && (
                  <div className="text-[10px] font-mono font-bold text-slate-800">
                    الرقم الضريبي: {shop.taxNumber}
                  </div>
                )}
                <div className="font-black text-xs text-slate-950 pt-1.5 mt-1 border-t border-dashed border-slate-300">
                  {documentTitle}
                </div>
              </div>

              <div className="text-[11px] space-y-1 border-b border-dashed border-slate-400 pb-2.5">
                <div className="flex justify-between">
                  <span className="text-slate-600">رقم الفاتورة:</span>
                  <span className="font-mono font-black text-slate-950">#{order.orderNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">تاريخ الإصدار:</span>
                  <span className="tabular-nums font-mono"><bdi dir="ltr">{order.receivedDate}</bdi></span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">موعد التسليم:</span>
                  <span className="font-bold tabular-nums font-mono"><bdi dir="ltr">{order.deliveryDate}</bdi></span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">العميل:</span>
                  <span className="font-bold">{order.clientName}</span>
                </div>
                {order.clientPhone && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">الجوال:</span>
                    <span className="font-mono" dir="ltr">{order.clientPhone}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-600">الحالة المالية:</span>
                  <span className="font-black">{paymentStatusMeta.label}</span>
                </div>
              </div>

              {/* Thermal Line Items */}
              <div className="space-y-2 border-b border-dashed border-slate-400 pb-2.5">
                <div className="flex justify-between text-[10px] font-black text-slate-700 border-b border-slate-300 pb-1">
                  <span>البند والتفصيل</span>
                  <span>الإجمالي</span>
                </div>
                {invoiceLines.map((line) => (
                  <div key={line.id} className="space-y-0.5">
                    <div className="flex justify-between items-start gap-2 font-bold text-[11px]">
                      <span>{line.title}</span>
                      <span className="tabular-nums shrink-0 font-mono">
                        {formatMoneyNum(line.lineTotal)} {currency}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-600 leading-snug">
                      {line.specs} · {line.qtyLabel}
                    </div>
                  </div>
                ))}
              </div>

              {/* Thermal Totals */}
              <div className="space-y-1 text-[11px] border-b border-dashed border-slate-400 pb-2.5">
                <div className="flex justify-between text-slate-600">
                  <span>قبل الضريبة:</span>
                  <span className="tabular-nums font-mono">
                    {formatMoneyNum(vatInfo.subtotal)} {currency}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>ضريبة القيمة المضافة ({vatInfo.vatPercent}%):</span>
                  <span className="tabular-nums font-mono">
                    {formatMoneyNum(vatInfo.vatAmount)} {currency}
                  </span>
                </div>
                <div className="flex justify-between font-black text-xs text-slate-950 pt-1.5 border-t border-slate-300">
                  <span>الإجمالي شامل الضريبة:</span>
                  <span className="tabular-nums font-mono">
                    {formatMoneyNum(vatInfo.totalInclusive)} {currency}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-slate-800">
                  <span>إجمالي المدفوع:</span>
                  <span className="tabular-nums font-mono">
                    {formatMoneyNum(financials.totalPaid)} {currency}
                  </span>
                </div>
                <div className="flex justify-between font-black text-xs pt-1.5 border-t border-dashed border-slate-400">
                  <span>المتبقي عند الاستلام:</span>
                  <span className="tabular-nums font-mono">
                    {financials.remainingPrice > 0
                      ? `${formatMoneyNum(financials.remainingPrice)} ${currency}`
                      : 'مسدد بالكامل'}
                  </span>
                </div>
              </div>

              {/* Thermal QR Codes */}
              {(zatcaQrUrl || trackingQrUrl || trackingBarcode) && (
                <div className="flex flex-col items-center gap-2 border-b border-dashed border-slate-400 pb-2.5">
                  <div className="flex items-center justify-center gap-3">
                    {zatcaQrUrl && (
                      <div className="text-center">
                        <img src={zatcaQrUrl} alt="ZATCA QR" className="w-20 h-20 mx-auto border border-slate-200 p-0.5" />
                        <span className="text-[9px] font-bold text-slate-600 block mt-0.5">فاتورة ضريبية</span>
                      </div>
                    )}
                    {trackingQrUrl && (
                      <div className="text-center">
                        <img src={trackingQrUrl} alt="Tracking QR" className="w-20 h-20 mx-auto border border-slate-200 p-0.5" />
                        <span className="text-[9px] font-bold text-slate-600 block mt-0.5">تتبع الطلب</span>
                      </div>
                    )}
                  </div>
                  {trackingBarcode && (
                    <div className="flex flex-col items-center pt-1">
                      <svg
                        viewBox={`0 0 ${trackingBarcode.totalWidth} 24`}
                        className="w-40 h-6"
                        aria-label={`باركود ${trackingBarcode.normalizedText}`}
                      >
                        {trackingBarcode.bars.map((b, idx) => (
                          <rect key={idx} x={b.x} y={0} width={b.w} height={24} fill="#0F172A" />
                        ))}
                      </svg>
                      <span dir="ltr" className="text-[9px] font-mono text-slate-700">
                        {trackingBarcode.normalizedText}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="text-center text-[10px] text-slate-600 space-y-1">
                {resolvedTermsLines.map((line, i) => (
                  <p key={i} className="leading-snug">
                    {line}
                  </p>
                ))}
                <p className="font-black text-slate-900 pt-1">شكراً لاختياركم {shop?.name}</p>
              </div>
            </div>
          </div>
        ) : (
          /* MODES 1 & 2: EDITORIAL ATELIER A4 INVOICE / WORKSHOP CARD */
          <div className="p-2.5 sm:p-6 print:p-0">
            <div
              id="tailor-printable-card"
              className={`print-paper-surface max-w-[850px] mx-auto ${themeTokens.paperBg} ${themeTokens.topRule} border border-slate-200/90 shadow-lg print:border-0 print:shadow-none overflow-hidden text-slate-900`}
            >
              <div className="p-3 sm:p-8 space-y-5 sm:space-y-6">
                {/* 1. EDITORIAL STATIONERY HEADER */}
                <header className="print-avoid-break pb-5 border-b border-dashed border-[#E08A3C]/70 flex flex-col sm:flex-row sm:items-start justify-between gap-5">
                  {/* Seller Atelier Identity */}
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
                        {shop?.tagline || 'تفصيل وخياطة رجالية راقية'}
                      </p>
                      <div className="space-y-0.5 text-[11px] text-slate-600 pt-1">
                        {(shop?.city || shop?.address) && (
                          <div>{[shop.city, shop.address].filter(Boolean).join(' · ')}</div>
                        )}
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                          {shop?.phone && (
                            <span className="font-mono font-semibold text-slate-800" dir="ltr">
                              {shop.phone}
                            </span>
                          )}
                          {shop?.commercialReg && (
                            <span className="font-mono font-bold text-slate-800">
                              س.ت <bdi dir="ltr">{shop.commercialReg}</bdi>
                            </span>
                          )}
                          {shop?.taxNumber && (
                            <span className="font-mono font-bold text-slate-800">
                              ضريبي <bdi dir="ltr">{shop.taxNumber}</bdi>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Invoice Ledger Metadata Block (No Pill Clutter) */}
                  <div className={`shrink-0 sm:min-w-[250px] ${themeTokens.subtleSurface} border ${themeTokens.accentBorder} p-3.5 space-y-2 text-xs`}>
                    <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 pb-2">
                      <span className="font-black text-slate-950 text-[13px]">{documentTitle}</span>
                      {order.isUrgent && (
                        <span className="text-[11px] font-black text-rose-700">
                          أولوية مستعجلة
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                      <span className="text-slate-500">رقم الفاتورة</span>
                      <strong className="font-mono text-left font-black text-slate-950 text-sm tabular-nums">
                        <bdi dir="ltr">#{order.orderNumber}</bdi>
                      </strong>

                      <span className="text-slate-500">تاريخ الإصدار</span>
                      <strong className="text-left font-bold font-mono text-slate-800 tabular-nums">
                        <bdi dir="ltr">{order.receivedDate}</bdi>
                      </strong>

                      <span className="text-slate-500">موعد التسليم</span>
                      <strong className={`text-left font-black font-mono tabular-nums ${themeTokens.accentText}`}>
                        <bdi dir="ltr">{order.deliveryDate}</bdi>
                      </strong>

                      <span className="text-slate-500">حالة السداد</span>
                      <strong className={`text-left font-black ${paymentStatusMeta.textClass}`}>
                        {paymentStatusMeta.label}
                      </strong>
                    </div>
                  </div>
                </header>

                {/* 2. BILLED CLIENT & ORDER SPECIFICATION LEDGER */}
                <section className={`print-avoid-break grid grid-cols-1 sm:grid-cols-2 gap-4 py-3.5 px-4 ${themeTokens.subtleSurface} border ${themeTokens.accentBorder} text-xs`}>
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-500 block">
                      فاتورة إلى العميل
                    </span>
                    <strong className="text-base text-slate-950 block font-black break-words">
                      {order.clientName}
                    </strong>
                    <div className="space-y-0.5 text-slate-600">
                      {order.clientPhone && (
                        <div className="font-mono font-semibold text-slate-800 text-right">
                          <bdi dir="ltr">{order.clientPhone}</bdi>
                        </div>
                      )}
                      {(client?.city || client?.address) && (
                        <div>{[client.city, client.address].filter(Boolean).join(' - ')}</div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1 pt-3 border-t border-slate-200/80 sm:pt-0 sm:border-t-0 sm:border-r sm:border-slate-300/70 sm:pr-5">
                    <span className="text-[11px] font-bold text-slate-500 block">
                      بيان التفصيل والتنفيذ
                    </span>
                    <strong className="text-sm text-slate-950 block font-black break-words">
                      {garmentDisplayTitle}
                    </strong>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-600">
                      <span>
                        المرحلة: <strong className="text-slate-900">{orderStatusCfg?.label || order.status}</strong>
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span>
                        {necktieOrder
                          ? `منتج جاهز من المخزون (${necktieDetails?.quantity || order.inventoryUsedQuantity || 1} قطعة)`
                          : order.fabricSource === 'inventory'
                          ? `قماش من المخزون (${order.inventoryUsedQuantity || order.fabricMeters || '—'} م)`
                          : 'قماش من العميل'}
                      </span>
                      {showWorkshopCard && order.fabricLocation && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span>الموقع: <strong className="text-slate-900">{order.fabricLocation}</strong></span>
                        </>
                      )}
                    </div>
                  </div>
                </section>

                {/* Linked Order Reference Strip (if combined 2-piece order) */}
                {(linkedOrder || order.linkedOrderNumber) && (
                  <div className={`print-avoid-break px-4 py-2.5 border ${themeTokens.accentBorder} bg-white flex flex-wrap items-center justify-between gap-2 text-xs`}>
                    <span className="text-slate-700 font-semibold">
                      طلب مرتبط ضمن باقة متكاملة: رقم{' '}
                      <strong className="font-mono font-black text-slate-950">
                        #{linkedOrder?.orderNumber || order.linkedOrderNumber}
                      </strong>
                      {linkedOrder ? ` (${linkedOrder.garmentType})` : ''}
                    </span>
                    {linkedOrder && linkedFinancials && (
                      <span className="text-slate-600 tabular-nums">
                        قيمة القطعة المرتبطة: <strong className="font-black text-slate-950">{formatMoneyNum(linkedFinancials.totalPrice)} {currency}</strong>
                        {' · '}
                        المجموع الموحد للطلبين:{' '}
                        <strong className="font-black text-emerald-700">
                          {formatMoneyNum(financials.totalPrice + linkedFinancials.totalPrice)} {currency}
                        </strong>
                      </span>
                    )}
                  </div>
                )}

                {/* 3. ITEMIZED INVOICE LEDGER TABLE */}
                <section className={`print-avoid-break border ${themeTokens.accentBorder} overflow-hidden bg-white`}>
                  {/* Mobile Ledger Cards (No Horizontal Scroll Required) */}
                  <div className="sm:hidden print:hidden divide-y divide-slate-200">
                    <div className={`px-3.5 py-2 ${themeTokens.tableHeadBg} ${themeTokens.tableHeadText} flex items-center justify-between text-[11px] font-bold`}>
                      <span>بنود التفصيل والخدمة</span>
                      <span>الإجمالي</span>
                    </div>
                    {invoiceLines.map((line, idx) => (
                      <div key={line.id} className={`p-3.5 space-y-1.5 text-xs ${idx % 2 === 1 ? 'bg-slate-50/50' : 'bg-white'}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1 flex items-center gap-1.5">
                            <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            {line.lineTotal >= 0 && (
                              <GarmentMiniGlyph
                                kind={resolveOrderGarmentKind(order)}
                                className="w-4 h-4 shrink-0 text-[#0F352E]"
                              />
                            )}
                            <strong className="font-extrabold text-slate-950">{line.title}</strong>
                          </div>
                          <strong
                            className={`font-black whitespace-nowrap tabular-nums font-mono shrink-0 ${
                              line.lineTotal < 0 ? 'text-emerald-700' : 'text-slate-950'
                            }`}
                          >
                            {formatMoneyNum(line.lineTotal)} {currency}
                          </strong>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">{line.specs}</p>
                        <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1">
                          <span>الكمية: <strong className="text-slate-800">{line.qtyLabel}</strong></span>
                          <span className="font-mono tabular-nums">
                            سعر الوحدة: <strong className="text-slate-800">{formatMoneyNum(line.unitAmount)} {currency}</strong>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop & Print Full Ledger Table */}
                  <div className="hidden sm:block print:block overflow-x-auto">
                    <table className="w-full text-right text-xs border-collapse">
                      <thead>
                        <tr className={`${themeTokens.tableHeadBg} ${themeTokens.tableHeadText} text-[11px]`}>
                          <th className="py-2.5 px-3 font-bold w-10 text-center">#</th>
                          <th className="py-2.5 px-3 font-bold">البند والخدمة</th>
                          <th className="py-2.5 px-3 font-bold">المواصفات والقماش</th>
                          <th className="py-2.5 px-3 font-bold text-center whitespace-nowrap">الكمية</th>
                          <th className="py-2.5 px-3 font-bold text-left whitespace-nowrap">سعر الوحدة</th>
                          <th className="py-2.5 px-3 font-bold text-left whitespace-nowrap">الإجمالي</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {invoiceLines.map((line, idx) => (
                          <tr key={line.id} className={idx % 2 === 1 ? 'bg-slate-50/50' : 'bg-white'}>
                            <td className="py-3 px-3 text-center text-slate-500 font-mono tabular-nums">
                              {String(idx + 1).padStart(2, '0')}
                            </td>
                            <td className="py-3 px-3 font-extrabold text-slate-950">
                              <span className="inline-flex items-center gap-1.5">
                                {line.lineTotal >= 0 && (
                                  <GarmentMiniGlyph
                                    kind={resolveOrderGarmentKind(order)}
                                    className="w-4 h-4 shrink-0 text-[#0F352E]"
                                  />
                                )}
                                <span>{line.title}</span>
                              </span>
                            </td>
                            <td className="py-3 px-3 text-slate-600 text-[11px] leading-relaxed">
                              {line.specs}
                            </td>
                            <td className="py-3 px-3 text-center font-semibold text-slate-800 whitespace-nowrap tabular-nums">
                              {line.qtyLabel}
                            </td>
                            <td className="py-3 px-3 text-left font-semibold text-slate-700 whitespace-nowrap tabular-nums font-mono">
                              {formatMoneyNum(line.unitAmount)} {currency}
                            </td>
                            <td
                              className={`py-3 px-3 text-left font-black whitespace-nowrap tabular-nums font-mono ${
                                line.lineTotal < 0 ? 'text-emerald-700' : 'text-slate-950'
                              }`}
                            >
                              {formatMoneyNum(line.lineTotal)} {currency}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {order.notes && (
                    <div className={`px-4 py-2.5 ${themeTokens.subtleSurface} border-t border-slate-200 text-[11px] text-slate-700`}>
                      <strong className="text-slate-950">ملاحظات الفاتورة والتنفيذ:</strong> {order.notes}
                    </div>
                  )}
                </section>

                {/* 4. FINANCIAL & TAX STATEMENT + SCHEDULE + ZATCA QR */}
                <section className="print-avoid-break grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
                  {/* Right 6 Cols: Milestones, Collection Progress, Arabic Amount Words */}
                  <div className="md:col-span-6 flex flex-col justify-between gap-3">
                    {/* 3-Column Schedule Strip */}
                    <div className={`grid grid-cols-3 border ${themeTokens.accentBorder} bg-white text-center text-[10px] sm:text-xs divide-x divide-x-reverse divide-slate-200`}>
                      <div className="p-1.5 sm:p-2.5 min-w-0">
                        <span className="text-[9px] sm:text-[10px] text-slate-500 block">تاريخ الاستلام</span>
                        <strong className="text-slate-950 font-bold font-mono tabular-nums mt-0.5 block truncate">
                          <bdi dir="ltr">{order.receivedDate}</bdi>
                        </strong>
                      </div>
                      <div className="p-1.5 sm:p-2.5 min-w-0">
                        <span className="text-[9px] sm:text-[10px] text-slate-500 block">موعد البروفة</span>
                        <strong className="text-slate-900 font-bold font-mono tabular-nums mt-0.5 block truncate">
                          {order.fittingDate ? <bdi dir="ltr">{order.fittingDate}</bdi> : '—'}
                        </strong>
                      </div>
                      <div className={`p-1.5 sm:p-2.5 min-w-0 ${themeTokens.subtleSurface}`}>
                        <span className="text-[9px] sm:text-[10px] text-slate-500 block">التسليم المقرر</span>
                        <strong className={`font-black font-mono tabular-nums mt-0.5 block truncate ${themeTokens.accentText}`}>
                          <bdi dir="ltr">{order.deliveryDate}</bdi>
                        </strong>
                      </div>
                    </div>

                    {/* Payment Collection Progress Bar */}
                    <div className={`p-3 border ${themeTokens.accentBorder} bg-white space-y-2 text-xs`}>
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-700">نسبة تحصيل الفاتورة</span>
                        <span className="font-mono font-black text-slate-950 tabular-nums">
                          {financials.paymentProgress}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full ${themeTokens.progressBar} transition-all`}
                          style={{ width: `${Math.min(100, Math.max(0, financials.paymentProgress))}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
                        <span>المدفوع: <strong className="text-emerald-700">{formatMoneyNum(financials.totalPaid)} {currency}</strong></span>
                        <span>المتبقي: <strong className={financials.remainingPrice > 0 ? 'text-rose-700' : 'text-emerald-700'}>{formatMoneyNum(financials.remainingPrice)} {currency}</strong></span>
                      </div>
                    </div>

                    {/* Total in Arabic Words */}
                    <div className={`p-3 border ${themeTokens.accentBorder} ${themeTokens.subtleSurface} text-[11px] space-y-0.5`}>
                      <span className="text-slate-500 font-bold block">إجمالي الفاتورة كتابةً</span>
                      <p className="font-black text-slate-950 leading-relaxed">{arabicTotalWords}</p>
                    </div>
                  </div>

                  {/* Left 6 Cols: Tax Totals & ZATCA QR */}
                  <div className={`md:col-span-6 p-4 border ${themeTokens.accentBorder} ${themeTokens.subtleSurface} flex flex-col justify-between gap-3 text-xs`}>
                    <div className="flex flex-col xs:flex-row items-stretch justify-between gap-4">
                      <div className="flex-1 space-y-2 min-w-0">
                        <div className="font-black text-slate-950 border-b border-slate-300/70 pb-1.5">
                          الخلاصة المالية والضريبية
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
                          <span>الإجمالي قبل الضريبة</span>
                          <strong className="tabular-nums font-mono text-slate-950 whitespace-nowrap shrink-0">
                            {formatMoneyNum(vatInfo.subtotal)} {currency}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
                          <span>ضريبة القيمة المضافة ({vatInfo.vatPercent}%)</span>
                          <strong className="tabular-nums font-mono text-slate-950 whitespace-nowrap shrink-0">
                            {formatMoneyNum(vatInfo.vatAmount)} {currency}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-300/80 text-xs">
                          <span className="text-slate-950 font-black">الإجمالي شامل الضريبة</span>
                          <strong className="text-slate-950 text-sm font-black tabular-nums font-mono whitespace-nowrap shrink-0">
                            {formatMoneyNum(vatInfo.totalInclusive)} {currency}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-emerald-700 font-bold">
                          <span>إجمالي المدفوع المستلم</span>
                          <strong className="tabular-nums font-mono whitespace-nowrap shrink-0">
                            {formatMoneyNum(financials.totalPaid)} {currency}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between gap-2 border-t-2 border-slate-800 pt-2 text-sm font-black">
                          <span className={financials.remainingPrice > 0 ? 'text-rose-700' : 'text-emerald-700'}>
                            المتبقي عند الاستلام
                          </span>
                          <span
                            className={`tabular-nums font-mono whitespace-nowrap shrink-0 ${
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
                          </span>
                        </div>
                      </div>

                      {zatcaQrUrl && (
                        <div className="shrink-0 flex flex-col items-center justify-center bg-white border border-slate-300 p-2 text-center self-center">
                          <img
                            src={zatcaQrUrl}
                            alt="رمز الفاتورة الضريبية ZATCA QR"
                            className="w-24 h-24 object-contain"
                          />
                          <span className="text-[9px] font-black text-slate-700 mt-1">
                            رمز الفاتورة الضريبية
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="text-[10px] text-slate-500 pt-2 border-t border-slate-200/80">
                      {hasTaxReg
                        ? `الرقم الضريبي للمنشأة: ${shop?.taxNumber}`
                        : 'الرقم الضريبي للمنشأة غير مسجل بعد في بيانات المشغل — الرمز للمعاينة المبدئية.'}
                    </div>
                  </div>
                </section>

                {/* 5. PAYMENT INSTALLMENTS HISTORY */}
                {showPaymentsTable && (
                  <section className={`print-avoid-break border ${themeTokens.accentBorder} overflow-hidden bg-white`}>
                    <div className={`px-4 py-2 ${themeTokens.subtleSurface} border-b border-slate-200 flex items-center justify-between text-xs`}>
                      <span className="font-black text-slate-950">سجل الدفعات والسندات المستلمة</span>
                      <span className="font-bold text-emerald-700 tabular-nums">
                        {paymentRecords.length} {paymentRecords.length === 1 ? 'دفعة' : 'دفعات'}
                      </span>
                    </div>
                    {/* Mobile Stacked Payment History */}
                    <div className="sm:hidden print:hidden divide-y divide-slate-200 text-xs">
                      {paymentRecords.map((p, idx) => (
                        <div key={p.id || idx} className="p-3 bg-white space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <strong className="font-mono font-bold text-slate-900 text-[11px]">
                              {p.voucherNumber || `REC-${order.orderNumber}-${String(idx + 1).padStart(2, '0')}`}
                            </strong>
                            <strong className="font-black text-emerald-700 tabular-nums font-mono">
                              {formatMoneyNum(p.amount)} {currency}
                            </strong>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                            <span>
                              {p.date} · {normalizePaymentMethodLabel(p.paymentMethod)}
                            </span>
                            {onOpenPaymentVoucher && (
                              <button
                                type="button"
                                onClick={() => onOpenPaymentVoucher(order, p)}
                                className="font-bold text-amber-800 hover:underline cursor-pointer"
                              >
                                طباعة السند
                              </button>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {p.note || (p.isInitialDeposit ? 'العربون الافتتاحي' : 'دفعة سداد')} · المستلم: {p.receiverName || p.recordedBy || 'المحاسب'}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop & Print Payment History Table */}
                    <div className="hidden sm:block print:block overflow-x-auto">
                      <table className="w-full text-right text-[11px] border-collapse">
                        <thead>
                          <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                            <th className="py-2 px-3 font-bold">رقم السند</th>
                            <th className="py-2 px-3 font-bold">التاريخ</th>
                            <th className="py-2 px-3 font-bold">طريقة الدفع</th>
                            <th className="py-2 px-3 font-bold">المستلم</th>
                            <th className="py-2 px-3 font-bold">البيان</th>
                            <th className="py-2 px-3 font-bold text-left">المبلغ</th>
                            {onOpenPaymentVoucher && (
                              <th className="no-print py-2 px-3 font-bold text-center">السند</th>
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {paymentRecords.map((p, idx) => (
                            <tr key={p.id || idx} className="bg-white">
                              <td className="py-2 px-3 font-mono font-bold text-slate-900">
                                {p.voucherNumber || `REC-${order.orderNumber}-${String(idx + 1).padStart(2, '0')}`}
                              </td>
                              <td className="py-2 px-3 tabular-nums text-slate-600">{p.date}</td>
                              <td className="py-2 px-3 font-semibold text-slate-800">
                                {normalizePaymentMethodLabel(p.paymentMethod)}
                              </td>
                              <td className="py-2 px-3 text-slate-600">
                                {p.receiverName || p.recordedBy || 'المحاسب'}
                              </td>
                              <td className="py-2 px-3 text-slate-600">
                                {p.note || (p.isInitialDeposit ? 'العربون الافتتاحي' : 'دفعة سداد')}
                              </td>
                              <td className="py-2 px-3 text-left font-black text-emerald-700 tabular-nums whitespace-nowrap font-mono">
                                {formatMoneyNum(p.amount)} {currency}
                              </td>
                              {onOpenPaymentVoucher && (
                                <td className="no-print py-2 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => onOpenPaymentVoucher(order, p)}
                                    className="text-[11px] font-bold text-amber-800 hover:underline cursor-pointer whitespace-nowrap"
                                  >
                                    طباعة السند
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}

                {/* 6. WORKSHOP TAILORING BLUEPRINT & MEASUREMENTS */}
                {(showWorkshopCard || showMeasurements) && (
                  <div className="pt-4 border-t-2 border-dashed border-slate-300 space-y-4">
                    {showWorkshopCard && (
                      <>
                        {yalakOrder ? (
                          <div className={`print-avoid-break border ${themeTokens.accentBorder} ${themeTokens.subtleSurface} p-4 text-xs space-y-3`}>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-slate-950 font-black flex items-center gap-1.5">
                                <Scissors className="w-3.5 h-3.5 text-[#1E2B33] shrink-0" />
                                <span>بطاقة مواصفات اليلق / السديري (للقصاص والخياط)</span>
                              </span>
                              <span className="text-[11px] font-bold text-slate-700">
                                {order.yalakDetails?.isReversible ? 'ذو وجهين' : 'وجه واحد'}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <div className="bg-white p-2.5 border border-slate-200">
                                <span className="text-[10px] text-slate-500 block">الموديل</span>
                                <strong className="text-slate-900 font-bold">
                                  {yalakDesign?.modelName || 'السديري الكلاسيكي (وجه واحد)'}
                                </strong>
                              </div>
                              <div className="bg-white p-2.5 border border-slate-200 flex items-center gap-2">
                                <span
                                  className="w-5 h-5 border border-slate-300 shrink-0"
                                  style={{ backgroundColor: yalakDesign?.faceOneColor || '#18181b' }}
                                />
                                <div>
                                  <span className="text-[10px] text-slate-500 block">لون الوجه الأول</span>
                                  <strong className="text-slate-900 font-bold">
                                    {yalakDesign?.faceOneColorName || 'حسب الاختيار'}
                                  </strong>
                                </div>
                              </div>
                              {yalakDesign?.isReversible && (
                                <div className="bg-white p-2.5 border border-slate-200 flex items-center gap-2">
                                  <span
                                    className="w-5 h-5 border border-slate-300 shrink-0"
                                    style={{ backgroundColor: yalakDesign.faceTwoColor || '#525866' }}
                                  />
                                  <div>
                                    <span className="text-[10px] text-slate-500 block">لون الوجه الثاني</span>
                                    <strong className="text-slate-900 font-bold">
                                      {yalakDesign.faceTwoColorName || 'حسب الاختيار'}
                                    </strong>
                                  </div>
                                </div>
                              )}
                            </div>

                            {yalakDesign && (
                              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-center text-xs">
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">الياقة</span>
                                  <strong className="text-slate-900 font-bold">{yalakDesign.collarName}</strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">فتحة الأمام</span>
                                  <strong className="text-slate-900 font-bold">{yalakDesign.frontOpeningName}</strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">الأزرار</span>
                                  <strong className="text-slate-900 font-bold">
                                    {yalakDesign.frontOpeningStyle === 'open_drape'
                                      ? 'بدون إغلاق (مفتوح)'
                                      : yalakDesign.buttonTypeName}
                                  </strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">الجيوب</span>
                                  <strong className="text-slate-900 font-bold">{yalakDesign.pocketName}</strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">الحواف</span>
                                  <strong className="text-slate-900 font-bold">{yalakDesign.edgeTrimName}</strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">القماش</span>
                                  <strong className="text-slate-900 font-bold">{yalakDesign.fabricTypeName}</strong>
                                </div>
                              </div>
                            )}

                            {yalakDesign?.additionalNotes && (
                              <div className="bg-white p-2.5 border border-slate-200 text-slate-700">
                                <strong>ملاحظات التصميم:</strong> {yalakDesign.additionalNotes}
                              </div>
                            )}
                          </div>
                        ) : shirtOrder && shirtDesign ? (
                          <div className={`print-avoid-break border ${themeTokens.accentBorder} ${themeTokens.subtleSurface} p-4 text-xs space-y-3`}>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-slate-950 font-black flex items-center gap-1.5">
                                <Scissors className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                                <span>تفاصيل القميص الرجالي (للقصاص والخياط)</span>
                              </span>
                              <span className="text-[11px] font-bold text-slate-800 inline-flex items-center gap-1.5">
                                <span
                                  className="w-3 h-3 border border-slate-400 shrink-0"
                                  style={{ backgroundColor: shirtDesign.fabricColor }}
                                />
                                <span>{shirtDesign.fabricColorName}</span>
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                              <div className="sm:col-span-4 max-w-[180px] mx-auto bg-white border border-slate-200 p-2.5 w-full">
                                <ShirtPreviewSVG design={shirtDesign} compact />
                              </div>
                              <div className="sm:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-2 text-center text-xs">
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">الياقة</span>
                                  <strong className="text-slate-900 font-bold">{shirtDesign.collarName}</strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">الأساور</span>
                                  <strong className="text-slate-900 font-bold">{shirtDesign.cuffName}</strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">إغلاق الأسورة</span>
                                  <strong className="text-slate-900 font-bold">{shirtDesign.cuffClosureName}</strong>
                                </div>
                                {shirtDesign.cuffClosure === 'cufflink' && (
                                  <div className="bg-white p-2 border border-slate-200">
                                    <span className="text-[10px] text-slate-500 block">شكل الكبك</span>
                                    <strong className="text-slate-900 font-bold">{shirtDesign.cufflinkName}</strong>
                                  </div>
                                )}
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">الردة</span>
                                  <strong className="text-slate-900 font-bold">
                                    {shirtDesign.placketName || 'مرد أمامي كلاسيكي'}
                                  </strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">الجيب</span>
                                  <strong className="text-slate-900 font-bold">{shirtDesign.pocketName}</strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">الأزرار</span>
                                  <strong className="text-slate-900 font-bold">{shirtDesign.buttonTypeName}</strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">النسيج</span>
                                  <strong className="text-slate-900 font-bold">{shirtDesign.fabricTypeName}</strong>
                                </div>
                              </div>
                            </div>

                            {shirtDesign.additionalNotes && (
                              <div className="bg-white p-2.5 border border-slate-200 text-slate-700">
                                <strong>ملاحظات تصميم القميص:</strong> {shirtDesign.additionalNotes}
                              </div>
                            )}
                          </div>
                        ) : pantsOrder && pantsDesign ? (
                          <div className={`print-avoid-break border ${themeTokens.accentBorder} ${themeTokens.subtleSurface} p-4 text-xs space-y-3`}>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-slate-950 font-black flex items-center gap-1.5">
                                <Scissors className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                                <span>تفاصيل البنطال الرجالي (للقصاص والخياط)</span>
                              </span>
                              <span className="text-[11px] font-bold text-slate-800 inline-flex items-center gap-1.5">
                                <span
                                  className="w-3 h-3 border border-slate-400 shrink-0"
                                  style={{ backgroundColor: pantsDesign.fabricColor }}
                                />
                                <span>{pantsDesign.fabricColorName}</span>
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                              <div className="sm:col-span-4 max-w-[180px] mx-auto bg-white border border-slate-200 p-2.5 w-full">
                                <PantsPreviewSVG design={pantsDesign} compact />
                              </div>
                              <div className="sm:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">قصة البنطلون</span>
                                  <strong className="text-slate-900 font-bold">{pantsDesign.cutName}</strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">ارتفاع الخصر</span>
                                  <strong className="text-slate-900 font-bold">{pantsDesign.riseName}</strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">الثنيات الأمامية</span>
                                  <strong className="text-slate-900 font-bold">{pantsDesign.pleatName}</strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">تصميم الجيوب</span>
                                  <strong className="text-slate-900 font-bold">{pantsDesign.pocketName}</strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">نهاية البنطلون</span>
                                  <strong className="text-slate-900 font-bold">{pantsDesign.hemName}</strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">خط الكي</span>
                                  <strong className="text-slate-900 font-bold">{pantsDesign.creaseName}</strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">طريقة الإغلاق</span>
                                  <strong className="text-slate-900 font-bold">{pantsDesign.closureName}</strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">القماش</span>
                                  <strong className="text-slate-900 font-bold">{pantsDesign.fabricTypeName}</strong>
                                </div>
                              </div>
                            </div>

                            {pantsDesign.additionalNotes && (
                              <div className="bg-white p-2.5 border border-slate-200 text-slate-700">
                                <strong>ملاحظات تصميم البنطال:</strong> {pantsDesign.additionalNotes}
                              </div>
                            )}
                          </div>
                        ) : suitOrder && suitDetails && suitPricing ? (
                          <div className={`print-avoid-break border ${themeTokens.accentBorder} ${themeTokens.subtleSurface} p-4 text-xs space-y-3`}>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-slate-950 font-black flex items-center gap-1.5">
                                <Scissors className="w-3.5 h-3.5 text-slate-700 shrink-0" />
                                <span>
                                  تفاصيل البدلة الرجالية ({suitDetails.hasVest ? '3 قطع: جاكيت + بنطال + صديري' : 'قطعتان: جاكيت + بنطال'})
                                </span>
                              </span>
                              <span className="text-[11px] font-bold text-slate-900 inline-flex items-center gap-1.5">
                                <span
                                  className="w-3 h-3 border border-slate-400 shrink-0"
                                  style={{ backgroundColor: suitDetails.jacket.design.fabricColor }}
                                />
                                <span>{suitDetails.jacket.design.fabricColorName}</span>
                              </span>
                            </div>

                            <div
                              className={`grid gap-2.5 ${
                                suitDetails.hasVest && suitDetails.vest
                                  ? 'grid-cols-1 sm:grid-cols-3'
                                  : 'grid-cols-1 sm:grid-cols-2'
                              }`}
                            >
                              <div className="bg-white border border-slate-200 p-3 flex flex-col items-center">
                                <div className="w-full flex items-center justify-between gap-1 mb-2">
                                  <span className="text-[11px] font-black text-slate-950">الجاكيت</span>
                                  <span className="text-[10px] font-bold text-slate-600">
                                    {ORDER_STATUS_CONFIG[suitDetails.jacket.status]?.label || suitDetails.jacket.status}
                                  </span>
                                </div>
                                <div className="w-full max-w-[165px] mb-2">
                                  <SuitJacketPreviewSVG design={suitDetails.jacket.design} compact />
                                </div>
                                <div className="w-full pt-2 border-t border-slate-200 text-[10px] text-slate-600 space-y-0.5">
                                  <div>الياقة: <strong className="text-slate-900">{suitDetails.jacket.design.collarName}</strong></div>
                                  <div>فتحة الأمام: <strong className="text-slate-900">{suitDetails.jacket.design.frontOpeningName}</strong></div>
                                  <div>الأكمام: <strong className="text-slate-900">{suitDetails.jacket.design.sleeveName}</strong></div>
                                  <div>الأزرار: <strong className="text-slate-900">{suitDetails.jacket.design.buttonName}</strong></div>
                                  <div>الجيوب: <strong className="text-slate-900">{suitDetails.jacket.design.pocketName}</strong></div>
                                  <div>السعر: <strong className="text-slate-950 tabular-nums">{formatMoneyNum(suitPricing.jacketPrice)} {currency}</strong></div>
                                </div>
                              </div>

                              <div className="bg-white border border-slate-200 p-3 flex flex-col items-center">
                                <div className="w-full flex items-center justify-between gap-1 mb-2">
                                  <span className="text-[11px] font-black text-slate-950">البنطال</span>
                                  <span className="text-[10px] font-bold text-slate-600">
                                    {ORDER_STATUS_CONFIG[suitDetails.pants.status]?.label || suitDetails.pants.status}
                                  </span>
                                </div>
                                <div className="w-full max-w-[165px] mb-2">
                                  <PantsPreviewSVG design={suitDetails.pants.design} compact />
                                </div>
                                <div className="w-full pt-2 border-t border-slate-200 text-[10px] text-slate-600 space-y-0.5">
                                  <div>القَصّة: <strong className="text-slate-900">{suitDetails.pants.design.cutName}</strong></div>
                                  <div>فتحة الرجل: <strong className="text-slate-900">{suitDetails.pants.design.hemName}</strong></div>
                                  <div>الخصر: <strong className="text-slate-900">{suitDetails.pants.design.waistName}</strong></div>
                                  <div>الإغلاق: <strong className="text-slate-900">{suitDetails.pants.design.closureName}</strong></div>
                                  <div>الجيوب: <strong className="text-slate-900">{suitDetails.pants.design.pocketName}</strong></div>
                                  <div>السعر: <strong className="text-slate-950 tabular-nums">{formatMoneyNum(suitPricing.pantsPrice)} {currency}</strong></div>
                                </div>
                              </div>

                              {suitDetails.hasVest && suitDetails.vest && (
                                <div className="bg-white border border-slate-200 p-3 flex flex-col items-center">
                                  <div className="w-full flex items-center justify-between gap-1 mb-2">
                                    <span className="text-[11px] font-black text-slate-950">الصديري</span>
                                    <span className="text-[10px] font-bold text-slate-600">
                                      {ORDER_STATUS_CONFIG[suitDetails.vest.status]?.label || suitDetails.vest.status}
                                    </span>
                                  </div>
                                  <div className="w-full max-w-[155px] mb-2">
                                    <SuitVestPreviewSVG design={suitDetails.vest.design} compact />
                                  </div>
                                  <div className="w-full pt-2 border-t border-slate-200 text-[10px] text-slate-600 space-y-0.5">
                                    <div>الفتحة: <strong className="text-slate-900">{suitDetails.vest.design.collarName}</strong></div>
                                    <div>الأزرار: <strong className="text-slate-900">{suitDetails.vest.design.buttonName}</strong></div>
                                    <div>الجيوب: <strong className="text-slate-900">{suitDetails.vest.design.pocketName}</strong></div>
                                    <div>القماش: <strong className="text-slate-900">{suitDetails.vest.design.fabricTypeName}</strong></div>
                                    <div>السعر: <strong className="text-slate-950 tabular-nums">{formatMoneyNum(suitPricing.vestPrice)} {currency}</strong></div>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        ) : necktieOrder && necktieDetails ? (
                          <div className={`print-avoid-break border ${themeTokens.accentBorder} ${themeTokens.subtleSurface} p-4 text-xs space-y-3`}>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-slate-950 font-black flex items-center gap-1.5">
                                <Tag className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                                <span>تفاصيل الكرفتة المباعة</span>
                              </span>
                              <span className="text-[11px] font-bold text-slate-800 inline-flex items-center gap-1.5">
                                <span
                                  className="w-3 h-3 rounded-full border border-slate-400 shrink-0"
                                  style={{ backgroundColor: necktieDetails.colorHex }}
                                />
                                <span>{necktieDetails.colorName}</span>
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                              <div className="sm:col-span-3 max-w-[140px] mx-auto w-full bg-white border border-slate-200 p-1.5">
                                <img
                                  src={resolveNecktieImageSrc(necktieDetails.imageUrl, necktieDetails.tieType)}
                                  alt={necktieDetails.productName}
                                  className="w-full aspect-[4/3] object-cover"
                                />
                              </div>
                              <div className="sm:col-span-9 grid grid-cols-2 sm:grid-cols-3 gap-2 text-center text-xs">
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">النوع</span>
                                  <strong className="text-slate-900 font-bold">{necktieDetails.tieTypeLabel}</strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">الخامة</span>
                                  <strong className="text-slate-900 font-bold">{necktieDetails.material}</strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">النقشة</span>
                                  <strong className="text-slate-900 font-bold">{necktieDetails.patternName}</strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">الكمية المباعة</span>
                                  <strong className="text-slate-900 font-bold tabular-nums">{necktieDetails.quantity} قطعة</strong>
                                </div>
                                <div className="bg-white p-2 border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">سعر القطعة</span>
                                  <strong className="text-slate-900 font-bold tabular-nums">{formatMoneyNum(necktieDetails.unitPrice)} {currency}</strong>
                                </div>
                                {necktieDetails.discount > 0 && (
                                  <div className="bg-white p-2 border border-slate-200">
                                    <span className="text-[10px] text-slate-500 block">الخصم</span>
                                    <strong className="text-emerald-700 font-bold tabular-nums">-{formatMoneyNum(necktieDetails.discount)} {currency}</strong>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ) : (
                          order.thobeDesign && (
                            <div className={`print-avoid-break border ${themeTokens.accentBorder} ${themeTokens.subtleSurface} p-4 text-xs space-y-3`}>
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-slate-950 font-black flex items-center gap-1.5">
                                  <Scissors className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                                  <span>بطاقة مواصفات التفصيل (للقصاص والخياط)</span>
                                </span>
                                <div className="flex flex-wrap items-center gap-3">
                                  <div className="no-print inline-flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-300 text-[10px]">
                                    <button
                                      type="button"
                                      onClick={() => setReceiptViewSide('front')}
                                      className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                                        receiptViewSide === 'front' ? 'bg-slate-900 text-white' : 'text-slate-600'
                                      }`}
                                    >
                                      أمام
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setReceiptViewSide('back')}
                                      className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                                        receiptViewSide === 'back' ? 'bg-slate-900 text-white' : 'text-slate-600'
                                      }`}
                                    >
                                      خلف
                                    </button>
                                  </div>
                                  {order.thobeDesign.thobeColorName && (
                                    <span className="text-[11px] font-bold text-slate-800">
                                      اللون: <strong className="text-slate-950">{order.thobeDesign.thobeColorName}</strong>
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                                <div className="sm:col-span-4 max-w-[230px] mx-auto w-full">
                                  <React.Suspense
                                    fallback={<div className="w-full h-36 rounded-xl atelier-shimmer" />}
                                  >
                                    <LazySimple2DPreview
                                      compact
                                      compactLayout="showcase"
                                      showSummary={false}
                                      forceLightSurface
                                      workshopType="thobe"
                                      thobeOptions={order.thobeDesign}
                                      viewSide={receiptViewSide}
                                      title="مخطط التفصيل (2D)"
                                    />
                                  </React.Suspense>
                                </div>

                                <div className="sm:col-span-8 space-y-2">
                                  <div className="grid grid-cols-2 gap-2 text-xs">
                                    <div className="bg-white p-2.5 border border-slate-200">
                                      <span className="text-[10px] text-slate-500 block">الياقة</span>
                                      <strong className="text-slate-950 font-bold">{order.thobeDesign.collarName || '—'}</strong>
                                    </div>
                                    <div className="bg-white p-2.5 border border-slate-200">
                                      <span className="text-[10px] text-slate-500 block">الكبك والأكمام</span>
                                      <strong className="text-slate-950 font-bold">{order.thobeDesign.cuffName || '—'}</strong>
                                    </div>
                                    <div className="bg-white p-2.5 border border-slate-200">
                                      <span className="text-[10px] text-slate-500 block">الصدر والجبزور</span>
                                      <strong className="text-slate-950 font-bold">{order.thobeDesign.placketName || '—'}</strong>
                                    </div>
                                    <div className="bg-white p-2.5 border border-slate-200">
                                      <span className="text-[10px] text-slate-500 block">جيب الصدر</span>
                                      <strong className="text-slate-950 font-bold">{order.thobeDesign.pocketName || '—'}</strong>
                                    </div>
                                  </div>

                                  {(order.thobeDesign.buttonTypeName ||
                                    order.thobeDesign.fabricTextureName ||
                                    order.thobeDesign.embroideryInitial) && (
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-700 pt-1">
                                      {order.thobeDesign.fabricTextureName && (
                                        <span>
                                          الوقفة: <strong className="text-slate-950">{order.thobeDesign.fabricTextureName}</strong>
                                        </span>
                                      )}
                                      {order.thobeDesign.buttonTypeName && (
                                        <span>
                                          · الأزرار: <strong className="text-slate-950">{order.thobeDesign.buttonTypeName}</strong>
                                        </span>
                                      )}
                                      {order.thobeDesign.embroideryInitial && (
                                        <span>
                                          · التطريز: <strong className="text-slate-950">{order.thobeDesign.embroideryInitial}</strong>
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          )
                        )}
                      </>
                    )}

                    {/* Measurements Grid */}
                    {showMeasurements && (
                      <>
                        {yalakOrder && ym ? (
                          <div className="print-avoid-break space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-black text-slate-950 flex items-center gap-1.5">
                                <Ruler className="w-4 h-4 text-[#1E2B33] shrink-0" />
                                <span>جدول مقاسات اليلق المعتمدة ({unitLabel})</span>
                              </span>
                              {ym.notes && (
                                <span className="text-[11px] text-slate-700 break-words">
                                  ملاحظات القياس: {ym.notes}
                                </span>
                              )}
                            </div>

                            <div className={`grid grid-cols-2 xs:grid-cols-4 border ${themeTokens.accentBorder} bg-white text-center text-xs divide-x divide-x-reverse divide-slate-200`}>
                              {YALAK_MEASUREMENT_FIELDS.map((field) => {
                                const val = ym[field.key];
                                if (val === undefined || val === null || val === ('' as unknown)) return null;
                                return (
                                  <div key={field.key} className="p-2.5 border-b border-slate-200">
                                    <span className="text-[10px] text-slate-500 block">{field.shortLabel}</span>
                                    <strong className="text-slate-950 font-black tabular-nums font-mono">{val}</strong>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ) : shirtOrder && sm ? (
                          <div className="print-avoid-break space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-black text-slate-950 flex items-center gap-1.5">
                                <Ruler className="w-4 h-4 text-emerald-700 shrink-0" />
                                <span>جدول مقاسات القميص المعتمدة ({unitLabel})</span>
                              </span>
                              {sm.notes && (
                                <span className="text-[11px] text-slate-700 break-words">
                                  ملاحظات القياس: {sm.notes}
                                </span>
                              )}
                            </div>

                            <div className={`grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-6 border ${themeTokens.accentBorder} bg-white text-center text-xs`}>
                              {SHIRT_MEASUREMENT_FIELDS.map((field) => {
                                const val = sm[field.key];
                                return (
                                  <div key={field.key} className="p-2 border border-slate-100">
                                    <span className="text-[10px] text-slate-500 block">{field.shortLabel}</span>
                                    <strong className="text-slate-950 font-black tabular-nums font-mono">{val ?? '—'}</strong>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ) : pantsOrder && pm ? (
                          <div className="print-avoid-break space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-black text-slate-950 flex items-center gap-1.5">
                                <Ruler className="w-4 h-4 text-amber-700 shrink-0" />
                                <span>جدول مقاسات البنطال المعتمدة ({unitLabel})</span>
                              </span>
                              {pm.notes && (
                                <span className="text-[11px] text-slate-700 break-words">
                                  ملاحظات القياس: {pm.notes}
                                </span>
                              )}
                            </div>

                            <div className={`grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-6 border ${themeTokens.accentBorder} bg-white text-center text-xs`}>
                              {PANTS_MEASUREMENT_FIELDS.map((field) => {
                                const val = pm[field.key];
                                return (
                                  <div key={field.key} className="p-2 border border-slate-100">
                                    <span className="text-[10px] text-slate-500 block">{field.shortLabel}</span>
                                    <strong className="text-slate-950 font-black tabular-nums font-mono">{val ?? '—'}</strong>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ) : suitOrder && suitDetails ? (
                          <div className="print-avoid-break space-y-3">
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-black text-slate-950 flex items-center gap-1.5">
                                  <Ruler className="w-4 h-4 text-slate-700 shrink-0" />
                                  <span>
                                    مقاسات الجاكيت ({suitDetails.jacket.measurements.unit === 'inch' ? 'إنش' : 'سم'})
                                  </span>
                                </span>
                                {suitDetails.jacket.measurements.notes && (
                                  <span className="text-[11px] text-slate-700 break-words">
                                    {suitDetails.jacket.measurements.notes}
                                  </span>
                                )}
                              </div>
                              <div className={`grid grid-cols-2 xs:grid-cols-5 border ${themeTokens.accentBorder} bg-white text-center text-xs`}>
                                {SUIT_JACKET_MEASUREMENT_FIELDS.map((field) => (
                                  <div key={field.key} className="p-2 border border-slate-100">
                                    <span className="text-[10px] text-slate-500 block">{field.shortLabel}</span>
                                    <strong className="text-slate-950 font-black tabular-nums font-mono">
                                      {suitDetails.jacket.measurements[field.key] ?? '—'}
                                    </strong>
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-black text-slate-950 flex items-center gap-1.5">
                                  <Ruler className="w-4 h-4 text-amber-700 shrink-0" />
                                  <span>
                                    مقاسات البنطال ({suitDetails.pants.measurements.unit === 'inch' ? 'إنش' : 'سم'})
                                  </span>
                                </span>
                                {suitDetails.pants.measurements.notes && (
                                  <span className="text-[11px] text-slate-700 break-words">
                                    {suitDetails.pants.measurements.notes}
                                  </span>
                                )}
                              </div>
                              <div className={`grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-6 border ${themeTokens.accentBorder} bg-white text-center text-xs`}>
                                {PANTS_MEASUREMENT_FIELDS.map((field) => (
                                  <div key={field.key} className="p-2 border border-slate-100">
                                    <span className="text-[10px] text-slate-500 block">{field.shortLabel}</span>
                                    <strong className="text-slate-950 font-black tabular-nums font-mono">
                                      {suitDetails.pants.measurements[field.key] ?? '—'}
                                    </strong>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {suitDetails.hasVest && suitDetails.vest && (
                              <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-xs font-black text-slate-950 flex items-center gap-1.5">
                                    <Ruler className="w-4 h-4 text-emerald-700 shrink-0" />
                                    <span>
                                      مقاسات الصديري ({suitDetails.vest.measurements.unit === 'inch' ? 'إنش' : 'سم'})
                                    </span>
                                  </span>
                                  {suitDetails.vest.measurements.notes && (
                                    <span className="text-[11px] text-slate-700 break-words">
                                      {suitDetails.vest.measurements.notes}
                                    </span>
                                  )}
                                </div>
                                <div className={`grid grid-cols-2 xs:grid-cols-4 border ${themeTokens.accentBorder} bg-white text-center text-xs`}>
                                  {SUIT_VEST_MEASUREMENT_FIELDS.map((field) => (
                                    <div key={field.key} className="p-2 border border-slate-100">
                                      <span className="text-[10px] text-slate-500 block">{field.shortLabel}</span>
                                      <strong className="text-slate-950 font-black tabular-nums font-mono">
                                        {suitDetails.vest?.measurements[field.key] ?? '—'}
                                      </strong>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        ) : necktieOrder ? null : (
                          m && (
                            <div className="print-avoid-break space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-black text-slate-950 flex items-center gap-1.5">
                                  <Ruler className="w-4 h-4 text-amber-700 shrink-0" />
                                  <span>جدول القياسات المعتمدة ({unitLabel})</span>
                                </span>
                                {(m.specialNotes || client?.notes) && (
                                  <span className="text-[11px] text-slate-700 break-words">
                                    ملاحظات القياس: {m.specialNotes || client?.notes}
                                  </span>
                                )}
                              </div>

                              <div className={`grid grid-cols-2 xs:grid-cols-4 sm:grid-cols-7 border ${themeTokens.accentBorder} bg-white text-center text-xs`}>
                                {(m.thobeFrontLength ?? m.totalLength) !== undefined && (
                                  <div className="p-2.5 border border-slate-100">
                                    <span className="text-[10px] text-slate-500 block">الطول</span>
                                    <strong className="text-slate-950 font-black tabular-nums font-mono">
                                      {m.thobeFrontLength ?? m.totalLength}
                                    </strong>
                                  </div>
                                )}
                                {m.shoulder !== undefined && (
                                  <div className="p-2.5 border border-slate-100">
                                    <span className="text-[10px] text-slate-500 block">الكتف</span>
                                    <strong className="text-slate-950 font-black tabular-nums font-mono">{m.shoulder}</strong>
                                  </div>
                                )}
                                {m.sleeveLength !== undefined && (
                                  <div className="p-2.5 border border-slate-100">
                                    <span className="text-[10px] text-slate-500 block">طول الكم</span>
                                    <strong className="text-slate-950 font-black tabular-nums font-mono">{m.sleeveLength}</strong>
                                  </div>
                                )}
                                {m.chest !== undefined && (
                                  <div className="p-2.5 border border-slate-100">
                                    <span className="text-[10px] text-slate-500 block">الصدر</span>
                                    <strong className="text-slate-950 font-black tabular-nums font-mono">{m.chest}</strong>
                                  </div>
                                )}
                                {m.wrist !== undefined && (
                                  <div className="p-2.5 border border-slate-100">
                                    <span className="text-[10px] text-slate-500 block">فتحة الكم</span>
                                    <strong className="text-slate-950 font-black tabular-nums font-mono">{m.wrist}</strong>
                                  </div>
                                )}
                                {m.neck !== undefined && (
                                  <div className="p-2.5 border border-slate-100">
                                    <span className="text-[10px] text-slate-500 block">الرقبة</span>
                                    <strong className="text-slate-950 font-black tabular-nums font-mono">{m.neck}</strong>
                                  </div>
                                )}
                                {(m.thobeBottomWidth ?? m.flareWidth) !== undefined && (
                                  <div className="p-2.5 border border-slate-100">
                                    <span className="text-[10px] text-slate-500 block">وسع الجلوة</span>
                                    <strong className="text-slate-950 font-black tabular-nums font-mono">
                                      {m.thobeBottomWidth ?? m.flareWidth}
                                    </strong>
                                  </div>
                                )}
                              </div>

                              {m.customFields && m.customFields.length > 0 && (
                                <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs text-slate-800">
                                  {m.customFields.map((cf) => (
                                    <span key={cf.id} className="font-bold">
                                      {cf.name}: <span className="font-mono tabular-nums">{cf.value} {cf.unit}</span>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          )
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* 7. TRACKING QR + CODE128 BARCODE STRIP */}
                {(trackingQrUrl || trackingBarcode) && (
                  <section className={`print-avoid-break border ${themeTokens.accentBorder} ${themeTokens.subtleSurface} p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3`}>
                    <div className="flex items-center gap-3 min-w-0">
                      {trackingQrUrl && (
                        <img
                          src={trackingQrUrl}
                          alt="QR تتبع الطلب للعميل"
                          className="w-16 h-16 border border-slate-300 bg-white p-1 shrink-0 object-contain"
                        />
                      )}
                      <div className="text-[11px] space-y-0.5 min-w-0">
                        <strong className="text-slate-950 block font-black">
                          التتبع الرقمي للطلب ومعاينة الجاهزية
                        </strong>
                        <span className="text-slate-600 block">
                          امسح رمز الاستجابة السريعة بكاميرا الجوال لمتابعة مراحل التفصيل والجاهزية مباشرة
                        </span>
                      </div>
                    </div>

                    {trackingBarcode && (
                      <div className="flex flex-col items-center shrink-0 bg-white border border-slate-300 px-3 py-1.5">
                        <svg
                          viewBox={`0 0 ${trackingBarcode.totalWidth} 28`}
                          className="w-36 h-7"
                          aria-label={`باركود ${trackingBarcode.normalizedText}`}
                        >
                          {trackingBarcode.bars.map((b, idx) => (
                            <rect key={idx} x={b.x} y={0} width={b.w} height={28} fill="#1E2B33" />
                          ))}
                        </svg>
                        <span dir="ltr" className="text-[10px] font-bold tracking-wider text-slate-700 font-mono">
                          {trackingBarcode.normalizedText}
                        </span>
                      </div>
                    )}
                  </section>
                )}

                {/* 8. WORKSHOP TERMS, CONTACT FOOTER & SIGNATURES / OFFICIAL SEAL */}
                <footer className="print-avoid-break pt-3 space-y-4">
                  <AtelierOrnamentalDivider className="opacity-70" />
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                    <div className="md:col-span-7 space-y-1 text-[11px] text-slate-600">
                      <div className="font-black text-slate-900">الشروط والأحكام المعتمدة</div>
                      <div className="space-y-0.5 text-[10px] text-slate-600 leading-relaxed">
                        {resolvedTermsLines.map((line, i) => (
                          <p key={i}>{line}</p>
                        ))}
                      </div>
                    </div>

                    <div className="md:col-span-5 flex items-center justify-around sm:justify-end gap-5 text-xs text-slate-700 pt-1">
                      <div className="text-center">
                        <span className="block text-[11px] text-slate-500 font-semibold">توقيع العميل</span>
                        <div className="h-12" />
                        <div className="w-28 border-b border-slate-500 mx-auto" />
                      </div>
                      <div className="relative text-center flex items-center gap-2">
                        <div>
                          <span className="block text-[11px] text-slate-500 font-semibold">اعتماد {shop?.name || 'المشغل'}</span>
                          <div className="h-12 flex items-center justify-center gap-1.5">
                            <AtelierQualitySeal className="w-7 h-7 text-[#9E4F1B]" />
                            <span className="px-2 py-0.5 border border-[#B87542]/55 bg-[#B87542]/8 text-[9px] font-black text-[#78350F] tracking-tight">
                              ختم رسمي معتمد
                            </span>
                          </div>
                          <div className="w-28 border-b border-slate-500 mx-auto" />
                        </div>
                        <ShopOfficialStampSVG
                          shopName={shop?.name || 'غُرزة للخياطة'}
                          className="w-[74px] h-[74px] sm:w-[82px] sm:h-[82px] -mr-2"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-700">
                    <span>
                      {shop?.name}
                      {shop?.city ? ` · ${shop.city}` : ''}
                      {shop?.address ? ` (${shop.address})` : ''}
                    </span>
                    <span className="flex flex-wrap items-center gap-2 font-mono">
                      {shop?.phone && (
                        <span>
                          هاتف: <span dir="ltr">{shop.phone}</span>
                        </span>
                      )}
                      {shop?.whatsapp && (
                        <span>
                          · واتساب: <span dir="ltr">{shop.whatsapp}</span>
                        </span>
                      )}
                    </span>
                  </div>
                </footer>
              </div>
            </div>
          </div>
        )}
      </ModalShell>

      {isWhatsAppModalOpen && (
        <WhatsAppTemplateModal
          isOpen={isWhatsAppModalOpen}
          onClose={() => setIsWhatsAppModalOpen(false)}
          order={order}
          client={client}
          shop={shop}
          initialTemplate="invoice_summary"
        />
      )}
    </>
  );
};
