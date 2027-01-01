import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronLeft,
  Clock,
  Copy,
  Edit,
  Eye,
  Flame,
  Link2,
  MessageCircle,
  MoreHorizontal,
  Package,
  Printer,
  QrCode,
  Receipt,
  RotateCcw,
  Scissors,
  Send,
  Tag,
  Trash2,
  Users,
  X,
  GraduationCap,
} from 'lucide-react';
import { Order, OrderStatus } from '../types';
import { isGraduationOrder } from '../utils/graduationOrder';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { isYalakOrder } from '../data/yalakModels';
import { isShirtOrder } from '../data/shirtOptions';
import { isPantsOrder } from '../data/pantsOptions';
import { getSuitPieceList, isSuitOrder } from '../data/suitOptions';
import { isNecktieOrder } from '../data/necktieOptions';
import { calculateOrderFinancials } from '../utils/orderFinancials';
import {
  getDeliveryScheduleInfo,
  getFittingScheduleInfo,
  getOrderSwatchColors,
} from '../utils/orderPresentation';
import { WhatsAppTemplateKey } from '../utils/whatsAppStorage';
import { formatMoney } from '../utils/currency';
import { OrderFabricSwatch } from './OrderFabricSwatch';
import { Button, MoneyDisplay } from './ui/DesignSystem';
import { BespokeGarmentSilhouette } from './ui/AtelierCraftVectors';
import { GarmentMiniGlyph, MeasuringTapeMiniSVG, TailorButtonCheckboxSVG } from './ui/GhurzahAestheticArt';

export const NEXT_STAGE_LABELS: Partial<Record<OrderStatus, { next: OrderStatus; label: string }>> = {
  received: { next: 'cutting', label: 'نقل للقص' },
  cutting: { next: 'sewing', label: 'نقل للخياطة' },
  sewing: { next: 'fitting', label: 'نقل للبروفة' },
  fitting: { next: 'ready', label: 'اعتماد الجاهزية' },
  ready: { next: 'delivered', label: 'تأكيد التسليم' },
};

const CARD_TIMELINE_STEPS: Array<{ key: string; shortLabel: string; targetStatus: OrderStatus; statuses: OrderStatus[] }> = [
  { key: 'received', shortLabel: 'استلام', targetStatus: 'received', statuses: ['received'] },
  { key: 'cutting', shortLabel: 'قص', targetStatus: 'cutting', statuses: ['cutting'] },
  { key: 'sewing_fitting', shortLabel: 'خياطة وبروفة', targetStatus: 'sewing', statuses: ['sewing', 'fitting'] },
  { key: 'ready', shortLabel: 'جاهز', targetStatus: 'ready', statuses: ['ready'] },
  { key: 'delivered', shortLabel: 'تسليم', targetStatus: 'delivered', statuses: ['delivered'] },
];

export type OrderFinancialSnapshot = ReturnType<typeof calculateOrderFinancials>;
export type OrderScheduleSnapshot = ReturnType<typeof getDeliveryScheduleInfo>;

interface GarmentMeta {
  typeLabel: string;
  detailLabel: string;
  toneClass: string;
  isYalak: boolean;
  isShirt: boolean;
  isSuit: boolean;
  isPants: boolean;
  isNecktie: boolean;
}

function getOrderGarmentMeta(order: Order): GarmentMeta {
  const yalak = isYalakOrder(order);
  const shirt = !yalak && isShirtOrder(order);
  const suit = !yalak && !shirt && isSuitOrder(order);
  const pants = !yalak && !shirt && !suit && isPantsOrder(order);
  const necktie = !yalak && !shirt && !suit && !pants && isNecktieOrder(order);

  if (necktie) {
    return {
      typeLabel: 'كرفتة',
      detailLabel: order.necktieDetails
        ? `${order.necktieDetails.tieTypeLabel} · ${order.necktieDetails.quantity} قطعة`
        : order.garmentType || 'كرفتة',
      toneClass: 'text-[#A65C1B] dark:text-[#F0A85E]',
      isYalak: false,
      isShirt: false,
      isSuit: false,
      isPants: false,
      isNecktie: true,
    };
  }
  if (yalak) {
    return {
      typeLabel: 'يلق',
      detailLabel: order.yalakDetails?.modelName || order.garmentType || 'يلق',
      toneClass: 'text-[#1E2B33] dark:text-[#A9B7C0]',
      isYalak: true,
      isShirt: false,
      isSuit: false,
      isPants: false,
      isNecktie: false,
    };
  }
  if (shirt) {
    return {
      typeLabel: 'قميص',
      detailLabel: order.shirtDetails?.collarName || order.garmentType || 'قميص',
      toneClass: 'text-emerald-700 dark:text-emerald-300',
      isYalak: false,
      isShirt: true,
      isSuit: false,
      isPants: false,
      isNecktie: false,
    };
  }
  if (suit) {
    return {
      typeLabel: 'بدلة',
      detailLabel: order.suitDetails?.hasVest ? 'بدلة (3 قطع)' : 'بدلة (قطعتان)',
      toneClass: 'text-[#1E2B33] dark:text-[#A9B7C0]',
      isYalak: false,
      isShirt: false,
      isSuit: true,
      isPants: false,
      isNecktie: false,
    };
  }
  if (pants) {
    return {
      typeLabel: 'بنطال',
      detailLabel: order.pantsDetails?.cutName || order.garmentType || 'بنطال',
      toneClass: 'text-[#A65C1B] dark:text-[#F0A85E]',
      isYalak: false,
      isShirt: false,
      isSuit: false,
      isPants: true,
      isNecktie: false,
    };
  }
  return {
    typeLabel: 'ثوب',
    detailLabel: order.garmentType || 'ثوب',
    toneClass: 'text-amber-800 dark:text-amber-300',
    isYalak: false,
    isShirt: false,
    isSuit: false,
    isPants: false,
    isNecktie: false,
  };
}

