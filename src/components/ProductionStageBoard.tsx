import React, { useCallback, useMemo, useState, useTransition } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Flame,
  MessageCircle,
  Package,
  Plus,
  QrCode,
  Receipt,
  Scissors,
  Send,
  Sparkles,
} from 'lucide-react';
import { Order, OrderStatus } from '../types';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { isYalakOrder } from '../data/yalakModels';
import { isShirtOrder } from '../data/shirtOptions';
import { isPantsOrder } from '../data/pantsOptions';
import { getSuitPieceList, isSuitOrder } from '../data/suitOptions';
import { getCurrencySymbol, formatCount, formatNumber } from '../utils/currency';
import { calculateOrderFinancials } from '../utils/orderFinancials';
import {
  getDeliveryScheduleInfo,
  sortOrdersList,
  SortDirection,
  SortOrderKey,
} from '../utils/orderPresentation';
import { OrderFabricSwatch } from './OrderFabricSwatch';
import { Button, EmptyState } from './ui/DesignSystem';
import { Atelier3DShears, BespokeGarmentSilhouette } from './ui/AtelierCraftVectors';
import { toast } from './ui/ToastNotification';
import { copyTextToClipboard } from '../utils/clipboard';
import atelierReceivedImg from '../assets/images/ghurza_petrol_atelier_hero_1798299651870.jpg';
import ordersTailoringHeroImg from '../assets/images/ghurza_orders_craft_4k_1798299654514.jpg';
import stageSewingImg from '../assets/images/ghurza_stage_sewing_4k_1798351353230.jpg';
import stageFittingImg from '../assets/images/ghurza_stage_fitting_4k_1798351344602.jpg';
import stageReadyImg from '../assets/images/ghurza_stage_ready_4k_1798351354552.jpg';

interface ProductionStageBoardProps {
  orders: Order[];
  currencySymbol: string;
  todayStr: string;
  sortBy?: SortOrderKey;
  sortDirection?: SortDirection;
  onViewOrder?: (order: Order) => void;
  onEditOrder: (order: Order) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onOpenQuickPos?: (order: Order) => void;
  onOpenBarcodeModal?: (order: Order) => void;
  onQuickWhatsApp: (order: Order, e: React.MouseEvent) => void;
  onOpenWhatsAppModal: (order: Order, e: React.MouseEvent) => void;
  onOpenNewOrder: () => void;
  whatsappEnabled?: boolean;
}

interface StageColumnDef {
  status: OrderStatus;
  title: string;
  shortTitle: string;
  nextStatus: OrderStatus;
  nextLabel: string;
  accentText: string;
  topStripe: string;
  barColor: string;
  coverImage: string;
  coverAlt: string;
  icon: React.FC<{ className?: string }>;
}

const PRODUCTION_STAGES: StageColumnDef[] = [
  {
    status: 'received',
    title: 'استلام وتجهيز',
    shortTitle: 'استلام',
    nextStatus: 'cutting',
    nextLabel: 'بدء القص',
    accentText: 'text-[#A65C1B] dark:text-[#F0A85E]',
    topStripe: 'bg-gradient-to-l from-[#E08A3C] to-[#F0A85E]/70',
    barColor: 'bg-[#E08A3C]',
    coverImage: atelierReceivedImg,
    coverAlt: 'استقبال الطلبات وتجهيز الأقمشة في الدار',
    icon: ClipboardList,
  },
  {
    status: 'cutting',
    title: 'مرحلة القص',
    shortTitle: 'القص',
    nextStatus: 'sewing',
    nextLabel: 'نقل للخياطة',
    accentText: 'text-[#264B53] dark:text-[#A9C7CE]',
    topStripe: 'bg-gradient-to-l from-[#1E2B33] via-[#264B53] to-[#3F707A]',
    barColor: 'bg-[#264B53] dark:bg-[#5B8E98]',
    coverImage: ordersTailoringHeroImg,
    coverAlt: 'قص الأقمشة بدقة على طاولة التفصيل',
    icon: Scissors,
  },
  {
    status: 'sewing',
    title: 'قيد الخياطة',
    shortTitle: 'الخياطة',
    nextStatus: 'fitting',
    nextLabel: 'تحويل للبروفة',
    accentText: 'text-[#1E2B33] dark:text-[#F0A85E]',
    topStripe: 'bg-gradient-to-l from-[#244951] via-[#E08A3C]/75 to-[#C79A3B]/60',
    barColor: 'bg-[#345E67] dark:bg-[#C79A3B]',
    coverImage: stageSewingImg,
    coverAlt: 'حياكة وتجميع تفاصيل الثوب بخيوط الحرير',
    icon: Sparkles,
  },
  {
    status: 'fitting',
    title: 'جاهز للبروفة',
    shortTitle: 'البروفة',
    nextStatus: 'ready',
    nextLabel: 'اعتماد الجاهزية',
    accentText: 'text-[#8E4F37] dark:text-[#E09F84]',
    topStripe: 'bg-gradient-to-l from-[#A65C1B] to-[#C8845B]/70',
    barColor: 'bg-[#B87355] dark:bg-[#D18F6C]',
    coverImage: stageFittingImg,
    coverAlt: 'صالون البروفة والقياس النهائي للعميل',
    icon: Clock,
  },
  {
    status: 'ready',
    title: 'جاهز للتسليم',
    shortTitle: 'جاهز',
    nextStatus: 'delivered',
    nextLabel: 'تأكيد التسليم',
    accentText: 'text-[#217860] dark:text-[#5CD1B0]',
    topStripe: 'bg-gradient-to-l from-[#217860] via-[#5CD1B0]/70 to-[#E08A3C]/50',
    barColor: 'bg-[#217860] dark:bg-[#5CD1B0]',
    coverImage: stageReadyImg,
    coverAlt: 'ثوب مكوي وجاهز للتسليم بغلاف الدار الفاخر',
    icon: CheckCircle2,
  },
];

