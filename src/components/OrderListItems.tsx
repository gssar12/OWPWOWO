import React from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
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
import { OrderFabricSwatch } from './OrderFabricSwatch';
import { Button } from './ui/DesignSystem';
import { BespokeGarmentSilhouette } from './ui/AtelierCraftVectors';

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
      toneClass: 'text-[#9E4F1B] dark:text-[#F0B173]',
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
      toneClass: 'text-[#154A52] dark:text-[#78D3DC]',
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
      toneClass: 'text-[#154A52] dark:text-[#78D3DC]',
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
      toneClass: 'text-[#9E4F1B] dark:text-[#F0B173]',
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
      : '#CC7233';

  const scheduleToneClass =
    schedule.tone === 'rose'
      ? 'text-rose-700 dark:text-rose-400'
      : schedule.tone === 'amber'
      ? 'text-amber-700 dark:text-amber-400'
      : schedule.tone === 'sky'
      ? 'text-[#154A52] dark:text-[#78D3DC]'
      : schedule.tone === 'emerald'
      ? 'text-emerald-700 dark:text-emerald-400'
      : 'text-stone-600 dark:text-[#C5CDD2]';

  const statusTextTone =
    order.status === 'ready' || order.status === 'delivered'
      ? 'text-emerald-700 dark:text-emerald-400'
      : order.status === 'cancelled'
      ? 'text-rose-700 dark:text-rose-400'
      : order.status === 'cutting'
      ? 'text-[#154A52] dark:text-[#78D3DC]'
      : order.status === 'sewing' || order.status === 'fitting'
      ? 'text-[#1C619A] dark:text-[#8AC9F0]'
      : 'text-[#9E4F1B] dark:text-[#F0B173]';

  const statusDotTone =
    order.status === 'ready' || order.status === 'delivered'
      ? 'bg-emerald-500'
      : order.status === 'cancelled'
      ? 'bg-rose-500'
      : order.status === 'cutting'
      ? 'bg-[#154A52] dark:bg-[#52BFC9]'
      : order.status === 'sewing' || order.status === 'fitting'
      ? 'bg-[#2B82C9] dark:bg-[#5EB3E8]'
      : 'bg-[#806237] dark:bg-[#C4A265]';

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
    ? order.fabricLocation.trim().startsWith('رف')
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
      className={`atelier-row-card group relative rounded-[20px] border flex flex-col cursor-pointer transition-[border-color,transform,box-shadow] duration-200 ease-out motion-reduce:transition-none motion-reduce:hover:translate-y-0 bg-gradient-to-b from-[#FEFCF7] via-[#FBF7EE] to-[#F6EFE1] dark:from-[#1B2C36] dark:via-[#17262F] dark:to-[#132028] shadow-[inset_0_1px_0_rgba(255,255,255,0.46),0_3px_14px_-8px_rgba(21,36,44,0.1)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_6px_20px_-10px_rgba(0,0,0,0.46)] hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.56),0_14px_28px_-16px_rgba(21,74,82,0.18)] dark:hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.055),0_18px_34px_-16px_rgba(0,0,0,0.65)] ${
        isMenuOpen ? 'z-30' : ''
      } ${
        isSelected
          ? 'border-[#154A52] dark:border-[#C4A265] ring-2 ring-[#154A52]/22 dark:ring-[#E5944D]/28'
          : schedule.isOverdue
          ? 'border-rose-400/70 dark:border-rose-500/45 hover:border-rose-500/90'
          : schedule.isDueToday
          ? 'border-amber-500/70 dark:border-amber-400/45 hover:border-amber-500/90'
          : 'border-[#DFD2BA]/95 dark:border-[#283E49]/95 hover:border-[#CC7233]/65 dark:hover:border-[#E5944D]/60'
      }`}
    >
      {/* Whisper-soft radial wash inspired by the order's fabric hue */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[20px] opacity-[0.045] dark:opacity-[0.09] transition-opacity duration-200 group-hover:opacity-[0.08] dark:group-hover:opacity-[0.14]"
        style={{
          background: `radial-gradient(circle at 92% 16%, ${washAccent} 0%, transparent 52%)`,
        }}
      />

      {/* Delicate top status hairline (graceful, never harsh) */}
      {hasPriorityTopRule ? (
        <div
          aria-hidden="true"
          className={`relative z-10 h-[2px] w-full rounded-t-[19px] ${
            schedule.isOverdue
              ? 'bg-gradient-to-l from-rose-500/85 via-rose-400/70 to-transparent'
              : 'bg-gradient-to-l from-[#CC7233] via-[#E5944D]/80 to-transparent'
          }`}
        />
      ) : order.status === 'ready' ? (
        <div
          aria-hidden="true"
          className="relative z-10 h-[2px] w-full rounded-t-[19px] bg-gradient-to-l from-emerald-500/75 via-emerald-400/45 to-transparent"
        />
      ) : (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] bg-gradient-to-l from-transparent via-[#CC7233]/50 dark:via-[#F0B173]/45 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200"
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
                className={`mt-1.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#154A52] dark:bg-[#85673B] border-[#154A52] dark:border-[#B69458] text-white'
                    : 'bg-[#FAF5EA] dark:bg-[#0E1A22] border-[#B8A689] dark:border-[#3E5862] hover:border-[#154A52] dark:hover:border-[#E5944D]'
                }`}
              >
                {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </button>
            )}
            <OrderFabricSwatch order={order} size="md" className="mt-0.5" />

            <div className="min-w-0 flex-1 space-y-1">
              {/* Row 1: Client Name + Unboxed Order # + Discreet Markers */}
              <div className="flex items-baseline gap-2 flex-wrap">
                <h3
                  className="font-black text-[#121920] dark:text-white text-[15.5px] leading-snug truncate max-w-full group-hover:text-[#154A52] dark:group-hover:text-[#F5C794] transition-colors"
                  title={order.clientName}
                >
                  {order.clientName}
                </h3>
                <bdi
                  dir="ltr"
                  className="font-mono text-xs font-black text-[#9E4F1B] dark:text-[#F0B173] tabular-nums tracking-tight shrink-0"
                >
                  #{order.orderNumber}
                </bdi>
                {order.isUrgent && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-black text-rose-700 dark:text-rose-400 shrink-0">
                    <Flame className="w-3 h-3 shrink-0" />
                    <span>مستعجل</span>
                  </span>
                )}
                {isGraduationOrder(order) && (
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#154A52] dark:text-[#78D3DC] tabular-nums shrink-0"
                    title={
                      order.graduationDetails?.ceremonyDate
                        ? `طلب تخرج · تاريخ الحفل: ${order.graduationDetails.ceremonyDate}`
                        : 'طلب تخرج'
                    }
                  >
                    <GraduationCap className="w-3 h-3 shrink-0" />
                    <span>تخرج</span>
                  </span>
                )}
                {(familyGroupName || order.familyGroupName) && (
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#154A52] dark:text-[#78D3DC] shrink-0 max-w-[140px]"
                    title={`مرتبط بمجموعة: ${familyGroupName || order.familyGroupName}`}
                  >
                    <Users className="w-3 h-3 shrink-0 opacity-80" />
                    <span className="truncate">{familyGroupName || order.familyGroupName}</span>
                  </span>
                )}
              </div>

              {/* Row 2: Garment Type · Click-to-Copy Phone */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#645B4E] dark:text-[#A4B6C2]">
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
                    <span className="text-[#CFC2AB] dark:text-[#354B56]" aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={(e) => onCopyPhone(order, e)}
                      title="نسخ رقم الجوال"
                      className="inline-flex items-center gap-1 tabular-nums text-[11.5px] font-medium text-[#665E52] dark:text-[#9AB0BC] hover:text-[#154A52] dark:hover:text-[#F0B173] transition-colors cursor-pointer"
                    >
                      <span dir="ltr">{order.clientPhone}</span>
                      {isPhoneCopied ? (
                        <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <Copy className="w-3 h-3 opacity-45 shrink-0" />
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* End/Left: Unboxed Status + Crisp Financial Balance */}
          <div
            className="flex xs:flex-col items-center xs:items-end justify-between gap-1.5 pt-2 xs:pt-0 border-t xs:border-t-0 border-[#E6DAC4]/75 dark:border-[#233640] xs:text-left shrink-0 tabular-nums"
            onClick={(e) => e.stopPropagation()}
          >
            <span className={`inline-flex items-center gap-1.5 text-[11.5px] font-black whitespace-nowrap ${statusTextTone}`}>
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDotTone}`} aria-hidden="true" />
              <span>{statusConfig?.label || order.status}</span>
            </span>

            <div className="flex xs:flex-col items-baseline xs:items-end gap-2 xs:gap-0">
              <div className="text-[13px] font-black leading-tight">
                {fin.remainingPrice > 0 ? (
                  <span className="text-[#A8531B] dark:text-[#F5C794]">
                    متبقي {fin.remainingPrice.toLocaleString()} {currencySymbol}
                  </span>
                ) : (
                  <span className="text-[#177247] dark:text-emerald-400">مسدد ✓</span>
                )}
              </div>
              <div className="text-[11px] font-medium text-[#756C5E] dark:text-[#8CA0AC]">
                الإجمالي {fin.totalPrice.toLocaleString()} {currencySymbol}
              </div>
            </div>

            <div className="hidden xs:block h-[2.5px] w-20 rounded-full bg-[#E5D9C3] dark:bg-[#223540] overflow-hidden mt-0.5">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${
                  fin.remainingPrice === 0
                    ? 'bg-emerald-500'
                    : 'bg-gradient-to-l from-[#CC7233] to-[#F0B173]'
                }`}
                style={{ width: `${paidPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 1.5 Clean Typographic Specs Line (Zero Card-Inside-Card Boxing) */}
      {hasSpecsLine && (
        <div className="relative z-10 mx-4 sm:mx-5 pb-3 pt-2 border-t border-[#E6DAC4]/65 dark:border-[#223540]/75 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[#5C5347] dark:text-[#A4B6C2]">
            {fabricLabel && (
              <span className="font-semibold text-[#252D33] dark:text-[#DCE6EC] truncate max-w-[230px] sm:max-w-[280px]">
                {fabricLabel}
                {!garment.isNecktie && order.fabricMeters ? (
                  <span className="text-[#73695B] dark:text-[#8FA4B0] font-medium tabular-nums">
                    {' '}· {order.fabricMeters} م
                  </span>
                ) : null}
              </span>
            )}
            {formattedRack && (
              <>
                {fabricLabel && (
                  <span className="text-[#CFC2AB] dark:text-[#354B56]" aria-hidden="true">·</span>
                )}
                <span className="font-medium">{formattedRack}</span>
              </>
            )}
            {compactMeasurements && (
              <>
                {(fabricLabel || formattedRack) && (
                  <span className="text-[#CFC2AB] dark:text-[#354B56]" aria-hidden="true">·</span>
                )}
                <span className="font-bold text-[#154A52] dark:text-[#78D3DC] tabular-nums">
                  {compactMeasurements}
                </span>
              </>
            )}
            {craftSignature && (
              <>
                {(fabricLabel || formattedRack || compactMeasurements) && (
                  <span className="text-[#CFC2AB] dark:text-[#354B56]" aria-hidden="true">·</span>
                )}
                <span className="truncate max-w-[210px]">{craftSignature}</span>
              </>
            )}
          </div>

          {garment.isSuit && order.suitDetails && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]">
              {getSuitPieceList(order.suitDetails).map((piece) => {
                const pCfg = ORDER_STATUS_CONFIG[piece.status];
                return (
                  <span
                    key={piece.key}
                    className="inline-flex items-center gap-1 text-[#5C5347] dark:text-[#C5CDD2] font-bold"
                  >
                    <span>{piece.label}:</span>
                    <span className="text-[#154A52] dark:text-[#78D3DC] font-black">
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
              className="pointer-events-none absolute top-[12px] sm:top-[9px] inset-x-[10%] h-[2.5px] bg-[#E3D7C1] dark:bg-[#233742] rounded-full -translate-y-1/2 overflow-hidden"
            >
              <div
                className="h-full bg-gradient-to-l from-[#154A52] via-[#1F8F5A] to-[#CC7233] dark:from-[#52BFC9] dark:via-[#4CD493] dark:to-[#F0B173] rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none"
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
                    className="group/step relative flex flex-col items-center justify-start pt-1 sm:pt-0 gap-1.5 text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#154A52] dark:focus-visible:outline-[#F0B173] rounded-lg min-h-[38px] sm:min-h-0"
                  >
                    <span
                      className={`relative z-10 w-[18px] h-[18px] rounded-full flex items-center justify-center transition-all duration-200 ease-out motion-reduce:transition-none sm:group-hover/step:scale-110 ${
                        isCurrent
                          ? 'bg-[#154A52] dark:bg-[#85673B] text-white ring-[3px] ring-[#154A52]/16 dark:ring-[#F0B173]/24 border-[1.5px] border-[#FEFCF7] dark:border-[#17262F] shadow-xs'
                          : isDone
                          ? 'bg-emerald-600 dark:bg-emerald-500 text-white border-[1.5px] border-[#FEFCF7] dark:border-[#17262F]'
                          : 'bg-[#F3EBD9] dark:bg-[#17262F] border-[1.5px] border-[#CFC0A5] dark:border-[#344B57] group-hover/step:border-[#154A52]/60 dark:group-hover/step:border-[#F0B173]/60'
                      }`}
                    >
                      {isDone ? (
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      ) : isCurrent ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#F5C794] dark:bg-white" />
                      ) : null}
                    </span>

                    <span
                      className={`text-[10.5px] leading-tight truncate max-w-full transition-colors motion-reduce:transition-none ${
                        isCurrent
                          ? 'font-black text-[#154A52] dark:text-[#F5C794]'
                          : isDone
                          ? 'font-bold text-[#177247] dark:text-[#4CD493]'
                          : 'font-medium text-[#7D7261] dark:text-[#6E8490] group-hover/step:text-[#154A52] dark:group-hover/step:text-[#D0DBE2]'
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
                    className="px-3 min-h-[32px] bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>إتلاف المخزون</span>
                  </button>
                )}
                {order.isFabricScrapped && (
                  <button
                    type="button"
                    onClick={() => onRequestUnscrap(order)}
                    className="px-3 min-h-[32px] bg-[#FEFCF7] dark:bg-[#0C161D] text-[#171C20] dark:text-[#D5DEE4] border border-[#C9B99B] dark:border-[#304750] hover:bg-[#ECE2CE] dark:hover:bg-[#233742] rounded-lg text-xs font-bold cursor-pointer"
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
        className="relative z-10 mt-auto border-t border-[#E6DAC4]/75 dark:border-[#223540]/85 px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 min-w-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums min-w-0">
          <span className={`inline-flex items-center gap-1.5 font-bold ${scheduleToneClass}`}>
            <Calendar className="w-3.5 h-3.5 shrink-0 opacity-75" />
            <span>تسليم <bdi dir="ltr">{order.deliveryDate || '—'}</bdi></span>
            <span className="text-[#CFC2AB] dark:text-[#354B56]" aria-hidden="true">·</span>
            <span className="font-black">{schedule.label}</span>
          </span>
          {fittingInfo && (
            <>
              <span className="text-[#CFC2AB] dark:text-[#354B56]" aria-hidden="true">·</span>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                  fittingInfo.tone === 'rose'
                    ? 'text-rose-700 dark:text-rose-400'
                    : fittingInfo.tone === 'amber'
                    ? 'text-[#9E4F1B] dark:text-[#F0B173]'
                    : fittingInfo.tone === 'sky'
                    ? 'text-[#154A52] dark:text-[#78D3DC]'
                    : 'text-[#665E52] dark:text-[#A9BAC4]'
                }`}
              >
                <Scissors className="w-3 h-3 shrink-0 opacity-75" />
                <span>{fittingInfo.label} <bdi dir="ltr">({fittingInfo.dateStr})</bdi></span>
              </span>
            </>
          )}
          {order.fabricSource === 'inventory' && (
            <>
              <span className="text-[#CFC2AB] dark:text-[#354B56]" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                <Package className="w-3 h-3 shrink-0" />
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
              className="min-h-[40px] sm:min-h-[36px] text-xs px-4 rounded-xl shrink-0 whitespace-nowrap shadow-[0_4px_12px_-5px_rgba(21,74,82,0.45)] dark:shadow-[0_4px_12px_-5px_rgba(204,114,51,0.45)] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#154A52] dark:focus-visible:outline-[#F0B173]"
            >
              <span>{nextStep.label}</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenOrder(order)}
              className="min-h-[40px] sm:min-h-[36px] text-xs px-4 rounded-xl shrink-0 whitespace-nowrap motion-reduce:transition-none"
            >
              <span>عرض التفاصيل</span>
            </Button>
          )}

          {/* Secondary tools tucked cleanly behind «المزيد» menu */}
          <div className="relative shrink-0" data-order-menu>
            <button
              type="button"
              onClick={() => onToggleMenu(order.id)}
              className={`min-h-[40px] sm:min-h-[36px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#154A52] dark:focus-visible:outline-[#F0B173] ${
                isMenuOpen
                  ? 'bg-[#154A52] text-white border-[#154A52] dark:bg-[#85673B] dark:border-[#C4A265] dark:text-white'
                  : 'bg-[#FEFCF7] dark:bg-[#14232C] text-[#4C555C] dark:text-[#D0DBE2] border-[#DACDB5] dark:border-[#2C424E] hover:bg-[#ECE2CE] dark:hover:bg-[#223540]'
              }`}
              title="المزيد من الإجراءات"
              aria-expanded={isMenuOpen}
            >
              <MoreHorizontal className="w-4 h-4 shrink-0" />
              <span>المزيد</span>
            </button>

            {isMenuOpen && (
              <div className="absolute left-0 bottom-full mb-2 z-40 w-60 max-w-[calc(100vw-2rem)] bg-[#FEFCF7] dark:bg-[#192933] rounded-2xl border border-[#D8CAAF] dark:border-[#344C58] shadow-[0_18px_40px_-14px_rgba(12,24,30,0.3)] dark:shadow-[0_20px_44px_-12px_rgba(0,0,0,0.75)] py-1.5 text-right motion-reduce:animate-none animate-in fade-in slide-in-from-bottom-1">
                <button
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    onOpenOrder(order);
                  }}
                  className="w-full px-3.5 py-2.5 text-xs font-black text-[#154A52] dark:text-[#F5C794] hover:bg-[#F3EBD9] dark:hover:bg-[#233742] flex items-center gap-2.5 cursor-pointer"
                >
                  <Eye className="w-4 h-4 shrink-0" />
                  <span>عرض تفاصيل الطلب</span>
                </button>

                {onOpenQuickPos && fin.remainingPrice > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onCloseMenu();
                      onOpenQuickPos(order);
                    }}
                    className="w-full px-3.5 py-2.5 text-xs font-bold text-[#9E4F1B] dark:text-[#F0B173] hover:bg-amber-50/80 dark:hover:bg-amber-500/10 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Receipt className="w-4 h-4 shrink-0" />
                    <span>تحصيل دفعة ({fin.remainingPrice.toLocaleString()} {currencySymbol})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => onOpenBarcode(order, e)}
                  className="w-full px-3.5 py-2.5 text-xs font-bold text-[#252D33] dark:text-[#DCE6EC] hover:bg-[#F3EBD9] dark:hover:bg-[#233742] flex items-center gap-2.5 cursor-pointer"
                >
                  <QrCode className="w-4 h-4 text-[#154A52] dark:text-[#F0B173] shrink-0" />
                  <span>باركود وتتبع الطلب</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    onPrintReceipt(order);
                  }}
                  className="w-full px-3.5 py-2.5 text-xs font-bold text-[#252D33] dark:text-[#DCE6EC] hover:bg-[#F3EBD9] dark:hover:bg-[#233742] flex items-center gap-2.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-[#665E52] dark:text-[#9AB0BC] shrink-0" />
                  <span>طباعة سند / كرت ورشة</span>
                </button>

                {whatsappEnabled && (
                  <button
                    type="button"
                    onClick={(e) => onOpenWhatsAppTemplates(order, e, order.status === 'ready' ? 'ready' : 'invoice_summary')}
                    className="w-full px-3.5 py-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50/80 dark:hover:bg-emerald-500/10 flex items-center gap-2.5 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>قوالب واتساب (معاينة قبل الإرسال)</span>
                  </button>
                )}

                {onRepeatOrder && canRepeatOrder && (
                  <button
                    type="button"
                    onClick={() => {
                      onCloseMenu();
                      onRepeatOrder(order);
                    }}
                    className="w-full px-3.5 py-2.5 text-xs font-bold text-[#9E4F1B] dark:text-[#F0B173] hover:bg-amber-50/80 dark:hover:bg-amber-500/10 flex items-center gap-2.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 shrink-0" />
                    <span>إعادة تفصيل بنفس المواصفات</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => onCopyTrackingLink(order, e)}
                  className="w-full px-3.5 py-2.5 text-xs font-bold text-[#252D33] dark:text-[#DCE6EC] hover:bg-[#F3EBD9] dark:hover:bg-[#233742] flex items-center gap-2.5 cursor-pointer"
                >
                  <Link2 className="w-4 h-4 text-[#154A52] dark:text-[#78D3DC] shrink-0" />
                  <span>نسخ رابط تتبع العميل</span>
                </button>

                {!garment.isNecktie && (
                  <button
                    type="button"
                    onClick={() => {
                      onCloseMenu();
                      onEditOrder(order);
                    }}
                    className="w-full px-3.5 py-2.5 text-xs font-bold text-[#252D33] dark:text-[#DCE6EC] hover:bg-[#F3EBD9] dark:hover:bg-[#233742] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Edit className="w-4 h-4 text-[#665E52] dark:text-[#9AB0BC] shrink-0" />
                    <span>تعديل الطلب والمقاسات</span>
                  </button>
                )}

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
                    className="w-full px-3.5 py-2.5 text-xs font-bold text-[#9E4F1B] dark:text-[#F0B173] hover:bg-amber-50/80 dark:hover:bg-amber-500/10 flex items-center gap-2.5 cursor-pointer"
                  >
                    <X className="w-4 h-4 shrink-0" />
                    <span>إلغاء الطلب</span>
                  </button>
                )}

                {canDeleteOrders && (
                  <div className="border-t border-[#E6DAC4]/75 dark:border-[#263B46] mt-1 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onCloseMenu();
                        onRequestDelete(order);
                      }}
                      className="w-full px-3.5 py-2.5 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50/80 dark:hover:bg-rose-500/10 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4 shrink-0" />
                      <span>حذف الطلب نهائياً</span>
                    </button>
                  </div>
                )}
              </div>
            )}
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
      ? 'text-emerald-700 dark:text-emerald-400'
      : order.status === 'cancelled'
      ? 'text-rose-700 dark:text-rose-400'
      : order.status === 'cutting'
      ? 'text-[#154A52] dark:text-[#78D3DC]'
      : order.status === 'sewing' || order.status === 'fitting'
      ? 'text-[#1C619A] dark:text-[#8AC9F0]'
      : 'text-[#9E4F1B] dark:text-[#F0B173]';

  const statusDotTone =
    order.status === 'ready' || order.status === 'delivered'
      ? 'bg-emerald-500'
      : order.status === 'cancelled'
      ? 'bg-rose-500'
      : order.status === 'cutting'
      ? 'bg-[#154A52] dark:bg-[#52BFC9]'
      : order.status === 'sewing' || order.status === 'fitting'
      ? 'bg-[#2B82C9] dark:bg-[#5EB3E8]'
      : 'bg-[#806237] dark:bg-[#C4A265]';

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
          ? 'bg-[#154A52]/8 dark:bg-[#CC7233]/12'
          : 'hover:bg-[#F3EBD9]/70 dark:hover:bg-[#1E313C]/65'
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
            className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
              isSelected
                ? 'bg-[#154A52] dark:bg-[#85673B] border-[#154A52] dark:border-[#B69458] text-white'
                : 'bg-[#FAF5EA] dark:bg-[#0E1A22] border-[#B8A689] dark:border-[#3E5862]'
            }`}
          >
            {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
          </button>
        </td>
      )}

      <td className="py-3 px-2.5 lg:px-3 whitespace-nowrap">
        <div className="flex items-center gap-2">
          <OrderFabricSwatch order={order} size="sm" />
          <div className="flex items-center gap-1.5">
            <bdi
              dir="ltr"
              className="font-mono text-xs font-black text-[#9E4F1B] dark:text-[#F0B173] tabular-nums"
            >
              #{order.orderNumber}
            </bdi>
            {order.isUrgent && (
              <span title="طلب مستعجل">
                <Flame className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
              </span>
            )}
            {isGraduationOrder(order) && (
              <span
                className="inline-flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.5 rounded-md bg-[#154A52]/10 dark:bg-[#52BFC9]/14 text-[#154A52] dark:text-[#78D3DC] shrink-0"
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

      <td className="py-3 px-2.5 lg:px-3 min-w-[130px] max-w-[180px]">
        <div className="flex items-center gap-1.5 flex-wrap">
          <div
            className="font-black text-[#121920] dark:text-white group-hover:text-[#154A52] dark:group-hover:text-[#F5C794] transition-colors text-xs sm:text-[13px] truncate"
            title={order.clientName}
          >
            {order.clientName}
          </div>
          {(familyGroupName || order.familyGroupName) && (
            <span
              className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#154A52] dark:text-[#78D3DC] max-w-[110px]"
              title={`مجموعة: ${familyGroupName || order.familyGroupName}`}
            >
              <Users className="w-3 h-3 shrink-0 opacity-80" />
              <span className="truncate">{familyGroupName || order.familyGroupName}</span>
            </span>
          )}
        </div>
        <div
          className="text-[11px] text-[#6B6254] dark:text-[#8DA0AC] tabular-nums mt-0.5 truncate"
          dir="ltr"
        >
          {order.clientPhone || '—'}
        </div>
      </td>

      <td className="py-3 px-2.5 lg:px-3 min-w-[115px] max-w-[155px]">
        <div className={`inline-flex items-center gap-1.5 text-xs font-bold ${garment.toneClass}`}>
          {garment.isNecktie ? (
            <Tag className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <BespokeGarmentSilhouette type={garmentVectorType} className="w-4 h-4 shrink-0" />
          )}
          <span className="truncate max-w-[130px]">{garment.detailLabel}</span>
        </div>
        {compactMeasurements && (
          <div className="text-[10.5px] text-[#154A52] dark:text-[#78D3DC] font-semibold mt-0.5 tabular-nums truncate max-w-[145px]">
            {compactMeasurements}
          </div>
        )}
      </td>

      <td className="py-3 px-2.5 lg:px-3 min-w-[125px] max-w-[165px]">
        <div
          className="text-xs font-semibold text-[#252D33] dark:text-[#D5DFE6] truncate max-w-[155px]"
          title={order.fabricDetails}
        >
          {garment.isNecktie ? order.necktieDetails?.productName || order.fabricDetails : order.fabricDetails}
        </div>
        <div className="text-[11px] text-[#6B6254] dark:text-[#8DA0AC] mt-0.5 tabular-nums truncate">
          {garment.isNecktie
            ? `${order.necktieDetails?.quantity || order.inventoryUsedQuantity || 1} قطعة`
            : order.fabricMeters
            ? `${order.fabricMeters} م`
            : '—'}
          {order.fabricLocation
            ? ` · ${
                order.fabricLocation.trim().startsWith('رف')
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
              ? 'text-rose-700 dark:text-rose-400 font-black'
              : schedule.tone === 'amber'
              ? 'text-[#A8531B] dark:text-[#F5C794] font-black'
              : 'text-[#252D33] dark:text-[#D5DFE6]'
          }`}
        >
          <bdi dir="ltr">{order.deliveryDate || '—'}</bdi>
        </div>
        <span
          className={`text-[10.5px] font-bold block mt-0.5 tabular-nums ${
            schedule.tone === 'rose'
              ? 'text-rose-600 dark:text-rose-400'
              : schedule.tone === 'amber'
              ? 'text-[#A8531B] dark:text-[#F0B173]'
              : schedule.tone === 'emerald'
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-[#6B6254] dark:text-[#8DA0AC]'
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
                      ? 'w-4 bg-[#154A52] dark:bg-[#F0B173]'
                      : i < currentStepIdx
                      ? 'w-2 bg-emerald-500'
                      : 'w-2 bg-[#DFD2BA] dark:bg-[#2A3F4B]'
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
            <span className="text-[#A8531B] dark:text-[#F5C794]">
              متبقي {fin.remainingPrice.toLocaleString()} {currencySymbol}
            </span>
          ) : (
            <span className="text-emerald-700 dark:text-emerald-400">مسدد ✓</span>
          )}
        </div>
        <div className="text-[11px] text-[#6B6254] dark:text-[#8DA0AC] mt-0.5">
          الإجمالي {fin.totalPrice.toLocaleString()} {currencySymbol}
        </div>
        <div className="mt-1 h-[2px] w-20 rounded-full bg-[#E5D9C3] dark:bg-[#223540] overflow-hidden">
          <div
            className={`h-full rounded-full ${
              fin.remainingPrice === 0 ? 'bg-emerald-500' : 'bg-[#806237] dark:bg-[#C4A265]'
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
              className="h-8 px-3 rounded-xl bg-[#154A52] hover:bg-[#1E5D66] dark:bg-[#85673B] dark:hover:bg-[#937343] text-white font-black text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              title={nextStep.label}
            >
              <span>{nextStep.label}</span>
              <ArrowLeft className="w-3 h-3 shrink-0" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenOrder(order)}
            className="w-8 h-8 rounded-xl text-[#252D33] dark:text-[#C5CDD2] hover:bg-[#EAE0CC] dark:hover:bg-[#233742] transition-colors motion-reduce:transition-none cursor-pointer flex items-center justify-center"
            title="عرض تفاصيل الطلب"
          >
            <Eye className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onToggleMenu(order.id)}
            className={`w-8 h-8 rounded-xl border transition-colors motion-reduce:transition-none cursor-pointer flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#154A52] dark:focus-visible:outline-[#F0B173] ${
              isMenuOpen
                ? 'bg-[#154A52] text-white border-[#154A52] dark:bg-[#85673B] dark:text-white dark:border-[#C4A265]'
                : 'border-[#DFD2BA]/80 dark:border-[#2C424E] text-[#5C5347] dark:text-[#C5CDD2] hover:bg-[#EAE0CC] dark:hover:bg-[#233742]'
            }`}
            title="المزيد من الإجراءات"
            aria-expanded={isMenuOpen}
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {isMenuOpen && (
            <div
              className={`absolute left-0 z-40 w-56 bg-[#FEFCF7] dark:bg-[#192933] rounded-2xl border border-[#D8CAAF] dark:border-[#344C58] shadow-[0_18px_40px_-14px_rgba(12,24,30,0.3)] dark:shadow-[0_20px_44px_-12px_rgba(0,0,0,0.75)] py-1.5 text-right animate-in fade-in motion-reduce:animate-none ${
                openUpward ? 'bottom-full mb-1.5 slide-in-from-bottom-1' : 'top-full mt-1.5 slide-in-from-top-1'
              }`}
            >
              {onOpenQuickPos && fin.remainingPrice > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    onOpenQuickPos(order);
                  }}
                  className="w-full px-3.5 py-2.5 text-xs font-bold text-[#9E4F1B] dark:text-[#F0B173] hover:bg-amber-50/80 dark:hover:bg-amber-500/10 flex items-center gap-2.5 cursor-pointer"
                >
                  <Receipt className="w-3.5 h-3.5 shrink-0" />
                  <span>تحصيل دفعة ({fin.remainingPrice.toLocaleString()} {currencySymbol})</span>
                </button>
              )}
              <button
                type="button"
                onClick={(e) => onOpenBarcode(order, e)}
                className="w-full px-3.5 py-2.5 text-xs font-bold text-[#252D33] dark:text-[#DCE6EC] hover:bg-[#F3EBD9] dark:hover:bg-[#233742] flex items-center gap-2.5 cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5 text-[#154A52] dark:text-[#F0B173] shrink-0" />
                <span>باركود وتتبع الطلب</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onCloseMenu();
                  onPrintReceipt(order);
                }}
                className="w-full px-3.5 py-2.5 text-xs font-bold text-[#252D33] dark:text-[#DCE6EC] hover:bg-[#F3EBD9] dark:hover:bg-[#233742] flex items-center gap-2.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-[#665E52] dark:text-[#9AB0BC] shrink-0" />
                <span>طباعة سند / كرت ورشة</span>
              </button>
              {whatsappEnabled && (
                <button
                  type="button"
                  onClick={(e) => onOpenWhatsAppTemplates(order, e, order.status === 'ready' ? 'ready' : 'invoice_summary')}
                  className="w-full px-3.5 py-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50/80 dark:hover:bg-emerald-500/10 flex items-center gap-2.5 cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>قوالب واتساب والفاتورة</span>
                </button>
              )}
              {whatsappEnabled && (
                <button
                  type="button"
                  onClick={(e) => onQuickWhatsApp(order, e)}
                  className="w-full px-3.5 py-2.5 text-xs font-bold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-[#283E48] flex items-center gap-2.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>إرسال واتساب سريع</span>
                </button>
              )}
              {onRepeatOrder && canRepeatOrder && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    onRepeatOrder(order);
                  }}
                  className="w-full px-3.5 py-2.5 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10 flex items-center gap-2.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>إعادة تفصيل بنفس المواصفات</span>
                </button>
              )}
              <button
                type="button"
                onClick={(e) => onCopyTrackingLink(order, e)}
                className="w-full px-3.5 py-2.5 text-xs font-bold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-[#283E48] flex items-center gap-2.5 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5 text-[#154A52] dark:text-[#78D3DC] shrink-0" />
                <span>نسخ رابط تتبع العميل</span>
              </button>
              {!garment.isNecktie && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    onEditOrder(order);
                  }}
                  className="w-full px-3.5 py-2.5 text-xs font-bold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-[#283E48] flex items-center gap-2.5 cursor-pointer"
                >
                  <Edit className="w-3.5 h-3.5 text-stone-500 dark:text-[#93A1AA] shrink-0" />
                  <span>تعديل الطلب</span>
                </button>
              )}
              {!garment.isNecktie &&
                order.status === 'cancelled' &&
                order.fabricSource === 'inventory' &&
                Boolean(order.inventoryFabricId) &&
                !order.isFabricScrapped && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    onRequestScrap(order);
                  }}
                  className="w-full px-3.5 py-2.5 text-xs font-bold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 flex items-center gap-2.5 cursor-pointer"
                >
                  <Scissors className="w-3.5 h-3.5 shrink-0" />
                  <span>إتلاف المخزون (مقصوص)</span>
                </button>
              )}
              {canDeleteOrders && (
                <div className="border-t border-stone-100 dark:border-[#334448] mt-1 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onCloseMenu();
                      onRequestDelete(order);
                    }}
                    className="w-full px-3.5 py-2.5 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>حذف الطلب</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </td>
    </tr>
  );
});