function getCompactMeasurementSummary(order: Order, garment: GarmentMeta): string | null {
  if (garment.isNecktie) {
    return order.necktieDetails ? `${order.necktieDetails.quantity} قطعة` : null;
  }
  if (garment.isSuit && order.suitDetails?.jacket?.measurements) {
    const jm = order.suitDetails.jacket.measurements;
    const parts = [
      jm.chest ? `صدر ${jm.chest}` : null,
      jm.shoulder ? `كتف ${jm.shoulder}` : null,
      jm.length ? `طول ${jm.length}` : null,
    ].filter(Boolean);
    return parts.length > 0 ? parts.slice(0, 2).join(' · ') : null;
  }
  if (garment.isPants && order.pantsMeasurements) {
    const pm = order.pantsMeasurements;
    const parts = [
      pm.waist ? `خصر ${pm.waist}` : null,
      pm.length ? `طول ${pm.length}` : null,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(' · ') : null;
  }
  if (garment.isShirt && order.shirtMeasurements) {
    const sm = order.shirtMeasurements;
    const parts = [
      sm.neck ? `رقبة ${sm.neck}` : null,
      sm.chest ? `صدر ${sm.chest}` : null,
      sm.length ? `طول ${sm.length}` : null,
    ].filter(Boolean);
    return parts.length > 0 ? parts.slice(0, 2).join(' · ') : null;
  }
  if (garment.isYalak && order.yalakMeasurements) {
    const ym = order.yalakMeasurements;
    const parts = [
      ym.chest ? `صدر ${ym.chest}` : null,
      ym.length ? `طول ${ym.length}` : null,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(' · ') : null;
  }
  if (order.measurements) {
    const m = order.measurements;
    const len = m.totalLength ?? m.thobeFrontLength;
    const parts = [
      len ? `طول ${len}` : null,
      m.shoulder ? `كتف ${m.shoulder}` : null,
      m.chest ? `صدر ${m.chest}` : null,
    ].filter(Boolean);
    return parts.length > 0 ? parts.slice(0, 2).join(' · ') : null;
  }
  return null;
}

function getOrderCraftSignature(order: Order, garment: GarmentMeta): string | null {
  if (garment.isNecktie && order.necktieDetails) {
    const nd = order.necktieDetails;
    const parts = [nd.colorName, nd.material, nd.patternName].filter(Boolean);
    return parts.length > 0 ? parts.slice(0, 3).join(' · ') : null;
  }
  if (garment.isSuit && order.suitDetails?.jacket?.design) {
    const jd = order.suitDetails.jacket.design;
    const parts = [jd.collarName, jd.buttonName, jd.pocketName].filter(Boolean);
    return parts.length > 0 ? parts.slice(0, 3).join(' · ') : null;
  }
  if (garment.isYalak && order.yalakDetails) {
    const yd = order.yalakDetails;
    const parts = [
      yd.collarName,
      yd.frontOpeningName,
      yd.isReversible ? 'بوجهين' : null,
      yd.pocketName,
    ].filter(Boolean);
    return parts.length > 0 ? parts.slice(0, 3).join(' · ') : null;
  }
  if (garment.isShirt && order.shirtDetails) {
    const sd = order.shirtDetails;
    const parts = [sd.collarName, sd.cuffName, sd.placketName, sd.pocketName].filter(Boolean);
    return parts.length > 0 ? parts.slice(0, 3).join(' · ') : null;
  }
  if (garment.isPants && order.pantsDetails) {
    const pd = order.pantsDetails;
    const parts = [pd.pleatName, pd.waistClosureName, pd.hemName].filter(Boolean);
    return parts.length > 0 ? parts.slice(0, 3).join(' · ') : null;
  }
  const td = order.thobeDesign;
  const m = order.measurements;
  const parts = [
    td?.cutName,
    td?.collarName || m?.collarType,
    td?.cuffName || m?.cuffType,
    td?.placketName,
    td?.pocketName || m?.pocketType,
  ].filter(Boolean);
  return parts.length > 0 ? parts.slice(0, 3).join(' · ') : null;
}

export interface OrderItemCommonProps {
  order: Order;
  fin: OrderFinancialSnapshot;
  schedule: OrderScheduleSnapshot;
  currencySymbol: string;
  whatsappEnabled: boolean;
  canDeleteOrders: boolean;
  canRepeatOrder: boolean;
  isMenuOpen: boolean;
  familyGroupName?: string;
  onOpenOrder: (order: Order) => void;
  onEditOrder: (order: Order) => void;
  onUpdateStatus: (orderId: string, status: OrderStatus) => void;
  onOpenQuickPos?: (order: Order) => void;
  onOpenBarcode: (order: Order, e?: React.MouseEvent) => void;
  onOpenWhatsAppTemplates: (order: Order, e?: React.MouseEvent, template?: WhatsAppTemplateKey) => void;
  onQuickWhatsApp: (order: Order, e: React.MouseEvent, template?: WhatsAppTemplateKey) => void;
  onPrintReceipt: (order: Order) => void;
  onCopyTrackingLink: (order: Order, e: React.MouseEvent) => void;
  onRepeatOrder?: (order: Order) => void;
  onToggleMenu: (orderId: string) => void;
  onCloseMenu: () => void;
  onRequestDelete: (order: Order) => void;
  onRequestScrap: (order: Order) => void;
  onRequestCancel?: (order: Order) => void;
  selectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (orderId: string) => void;
}

export interface OrderCardItemProps extends OrderItemCommonProps {
  isPhoneCopied: boolean;
  onCopyPhone: (order: Order, e: React.MouseEvent) => void;
  onRequestUnscrap: (order: Order) => void;
}

interface OrderActionsBottomSheetProps {
  isOpen: boolean;
  order: Order;
  fin: OrderFinancialSnapshot;
  garment: GarmentMeta;
  statusLabel?: string;
  currencySymbol: string;
  whatsappEnabled: boolean;
  canDeleteOrders: boolean;
  canRepeatOrder: boolean;
  showQuickWhatsApp?: boolean;
  onCloseMenu: () => void;
  onOpenOrder: (order: Order) => void;
  onEditOrder: (order: Order) => void;
  onUpdateStatus: (orderId: string, status: OrderStatus) => void;
  onOpenQuickPos?: (order: Order) => void;
  onOpenBarcode: (order: Order, e?: React.MouseEvent) => void;
  onOpenWhatsAppTemplates: (order: Order, e?: React.MouseEvent, template?: WhatsAppTemplateKey) => void;
  onQuickWhatsApp?: (order: Order, e: React.MouseEvent, template?: WhatsAppTemplateKey) => void;
  onPrintReceipt: (order: Order) => void;
  onCopyTrackingLink: (order: Order, e: React.MouseEvent) => void;
  onRepeatOrder?: (order: Order) => void;
  onRequestDelete: (order: Order) => void;
  onRequestScrap: (order: Order) => void;
  onRequestCancel?: (order: Order) => void;
}

const OrderActionsBottomSheet: React.FC<OrderActionsBottomSheetProps> = ({
  isOpen,
  order,
  fin,
  garment,
  statusLabel,
  currencySymbol,
  whatsappEnabled,
  canDeleteOrders,
  canRepeatOrder,
  showQuickWhatsApp = false,
  onCloseMenu,
  onOpenOrder,
  onEditOrder,
  onUpdateStatus,
  onOpenQuickPos,
  onOpenBarcode,
  onOpenWhatsAppTemplates,
  onQuickWhatsApp,
  onPrintReceipt,
  onCopyTrackingLink,
  onRepeatOrder,
  onRequestDelete,
  onRequestScrap,
  onRequestCancel,
}) => {
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMenu();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onCloseMenu]);

  if (!isOpen || typeof document === 'undefined') return null;

  const isCancelled = order.status === 'cancelled';
  const canCollectPayment = Boolean(onOpenQuickPos && fin.remainingPrice > 0);
  const canScrapInventory =
    !garment.isNecktie &&
    isCancelled &&
    order.fabricSource === 'inventory' &&
    Boolean(order.inventoryFabricId) &&
    !order.isFabricScrapped;
  const hasDangerActions = !isCancelled || canScrapInventory || canDeleteOrders;

  const quickCardCount =
    1 + // عرض تفاصيل الطلب
    (canCollectPayment ? 1 : 0) +
    1 + // طباعة سند / كرت ورشة
    (whatsappEnabled ? 1 : 0);

  return createPortal(
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label={`إجراءات الطلب رقم ${order.orderNumber}`}
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      {/* Dimmed backdrop */}
      <div
        aria-hidden="true"
        onClick={(e) => {
          e.stopPropagation();
          onCloseMenu();
        }}
        className="fixed inset-0 bg-[#0D191D]/60 backdrop-blur-[2px] animate-in fade-in duration-150 motion-reduce:animate-none"
      />

      {/* Sleek Luxury Bottom Sheet Drawer */}
      <div
        data-order-menu
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full sm:max-w-[440px] max-h-[88dvh] flex flex-col bg-[#FFFCF5] dark:bg-[#193036] rounded-t-[26px] sm:rounded-[26px] border-t sm:border border-[#D8C49A] dark:border-[#345E67] shadow-[0_-16px_48px_-12px_rgba(10,20,24,0.42)] dark:shadow-[0_24px_60px_-14px_rgba(0,0,0,0.82)] overflow-hidden animate-in fade-in slide-in-from-bottom-6 duration-200 motion-reduce:animate-none"
      >
        {/* Top subtle warm-gold accent line */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] bg-gradient-to-l from-transparent via-[#E08A3C]/70 to-transparent"
        />

        {/* Drag handle */}
        <div className="pt-2.5 pb-1 flex justify-center shrink-0">
          <span
            aria-hidden="true"
            className="w-11 h-1.5 rounded-full bg-[#D7C398] dark:bg-[#3A626B]"
          />
        </div>

        {/* Compact Luxury Header: Order # & Customer Name */}
        <div className="px-4 pt-1 pb-3 border-b border-[#EDE0C4] dark:border-[#2C5058] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 flex-1 text-right">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#264B53] dark:bg-[#E08A3C]/20 text-[#FFFCF5] dark:text-[#F0A85E] border border-[#264B53] dark:border-[#E08A3C]/40 text-[11px] font-black tabular-nums tracking-tight">
                #{order.orderNumber}
              </span>
              {statusLabel && (
                <span className="text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]">
                  {statusLabel}
                </span>
              )}
            </div>
            <h3 className="mt-1 text-sm sm:text-[15px] font-black text-[#1E2B33] dark:text-[#F4F6F7] truncate">
              {order.clientName}
            </h3>
            <p className="text-[11px] font-medium text-[#7A6B50] dark:text-[#9BB2BA] truncate">
              {garment.typeLabel} · {garment.detailLabel}
            </p>
          </div>

          <button
            type="button"
            onClick={onCloseMenu}
            aria-label="إغلاق القائمة"
            className="min-w-[40px] min-h-[40px] w-10 h-10 rounded-xl border border-[#E5D5B2] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#224047] text-[#6F6046] dark:text-[#B9C8CE] hover:bg-[#F0E2C6] dark:hover:bg-[#2B4F58] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Sheet Content */}
        <div className="overflow-y-auto overscroll-contain px-4 pt-3.5 pb-[max(1.125rem,env(safe-area-inset-bottom))] space-y-3.5">
          {/* TOP SECTION: 2x2 Quick Action Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                onCloseMenu();
                onOpenOrder(order);
              }}
              className="group min-h-[76px] p-3 rounded-2xl border border-[#264B53]/20 dark:border-[#4A7D88]/40 bg-[#EBF3F4]/80 dark:bg-[#23454D]/75 hover:bg-[#DFECEE] dark:hover:bg-[#2A535C] text-right flex flex-col justify-between gap-2 transition-colors cursor-pointer"
            >
              <span className="w-8 h-8 rounded-xl bg-[#264B53] dark:bg-[#D6B46E]/20 text-white dark:text-[#F0C274] flex items-center justify-center shadow-xs">
                <Eye className="w-4 h-4" />
              </span>
              <span className="text-xs font-black text-[#1E2B33] dark:text-[#F2F4F5] leading-snug">
                عرض تفاصيل الطلب
              </span>
            </button>

            {canCollectPayment && onOpenQuickPos && (
              <button
                type="button"
                onClick={() => {
                  onCloseMenu();
                  onOpenQuickPos(order);
                }}
                className="group min-h-[76px] p-3 rounded-2xl border border-[#E08A3C]/35 dark:border-[#F0A85E]/35 bg-[#FDF3E3] dark:bg-[#E08A3C]/14 hover:bg-[#FAE8CB] dark:hover:bg-[#E08A3C]/22 text-right flex flex-col justify-between gap-1.5 transition-colors cursor-pointer"
              >
                <span className="w-8 h-8 rounded-xl bg-[#C97B2D] dark:bg-[#E08A3C]/25 text-white dark:text-[#F5BA76] flex items-center justify-center shadow-xs">
                  <Receipt className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-black text-[#8F4D12] dark:text-[#F5BA76] leading-snug">
                    تحصيل دفعة
                  </div>
                  <div className="text-[11px] font-bold text-[#A65C1B] dark:text-[#F0A85E]/90 tabular-nums truncate">
                    متبقي {formatMoney(fin.remainingPrice, currencySymbol)}
                  </div>
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onCloseMenu();
                onPrintReceipt(order);
              }}
              className={`group min-h-[76px] p-3 rounded-2xl border border-[#DECDA6] dark:border-[#345E67] bg-[#F7ECDA]/85 dark:bg-[#203B42] hover:bg-[#EFE0C4] dark:hover:bg-[#284A53] text-right flex flex-col justify-between gap-2 transition-colors cursor-pointer ${
                quickCardCount === 3 && !whatsappEnabled ? 'col-span-2' : ''
              }`}
            >
              <span className="w-8 h-8 rounded-xl bg-[#7A6B50]/16 dark:bg-white/10 text-[#594B34] dark:text-[#DFCFAF] flex items-center justify-center">
                <Printer className="w-4 h-4" />
              </span>
              <span className="text-xs font-black text-[#1E2B33] dark:text-[#F2F4F5] leading-snug">
                طباعة سند / كرت ورشة
              </span>
            </button>

            {whatsappEnabled && (
              <button
                type="button"
                onClick={(e) => onOpenWhatsAppTemplates(order, e, order.status === 'ready' ? 'ready' : 'invoice_summary')}
                className={`group min-h-[76px] p-3 rounded-2xl border border-emerald-200/90 dark:border-emerald-500/30 bg-emerald-50/85 dark:bg-emerald-500/12 hover:bg-emerald-100/80 dark:hover:bg-emerald-500/20 text-right flex flex-col justify-between gap-1.5 transition-colors cursor-pointer ${
                  quickCardCount === 3 ? 'col-span-2' : ''
                }`}
              >
                <span className="w-8 h-8 rounded-xl bg-emerald-600 dark:bg-emerald-500/25 text-white dark:text-emerald-300 flex items-center justify-center shadow-xs">
                  <MessageCircle className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-black text-emerald-900 dark:text-emerald-300 leading-snug">
                    قوالب واتساب
                  </div>
                  <div className="text-[10.5px] font-semibold text-emerald-700/90 dark:text-emerald-400/85 truncate">
                    معاينة قبل الإرسال
                  </div>
                </div>
              </button>
            )}
          </div>

          {/* MIDDLE SECTION: Clean Grouped Actions List */}
          <div className="rounded-2xl border border-[#E7D8B8] dark:border-[#2F555E] bg-[#FBF3E2]/70 dark:bg-[#14262B]/75 divide-y divide-[#EBDFC4] dark:divide-[#284850] overflow-hidden">
            <button
              type="button"
              onClick={(e) => onOpenBarcode(order, e)}
              className="w-full px-3.5 py-3 text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5] hover:bg-[#F3E6CC]/80 dark:hover:bg-[#22424A] flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-[#264B53]/10 dark:bg-[#F0A85E]/15 text-[#264B53] dark:text-[#F0A85E] flex items-center justify-center shrink-0">
                  <QrCode className="w-4 h-4" />
                </span>
                <span className="truncate">باركود وتتبع الطلب</span>
              </span>
              <ChevronLeft className="w-4 h-4 text-[#9B8A6C] dark:text-[#6E939D] shrink-0" />
            </button>

            <button
              type="button"
              onClick={(e) => onCopyTrackingLink(order, e)}
              className="w-full px-3.5 py-3 text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5] hover:bg-[#F3E6CC]/80 dark:hover:bg-[#22424A] flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-[#264B53]/10 dark:bg-white/10 text-[#264B53] dark:text-[#B9CDD3] flex items-center justify-center shrink-0">
                  <Link2 className="w-4 h-4" />
                </span>
                <span className="truncate">نسخ رابط تتبع العميل</span>
              </span>
              <ChevronLeft className="w-4 h-4 text-[#9B8A6C] dark:text-[#6E939D] shrink-0" />
            </button>

            {showQuickWhatsApp && whatsappEnabled && onQuickWhatsApp && (
              <button
                type="button"
                onClick={(e) => onQuickWhatsApp(order, e)}
                className="w-full px-3.5 py-3 text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5] hover:bg-[#F3E6CC]/80 dark:hover:bg-[#22424A] flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Send className="w-4 h-4" />
                  </span>
                  <span className="truncate">إرسال واتساب سريع</span>
                </span>
                <ChevronLeft className="w-4 h-4 text-[#9B8A6C] dark:text-[#6E939D] shrink-0" />
              </button>
            )}

            {!garment.isNecktie && (
              <button
                type="button"
                onClick={() => {
                  onCloseMenu();
                  onEditOrder(order);
                }}
                className="w-full px-3.5 py-3 text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5] hover:bg-[#F3E6CC]/80 dark:hover:bg-[#22424A] flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-[#7A6B50]/14 dark:bg-white/10 text-[#5C4E37] dark:text-[#D5C3A1] flex items-center justify-center shrink-0">
                    <Edit className="w-4 h-4" />
                  </span>
                  <span className="truncate">تعديل الطلب والمقاسات</span>
                </span>
                <ChevronLeft className="w-4 h-4 text-[#9B8A6C] dark:text-[#6E939D] shrink-0" />
              </button>
            )}

            {onRepeatOrder && canRepeatOrder && (
              <button
                type="button"
                onClick={() => {
                  onCloseMenu();
                  onRepeatOrder(order);
                }}
                className="w-full px-3.5 py-3 text-xs font-bold text-[#8F4D12] dark:text-[#F0A85E] hover:bg-amber-50/90 dark:hover:bg-amber-500/10 flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-[#E08A3C]/16 dark:bg-[#E08A3C]/20 text-[#A65C1B] dark:text-[#F0A85E] flex items-center justify-center shrink-0">
                    <RotateCcw className="w-4 h-4" />
                  </span>
                  <span className="truncate">إعادة تفصيل بنفس المواصفات</span>
                </span>
                <ChevronLeft className="w-4 h-4 text-[#C98E55] dark:text-[#C7935B] shrink-0" />
              </button>
            )}
          </div>

          {/* BOTTOM SECTION: Separated Danger Zone */}
          {hasDangerActions && (
            <div className="rounded-2xl border border-rose-200/85 dark:border-rose-500/25 bg-rose-50/70 dark:bg-rose-950/25 divide-y divide-rose-200/60 dark:divide-rose-500/20 overflow-hidden">
              {!isCancelled && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    if (onRequestCancel) {
                      onRequestCancel(order);
                    } else {
                      onUpdateStatus(order.id, 'cancelled');
                    }
                  }}
                  className="w-full px-3.5 py-3 text-xs font-bold text-[#9E3542] dark:text-rose-300 hover:bg-rose-100/70 dark:hover:bg-rose-500/15 flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-xl bg-rose-500/12 dark:bg-rose-500/20 text-[#B94A58] dark:text-rose-300 flex items-center justify-center shrink-0">
                    <X className="w-4 h-4" />
                  </span>
                  <span>إلغاء الطلب</span>
                </button>
              )}

              {canScrapInventory && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    onRequestScrap(order);
                  }}
                  className="w-full px-3.5 py-3 text-xs font-bold text-[#9E3542] dark:text-rose-300 hover:bg-rose-100/70 dark:hover:bg-rose-500/15 flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-xl bg-rose-500/12 dark:bg-rose-500/20 text-[#B94A58] dark:text-rose-300 flex items-center justify-center shrink-0">
                    <Scissors className="w-4 h-4" />
                  </span>
                  <span>إتلاف المخزون (مقصوص)</span>
                </button>
              )}

              {canDeleteOrders && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    onRequestDelete(order);
                  }}
                  className="w-full px-3.5 py-3 text-xs font-black text-rose-700 dark:text-rose-400 hover:bg-rose-100/80 dark:hover:bg-rose-500/20 flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-xl bg-rose-600/14 dark:bg-rose-500/22 text-rose-700 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <Trash2 className="w-4 h-4" />
                  </span>
                  <span>حذف الطلب نهائياً</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export const OrderCardItem: React.FC<OrderCardItemProps> = React.memo(({
  order,
  fin,
  schedule,
  currencySymbol,
  whatsappEnabled,
  canDeleteOrders,
  canRepeatOrder,
  isMenuOpen,
  familyGroupName,
  isPhoneCopied,
  onOpenOrder,
  onEditOrder,
  onUpdateStatus,
  onOpenQuickPos,
  onOpenBarcode,
  onOpenWhatsAppTemplates,
  onPrintReceipt,
  onCopyPhone,
  onCopyTrackingLink,
  onRepeatOrder,
  onToggleMenu,
  onCloseMenu,
  onRequestDelete,
  onRequestScrap,
  onRequestUnscrap,
  onRequestCancel,
  selectionMode = false,
  isSelected = false,
  onToggleSelect,
}) => {
  const statusConfig = ORDER_STATUS_CONFIG[order.status];
  const currentStepIdx = CARD_TIMELINE_STEPS.findIndex((s) => s.statuses.includes(order.status));
  const nextStep = NEXT_STAGE_LABELS[order.status];
  const isCancelled = order.status === 'cancelled';
  const garment = getOrderGarmentMeta(order);
  const compactMeasurements = getCompactMeasurementSummary(order, garment);
  const craftSignature = getOrderCraftSignature(order, garment);
  const paidPct =
    fin.totalPrice > 0 ? Math.min(100, Math.round((fin.totalPaid / fin.totalPrice) * 100)) : 100;
  const swatchColors = getOrderSwatchColors(order);
  const washAccent =
    swatchColors.primaryColor &&
    swatchColors.primaryColor.toLowerCase() !== '#ffffff' &&
    swatchColors.primaryColor.toLowerCase() !== '#faf9f6'
      ? swatchColors.primaryColor
      : '#E08A3C';

  const scheduleToneClass =
    schedule.tone === 'rose'
      ? 'text-[#B94A58] dark:text-[#E87E8B]'
      : schedule.tone === 'amber'
      ? 'text-[#8E4F37] dark:text-[#E09F84]'
      : schedule.tone === 'sky'
      ? 'text-[#264B53] dark:text-[#9AC9D6]'
      : schedule.tone === 'emerald'
      ? 'text-[#264B53] dark:text-[#A9B7C0]'
      : 'text-[#7A6B50] dark:text-[#A9B7C0]';

  const statusTextTone =
    order.status === 'ready' || order.status === 'delivered'
      ? 'text-[#264B53] dark:text-[#A9B7C0]'
      : order.status === 'cancelled'
      ? 'text-[#B94A58] dark:text-[#E87E8B]'
      : order.status === 'cutting'
      ? 'text-[#264B53] dark:text-[#9AC9D6]'
      : order.status === 'sewing' || order.status === 'fitting'
      ? 'text-[#8E4F37] dark:text-[#E09F84]'
      : 'text-[#A65C1B] dark:text-[#F0A85E]';

  const statusDotTone =
    order.status === 'ready' || order.status === 'delivered'
      ? 'bg-[#264B53]'
      : order.status === 'cancelled'
      ? 'bg-[#B94A58]'
      : order.status === 'cutting'
      ? 'bg-[#264B53] dark:bg-[#9AC9D6]'
      : order.status === 'sewing' || order.status === 'fitting'
      ? 'bg-[#B87355] dark:bg-[#B87355]'
      : 'bg-[#E08A3C] dark:bg-[#F0A85E]';

  const garmentVectorType = garment.isYalak
    ? 'yalak'
    : garment.isShirt
    ? 'shirt'
    : garment.isSuit
    ? 'suit'
    : garment.isPants
    ? 'pants'
    : 'thobe';

  const hasPriorityTopRule = schedule.isOverdue || schedule.isDueToday || order.isUrgent;
  const fabricLabel = garment.isNecktie
    ? order.necktieDetails?.productName || order.fabricDetails
    : order.fabricDetails;
  const nowForFitting = new Date();
  const localTodayStr = `${nowForFitting.getFullYear()}-${String(nowForFitting.getMonth() + 1).padStart(2, '0')}-${String(nowForFitting.getDate()).padStart(2, '0')}`;
  const fittingInfo = getFittingScheduleInfo(order.fittingDate, order.status, localTodayStr);
  const formattedRack = order.fabricLocation?.trim()
    ? /^(ال)?رف(\s|$)/.test(order.fabricLocation.trim())
      ? order.fabricLocation.trim()
      : `رف ${order.fabricLocation.trim()}`
    : null;
  const hasSpecsLine = Boolean(
    fabricLabel ||
      formattedRack ||
      compactMeasurements ||
      craftSignature ||
      (garment.isSuit && order.suitDetails)
  );

  return (
    <article
      onClick={() => {
        if (selectionMode && onToggleSelect) {
          onToggleSelect(order.id);
        } else {
          onOpenOrder(order);
        }
      }}
      className={`atelier-row-card atelier-luxe-frame group relative rounded-[20px] border flex flex-col cursor-pointer transition-[border-color,transform,box-shadow] duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 bg-gradient-to-b from-[#FFFEFB] via-[#FDF7E9] to-[#F7ECDA] dark:from-[#23454E] dark:via-[#1C3841] dark:to-[#14262E] hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_16px_32px_-16px_rgba(20,30,38,0.22),0_4px_14px_-4px_rgba(224,138,60,0.14)] dark:hover:shadow-[inset_0_1px_0_rgba(244,188,120,0.22),0_20px_38px_-16px_rgba(0,0,0,0.68),0_4px_16px_-4px_rgba(240,168,94,0.14)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C] ${
        isMenuOpen ? 'z-30' : 'content-visibility-auto'
      } ${
        isSelected
          ? 'border-[#264B53] dark:border-[#F0A85E] ring-2 ring-[#264B53]/22 dark:ring-[#F0A85E]/28'
          : schedule.isOverdue
          ? 'border-[#B94A58]/75 dark:border-[#B94A58]/55 hover:border-[#B94A58]'
          : schedule.isDueToday
          ? 'border-[#B87355]/75 dark:border-[#B87355]/55 hover:border-[#B87355]'
          : 'border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C]/90 dark:hover:border-[#F0A85E]/70'
      }`}
    >
      {/* Whisper-soft radial wash inspired by the order's fabric hue */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[20px] opacity-[0.05] dark:opacity-[0.1] transition-opacity duration-250 group-hover:opacity-[0.095] dark:group-hover:opacity-[0.16]"
        style={{
          background: `radial-gradient(circle at 92% 16%, ${washAccent} 0%, transparent 56%)`,
        }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-8 h-[1.5px] atelier-gold-hairline opacity-0 group-hover:opacity-85 transition-opacity duration-220 z-10"
      />

      {/* Delicate top status hairline (graceful, never harsh) */}
      {hasPriorityTopRule ? (
        <div
          aria-hidden="true"
          className={`relative z-10 h-[2.5px] w-full rounded-t-[19px] ${
            schedule.isOverdue
              ? 'bg-gradient-to-l from-[#B94A58] via-[#DFB1A6] to-transparent'
              : 'bg-gradient-to-l from-[#B87355] via-[#E08A3C] to-transparent'
          }`}
        />
      ) : order.status === 'ready' ? (
        <div
          aria-hidden="true"
          className="relative z-10 h-[2.5px] w-full rounded-t-[19px] bg-gradient-to-l from-[#264B53] via-[#E6ECEF] to-transparent"
        />
      ) : (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] bg-gradient-to-l from-transparent via-[#E08A3C]/75 dark:via-[#F0A85E]/55 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200"
        />
      )}

      {/* 1. Clean Identity & Financial Summary */}
      <div className="relative z-10 px-4 pt-4 pb-3 sm:px-5">
        <div className="flex flex-col xs:flex-row xs:items-start xs:justify-between gap-3 min-w-0">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            {selectionMode && onToggleSelect && (
              <button
                type="button"
                role="checkbox"
                aria-checked={isSelected}
                aria-label={`تحديد الطلب #${order.orderNumber}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSelect(order.id);
                }}
                className="-m-2 min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-[#264B53] dark:focus-visible:outline-[#F0A85E]"
              >
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center transition-[transform,background-color,border-color] ${
                    isSelected
                      ? 'scale-105'
                      : 'border bg-[#FFFCF5] dark:bg-[#141E26] border-[#D1BC8E] dark:border-[#345E67] hover:border-[#264B53] dark:hover:border-[#F0A85E]'
                  }`}
                >
                  {isSelected && <TailorButtonCheckboxSVG className="w-5 h-5" />}
                </span>
              </button>
            )}
            <OrderFabricSwatch order={order} size="md" className="mt-0.5" />

            <div className="min-w-0 flex-1 space-y-1">
              {/* Row 1: Client Name + 20px Garment SVG + Unboxed Order # + Discreet Markers */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <GarmentMiniGlyph
                  order={order}
                  size={20}
                  className="text-[#1E2B33] dark:text-[#F0A85E]"
                />
                <h3
                  className="font-black text-[#1E2B33] dark:text-[#F2F4F5] text-[15.5px] leading-snug line-clamp-2 max-w-full group-hover:text-[#264B53] dark:group-hover:text-[#F0A85E] transition-colors"
                  title={order.clientName}
                >
                  {order.clientName}
                </h3>
                <bdi
                  dir="ltr"
                  className="font-mono text-xs font-black text-[#A65C1B] dark:text-[#F0A85E] tabular-nums tracking-tight shrink-0"
                >
                  #{order.orderNumber}
                </bdi>
                {order.isUrgent && (
                  <span className="inline-flex items-center gap-1 text-xs font-black text-[#8E4F37] dark:text-[#E09F84] shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#B87355] shrink-0" aria-hidden="true" />
                    <span>مستعجل</span>
                  </span>
                )}
                {isGraduationOrder(order) && (
                  <span
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#A65C1B] dark:text-[#F0A85E] tabular-nums shrink-0"
                    title={
                      order.graduationDetails?.ceremonyDate
                        ? `طلب تخرج · تاريخ الحفل: ${order.graduationDetails.ceremonyDate}`
                        : 'طلب تخرج'
                    }
                  >
                    <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                    <span>تخرج</span>
                  </span>
                )}
                {(familyGroupName || order.familyGroupName) && (
                  <span
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#264B53] dark:text-[#A9B7C0] min-w-0 max-w-full"
                    title={`مرتبط بمجموعة: ${familyGroupName || order.familyGroupName}`}
                  >
                    <Users className="w-3.5 h-3.5 shrink-0 opacity-80" />
                    <span className="truncate max-w-[140px]">{familyGroupName || order.familyGroupName}</span>
                  </span>
                )}
              </div>

              {/* Row 2: Garment Type · Click-to-Copy Phone */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6F6046] dark:text-[#A4B6C2]">
                <span className={`inline-flex items-center gap-1.5 font-bold ${garment.toneClass}`}>
                  {garment.isNecktie ? (
                    <Tag className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <BespokeGarmentSilhouette type={garmentVectorType} className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{garment.detailLabel}</span>
                </span>

                {order.clientPhone && (
                  <>
                    <span className="text-[#D1BC8E] dark:text-[#345E67]" aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={(e) => onCopyPhone(order, e)}
                      title="نسخ رقم الجوال"
                      className="inline-flex items-center gap-1 tabular-nums text-xs font-medium text-[#6F6046] dark:text-[#A9B7C0] hover:text-[#264B53] dark:hover:text-[#F0A85E] transition-colors cursor-pointer min-h-[44px] -my-2 px-1.5 rounded-lg"
                    >
                      <span dir="ltr">{order.clientPhone}</span>
                      {isPhoneCopied ? (
                        <Check className="w-3.5 h-3.5 text-[#264B53] dark:text-[#A9B7C0] shrink-0" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 opacity-55 shrink-0" />
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* End/Left: Unboxed Status + Crisp Financial Balance */}
          <div
            className="flex xs:flex-col items-center xs:items-end justify-between gap-1.5 pt-2 xs:pt-0 border-t xs:border-t-0 border-[#DECDA6]/80 dark:border-[#345E67] xs:text-left shrink-0 tabular-nums"
            onClick={(e) => e.stopPropagation()}
          >
            <span className={`inline-flex items-center gap-1.5 text-xs font-black whitespace-nowrap ${statusTextTone}`}>
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDotTone}`} aria-hidden="true" />
              <span>{statusConfig?.label || order.status}</span>
            </span>

            <div className="flex xs:flex-col items-baseline xs:items-end gap-2 xs:gap-0.5">
              <div className="text-[13px] font-black leading-tight">
                {fin.remainingPrice > 0 ? (
                  <span className="inline-flex items-baseline gap-1 text-[#8E4F37] dark:text-[#E09F84]">
                    <span>متبقي</span>
                    <MoneyDisplay
                      amount={fin.remainingPrice}
                      currency={currencySymbol}
                      unitClassName="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]"
                    />
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[#217860] dark:text-[#5CD1B0]">
                    <span>مسدد</span>
                    <Check className="w-3.5 h-3.5 stroke-[2.75] shrink-0" aria-hidden="true" />
                  </span>
                )}
              </div>
              <div className="text-xs font-medium text-[#6F6046] dark:text-[#A9B7C0] inline-flex items-baseline gap-1">
                <span>الإجمالي</span>
                <MoneyDisplay
                  amount={fin.totalPrice}
                  currency={currencySymbol}
                  unitClassName="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]"
                />
              </div>
            </div>

            <div className="hidden xs:block h-[2.5px] w-20 rounded-full bg-[#F0E2C6] dark:bg-[#141E26] overflow-hidden mt-0.5">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${
                  fin.remainingPrice === 0
                    ? 'bg-[#264B53]'
                    : 'bg-gradient-to-l from-[#C68B18] to-[#E08A3C]'
                }`}
                style={{ width: `${paidPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 1.5 Clean Typographic Specs Line (Zero Card-Inside-Card Boxing) */}
      {hasSpecsLine && (
        <div className="relative z-10 mx-4 sm:mx-5 pb-3 pt-2 border-t border-[#DECDA6]/75 dark:border-[#345E67]/75 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#1E2B33] dark:text-[#A9B7C0]">
            {fabricLabel && (
              <span className="font-semibold text-[#1E2B33] dark:text-[#F2F4F5]">
                {fabricLabel}
                {!garment.isNecktie && order.fabricMeters ? (
                  <span className="text-[#6F6046] dark:text-[#A9B7C0] font-medium tabular-nums">
                    {' '}· {order.fabricMeters} م
                  </span>
                ) : null}
              </span>
            )}
            {formattedRack && (
              <>
                {fabricLabel && (
                  <span className="text-[#D1BC8E] dark:text-[#345E67]" aria-hidden="true">·</span>
                )}
                <span className="font-medium">{formattedRack}</span>
              </>
            )}
            {compactMeasurements && (
              <>
                {(fabricLabel || formattedRack) && (
                  <span className="text-[#D1BC8E] dark:text-[#345E67]" aria-hidden="true">·</span>
                )}
                <span className="inline-flex items-center gap-1 font-bold text-[#264B53] dark:text-[#A9B7C0] tabular-nums">
                  <MeasuringTapeMiniSVG className="w-4 h-2.5 shrink-0 opacity-85" />
                  <span>{compactMeasurements}</span>
                </span>
              </>
            )}
            {craftSignature && (
              <>
                {(fabricLabel || formattedRack || compactMeasurements) && (
                  <span className="text-[#D1BC8E] dark:text-[#345E67]" aria-hidden="true">·</span>
                )}
                <span>{craftSignature}</span>
              </>
            )}
          </div>

          {garment.isSuit && order.suitDetails && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
              {getSuitPieceList(order.suitDetails).map((piece) => {
                const pCfg = ORDER_STATUS_CONFIG[piece.status];
                return (
                  <span
                    key={piece.key}
                    className="inline-flex items-center gap-1 text-[#1E2B33] dark:text-[#A9B7C0] font-bold"
                  >
                    <span>{piece.label}:</span>
                    <span className="text-[#264B53] dark:text-[#9AC9D6] font-black">
                      {pCfg?.label || piece.status}
                    </span>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. Calm 5-Stage Tailoring Progress */}
      {!isCancelled && !garment.isNecktie && currentStepIdx >= 0 && (
        <div
          onClick={(e) => {
            if (typeof window !== 'undefined' && window.innerWidth >= 640) {
              e.stopPropagation();
            }
          }}
          aria-label="مسار مراحل التفصيل"
          className="relative z-10 px-4 sm:px-5 pt-0.5 pb-3"
        >
          <div className="relative">
            {/* Continuous Silk-Gradient Progress Rail centered through sculpted nodes */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-[13px] inset-x-[10%] h-[2.5px] bg-[#F0E2C6] dark:bg-[#141E26] rounded-full -translate-y-1/2 overflow-hidden"
            >
              <div
                className="h-full bg-gradient-to-l from-[#264B53] via-[#264B53] to-[#E08A3C] dark:from-[#9AC9D6] dark:via-[#E08A3C] dark:to-[#F0A85E] rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none"
                style={{
                  width: `${
                    currentStepIdx >= 0 ? Math.min(100, Math.max(0, (currentStepIdx / 4) * 100)) : 0
                  }%`,
                }}
              />
            </div>

            <div className="relative grid grid-cols-5 items-start gap-1">
              {CARD_TIMELINE_STEPS.map((step, idx) => {
                const isDone = idx < currentStepIdx;
                const isCurrent = idx === currentStepIdx;
                return (
                  <button
                    key={step.key}
                    type="button"
                    onClick={(e) => {
                      if (typeof window !== 'undefined' && window.innerWidth < 640) {
                        return;
                      }
                      e.stopPropagation();
                      if (!isCurrent) {
                        onUpdateStatus(order.id, step.targetStatus);
                      }
                    }}
                    title={isCurrent ? `المرحلة الحالية: ${step.shortLabel}` : `تحويل إلى: ${step.shortLabel}`}
                    className="group/step relative flex flex-col items-center justify-start pt-1 gap-1.5 text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#264B53] dark:focus-visible:outline-[#F0A85E] rounded-lg min-h-[44px]"
                  >
                    <span
                      className={`relative z-10 w-[18px] h-[18px] rounded-full flex items-center justify-center transition-[transform,background-color,border-color,box-shadow] duration-200 ease-out motion-reduce:transition-none sm:group-hover/step:scale-110 ${
                        isCurrent
                          ? 'bg-[#B87355] dark:bg-[#B87355] text-white ring-[3px] ring-[#B87355]/20 dark:ring-[#B87355]/28 border-[1.5px] border-[#FFFCF5] dark:border-[#244951] shadow-xs'
                          : isDone
                          ? 'bg-[#264B53] dark:bg-[#264B53] text-white border-[1.5px] border-[#FFFCF5] dark:border-[#244951]'
                          : 'bg-[#F0E2C6] dark:bg-[#141E26] border-[1.5px] border-[#D1BC8E] dark:border-[#345E67] group-hover/step:border-[#264B53]/70 dark:group-hover/step:border-[#F0A85E]/70'
                      }`}
                    >
                      {isDone ? (
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      ) : isCurrent ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#FFFCF5] dark:bg-[#141E26]" />
                      ) : null}
                    </span>

                    <span
                      className={`text-xs leading-tight max-w-full transition-colors motion-reduce:transition-none ${
                        isCurrent
                          ? 'font-black text-[#8E4F37] dark:text-[#E09F84]'
                          : isDone
                          ? 'font-bold text-[#264B53] dark:text-[#A9B7C0]'
                          : 'font-medium text-[#6F6046] dark:text-[#86A69E] group-hover/step:text-[#264B53] dark:group-hover/step:text-[#F5ECD7]'
                      }`}
                    >
                      {step.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Cancelled Notice Strip */}
      {isCancelled && (() => {
        const usesInventoryFabric =
          order.fabricSource === 'inventory' && Boolean(order.inventoryFabricId);
        return (
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 mx-4 sm:mx-5 mb-3 rounded-xl border border-rose-200/80 dark:border-rose-800/45 bg-rose-50/65 dark:bg-rose-950/25 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <span className="text-rose-800 dark:text-rose-200 font-bold">
              {garment.isNecktie
                ? 'بيع ملغي · تم إرجاع الكرفتات للمخزون'
                : usesInventoryFabric
                ? order.isFabricScrapped
                  ? `طلب ملغي · تم إتلاف ${order.scrappedQuantity || order.inventoryUsedQuantity || (garment.isShirt ? 1.75 : garment.isYalak ? 1.5 : garment.isSuit ? (order.suitDetails?.hasVest ? 4.1 : 3.35) : garment.isPants ? 1.45 : 3.5)} م من المخزون`
                  : 'طلب ملغي · القماش مرتجع للمخزون'
                : 'طلب ملغي · قماش أحضره العميل'}
            </span>
            {usesInventoryFabric && !garment.isNecktie && (
              <div className="flex items-center gap-2">
                {!order.isFabricScrapped && (
                  <button
                    type="button"
                    onClick={() => onRequestScrap(order)}
                    className="px-3 min-h-[44px] bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>إتلاف المخزون</span>
                  </button>
                )}
                {order.isFabricScrapped && (
                  <button
                    type="button"
                    onClick={() => onRequestUnscrap(order)}
                    className="px-3 min-h-[44px] bg-[#FEFCF7] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#D5DEE4] border border-[#D1BC8E] dark:border-[#345E67] hover:bg-[#ECE2CE] dark:hover:bg-[#233742] rounded-lg text-xs font-bold cursor-pointer"
                  >
                    تراجع عن الإتلاف
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* 3. Clean Hairline Schedule & Single-Primary Action Footer */}
      <div
        className="relative z-10 mt-auto border-t border-[#DECDA6]/80 dark:border-[#345E67]/85 px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 min-w-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums min-w-0">
          <span
            className={`inline-flex items-center gap-1.5 font-bold ${
              schedule.isOverdue
                ? 'px-2 py-0.5 rounded-lg bg-[#F7E7E1] dark:bg-[#B94A58]/20 text-[#B94A58] dark:text-[#E87E8B] border border-[#DFB1A6] dark:border-[#B94A58]/40'
                : scheduleToneClass
            }`}
          >
            {schedule.isOverdue ? (
              <Clock className="w-3.5 h-3.5 shrink-0 text-[#B94A58] dark:text-[#E87E8B]" />
            ) : (
              <Calendar className="w-3.5 h-3.5 shrink-0 opacity-75" />
            )}
            <span>تسليم <bdi dir="ltr">{order.deliveryDate || '—'}</bdi></span>
            <span className="opacity-45" aria-hidden="true">·</span>
            <span className="font-black">{schedule.label}</span>
          </span>
          {fittingInfo && (
            <>
              <span className="text-[#D1BC8E] dark:text-[#345E67]" aria-hidden="true">·</span>
              <span
                className={`inline-flex items-center gap-1 text-xs font-bold ${
                  fittingInfo.tone === 'rose'
                    ? 'text-[#B94A58] dark:text-[#E87E8B]'
                    : fittingInfo.tone === 'amber'
                    ? 'text-[#8E4F37] dark:text-[#E09F84]'
                    : fittingInfo.tone === 'sky'
                    ? 'text-[#264B53] dark:text-[#9AC9D6]'
                    : 'text-[#6F6046] dark:text-[#A9B7C0]'
                }`}
              >
                <Scissors className="w-3.5 h-3.5 shrink-0 opacity-75" />
                <span>{fittingInfo.label} <bdi dir="ltr">({fittingInfo.dateStr})</bdi></span>
              </span>
            </>
          )}
          {order.fabricSource === 'inventory' && (
            <>
              <span className="text-[#D1BC8E] dark:text-[#345E67]" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#264B53] dark:text-[#A9B7C0]">
                <Package className="w-3.5 h-3.5 shrink-0" />
                <span>مخزون</span>
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 min-w-0 max-w-full mr-auto">
          {nextStep ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => onUpdateStatus(order.id, nextStep.next)}
              rightIcon={<ArrowLeft className="w-3.5 h-3.5 shrink-0" />}
              className="min-h-[44px] text-xs px-4 rounded-xl shrink-0 whitespace-nowrap shadow-[0_4px_12px_-5px_rgba(30,43,51,0.42)] dark:shadow-[0_4px_12px_-5px_rgba(240,168,94,0.35)] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#264B53] dark:focus-visible:outline-[#F0A85E]"
            >
              <span>{nextStep.label}</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenOrder(order)}
              className="min-h-[44px] text-xs px-4 rounded-xl shrink-0 whitespace-nowrap motion-reduce:transition-none"
            >
              <span>عرض التفاصيل</span>
            </Button>
          )}

          {/* Secondary tools tucked cleanly behind «المزيد» menu */}
          <div className="relative shrink-0" data-order-menu>
            <button
              type="button"
              onClick={() => onToggleMenu(order.id)}
              className={`min-h-[44px] min-w-[44px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#264B53] dark:focus-visible:outline-[#F0A85E] ${
                isMenuOpen
                  ? 'bg-[#264B53] text-white border-[#264B53] dark:bg-[#F0A85E] dark:border-[#F0A85E] dark:text-[#141E26]'
                  : 'bg-[#FFFCF5] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#F2F4F5] border-[#DECDA6] dark:border-[#345E67] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53]'
              }`}
              title="المزيد من الإجراءات"
              aria-expanded={isMenuOpen}
            >
              <MoreHorizontal className="w-4 h-4 shrink-0" />
              <span>المزيد</span>
            </button>

            <OrderActionsBottomSheet
              isOpen={isMenuOpen}
              order={order}
              fin={fin}
              garment={garment}
              statusLabel={statusConfig?.label}
              currencySymbol={currencySymbol}
              whatsappEnabled={whatsappEnabled}
              canDeleteOrders={canDeleteOrders}
              canRepeatOrder={canRepeatOrder}
              onCloseMenu={onCloseMenu}
              onOpenOrder={onOpenOrder}
              onEditOrder={onEditOrder}
              onUpdateStatus={onUpdateStatus}
              onOpenQuickPos={onOpenQuickPos}
              onOpenBarcode={onOpenBarcode}
              onOpenWhatsAppTemplates={onOpenWhatsAppTemplates}
              onPrintReceipt={onPrintReceipt}
              onCopyTrackingLink={onCopyTrackingLink}
              onRepeatOrder={onRepeatOrder}
              onRequestDelete={onRequestDelete}
              onRequestScrap={onRequestScrap}
              onRequestCancel={onRequestCancel}
            />
          </div>
        </div>
      </div>
    </article>
  );
});

export interface OrderTableRowItemProps extends OrderItemCommonProps {
  openUpward: boolean;
}

export const OrderTableRowItem: React.FC<OrderTableRowItemProps> = React.memo(({
  order,
  fin,
  schedule,
  currencySymbol,
  whatsappEnabled,
  canDeleteOrders,
  canRepeatOrder,
  isMenuOpen,
  familyGroupName,
  openUpward,
  onOpenOrder,
  onEditOrder,
  onUpdateStatus,
  onOpenQuickPos,
  onOpenBarcode,
  onOpenWhatsAppTemplates,
  onQuickWhatsApp,
  onPrintReceipt,
  onCopyTrackingLink,
  onRepeatOrder,
  onToggleMenu,
  onCloseMenu,
  onRequestDelete,
  onRequestScrap,
  onRequestCancel,
  selectionMode = false,
  isSelected = false,
  onToggleSelect,
}) => {
  const statusConfig = ORDER_STATUS_CONFIG[order.status];
  const nextStep = NEXT_STAGE_LABELS[order.status];
  const garment = getOrderGarmentMeta(order);
  const compactMeasurements = getCompactMeasurementSummary(order, garment);

  const statusTextTone =
    order.status === 'ready' || order.status === 'delivered'
      ? 'text-[#264B53] dark:text-[#A9B7C0]'
      : order.status === 'cancelled'
      ? 'text-[#B94A58] dark:text-[#E87E8B]'
      : order.status === 'cutting'
      ? 'text-[#264B53] dark:text-[#9AC9D6]'
      : order.status === 'sewing' || order.status === 'fitting'
      ? 'text-[#8E4F37] dark:text-[#E09F84]'
      : 'text-[#A65C1B] dark:text-[#F0A85E]';

  const statusDotTone =
    order.status === 'ready' || order.status === 'delivered'
      ? 'bg-[#264B53]'
      : order.status === 'cancelled'
      ? 'bg-[#B94A58]'
      : order.status === 'cutting'
      ? 'bg-[#264B53] dark:bg-[#9AC9D6]'
      : order.status === 'sewing' || order.status === 'fitting'
      ? 'bg-[#B87355] dark:bg-[#B87355]'
      : 'bg-[#E08A3C] dark:bg-[#F0A85E]';

  const garmentVectorType = garment.isYalak
    ? 'yalak'
    : garment.isShirt
    ? 'shirt'
    : garment.isSuit
    ? 'suit'
    : garment.isPants
    ? 'pants'
    : 'thobe';

  const currentStepIdx = CARD_TIMELINE_STEPS.findIndex((s) => s.statuses.includes(order.status));
  const paidPct =
    fin.totalPrice > 0 ? Math.min(100, Math.round((fin.totalPaid / fin.totalPrice) * 100)) : 100;

  return (
    <tr
      onClick={() => {
        if (selectionMode && onToggleSelect) {
          onToggleSelect(order.id);
        } else {
          onOpenOrder(order);
        }
      }}
      className={`transition-colors duration-150 cursor-pointer group ${
        isSelected
          ? 'bg-[#264B53]/10 dark:bg-[#F0A85E]/12'
          : 'hover:bg-[#F0E2C6]/60 dark:hover:bg-[#264B53]/65'
      }`}
    >
      {selectionMode && onToggleSelect && (
        <td
          className="py-3.5 ps-4 pe-1 whitespace-nowrap"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            role="checkbox"
            aria-checked={isSelected}
            aria-label={`تحديد الطلب #${order.orderNumber}`}
            onClick={() => onToggleSelect(order.id)}
            className="-m-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer rounded-xl"
          >
            <span
              className={`w-5 h-5 rounded-md flex items-center justify-center transition-all ${
                isSelected
                  ? 'scale-105'
                  : 'border bg-[#FFFCF5] dark:bg-[#141E26] border-[#D1BC8E] dark:border-[#345E67] hover:border-[#264B53] dark:hover:border-[#F0A85E]'
              }`}
            >
              {isSelected && <TailorButtonCheckboxSVG className="w-5 h-5" />}
            </span>
          </button>
        </td>
      )}

      <td className="py-3 px-2.5 lg:px-3 whitespace-nowrap">
        <div className="flex items-center gap-2">
          <OrderFabricSwatch order={order} size="sm" />
          <div className="flex items-center gap-1.5">
            <bdi
              dir="ltr"
              className="font-mono text-xs font-black text-[#A65C1B] dark:text-[#F0A85E] tabular-nums"
            >
              #{order.orderNumber}
            </bdi>
            {order.isUrgent && (
              <span title="طلب مستعجل" className="inline-flex items-center shrink-0">
                <Clock className="w-3.5 h-3.5 text-[#8E4F37] dark:text-[#E09F84]" />
              </span>
            )}
            {isGraduationOrder(order) && (
              <span
                className="inline-flex items-center gap-0.5 text-xs font-black px-1.5 py-0.5 rounded-md bg-[#E6ECEF]/60 dark:bg-[#9AC9D6]/14 text-[#264B53] dark:text-[#9AC9D6] shrink-0"
                title={
                  order.graduationDetails?.ceremonyDate
                    ? `تخرج · حفل ${order.graduationDetails.ceremonyDate}`
                    : 'طلب تخرج'
                }
              >
                <GraduationCap className="w-3 h-3 shrink-0" />
                <span>تخرج</span>
              </span>
            )}
          </div>
        </div>
      </td>

      <td className="py-3 px-2.5 lg:px-3 min-w-[140px] max-w-[220px]">
        <div className="flex items-center gap-1.5 flex-wrap">
          <div
            className="font-black text-[#1E2B33] dark:text-[#F2F4F5] group-hover:text-[#264B53] dark:group-hover:text-[#F0A85E] transition-colors text-xs sm:text-[13px] line-clamp-2 leading-snug"
            title={order.clientName}
          >
            {order.clientName}
          </div>
          {(familyGroupName || order.familyGroupName) && (
            <span
              className="inline-flex items-center gap-1 text-xs font-bold text-[#264B53] dark:text-[#9AC9D6]"
              title={`مجموعة: ${familyGroupName || order.familyGroupName}`}
            >
              <Users className="w-3 h-3 shrink-0 opacity-80" />
              <span>{familyGroupName || order.familyGroupName}</span>
            </span>
          )}
        </div>
        <div
          className="text-xs text-[#6F6046] dark:text-[#A9B7C0] tabular-nums mt-0.5"
          dir="ltr"
        >
          {order.clientPhone || '—'}
        </div>
      </td>

      <td className="py-3 px-2.5 lg:px-3 min-w-[125px] max-w-[185px]">
        <div className={`inline-flex items-center gap-1.5 text-xs font-bold ${garment.toneClass}`}>
          {garment.isNecktie ? (
            <Tag className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <BespokeGarmentSilhouette type={garmentVectorType} className="w-4 h-4 shrink-0" />
          )}
          <span>{garment.detailLabel}</span>
        </div>
        {compactMeasurements && (
          <div className="text-xs text-[#264B53] dark:text-[#9AC9D6] font-semibold mt-0.5 tabular-nums">
            {compactMeasurements}
          </div>
        )}
      </td>

      <td className="py-3 px-2.5 lg:px-3 min-w-[135px] max-w-[195px]">
        <div
          className="text-xs font-semibold text-[#1E2B33] dark:text-[#F2F4F5] line-clamp-2 leading-snug"
          title={order.fabricDetails}
        >
          {garment.isNecktie ? order.necktieDetails?.productName || order.fabricDetails : order.fabricDetails}
        </div>
        <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0] mt-0.5 tabular-nums">
          {garment.isNecktie
            ? `${order.necktieDetails?.quantity || order.inventoryUsedQuantity || 1} قطعة`
            : order.fabricMeters
            ? `${order.fabricMeters} م`
            : '—'}
          {order.fabricLocation
            ? ` · ${
                /^(ال)?رف(\s|$)/.test(order.fabricLocation.trim())
                  ? order.fabricLocation.trim()
                  : `رف ${order.fabricLocation.trim()}`
              }`
            : ''}
        </div>
      </td>

      <td className="py-3 px-2.5 lg:px-3 whitespace-nowrap">
        <div
          className={`text-xs font-bold tabular-nums ${
            schedule.tone === 'rose'
              ? 'text-[#B94A58] dark:text-[#E87E8B] font-black'
              : schedule.tone === 'amber'
              ? 'text-[#8E4F37] dark:text-[#E09F84] font-black'
              : 'text-[#1E2B33] dark:text-[#F2F4F5]'
          }`}
        >
          <bdi dir="ltr">{order.deliveryDate || '—'}</bdi>
        </div>
        <span
          className={`text-xs font-bold block mt-0.5 tabular-nums ${
            schedule.tone === 'rose'
              ? 'text-[#B94A58] dark:text-[#E87E8B]'
              : schedule.tone === 'amber'
              ? 'text-[#8E4F37] dark:text-[#E09F84]'
              : schedule.tone === 'emerald'
              ? 'text-[#264B53] dark:text-[#A9B7C0]'
              : 'text-[#6F6046] dark:text-[#A9B7C0]'
          }`}
        >
          {schedule.label}
        </span>
      </td>

      <td className="py-3 px-2.5 lg:px-3 whitespace-nowrap">
        <div className="space-y-1.5">
          <span className={`inline-flex items-center gap-1.5 text-xs font-black ${statusTextTone}`}>
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDotTone}`} aria-hidden="true" />
            <span>{statusConfig?.label || order.status}</span>
          </span>
          {currentStepIdx >= 0 && !garment.isNecktie && (
            <div className="flex items-center gap-1" aria-hidden="true">
              {CARD_TIMELINE_STEPS.map((step, i) => (
                <span
                  key={step.key}
                  className={`h-1 rounded-full transition-all ${
                    i === currentStepIdx
                      ? 'w-4 bg-[#B87355] dark:bg-[#B87355]'
                      : i < currentStepIdx
                      ? 'w-2 bg-[#264B53] dark:bg-[#264B53]'
                      : 'w-2 bg-[#F0E2C6] dark:bg-[#345E67]'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </td>

      <td className="py-3 px-2.5 lg:px-3 whitespace-nowrap tabular-nums">
        <div className="text-xs font-black">
          {fin.remainingPrice > 0 ? (
            <span className="inline-flex items-baseline gap-1 text-[#8E4F37] dark:text-[#E09F84]">
              <span>متبقي</span>
              <MoneyDisplay
                amount={fin.remainingPrice}
                currency={currencySymbol}
                unitClassName="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]"
              />
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[#264B53] dark:text-[#A9B7C0]">
              <span>مسدد</span>
              <Check className="w-3.5 h-3.5 stroke-[2.75] shrink-0" aria-hidden="true" />
            </span>
          )}
        </div>
        <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0] mt-0.5 inline-flex items-baseline gap-1">
          <span>الإجمالي</span>
          <MoneyDisplay
            amount={fin.totalPrice}
            currency={currencySymbol}
            unitClassName="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]"
          />
        </div>
        <div className="mt-1 h-[2px] w-20 rounded-full bg-[#F0E2C6] dark:bg-[#141E26] overflow-hidden">
          <div
            className={`h-full rounded-full ${
              fin.remainingPrice === 0 ? 'bg-[#264B53]' : 'bg-[#E08A3C] dark:bg-[#F0A85E]'
            }`}
            style={{ width: `${paidPct}%` }}
          />
        </div>
      </td>

      <td
        className="py-3 px-2.5 lg:px-3 text-center whitespace-nowrap"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative inline-flex items-center justify-center gap-1.5" data-order-menu>
          {nextStep && (
            <button
              type="button"
              onClick={() => onUpdateStatus(order.id, nextStep.next)}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#264B53] hover:bg-[#1E2B33] dark:bg-[#F0A85E] dark:hover:bg-[#E08A3C] text-white dark:text-[#141E26] font-black text-xs inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              title={nextStep.label}
            >
              <span>{nextStep.label}</span>
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenOrder(order)}
            className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl text-[#1E2B33] dark:text-[#F2F4F5] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] transition-colors motion-reduce:transition-none cursor-pointer flex items-center justify-center"
            title="عرض تفاصيل الطلب"
          >
            <Eye className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onToggleMenu(order.id)}
            className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl border transition-colors motion-reduce:transition-none cursor-pointer flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#264B53] dark:focus-visible:outline-[#F0A85E] ${
              isMenuOpen
                ? 'bg-[#264B53] text-white border-[#264B53] dark:bg-[#F0A85E] dark:text-[#141E26] dark:border-[#F0A85E]'
                : 'border-[#DECDA6] dark:border-[#345E67] text-[#6F6046] dark:text-[#A9B7C0] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53]'
            }`}
            title="المزيد من الإجراءات"
            aria-expanded={isMenuOpen}
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          <OrderActionsBottomSheet
            isOpen={isMenuOpen}
            order={order}
            fin={fin}
            garment={garment}
            statusLabel={statusConfig?.label}
            currencySymbol={currencySymbol}
            whatsappEnabled={whatsappEnabled}
            canDeleteOrders={canDeleteOrders}
            canRepeatOrder={canRepeatOrder}
            showQuickWhatsApp
            onCloseMenu={onCloseMenu}
            onOpenOrder={onOpenOrder}
            onEditOrder={onEditOrder}
            onUpdateStatus={onUpdateStatus}
            onOpenQuickPos={onOpenQuickPos}
            onOpenBarcode={onOpenBarcode}
            onOpenWhatsAppTemplates={onOpenWhatsAppTemplates}
            onQuickWhatsApp={onQuickWhatsApp}
            onPrintReceipt={onPrintReceipt}
            onCopyTrackingLink={onCopyTrackingLink}
            onRepeatOrder={onRepeatOrder}
            onRequestDelete={onRequestDelete}
            onRequestScrap={onRequestScrap}
            onRequestCancel={onRequestCancel}
          />
        </div>
      </td>
    </tr>
  );
});