type BoardFinSnapshot = ReturnType<typeof calculateOrderFinancials>;
type BoardScheduleSnapshot = ReturnType<typeof getDeliveryScheduleInfo>;

interface BoardOrderCardProps {
  order: Order;
  stageDef: StageColumnDef;
  fin: BoardFinSnapshot;
  schedule: BoardScheduleSnapshot;
  currencySymbol: string;
  whatsappEnabled: boolean;
  isPhoneCopied: boolean;
  onOpenOrder: (order: Order) => void;
  onUpdateStatus: (orderId: string, status: OrderStatus) => void;
  onOpenQuickPos?: (order: Order) => void;
  onOpenBarcodeModal?: (order: Order) => void;
  onQuickWhatsApp: (order: Order, e: React.MouseEvent) => void;
  onOpenWhatsAppModal: (order: Order, e: React.MouseEvent) => void;
  onCopyPhone: (order: Order, e: React.MouseEvent) => void;
}

const BoardOrderCard: React.FC<BoardOrderCardProps> = React.memo(({
  order,
  stageDef,
  fin,
  schedule,
  currencySymbol,
  whatsappEnabled,
  isPhoneCopied,
  onOpenOrder,
  onUpdateStatus,
  onOpenQuickPos,
  onOpenBarcodeModal,
  onQuickWhatsApp,
  onOpenWhatsAppModal,
  onCopyPhone,
}) => {
  const isOverdue = schedule.isOverdue;
  const paidPct =
    fin.totalPrice > 0 ? Math.min(100, Math.round((fin.totalPaid / fin.totalPrice) * 100)) : 100;

  const yalak = isYalakOrder(order);
  const shirt = !yalak && isShirtOrder(order);
  const suit = !yalak && !shirt && isSuitOrder(order);
  const pants = !yalak && !shirt && !suit && isPantsOrder(order);

  const garmentVectorType = yalak
    ? 'yalak'
    : shirt
    ? 'shirt'
    : suit
    ? 'suit'
    : pants
    ? 'pants'
    : 'thobe';

  const compactMeasure = (() => {
    if (suit && order.suitDetails?.jacket?.measurements) {
      const jm = order.suitDetails.jacket.measurements;
      return [jm.chest ? `صدر ${jm.chest}` : null, jm.length ? `طول ${jm.length}` : null].filter(Boolean).join(' · ');
    }
    if (pants && order.pantsMeasurements) {
      const pm = order.pantsMeasurements;
      return [pm.waist ? `خصر ${pm.waist}` : null, pm.length ? `طول ${pm.length}` : null].filter(Boolean).join(' · ');
    }
    if (shirt && order.shirtMeasurements) {
      const sm = order.shirtMeasurements;
      return [sm.neck ? `رقبة ${sm.neck}` : null, sm.chest ? `صدر ${sm.chest}` : null].filter(Boolean).join(' · ');
    }
    if (yalak && order.yalakMeasurements) {
      const ym = order.yalakMeasurements;
      return [ym.chest ? `صدر ${ym.chest}` : null, ym.length ? `طول ${ym.length}` : null].filter(Boolean).join(' · ');
    }
    if (order.measurements) {
      const len = order.measurements.totalLength ?? order.measurements.thobeFrontLength;
      return [len ? `طول ${len}` : null, order.measurements.shoulder ? `كتف ${order.measurements.shoulder}` : null]
        .filter(Boolean)
        .join(' · ');
    }
    return '';
  })();

  const craftSignature = (() => {
    if (suit && order.suitDetails?.jacket?.design) {
      const jd = order.suitDetails.jacket.design;
      return [jd.collarName, jd.buttonName].filter(Boolean).join(' · ');
    }
    if (yalak && order.yalakDetails) {
      return [order.yalakDetails.collarName, order.yalakDetails.frontOpeningName].filter(Boolean).join(' · ');
    }
    if (shirt && order.shirtDetails) {
      return [order.shirtDetails.collarName, order.shirtDetails.cuffName].filter(Boolean).join(' · ');
    }
    if (pants && order.pantsDetails) {
      return [order.pantsDetails.pleatName, order.pantsDetails.waistClosureName].filter(Boolean).join(' · ');
    }
    const td = order.thobeDesign;
    const m = order.measurements;
    return [td?.collarName || m?.collarType, td?.cuffName || m?.cuffType, td?.placketName]
      .filter(Boolean)
      .slice(0, 2)
      .join(' · ');
  })();

  const formattedRack = order.fabricLocation?.trim()
    ? /^(ال)?رف(\s|$)/.test(order.fabricLocation.trim())
      ? order.fabricLocation.trim()
      : `رف ${order.fabricLocation.trim()}`
    : null;

  const specParts = [
    order.fabricDetails,
    order.fabricMeters ? `${order.fabricMeters} م` : null,
    formattedRack,
    compactMeasure || null,
  ].filter(Boolean);

  const hasSecondaryTools =
    Boolean(onOpenQuickPos && fin.remainingPrice > 0) ||
    Boolean(onOpenBarcodeModal) ||
    whatsappEnabled;

  return (
    <div
      onClick={() => onOpenOrder(order)}
      className={`content-visibility-auto atelier-row-card group relative rounded-[18px] bg-[#FFFCF5] dark:bg-[#244951] border overflow-hidden cursor-pointer transition-[transform,border-color,box-shadow] duration-200 ease-out motion-reduce:transition-none motion-reduce:hover:translate-y-0 hover:-translate-y-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_3px_12px_-7px_rgba(30,43,51,0.1)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_6px_18px_-10px_rgba(0,0,0,0.45)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_12px_24px_-14px_rgba(30,43,51,0.18)] dark:hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.055),0_16px_30px_-14px_rgba(0,0,0,0.65)] ${
        isOverdue
          ? 'border-[#B94A58]/70 dark:border-[#B94A58]/50 hover:border-[#B94A58]'
          : schedule.isDueToday
          ? 'border-[#B87355]/70 dark:border-[#B87355]/55 hover:border-[#B87355]'
          : 'border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C] dark:hover:border-[#F0A85E]/70'
      }`}
    >
      {(isOverdue || schedule.isDueToday || order.isUrgent) ? (
        <div
          aria-hidden="true"
          className={`h-[2px] w-full ${
            isOverdue
              ? 'bg-gradient-to-l from-[#B94A58] via-[#DFB1A6] to-transparent'
              : 'bg-gradient-to-l from-[#B87355] via-[#E08A3C]/80 to-transparent'
          }`}
        />
      ) : order.status === 'ready' ? (
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-l from-[#264B53] via-[#5CD1B0]/55 to-transparent"
        />
      ) : (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-6 h-[1.5px] bg-gradient-to-l from-transparent via-[#E08A3C]/65 dark:via-[#F0A85E]/55 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"
        />
      )}

      {/* 1. Identity Header (Full-width legible client name + order tag + garment) */}
      <div className="p-3.5 pb-2.5 space-y-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <OrderFabricSwatch order={order} size="sm" />
          <div className="min-w-0 flex-1">
            <div
              className="text-[13px] font-black text-[#1E2B33] dark:text-[#F2F4F5] group-hover:text-[#264B53] dark:group-hover:text-[#F0A85E] transition-colors truncate leading-snug"
              title={order.clientName}
            >
              {order.clientName}
            </div>
            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
              <bdi
                dir="ltr"
                className="font-mono inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#F0E2C6]/80 dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-[#A65C1B] dark:text-[#F0A85E] text-[10px] font-black tabular-nums shrink-0"
              >
                #{order.orderNumber}
              </bdi>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-bold shrink-0 ${
                  yalak
                    ? 'text-[#1E2B33] dark:text-[#A9B7C0]'
                    : shirt
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : suit
                    ? 'text-[#1E2B33] dark:text-[#A9B7C0]'
                    : pants
                    ? 'text-[#A65C1B] dark:text-[#F0A85E]'
                    : 'text-[#A65C1B] dark:text-[#F0A85E]'
                }`}
              >
                <BespokeGarmentSilhouette type={garmentVectorType} className="w-3.5 h-3.5 shrink-0" />
                <span>{yalak ? 'يلق' : shirt ? 'قميص' : suit ? 'بدلة' : pants ? 'بنطال' : 'ثوب'}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Clean Specs Line (Zero Card-Inside-Card) */}
        <div className="pt-2 border-t border-[#E6DAC4]/65 dark:border-[#223540]/75 space-y-1">
          <div className="text-[11px] text-[#4C453B] dark:text-[#C5D1D9] leading-relaxed flex items-center gap-1.5 flex-wrap">
            {order.isUrgent && (
              <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400 font-black">
                <Clock className="w-3 h-3 shrink-0" />
                <span>مستعجل</span>
                <span className="text-[#CFC2AB] dark:text-[#354B56]" aria-hidden="true">·</span>
              </span>
            )}
            <span className="truncate font-semibold">{specParts.join(' · ') || order.garmentType}</span>
          </div>

          {craftSignature && (
            <div className="text-[10.5px] font-medium text-[#694E28] dark:text-[#F0A85E] truncate">
              {craftSignature}
            </div>
          )}

          {suit && order.suitDetails && (
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px]">
              {getSuitPieceList(order.suitDetails).map((piece) => (
                <span
                  key={piece.key}
                  className="inline-flex items-center gap-1 text-[#5C5347] dark:text-[#A9B7C0] font-bold"
                >
                  <span>{piece.label}:</span>
                  <span className="text-[#1E2B33] dark:text-[#A9B7C0] font-black">
                    {ORDER_STATUS_CONFIG[piece.status]?.label || piece.status}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 2. Phone + Financials + Schedule & Payment Progress */}
      <div className="px-3.5 pb-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          {order.clientPhone ? (
            <button
              type="button"
              onClick={(e) => onCopyPhone(order, e)}
              title="نسخ رقم الجوال"
              className="inline-flex items-center gap-1 text-[#6B6254] dark:text-[#A9B7C0] hover:text-[#1E2B33] dark:hover:text-[#F0A85E] tabular-nums font-medium min-w-0 truncate cursor-pointer transition-colors"
            >
              <span dir="ltr" className="truncate">{order.clientPhone}</span>
              {isPhoneCopied ? (
                <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <Copy className="w-3 h-3 opacity-45 shrink-0" />
              )}
            </button>
          ) : (
            <span className="text-[#7D7261] dark:text-[#8CA0AC]">—</span>
          )}

          <span
            className={`inline-flex items-center gap-1 font-black tabular-nums shrink-0 ${
              fin.remainingPrice > 0
                ? 'text-[#A8531B] dark:text-[#F0A85E]'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {fin.remainingPrice > 0 ? (
              `متبقي ${formatNumber(fin.remainingPrice)} ${currencySymbol}`
            ) : (
              <>
                <span>مسدد</span>
                <Check className="w-3 h-3 shrink-0" />
              </>
            )}
          </span>
        </div>

        <div className="h-[2.5px] w-full rounded-full bg-[#F0E2C6] dark:bg-[#141E26] overflow-hidden">
          <div
            className={`h-full rounded-full transition-[width] duration-300 ${
              fin.remainingPrice === 0
                ? 'bg-[#264B53]'
                : 'bg-gradient-to-l from-[#B87355] to-[#E08A3C]'
            }`}
            style={{ width: `${paidPct}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10.5px]">
          <span
            className={`inline-flex items-center gap-1 font-bold tabular-nums min-w-0 truncate ${
              schedule.tone === 'rose'
                ? 'text-rose-700 dark:text-rose-400'
                : schedule.tone === 'amber'
                ? 'text-[#A8531B] dark:text-[#F0A85E]'
                : schedule.tone === 'sky'
                ? 'text-[#1E2B33] dark:text-[#A9B7C0]'
                : 'text-[#5C5347] dark:text-[#A9B7C0]'
            }`}
          >
            <Calendar className="w-3 h-3 shrink-0 opacity-75" />
            <bdi dir="ltr">{order.deliveryDate || '—'}</bdi>
            <span className="text-[#CFC2AB] dark:text-[#354B56]" aria-hidden="true">·</span>
            <span className="font-black truncate">{schedule.label}</span>
          </span>
          {order.fabricSource === 'inventory' && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
              <Package className="w-3 h-3 shrink-0" />
              <span>مخزون</span>
            </span>
          )}
        </div>
      </div>

      {/* 3. Clean Hairline Action Footer */}
      <div
        className="border-t border-[#E6DAC4]/75 dark:border-[#223540]/85 p-3 space-y-1.5"
        onClick={(e) => e.stopPropagation()}
      >
        <Button
          type="button"
          variant="primary"
          size="md"
          fullWidth
          className="text-xs min-h-[38px] rounded-xl shadow-[0_4px_12px_-5px_rgba(30,43,51,0.45)] dark:shadow-[0_4px_12px_-5px_rgba(204,114,51,0.45)]"
          rightIcon={<ArrowLeft className="w-3.5 h-3.5 shrink-0" />}
          onClick={() => onUpdateStatus(order.id, stageDef.nextStatus)}
        >
          {stageDef.nextLabel}
        </Button>

        {hasSecondaryTools && (
          <div className="flex w-full items-center justify-around gap-1 pt-0.5">
            {onOpenQuickPos && fin.remainingPrice > 0 && (
              <button
                type="button"
                onClick={() => onOpenQuickPos(order)}
                className="flex-1 min-h-[34px] rounded-xl hover:bg-amber-50/90 dark:hover:bg-amber-500/15 text-[#A65C1B] dark:text-[#F0A85E] flex items-center justify-center cursor-pointer transition-colors"
                title="تحصيل دفعة / سند قبض"
                aria-label="تحصيل دفعة"
              >
                <Receipt className="w-4 h-4" />
              </button>
            )}

            {onOpenBarcodeModal && (
              <button
                type="button"
                onClick={() => onOpenBarcodeModal(order)}
                className="flex-1 min-h-[34px] rounded-xl hover:bg-[#EAE0CC] dark:hover:bg-[#264B53] text-[#1E2B33] dark:text-[#F0A85E] flex items-center justify-center cursor-pointer transition-colors"
                title="باركود وتتبع الطلب"
                aria-label="باركود وتتبع الطلب"
              >
                <QrCode className="w-4 h-4" />
              </button>
            )}

            {whatsappEnabled && (
              <>
                <button
                  type="button"
                  onClick={(e) => onOpenWhatsAppModal(order, e)}
                  className="flex-1 min-h-[40px] sm:min-h-[34px] rounded-xl hover:bg-emerald-50/90 dark:hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center cursor-pointer transition-colors"
                  title="قوالب الواتساب والفاتورة"
                  aria-label="قوالب الواتساب والفاتورة"
                >
                  <MessageCircle className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => onQuickWhatsApp(order, e)}
                  className="flex-1 min-h-[40px] sm:min-h-[34px] rounded-xl hover:bg-emerald-50/90 dark:hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center cursor-pointer transition-colors"
                  title="إرسال سريع عبر واتساب"
                  aria-label="إرسال سريع عبر واتساب"
                >
                  <Send className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

export const ProductionStageBoard: React.FC<ProductionStageBoardProps> = ({
  orders,
  currencySymbol,
  todayStr,
  sortBy = 'smart_priority',
  sortDirection = 'asc',
  onViewOrder,
  onEditOrder,
  onUpdateOrderStatus,
  onOpenQuickPos,
  onOpenBarcodeModal,
  onQuickWhatsApp,
  onOpenWhatsAppModal,
  onOpenNewOrder,
  whatsappEnabled = true,
}) => {
  const [mobileSelectedStage, setMobileSelectedStage] = useState<OrderStatus>('received');
  const [copiedPhoneId, setCopiedPhoneId] = useState<string | null>(null);
  const [columnLimits, setColumnLimits] = useState<Partial<Record<OrderStatus, number>>>({});
  const [, startTransition] = useTransition();

  const INITIAL_COLUMN_LIMIT = 15;
  const COLUMN_LOAD_STEP = 25;

  const getStageLimit = useCallback(
    (status: OrderStatus) => columnLimits[status] ?? INITIAL_COLUMN_LIMIT,
    [columnLimits]
  );

  const handleLoadMoreStage = useCallback(
    (status: OrderStatus, totalInStage: number) => {
      startTransition(() => {
        setColumnLimits((prev) => {
          const current = prev[status] ?? INITIAL_COLUMN_LIMIT;
          return {
            ...prev,
            [status]: Math.min(totalInStage, current + COLUMN_LOAD_STEP),
          };
        });
      });
    },
    [startTransition]
  );

  const handleOpenOrder = useCallback(
    (order: Order) => {
      if (onViewOrder) onViewOrder(order);
      else onEditOrder(order);
    },
    [onViewOrder, onEditOrder]
  );

  const handleCopyPhone = useCallback(async (order: Order, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!order.clientPhone?.trim()) return;
    const ok = await copyTextToClipboard(order.clientPhone.trim());
    if (ok) {
      setCopiedPhoneId(order.id);
      toast.success('تم نسخ رقم الجوال', order.clientName);
      window.setTimeout(() => {
        setCopiedPhoneId((prev) => (prev === order.id ? null : prev));
      }, 1800);
    } else {
      toast.error('تعذر النسخ التلقائي إلى الحافظة');
    }
  }, []);

  const boardMetaById = useMemo(() => {
    const financials = new Map<string, BoardFinSnapshot>();
    const schedules = new Map<string, BoardScheduleSnapshot>();
    for (const ord of orders) {
      if (ord.status === 'delivered' || ord.status === 'cancelled') continue;
      financials.set(ord.id, calculateOrderFinancials(ord));
      schedules.set(ord.id, getDeliveryScheduleInfo(ord.deliveryDate, ord.status, todayStr));
    }
    return { financials, schedules };
  }, [orders, todayStr]);

  const stageBuckets = useMemo(() => {
    const map = new Map<OrderStatus, Order[]>();
    PRODUCTION_STAGES.forEach((s) => map.set(s.status, []));

    for (const order of orders) {
      if (order.status === 'delivered' || order.status === 'cancelled') continue;
      const bucket = map.get(order.status);
      if (bucket) {
        bucket.push(order);
      }
    }

    map.forEach((list, status) => {
      map.set(status, sortOrdersList(list, sortBy, sortDirection, todayStr));
    });

    return map;
  }, [orders, todayStr, sortBy, sortDirection]);

  const pipelineSummary = useMemo(() => {
    let activeCount = 0;
    let urgentCount = 0;
    let overdueCount = 0;
    let totalRemaining = 0;
    const columnTotals = new Map<OrderStatus, { remaining: number; urgentOrLate: number }>();

    for (const s of PRODUCTION_STAGES) {
      const list = stageBuckets.get(s.status) || [];
      let colRemaining = 0;
      let colUrgentOrLate = 0;
      for (const ord of list) {
        activeCount++;
        const isLate = Boolean(ord.deliveryDate && ord.deliveryDate < todayStr);
        if (ord.isUrgent) urgentCount++;
        if (isLate) overdueCount++;
        if (ord.isUrgent || isLate) colUrgentOrLate++;
        const rem = (boardMetaById.financials.get(ord.id) || calculateOrderFinancials(ord)).remainingPrice;
        totalRemaining += rem;
        colRemaining += rem;
      }
      columnTotals.set(s.status, { remaining: colRemaining, urgentOrLate: colUrgentOrLate });
    }

    return { activeCount, urgentCount, overdueCount, totalRemaining, columnTotals };
  }, [stageBuckets, boardMetaById.financials, todayStr]);

  const activeMobileStageDef =
    PRODUCTION_STAGES.find((s) => s.status === mobileSelectedStage) || PRODUCTION_STAGES[0];
  const activeMobileOrders = stageBuckets.get(activeMobileStageDef.status) || [];
  const activeMobileLimit = getStageLimit(activeMobileStageDef.status);
  const visibleMobileOrders =
    activeMobileOrders.length > activeMobileLimit
      ? activeMobileOrders.slice(0, activeMobileLimit)
      : activeMobileOrders;

  const renderCard = (order: Order, stageDef: StageColumnDef) => (
    <BoardOrderCard
      key={order.id}
      order={order}
      stageDef={stageDef}
      fin={boardMetaById.financials.get(order.id) || calculateOrderFinancials(order)}
      schedule={
        boardMetaById.schedules.get(order.id) ||
        getDeliveryScheduleInfo(order.deliveryDate, order.status, todayStr)
      }
      currencySymbol={currencySymbol}
      whatsappEnabled={whatsappEnabled}
      isPhoneCopied={copiedPhoneId === order.id}
      onOpenOrder={handleOpenOrder}
      onUpdateStatus={onUpdateOrderStatus}
      onOpenQuickPos={onOpenQuickPos}
      onOpenBarcodeModal={onOpenBarcodeModal}
      onQuickWhatsApp={onQuickWhatsApp}
      onOpenWhatsAppModal={onOpenWhatsAppModal}
      onCopyPhone={handleCopyPhone}
    />
  );

  if (pipelineSummary.activeCount === 0) {
    return (
      <EmptyState
        icon={<Scissors className="w-5 h-5" />}
        backdropImage={ordersTailoringHeroImg}
        backdropAlt="طاولة قص وتفصيل الثياب الرجالية الفاخرة"
        title="لا توجد طلبيات نشطة في خط الإنتاج حالياً"
        description="ستظهر هنا جميع الطلبيات قيد التفصيل من الاستلام وحتى الجاهزية للتسليم لمتابعتها بضغطة واحدة."
        action={
          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={onOpenNewOrder}
          >
            تسجيل طلب تفصيل جديد
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact Serene Pipeline Summary Ribbon */}
      <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] px-4 py-3.5 sm:px-5 space-y-3 text-xs shadow-[0_3px_14px_-8px_rgba(30,43,51,0.08)] dark:shadow-[0_6px_18px_-10px_rgba(0,0,0,0.45)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-[#1E2B33] dark:text-[#E5D7BC] font-bold">
            <span>
              على خط الإنتاج:{' '}
              <strong className="text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums font-black">
                {pipelineSummary.activeCount}
              </strong>{' '}
              طلب
            </span>
            {pipelineSummary.urgentCount > 0 && (
              <>
                <span className="text-[#D1BC8E] dark:text-[#264B53]" aria-hidden="true">·</span>
                <span className="text-[#8E4F37] dark:text-[#E09F84] tabular-nums">
                  {pipelineSummary.urgentCount} مستعجل
                </span>
              </>
            )}
            {pipelineSummary.overdueCount > 0 && (
              <>
                <span className="text-[#D1BC8E] dark:text-[#264B53]" aria-hidden="true">·</span>
                <span className="text-[#B94A58] dark:text-[#E87E8B] tabular-nums font-black">
                  {pipelineSummary.overdueCount} متأخر عن الموعد
                </span>
              </>
            )}
          </div>
          <div className="text-[#7A6B50] dark:text-[#B9AD95] font-bold tabular-nums">
            ذمم خط الإنتاج:{' '}
            <strong className="text-[#A65C1B] dark:text-[#F0A85E] font-black">
              {formatNumber(pipelineSummary.totalRemaining)} {currencySymbol}
            </strong>
          </div>
        </div>

        {/* Proportional 5-stage pipeline load bar */}
        <div className="space-y-2">
          <div className="h-2.5 w-full rounded-full bg-[#F0E2C6] dark:bg-[#141E26] overflow-hidden flex gap-0.5 p-0.5">
            {PRODUCTION_STAGES.map((stage) => {
              const count = (stageBuckets.get(stage.status) || []).length;
              if (count === 0) return null;
              const pct = (count / pipelineSummary.activeCount) * 100;
              return (
                <div
                  key={stage.status}
                  style={{ width: `${pct}%` }}
                  title={`${stage.title}: ${count} طلب`}
                  className={`atelier-bar-segment h-full rounded-full ${stage.barColor}`}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10.5px] font-bold text-[#7A6B50] dark:text-[#B9AD95]">
            {PRODUCTION_STAGES.map((stage) => {
              const count = (stageBuckets.get(stage.status) || []).length;
              return (
                <span key={stage.status} className="inline-flex items-center gap-1.5 tabular-nums">
                  <span className={`w-2 h-2 rounded-full ${stage.barColor}`} />
                  <span>{stage.shortTitle}:</span>
                  <strong className="text-[#1E2B33] dark:text-[#F2F4F5] font-black">{count}</strong>
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mobile View (< lg): Touch Stage Selector + Focused Stage Stack */}
      <div className="lg:hidden space-y-3.5">
        <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl p-2 border border-[#DECDA6] dark:border-[#345E67]">
          <div className="grid grid-cols-2 sm:flex sm:flex-nowrap sm:overflow-x-auto no-scrollbar items-center gap-1.5">
            {PRODUCTION_STAGES.map((stage) => {
              const count = (stageBuckets.get(stage.status) || []).length;
              const isSelected = activeMobileStageDef.status === stage.status;
              const Icon = stage.icon;
              return (
                <button
                  key={stage.status}
                  type="button"
                  onClick={() => startTransition(() => setMobileSelectedStage(stage.status))}
                  className={`min-h-[44px] px-3 sm:px-3.5 rounded-xl flex items-center justify-between sm:justify-start gap-2 text-xs font-black whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#264B53] dark:bg-[#A65C1B] text-white border border-[#E08A3C]/70 shadow-xs'
                      : 'bg-[#F0E2C6]/65 dark:bg-[#141E26] text-[#1E2B33] dark:text-[#E5D7BC] border border-[#D1BC8E] dark:border-[#345E67]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{stage.shortTitle}</span>
                  </span>
                  <span
                    className={`min-w-[22px] h-5 px-1.5 rounded-md text-[10.5px] font-black flex items-center justify-center tabular-nums shrink-0 ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-[#FFFCF5] dark:bg-[#244951] text-[#7A6B50] dark:text-[#B9AD95]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile Active Stage 4K Editorial Spotlight */}
        <div className="relative h-[88px] rounded-2xl overflow-hidden border border-[#DECDA6] dark:border-[#345E67] bg-[#141E26] shadow-[0_10px_24px_-16px_rgba(20,30,38,0.55)]">
          <img
            src={activeMobileStageDef.coverImage}
            alt={activeMobileStageDef.coverAlt}
            loading="eager"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-85"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-l from-[#141E26]/92 via-[#1E2B33]/72 to-[#141E26]/35"
          />
          <div aria-hidden="true" className={`absolute top-0 inset-x-0 h-[2px] ${activeMobileStageDef.topStripe}`} />
          <div className="relative z-10 h-full px-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#1E2B33]/85 border border-[#E08A3C]/45 text-[#F0A85E] flex items-center justify-center shrink-0">
                <activeMobileStageDef.icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-black text-[#FFFCF5] truncate">
                  {activeMobileStageDef.title}
                </h3>
                <p className="text-[11px] font-semibold text-[#D5E1E6] tabular-nums">
                  المتبقي: {formatNumber((pipelineSummary.columnTotals.get(activeMobileStageDef.status)?.remaining) || 0)} {currencySymbol}
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-xl bg-[#141E26]/80 border border-[#E08A3C]/45 text-xs font-black text-[#F0A85E] tabular-nums shrink-0">
              {activeMobileOrders.length} طلب
            </span>
          </div>
        </div>

        <div className="space-y-3">
          {activeMobileOrders.length === 0 ? (
            <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-9 text-center text-xs font-semibold text-[#7A6B50] dark:text-[#B9AD95]">
              لا توجد طلبيات حالياً في مرحلة «{activeMobileStageDef.title}».
            </div>
          ) : (
            <>
              {visibleMobileOrders.map((ord) => renderCard(ord, activeMobileStageDef))}
              {activeMobileOrders.length > visibleMobileOrders.length && (
                <button
                  type="button"
                  onClick={() =>
                    handleLoadMoreStage(activeMobileStageDef.status, activeMobileOrders.length)
                  }
                  className="w-full py-2.5 px-3 rounded-xl bg-[#FFFCF5] dark:bg-[#244951] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] border border-[#D1BC8E] dark:border-[#345E67] text-xs font-black text-[#264B53] dark:text-[#F0A85E] transition-colors cursor-pointer"
                >
                  عرض المزيد ({activeMobileOrders.length - visibleMobileOrders.length} طلب إضافي)
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Desktop View (lg+): Serene 5-Column RTL Production Studio */}
      <div className="hidden lg:grid lg:grid-cols-5 gap-3.5 items-start">
        {PRODUCTION_STAGES.map((stage) => {
          const list = stageBuckets.get(stage.status) || [];
          const stageLimit = getStageLimit(stage.status);
          const visibleList = list.length > stageLimit ? list.slice(0, stageLimit) : list;
          const remainingCount = list.length - visibleList.length;
          const colTotals = pipelineSummary.columnTotals.get(stage.status) || {
            remaining: 0,
            urgentOrLate: 0,
          };
          const Icon = stage.icon;

          return (
            <section
              key={stage.status}
              aria-label={stage.title}
              className="bg-[#F0E2C6]/55 dark:bg-[#141E26]/92 rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] p-2.5 flex flex-col gap-3 min-h-[380px]"
            >
              {/* Luxury 4K Craft Vignette Column Header */}
              <div className="group/col relative bg-[#FFFCF5] dark:bg-[#244951] rounded-xl border border-[#DECDA6] dark:border-[#345E67] overflow-hidden shadow-[0_6px_18px_-10px_rgba(20,30,38,0.28)]">
                <div className="relative h-[74px] w-full overflow-hidden bg-[#141E26]">
                  <img
                    src={stage.coverImage}
                    alt={stage.coverAlt}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover object-center opacity-88 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/col:scale-[1.06]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#141E26]/94 via-[#1E2B33]/58 to-[#141E26]/22"
                  />
                  <div aria-hidden="true" className={`absolute top-0 inset-x-0 h-[2px] ${stage.topStripe}`} />
                  <div className="absolute inset-x-2.5 bottom-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-[#1E2B33]/85 border border-[#E08A3C]/45 text-[#F0A85E] flex items-center justify-center shrink-0">
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <h3 className="text-xs font-black text-[#FFFCF5] truncate drop-shadow-xs">
                        {stage.title}
                      </h3>
                    </div>
                    <span className="px-2 py-0.5 rounded-lg bg-[#141E26]/85 border border-[#E08A3C]/45 text-[11px] font-black text-[#F0A85E] tabular-nums leading-none shrink-0 backdrop-blur-[2px]">
                      {list.length}
                    </span>
                  </div>
                </div>
                <div className="px-3 py-2 flex items-center justify-between gap-1.5 text-[10.5px] font-bold text-[#6F6046] dark:text-[#C5D2D8] tabular-nums bg-[#FFFCF5] dark:bg-[#244951]">
                  <span>المتبقي: {formatNumber(colTotals.remaining)} {currencySymbol}</span>
                  {colTotals.urgentOrLate > 0 && (
                    <span className="text-[#B94A58] dark:text-[#E87E8B] font-black">
                      {colTotals.urgentOrLate} أولوية
                    </span>
                  )}
                </div>
              </div>

              {/* Column Cards */}
              <div className="space-y-3 flex-1">
                {list.length === 0 ? (
                  <div className="rounded-xl border border-[#DECDA6]/80 dark:border-[#345E67]/75 bg-[#FFFCF5]/55 dark:bg-[#1E2B33]/45 py-12 px-3 text-center text-[11px] font-medium text-[#7A6B50] dark:text-[#A9B7C0]">
                    لا توجد طلبات في هذه المرحلة
                  </div>
                ) : (
                  <>
                    {visibleList.map((order) => renderCard(order, stage))}
                    {remainingCount > 0 && (
                      <button
                        type="button"
                        onClick={() => handleLoadMoreStage(stage.status, list.length)}
                        className="w-full py-2.5 px-3 rounded-xl bg-[#FFFCF5] dark:bg-[#244951] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] border border-[#D1BC8E] dark:border-[#345E67] text-[11px] font-black text-[#264B53] dark:text-[#F0A85E] transition-colors cursor-pointer"
                      >
                        عرض المزيد (+{remainingCount})
                      </button>
                    )}
                  </>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
