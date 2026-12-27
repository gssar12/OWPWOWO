import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  Printer,
  QrCode,
  Send,
  Share2,
  Shirt,
  Tag,
} from 'lucide-react';
import { Client, Order, TailorShop } from '../types';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { isYalakOrder } from '../data/yalakModels';
import { isShirtOrder, normalizeShirtDesign } from '../data/shirtOptions';
import { isPantsOrder, normalizePantsDesign } from '../data/pantsOptions';
import { isSuitOrder, normalizeSuitOrderDetails } from '../data/suitOptions';
import { isNecktieOrder } from '../data/necktieOptions';
import { ShirtPreviewSVG } from './ShirtPreviewSVG';
import { PantsPreviewSVG } from './PantsPreviewSVG';
import { SuitJacketPreviewSVG } from './SuitJacketPreviewSVG';
import { SuitVestPreviewSVG } from './SuitVestPreviewSVG';
import { NecktiePreviewSVG } from './NecktiePreviewSVG';
import { normalizeThobeDesign } from '../utils/thobeGeometry';
import { normalizeYalakDesign } from '../utils/yalakGeometry';
import {
  buildOrderTrackingUrl,
  ensureOrderTrackingToken,
  generateCode128Bars,
  generateOrderBarcodeCardPng,
  generateQrDataUrl,
} from '../utils/trackingUtils';
import {
  THERMAL_LABEL_PRESETS,
  ThermalLabelSizeId,
  generateThermalLabelPng,
  getSavedThermalLabelSize,
  printThermalLabel,
  saveThermalLabelSize,
} from '../utils/thermalLabelExport';
import { buildThermalLabelPreviewSpec } from '../utils/thermalLabelPreview';
import { syncSingleOrderTrackingToServer } from '../utils/trackingSyncClient';
import {
  getQuickWhatsAppMessageForOrder,
  savePendingWhatsAppMessage,
} from '../utils/whatsAppStorage';
import { getWhatsAppDirectUrl } from '../utils/phoneUtils';
import { openSafeExternalUrl } from '../utils/navigationUtils';
import { isShopFeatureEnabled } from '../utils/featureFlags';
import {
  Button,
  ModalShell,
  SectionHeading,
  SegmentedTabs,
  StatStrip,
  StatusBadge,
} from './ui/DesignSystem';
import { toast } from './ui/ToastNotification';
import { copyTextToClipboard } from '../utils/clipboard';

import { WhatsAppTemplateModal } from './WhatsAppTemplateModal';
import { lazyWithRetry } from '../utils/lazyWithRetry';

const LazySimple2DPreview = lazyWithRetry(() =>
  import('./Simple2DPreview').then((m) => ({ default: m.Simple2DPreview }))
);
const LazyYalakPreviewStudio = lazyWithRetry(() =>
  import('./YalakPreviewStudio').then((m) => ({ default: m.YalakPreviewStudio }))
);

interface OrderBarcodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
  client?: Client | null;
  shop: TailorShop;
  onPreviewCustomerView?: (trackingToken: string) => void;
}

function getStatusBadgeTone(
  status: Order['status']
): 'amber' | 'indigo' | 'sky' | 'purple' | 'emerald' | 'neutral' | 'rose' {
  switch (status) {
    case 'received':
      return 'amber';
    case 'cutting':
      return 'indigo';
    case 'sewing':
      return 'sky';
    case 'fitting':
      return 'purple';
    case 'ready':
      return 'emerald';
    case 'cancelled':
      return 'rose';
    default:
      return 'neutral';
  }
}

export const OrderBarcodeModal: React.FC<OrderBarcodeModalProps> = ({
  isOpen,
  onClose,
  order,
  client,
  shop,
  onPreviewCustomerView,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [thermalLabelSize, setThermalLabelSize] = useState<ThermalLabelSizeId>(() =>
    getSavedThermalLabelSize()
  );
  const [isExportingThermalLabel, setIsExportingThermalLabel] = useState(false);
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);
  const [thobeViewSide, setThobeViewSide] = useState<'front' | 'back'>('front');
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  const trackingToken = useMemo(
    () => (order ? ensureOrderTrackingToken(order) : ''),
    [order]
  );

  const trackingUrl = useMemo(
    () => (trackingToken ? buildOrderTrackingUrl(trackingToken) : ''),
    [trackingToken]
  );

  const linearBarcode = useMemo(
    () => generateCode128Bars(order?.orderNumber || order?.id || '0000'),
    [order?.orderNumber, order?.id]
  );

  const thermalSpec = useMemo(
    () => (order ? buildThermalLabelPreviewSpec(order, thermalLabelSize) : null),
    [order, thermalLabelSize]
  );

  const yalak = Boolean(order && isYalakOrder(order));
  const shirt = Boolean(order && !yalak && isShirtOrder(order));
  const suit = Boolean(order && !yalak && !shirt && isSuitOrder(order));
  const pants = Boolean(order && !yalak && !shirt && !suit && isPantsOrder(order));
  const necktie = Boolean(order && !yalak && !shirt && !suit && !pants && isNecktieOrder(order));
  const whatsappEnabled = isShopFeatureEnabled(shop, 'whatsappAlerts');

  const normalizedThobeDesign = useMemo(() => {
    if (!order || yalak || shirt || suit || pants || necktie) return undefined;
    return normalizeThobeDesign(order.thobeDesign, order.garmentType, order.measurements as any);
  }, [order, yalak, shirt, suit, pants, necktie]);

  const normalizedYalakDesign = useMemo(() => {
    if (!order || !yalak) return undefined;
    return normalizeYalakDesign(order.yalakDetails);
  }, [order, yalak]);

  const normalizedShirtDesign = useMemo(() => {
    if (!order || !shirt) return undefined;
    return normalizeShirtDesign(order.shirtDetails);
  }, [order, shirt]);

  const normalizedPantsDesign = useMemo(() => {
    if (!order || !pants) return undefined;
    return normalizePantsDesign(order.pantsDetails);
  }, [order, pants]);

  const normalizedSuitDetails = useMemo(() => {
    if (!order || !suit) return undefined;
    return normalizeSuitOrderDetails(order.suitDetails, order.status);
  }, [order, suit]);

  useEffect(() => {
    if (!isOpen) {
      setCopiedUrl(false);
      setIsWhatsAppModalOpen(false);
      setThobeViewSide('front');
      return;
    }
    setCopiedUrl(false);
    setIsWhatsAppModalOpen(false);
    if (!trackingUrl || !order) return;
    let active = true;
    generateQrDataUrl(trackingUrl, 280)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    void syncSingleOrderTrackingToServer({ ...order, trackingToken }, shop);

    return () => {
      active = false;
    };
  }, [isOpen, trackingUrl, order, trackingToken, shop]);

  if (!isOpen || !order) return null;

  const statusCfg = ORDER_STATUS_CONFIG[order.status];

  const handleCopyUrl = async () => {
    if (!trackingUrl) return;
    const ok = await copyTextToClipboard(trackingUrl);
    if (ok) {
      setCopiedUrl(true);
      toast.success('تم نسخ رابط التتبع بنجاح');
      setTimeout(() => setCopiedUrl(false), 2200);
    } else {
      toast.error('تعذر النسخ التلقائي، يمكنك نسخ الرابط يدوياً');
    }
  };

  const getPreviewSvgElement = (): SVGSVGElement | null => {
    return previewContainerRef.current?.querySelector('svg') || null;
  };

  const handleDownloadCardPng = async () => {
    setIsExportingPng(true);
    try {
      const { dataUrl } = await generateOrderBarcodeCardPng(
        { ...order, trackingToken },
        shop,
        getPreviewSvgElement()
      );
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `barcode-${order.orderNumber || order.id}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success('تم تنزيل بطاقة الباركود كصورة جاهزة للإرسال');
    } catch {
      toast.error('تعذر إنشاء صورة بطاقة الباركود');
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleNativeShareCard = async () => {
    setIsExportingPng(true);
    try {
      const { blob, dataUrl } = await generateOrderBarcodeCardPng(
        { ...order, trackingToken },
        shop,
        getPreviewSvgElement()
      );
      if (blob && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const file = new File([blob], `barcode-${order.orderNumber}.png`, { type: 'image/png' });
        const canShareFiles =
          typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
        if (canShareFiles) {
          await navigator.share({
            title: `باركود تتبع الطلب #${order.orderNumber}`,
            text: `مرحباً، يمكنك متابعة حالة طلبك #${order.orderNumber} وشكل التفصيل عبر الرابط:\n${trackingUrl}`,
            files: [file],
          });
          return;
        }
      }
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `barcode-${order.orderNumber || order.id}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.info('تم حفظ صورة بطاقة الباركود — يمكنك إرفاقها مباشرة في محادثة واتساب');
    } catch {
      // ignore user share cancellation
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleDirectWhatsAppLink = () => {
    if (!whatsappEnabled) {
      toast.error('ميزة تنبيهات ورسائل واتساب غير مفعّلة في باقة المشغل الحالية');
      return;
    }
    if (!order.clientPhone?.trim()) {
      toast.error('لا يوجد رقم جوال مسجل لهذا العميل');
      return;
    }
    const { message, label } = getQuickWhatsAppMessageForOrder(
      { ...order, trackingToken },
      shop,
      'tracking_barcode'
    );
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      savePendingWhatsAppMessage({
        orderId: order.id,
        orderNumber: order.orderNumber,
        clientName: order.clientName,
        clientPhone: order.clientPhone,
        message,
        templateLabel: label || 'باركود تتبع الطلب',
        workshopId: shop?.id,
      });
      toast.info(
        'لا يوجد اتصال بالإنترنت — تم حفظ رسالة الباركود في صندوق انتظار الواتساب',
        order.clientName
      );
      return;
    }
    const url = getWhatsAppDirectUrl(order.clientPhone, message);
    if (url) {
      openSafeExternalUrl(url);
      toast.success('تم فتح واتساب لإرسال رابط الباركود للعميل', order.clientName);
    }
  };

  const handlePrintSticker = () => {
    window.print();
  };

  const handleSelectThermalSize = (size: ThermalLabelSizeId) => {
    setThermalLabelSize(size);
    saveThermalLabelSize(size);
  };

  const handlePrintThermalLabel = async () => {
    if (!order || isExportingThermalLabel) return;
    setIsExportingThermalLabel(true);
    try {
      await printThermalLabel({ ...order, trackingToken }, shop, trackingUrl, thermalLabelSize);
    } catch {
      toast.error('تعذر تجهيز الملصق الحراري للطباعة');
    } finally {
      setIsExportingThermalLabel(false);
    }
  };

  const handleDownloadThermalLabelPng = async () => {
    if (!order || isExportingThermalLabel) return;
    setIsExportingThermalLabel(true);
    try {
      const { dataUrl, preset } = await generateThermalLabelPng(
        { ...order, trackingToken },
        shop,
        trackingUrl,
        thermalLabelSize
      );
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `label-${preset.id}-${order.orderNumber || order.id}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success(`تم تنزيل الملصق الحراري (${preset.label}) بدقة 300 DPI`);
    } catch {
      toast.error('تعذر إنشاء صورة الملصق الحراري');
    } finally {
      setIsExportingThermalLabel(false);
    }
  };

  return (
    <>
      <ModalShell
        isOpen={isOpen}
        onClose={onClose}
        portal
        printable
        zIndexClass="z-[90]"
        headerTone={yalak ? 'sky' : shirt ? 'emerald' : pants ? 'amber' : 'navy'}
        size="4xl"
        mobileFullScreen
        icon={<QrCode className="w-5 h-5 text-amber-300" />}
        title={
          <div className="flex flex-wrap items-center gap-2">
            <span>
              باركود تتبع الطلب <bdi dir="ltr">#{order.orderNumber}</bdi>
            </span>
            <StatusBadge tone={getStatusBadgeTone(order.status)} size="xs">
              {statusCfg?.label || order.status}
            </StatusBadge>
          </div>
        }
        subtitle={`العميل: ${order.clientName} · ${order.garmentType} · التسليم: ${order.deliveryDate}`}
        headerActions={
          <div className="hidden sm:flex items-center gap-1.5">
            {onPreviewCustomerView && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onPreviewCustomerView(trackingToken)}
                leftIcon={<ExternalLink className="w-3.5 h-3.5 text-amber-300" />}
                className="!bg-white/10 hover:!bg-white/20 !text-white !border !border-white/15"
              >
                معاينة صفحة العميل
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handlePrintSticker}
              leftIcon={<Printer className="w-3.5 h-3.5" />}
              className="!bg-white/10 hover:!bg-white/20 !text-white !border !border-white/15"
            >
              طباعة ملصق
            </Button>
          </div>
        }
        footer={
          <div className="w-full flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5">
            <span className="text-[11px] sm:text-xs text-[#7A6B50] dark:text-[#A9B7C0] text-center sm:text-right">
              يمسح العميل الرمز لمتابعة مرحلة الطلب ومعاينة شكل التفصيل دون تسجيل دخول
            </span>
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              {onPreviewCustomerView && (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => onPreviewCustomerView(trackingToken)}
                  leftIcon={<ExternalLink className="w-4 h-4" />}
                  className="sm:hidden flex-1"
                >
                  صفحة العميل
                </Button>
              )}
              <Button type="button" variant="primary" size="md" onClick={onClose} className="flex-1 sm:flex-none">
                إغلاق
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-5">
          {/* Hairline Summary Strip (Matches ThobeOrderDetailModal & AccountsSection) */}
          <StatStrip
            items={[
              {
                label: 'رقم الطلب',
                value: `#${order.orderNumber}`,
                tone: 'amber',
              },
              {
                label: 'مرحلة الإنتاج',
                value: statusCfg?.label || order.status,
                tone: order.status === 'ready' || order.status === 'delivered' ? 'emerald' : 'default',
              },
              {
                label: 'القطعة والقماش',
                value: yalak
                  ? 'يلق (سديري)'
                  : shirt
                    ? 'قميص رجالي'
                    : suit
                      ? `بدلة رجالية (${normalizedSuitDetails?.hasVest ? '3 قطع' : 'قطعتان'})`
                      : pants
                        ? 'بنطال رجالي'
                        : necktie
                          ? `كرفتة (${order.necktieDetails?.tieTypeLabel || 'ربطة عنق'})`
                          : 'ثوب رجالي',
                hint: order.fabricDetails,
              },
              {
                label: 'موعد التسليم',
                value: order.deliveryDate,
                hint: order.fittingDate ? `البروفة: ${order.fittingDate}` : undefined,
              },
            ]}
          />

          {/* Main 2-Column Atelier Grid (Single-Elevation Surfaces, No Nested Card Bloat) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Column 1: Barcode Scan Plate & Direct Link */}
            <section className="lg:col-span-5 atelier-card p-3.5 sm:p-5 flex flex-col justify-between gap-4">
              <SectionHeading
                title="بطاقة الباركود والتتبع"
                subtitle="امسح بكاميرا الجوال أو قارئ الباركود"
                icon={<QrCode className="w-4 h-4" />}
              />

              {/* White quiet-zone scan surface for reliable camera reading in light & dark mode */}
              <div className="bg-white light-preview-swatch rounded-2xl border border-stone-200 p-5 flex flex-col items-center gap-4 my-auto">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`باركود تتبع الطلب #${order.orderNumber}`}
                    className="w-44 h-44 object-contain"
                  />
                ) : (
                  <div className="w-44 h-44 rounded-xl atelier-shimmer" />
                )}

                <div className="w-full pt-3 border-t border-stone-100 flex flex-col items-center gap-1.5">
                  <svg
                    viewBox={`0 0 ${linearBarcode.totalWidth} 38`}
                    className="w-56 h-9"
                    aria-label={`الباركود الخطي لرقم الطلب ${linearBarcode.normalizedText}`}
                  >
                    {linearBarcode.bars.map((b, idx) => (
                      <rect
                        key={idx}
                        x={b.x}
                        y={0}
                        width={b.w}
                        height={38}
                        fill="#0F1E36"
                      />
                    ))}
                  </svg>
                  <span
                    dir="ltr"
                    className="text-xs font-black tracking-widest text-stone-800 font-mono tabular-nums"
                  >
                    {linearBarcode.normalizedText}
                  </span>
                </div>
              </div>

              {/* Direct Tracking Link */}
              <div className="space-y-2 pt-2 border-t border-[#E4EBEF] dark:border-[#334448]">
                <label className="block text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]">
                  رابط التتبع المباشر للعميل
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    dir="ltr"
                    value={trackingUrl}
                    onClick={(e) => (e.target as HTMLInputElement).select()}
                    className="kh-input flex-1 text-[11px] font-mono !py-2 !min-h-[42px]"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopyUrl}
                    leftIcon={
                      copiedUrl ? (
                        <Check className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )
                    }
                    className="min-h-[42px] shrink-0"
                  >
                    {copiedUrl ? 'تم النسخ' : 'نسخ'}
                  </Button>
                </div>
              </div>
            </section>

            {/* Column 2: Visual Garment Preview Mirror */}
            <section className="lg:col-span-7 atelier-card p-3.5 sm:p-5 flex flex-col justify-between gap-4 print:hidden">
              <SectionHeading
                title="شكل التفصيل المعتمد للعميل"
                subtitle="يعرض هذا التصميم للعميل عند مسح الباركود"
                icon={<Shirt className="w-4 h-4" />}
                actions={
                  !yalak && !shirt && !suit && !pants && !necktie ? (
                    <SegmentedTabs
                      size="sm"
                      value={thobeViewSide}
                      onChange={setThobeViewSide}
                      items={[
                        { id: 'front', label: 'الأمام' },
                        { id: 'back', label: 'الخلف' },
                      ]}
                    />
                  ) : undefined
                }
              />

              <div
                ref={previewContainerRef}
                className="flex-1 bg-[#ECE2CE] dark:bg-[#1E2B33] rounded-2xl border border-[#D1BC8E] dark:border-[#334448] p-3 sm:p-4 flex items-center justify-center min-h-[220px] sm:min-h-[280px]"
              >
                <React.Suspense
                  fallback={
                    <div className="text-xs text-[#7A6B50] dark:text-[#A9B7C0] font-bold py-12">
                      جاري عرض تصميم القطعة...
                    </div>
                  }
                >
                  {yalak ? (
                    <LazyYalakPreviewStudio
                      compact
                      showControls={false}
                      showSummary={false}
                      initialLayerMode="yalak_only"
                      yalakDesign={normalizedYalakDesign}
                      className="w-full max-w-[260px]"
                    />
                  ) : shirt ? (
                    <ShirtPreviewSVG
                      design={normalizedShirtDesign}
                      compact
                      className="w-full max-w-[230px]"
                    />
                  ) : suit && normalizedSuitDetails ? (
                    <div className={`w-full grid gap-3 items-end ${normalizedSuitDetails.hasVest && normalizedSuitDetails.vest ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'}`}>
                      <div className="flex flex-col items-center gap-1">
                        <SuitJacketPreviewSVG design={normalizedSuitDetails.jacket.design} compact className="w-full max-w-[165px]" />
                        <span className="text-[10px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]">
                          الجاكيت · {ORDER_STATUS_CONFIG[normalizedSuitDetails.jacket.status]?.label}
                        </span>
                      </div>
                      <div className="flex flex-col items-center gap-1">
                        <PantsPreviewSVG design={normalizedSuitDetails.pants.design} compact className="w-full max-w-[155px]" />
                        <span className="text-[10px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]">
                          البنطال · {ORDER_STATUS_CONFIG[normalizedSuitDetails.pants.status]?.label}
                        </span>
                      </div>
                      {normalizedSuitDetails.hasVest && normalizedSuitDetails.vest && (
                        <div className="flex flex-col items-center gap-1">
                          <SuitVestPreviewSVG design={normalizedSuitDetails.vest.design} compact className="w-full max-w-[155px]" />
                          <span className="text-[10px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]">
                            الصديري · {ORDER_STATUS_CONFIG[normalizedSuitDetails.vest.status]?.label}
                          </span>
                        </div>
                      )}
                    </div>
                  ) : pants ? (
                    <PantsPreviewSVG
                      design={normalizedPantsDesign}
                      compact
                      className="w-full max-w-[230px]"
                    />
                  ) : necktie ? (
                    <NecktiePreviewSVG
                      design={order.necktieDetails}
                      compact
                      className="w-full max-w-[230px]"
                    />
                  ) : (
                    <LazySimple2DPreview
                      workshopType="thobe"
                      thobeOptions={normalizedThobeDesign}
                      viewSide={thobeViewSide}
                      compact
                      compactLayout="showcase"
                      showControls={false}
                      showSummary={false}
                      className="w-full max-w-[220px]"
                    />
                  )}
                </React.Suspense>
              </div>

              {/* Clean Unboxed Specs Row */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 pt-3 border-t border-[#E4EBEF] dark:border-[#334448] text-xs">
                <div>
                  <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                    القماش المعتمد
                  </span>
                  <strong className="font-bold text-[#111820] dark:text-white">
                    {order.fabricDetails}
                  </strong>
                </div>

                {yalak && normalizedYalakDesign ? (
                  <>
                    <div>
                      <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                        الموديل
                      </span>
                      <strong className="font-bold text-[#111820] dark:text-white">
                        {normalizedYalakDesign.modelName}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                        اللون الأساسي
                      </span>
                      <strong className="inline-flex items-center gap-1.5 font-bold text-[#111820] dark:text-white">
                        <span
                          className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: normalizedYalakDesign.faceOneColor }}
                        />
                        <span>{normalizedYalakDesign.faceOneColorName}</span>
                      </strong>
                    </div>
                  </>
                ) : shirt && normalizedShirtDesign ? (
                  <>
                    <div>
                      <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                        الياقة والأساور
                      </span>
                      <strong className="font-bold text-[#111820] dark:text-white">
                        {normalizedShirtDesign.collarName} · {normalizedShirtDesign.cuffName}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                        اللون والجيب
                      </span>
                      <strong className="inline-flex items-center gap-1.5 font-bold text-[#111820] dark:text-white">
                        <span
                          className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: normalizedShirtDesign.fabricColor }}
                        />
                        <span>
                          {normalizedShirtDesign.fabricColorName} · {normalizedShirtDesign.pocketName}
                        </span>
                      </strong>
                    </div>
                  </>
                ) : suit && normalizedSuitDetails ? (
                  <>
                    <div>
                      <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                        مكونات البدلة
                      </span>
                      <strong className="font-bold text-[#111820] dark:text-white">
                        {normalizedSuitDetails.hasVest ? 'جاكيت + بنطال + صديري (3 قطع)' : 'جاكيت + بنطال (قطعتان)'}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                        الجاكيت والبنطال
                      </span>
                      <strong className="inline-flex items-center gap-1.5 font-bold text-[#111820] dark:text-white">
                        <span
                          className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: normalizedSuitDetails.jacket.design.fabricColor }}
                        />
                        <span>
                          {normalizedSuitDetails.jacket.design.collarName} · {normalizedSuitDetails.pants.design.cutName}
                        </span>
                      </strong>
                    </div>
                  </>
                ) : pants && normalizedPantsDesign ? (
                  <>
                    <div>
                      <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                        القصة والخصر والثنيات
                      </span>
                      <strong className="font-bold text-[#111820] dark:text-white">
                        {normalizedPantsDesign.cutName} · {normalizedPantsDesign.riseName} · {normalizedPantsDesign.pleatName}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                        اللون والتشطيب
                      </span>
                      <strong className="inline-flex items-center gap-1.5 font-bold text-[#111820] dark:text-white">
                        <span
                          className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: normalizedPantsDesign.fabricColor }}
                        />
                        <span>
                          {normalizedPantsDesign.fabricColorName} · {normalizedPantsDesign.hemName} · {normalizedPantsDesign.closureName}
                        </span>
                      </strong>
                    </div>
                  </>
                ) : necktie && order.necktieDetails ? (
                  <>
                    <div>
                      <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                        النوع والنقشة
                      </span>
                      <strong className="font-bold text-[#111820] dark:text-white">
                        {order.necktieDetails.tieTypeLabel} · {order.necktieDetails.patternName}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                        اللون والخامة
                      </span>
                      <strong className="inline-flex items-center gap-1.5 font-bold text-[#111820] dark:text-white">
                        <span
                          className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: order.necktieDetails.colorHex }}
                        />
                        <span>
                          {order.necktieDetails.colorName} · {order.necktieDetails.material}
                        </span>
                      </strong>
                    </div>
                  </>
                ) : normalizedThobeDesign ? (
                  <>
                    <div>
                      <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                        الياقة والجبزور
                      </span>
                      <strong className="font-bold text-[#111820] dark:text-white">
                        {normalizedThobeDesign.collarName || 'قلابي'} ·{' '}
                        {normalizedThobeDesign.placketName || 'سحاب مخفي'}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                        اللون والكبك
                      </span>
                      <strong className="inline-flex items-center gap-1.5 font-bold text-[#111820] dark:text-white">
                        <span
                          className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: normalizedThobeDesign.thobeColor || '#FFFFFF' }}
                        />
                        <span>
                          {normalizedThobeDesign.thobeColorName || 'أبيض'} ·{' '}
                          {normalizedThobeDesign.cuffName || 'سادة'}
                        </span>
                      </strong>
                    </div>
                  </>
                ) : null}
              </div>
            </section>
          </div>

          {/* Thermal Label Printer Strip (#20) + Live Scaled Sticker Preview */}
          <div className="atelier-card p-3.5 sm:p-4 space-y-3.5 print:hidden">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#1B5363]/12 dark:bg-[#E08A3C]/18 border border-[#1B5363]/25 dark:border-[#E08A3C]/40 text-[#1B5363] dark:text-[#F0A85E] flex items-center justify-center shrink-0">
                  <Tag className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-black text-[#111820] dark:text-white">
                    ملصق طابعات الباركود الحرارية (Thermal Labels)
                  </div>
                  <div className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                    {THERMAL_LABEL_PRESETS.find((p) => p.id === thermalLabelSize)?.description}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div
                  role="radiogroup"
                  aria-label="مقاس الملصق الحراري"
                  className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#E4D7BF]/80 dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67]"
                >
                  {THERMAL_LABEL_PRESETS.map((preset) => {
                    const active = thermalLabelSize === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => handleSelectThermalSize(preset.id)}
                        className={`min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-black font-mono transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1B5363] text-white shadow-2xs'
                            : 'text-[#6E6049] dark:text-[#A9B7C0] hover:text-[#1E2B33] dark:hover:text-white'
                        }`}
                      >
                        <bdi dir="ltr">{preset.label}</bdi>
                      </button>
                    );
                  })}
                </div>

                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={isExportingThermalLabel}
                  onClick={handlePrintThermalLabel}
                  leftIcon={<Printer className="w-3.5 h-3.5" />}
                  className="min-h-[44px] sm:min-h-[38px]"
                >
                  طباعة حرارية
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isExportingThermalLabel}
                  onClick={handleDownloadThermalLabelPng}
                  leftIcon={<Download className="w-3.5 h-3.5" />}
                  className="min-h-[44px] sm:min-h-[38px]"
                >
                  PNG للملصق
                </Button>
              </div>
            </div>

            {thermalSpec && (
              <div className="rounded-xl border border-dashed border-[#E08A3C]/55 dark:border-[#1E5245] bg-[#FBF3E2]/70 dark:bg-[#141E26]/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 text-right">
                  <span className="text-[11px] font-black text-[#1E2B33] dark:text-[#F4DC9F] block">
                    معاينة شكل الملصق الفعلي (<bdi dir="ltr">{thermalSpec.widthMm}×{thermalSpec.heightMm}</bdi> مم)
                  </span>
                  <p className="text-[11px] text-[#6E6557] dark:text-[#A9B7C0] leading-relaxed">
                    {thermalLabelSize === '50x30'
                      ? 'ملصق مدمج للقطعة: رقم الطلب واسم العميل ورمز QR سريع.'
                      : thermalLabelSize === '58x40'
                      ? 'ملصق ورشة متوسط: يضيف حالة الطلب وموعد التسليم وباركود خطي.'
                      : 'ملصق عريض متكامل: يعرض القماش والرف والقياسات الأساسية للخياط.'}
                  </p>
                </div>

                {/* Live Monochrome Scaled Thermal Label Card */}
                <div
                  data-testid="thermal-label-live-preview"
                  data-size-id={thermalSpec.sizeId}
                  dir="rtl"
                  style={{
                    width: `${thermalSpec.previewWidthPx}px`,
                    minHeight: `${thermalSpec.previewHeightPx}px`,
                  }}
                  className="mx-auto sm:mx-0 shrink-0 rounded-lg bg-white text-[#0F172A] border-[1.5px] border-[#1E293B] shadow-sm p-2 flex flex-col justify-between gap-1 select-none"
                >
                  <div className="flex items-start justify-between gap-1.5 border-b border-[#CBD5E1] pb-1">
                    <div className="min-w-0 flex-1 text-right">
                      <div className="flex items-center gap-1 flex-wrap">
                        <span dir="ltr" className="font-mono font-black text-[11px] text-[#0F172A]">
                          {thermalSpec.orderNumberText}
                        </span>
                        {thermalSpec.showStatus && (
                          <span className="px-1 py-0.2 rounded border border-[#334155] text-[8px] font-black leading-tight">
                            {thermalSpec.statusLabel}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-black text-[#0F172A] truncate leading-tight mt-0.5">
                        {thermalSpec.clientNameText}
                      </div>
                      <div className="text-[8.5px] font-bold text-[#334155] truncate leading-tight">
                        {thermalSpec.garmentTypeText}
                      </div>
                    </div>

                    {qrDataUrl && (
                      <img
                        src={qrDataUrl}
                        alt="QR"
                        className="w-9 h-9 shrink-0 rounded-xs border border-[#CBD5E1] bg-white p-0.5 object-contain"
                      />
                    )}
                  </div>

                  {thermalSpec.showFabricDetails && thermalSpec.fabricSummaryText && (
                    <div className="text-[8.5px] font-bold text-[#1E293B] truncate">
                      {thermalSpec.fabricSummaryText}
                    </div>
                  )}

                  {thermalSpec.showMeasurements && thermalSpec.measurementsLine && (
                    <div className="text-[8px] font-black font-mono text-[#0F172A] bg-[#F1F5F9] rounded-xs px-1 py-0.5 truncate tabular-nums">
                      {thermalSpec.measurementsLine}
                    </div>
                  )}

                  <div className="flex items-end justify-between gap-1.5 pt-0.5">
                    {thermalSpec.showDeliveryDate && thermalSpec.deliveryDateText ? (
                      <span className="text-[8px] font-bold text-[#334155] tabular-nums shrink-0">
                        {thermalSpec.deliveryDateText}
                      </span>
                    ) : (
                      <span className="text-[8px] font-bold text-[#475569] truncate">
                        {shop.name}
                      </span>
                    )}

                    {thermalSpec.showCode128Bars && linearBarcode.bars.length > 0 && (
                      <svg
                        viewBox={`0 0 ${Math.max(1, linearBarcode.totalWidth)} 16`}
                        preserveAspectRatio="none"
                        className="h-3.5 w-20 shrink-0"
                        aria-hidden="true"
                      >
                        {linearBarcode.bars.map((bar, idx) => (
                          <rect
                            key={idx}
                            x={bar.x}
                            y={0}
                            width={bar.w}
                            height={16}
                            fill="#0F172A"
                          />
                        ))}
                      </svg>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Unified Action Bar */}
          <div className="atelier-card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
            <div className="flex flex-wrap items-center gap-2">
              {whatsappEnabled && (
                <Button
                  type="button"
                  variant="success"
                  size="md"
                  onClick={handleDirectWhatsAppLink}
                  leftIcon={<Send className="w-4 h-4" />}
                  className="flex-1 sm:flex-none"
                >
                  إرسال للعميل بالواتساب
                </Button>
              )}

              {whatsappEnabled && (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setIsWhatsAppModalOpen(true)}
                  leftIcon={<MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
                  className="flex-1 xs:flex-none"
                >
                  تعديل الرسالة
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="luxury"
                size="md"
                disabled={isExportingPng}
                onClick={handleDownloadCardPng}
                leftIcon={<Download className="w-4 h-4" />}
                className="flex-1 xs:flex-none"
              >
                {isExportingPng ? 'جاري التجهيز...' : 'تنزيل صورة البطاقة'}
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={isExportingPng}
                onClick={handleNativeShareCard}
                leftIcon={<Share2 className="w-4 h-4" />}
                className="flex-1 xs:flex-none"
              >
                مشاركة
              </Button>

              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={handlePrintSticker}
                leftIcon={<Printer className="w-4 h-4" />}
                className="sm:hidden flex-1 xs:flex-none"
              >
                طباعة
              </Button>
            </div>
          </div>
        </div>
      </ModalShell>

      {isWhatsAppModalOpen && (
        <WhatsAppTemplateModal
          isOpen={isWhatsAppModalOpen}
          onClose={() => setIsWhatsAppModalOpen(false)}
          order={{ ...order, trackingToken }}
          client={client || null}
          shop={shop}
          initialTemplate="tracking_barcode"
        />
      )}
    </>
  );
};
