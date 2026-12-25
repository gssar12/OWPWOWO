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
import ordersTailoringHeroImg from '../assets/images/orders_tailoring_hero_v2_1798130217626.jpg';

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
  icon: React.FC<{ className?: string }>;
}

const PRODUCTION_STAGES: StageColumnDef[] = [
  {
    status: 'received',
    title: 'استلام وتجهيز',
    shortTitle: 'استلام',
    nextStatus: 'cutting',
    nextLabel: 'بدء القص',
    accentText: 'text-amber-700 dark:text-amber-400',
    topStripe: 'bg-gradient-to-l from-amber-500 to-amber-400/50',
    barColor: 'bg-amber-500',
    icon: ClipboardList,
  },
  {
    status: 'cutting',
    title: 'مرحلة القص',
    shortTitle: 'القص',
    nextStatus: 'sewing',
    nextLabel: 'نقل للخياطة',
    accentText: 'text-[#154A52] dark:text-[#78D3DC]',
    topStripe: 'bg-gradient-to-l from-[#154A52] to-[#3B8B96]/60',
    barColor: 'bg-[#154A52] dark:bg-[#2C8894]',
    icon: Scissors,
  },
  {
    status: 'sewing',
    title: 'قيد الخياطة',
    shortTitle: 'الخياطة',
    nextStatus: 'fitting',
    nextLabel: 'تحويل للبروفة',
    accentText: 'text-[#1E616B] dark:text-[#78D3DC]',
    topStripe: 'bg-gradient-to-l from-[#1E616B] to-[#52BFC9]/55',
    barColor: 'bg-[#1E616B] dark:bg-[#3B9BA6]',
    icon: Sparkles,
  },
  {
    status: 'fitting',
    title: 'جاهز للبروفة',
    shortTitle: 'البروفة',
    nextStatus: 'ready',
    nextLabel: 'اعتماد الجاهزية',
    accentText: 'text-[#9E4F1B] dark:text-[#F0B173]',
    topStripe: 'bg-gradient-to-l from-[#B55E24] to-[#E5944D]/55',
    barColor: 'bg-[#806237] dark:bg-[#C4A265]',
    icon: Clock,
  },
  {
    status: 'ready',
    title: 'جاهز للتسليم',
    shortTitle: 'جاهز',
    nextStatus: 'delivered',
    nextLabel: 'تأكيد التسليم',
    accentText: 'text-emerald-700 dark:text-emerald-300',
    topStripe: 'bg-gradient-to-l from-emerald-500 to-emerald-400/50',
    barColor: 'bg-emerald-500',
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
    ? order.fabricLocation.trim().startsWith('رف')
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
      className={`atelier-row-card group relative rounded-[18px] bg-gradient-to-b from-[#FEFCF7] via-[#FBF7EE] to-[#F6EFE1] dark:from-[#1B2C36] dark:via-[#17262F] dark:to-[#132028] border overflow-hidden cursor-pointer transition-[transform,border-color,box-shadow] duration-200 ease-out motion-reduce:transition-none motion-reduce:hover:translate-y-0 hover:-translate-y-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.46),0_3px_12px_-7px_rgba(21,36,44,0.1)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_6px_18px_-10px_rgba(0,0,0,0.45)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.56),0_12px_24px_-14px_rgba(21,74,82,0.18)] dark:hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.055),0_16px_30px_-14px_rgba(0,0,0,0.65)] ${
        isOverdue
          ? 'border-rose-400/70 dark:border-rose-500/45 hover:border-rose-500/90'
          : schedule.isDueToday
          ? 'border-amber-500/70 dark:border-amber-400/45 hover:border-amber-500/90'
          : 'border-[#DFD2BA]/95 dark:border-[#283E49]/95 hover:border-[#CC7233]/65 dark:hover:border-[#E5944D]/60'
      }`}
    >
      {(isOverdue || schedule.isDueToday || order.isUrgent) ? (
        <div
          aria-hidden="true"
          className={`h-[2px] w-full ${
            isOverdue
              ? 'bg-gradient-to-l from-rose-500/85 via-rose-400/70 to-transparent'
              : 'bg-gradient-to-l from-[#CC7233] via-[#E5944D]/80 to-transparent'
          }`}
        />
      ) : order.status === 'ready' ? (
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-l from-emerald-500/75 via-emerald-400/45 to-transparent"
        />
      ) : (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-6 h-[1.5px] bg-gradient-to-l from-transparent via-[#CC7233]/55 dark:via-[#F0B173]/45 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"
        />
      )}

      {/* 1. Identity Header (Full-width legible client name + order tag + garment) */}
      <div className="p-3.5 pb-2.5 space-y-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <OrderFabricSwatch order={order} size="sm" />
          <div className="min-w-0 flex-1">
            <div
              className="text-[13px] font-black text-[#121920] dark:text-white group-hover:text-[#154A52] dark:group-hover:text-[#F5C794] transition-colors truncate leading-snug"
              title={order.clientName}
            >
              {order.clientName}
            </div>
            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
              <bdi
                dir="ltr"
                className="font-mono inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#EFE6D4]/85 dark:bg-[#0F1B23]/85 border border-[#DFD2BA]/80 dark:border-[#293E4A] text-[#9E4F1B] dark:text-[#F0B173] text-[10px] font-black tabular-nums shrink-0"
              >
                #{order.orderNumber}
              </bdi>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-bold shrink-0 ${
                  yalak
                    ? 'text-[#154A52] dark:text-[#78D3DC]'
                    : shirt
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : suit
                    ? 'text-[#154A52] dark:text-[#78D3DC]'
                    : pants
                    ? 'text-[#9E4F1B] dark:text-[#F0B173]'
                    : 'text-[#9E4F1B] dark:text-[#F0B173]'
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
                <Flame className="w-3 h-3 shrink-0" />
                <span>مستعجل</span>
                <span className="text-[#CFC2AB] dark:text-[#354B56]" aria-hidden="true">·</span>
              </span>
            )}
            <span className="truncate font-semibold">{specParts.join(' · ') || order.garmentType}</span>
          </div>

          {craftSignature && (
            <div className="text-[10.5px] font-medium text-[#694E28] dark:text-[#F0B173] truncate">
              {craftSignature}
            </div>
          )}

          {suit && order.suitDetails && (
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px]">
              {getSuitPieceList(order.suitDetails).map((piece) => (
                <span
                  key={piece.key}
                  className="inline-flex items-center gap-1 text-[#5C5347] dark:text-[#C5CDD2] font-bold"
                >
                  <span>{piece.label}:</span>
                  <span className="text-[#154A52] dark:text-[#78D3DC] font-black">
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
              className="inline-flex items-center gap-1 text-[#6B6254] dark:text-[#93A1AA] hover:text-[#154A52] dark:hover:text-[#F0B173] tabular-nums font-medium min-w-0 truncate cursor-pointer transition-colors"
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
            className={`font-black tabular-nums shrink-0 ${
              fin.remainingPrice > 0
                ? 'text-[#A8531B] dark:text-[#F5C794]'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {fin.remainingPrice > 0
              ? `متبقي ${fin.remainingPrice.toLocaleString()} ${currencySymbol}`
              : 'مسدد ✓'}
          </span>
        </div>

        <div className="h-[2.5px] w-full rounded-full bg-[#E5D9C3] dark:bg-[#223540] overflow-hidden">
          <div
            className={`h-full rounded-full transition-[width] duration-300 ${
              fin.remainingPrice === 0
                ? 'bg-emerald-500'
                : 'bg-gradient-to-l from-[#CC7233] to-[#F0B173]'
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
                ? 'text-[#A8531B] dark:text-[#F5C794]'
                : schedule.tone === 'sky'
                ? 'text-[#154A52] dark:text-[#78D3DC]'
                : 'text-[#5C5347] dark:text-[#C5CDD2]'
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
          className="text-xs min-h-[38px] rounded-xl shadow-[0_4px_12px_-5px_rgba(21,74,82,0.45)] dark:shadow-[0_4px_12px_-5px_rgba(204,114,51,0.45)]"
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
                className="flex-1 min-h-[34px] rounded-xl hover:bg-amber-50/90 dark:hover:bg-amber-500/15 text-[#9E4F1B] dark:text-[#F0B173] flex items-center justify-center cursor-pointer transition-colors"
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
                className="flex-1 min-h-[34px] rounded-xl hover:bg-[#EAE0CC] dark:hover:bg-[#233742] text-[#154A52] dark:text-[#F0B173] flex items-center justify-center cursor-pointer transition-colors"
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
        icon={<Atelier3DShears className="w-7 h-7" />}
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
      <div className="bg-gradient-to-b from-[#FEFCF7] to-[#F6EFE1] dark:from-[#1A2A33] dark:to-[#15232B] rounded-2xl border border-[#DFD2BA]/95 dark:border-[#283D47] px-4 py-3.5 sm:px-5 space-y-3 text-xs shadow-[0_3px_14px_-8px_rgba(21,27,31,0.08)] dark:shadow-[0_6px_18px_-10px_rgba(0,0,0,0.45)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-[#4C555C] dark:text-[#C8D6DF] font-bold">
            <span>
              على خط الإنتاج:{' '}
              <strong className="text-[#121920] dark:text-white tabular-nums font-black">
                {pipelineSummary.activeCount}
              </strong>{' '}
              طلب
            </span>
            {pipelineSummary.urgentCount > 0 && (
              <>
                <span className="text-[#CFC2AB] dark:text-[#354B56]" aria-hidden="true">·</span>
                <span className="text-rose-700 dark:text-rose-400 tabular-nums">
                  {pipelineSummary.urgentCount} مستعجل
                </span>
              </>
            )}
            {pipelineSummary.overdueCount > 0 && (
              <>
                <span className="text-[#CFC2AB] dark:text-[#354B56]" aria-hidden="true">·</span>
                <span className="text-rose-700 dark:text-rose-400 tabular-nums font-black">
                  {pipelineSummary.overdueCount} متأخر عن الموعد
                </span>
              </>
            )}
          </div>
          <div className="text-[#5C5347] dark:text-[#B4C4CE] font-bold tabular-nums">
            ذمم خط الإنتاج:{' '}
            <strong className="text-[#A8531B] dark:text-[#F5C794] font-black">
              {pipelineSummary.totalRemaining.toLocaleString()} {currencySymbol}
            </strong>
          </div>
        </div>

        {/* Proportional 5-stage pipeline load bar */}
        <div className="space-y-2">
          <div className="h-2.5 w-full rounded-full bg-[#E8DEC9] dark:bg-[#0E1A22] overflow-hidden flex gap-0.5 p-0.5">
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
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10.5px] font-bold text-[#6B6254] dark:text-[#93A1AA]">
            {PRODUCTION_STAGES.map((stage) => {
              const count = (stageBuckets.get(stage.status) || []).length;
              return (
                <span key={stage.status} className="inline-flex items-center gap-1.5 tabular-nums">
                  <span className={`w-2 h-2 rounded-full ${stage.barColor}`} />
                  <span>{stage.shortTitle}:</span>
                  <strong className="text-[#121920] dark:text-white font-black">{count}</strong>
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mobile View (< lg): Touch Stage Selector + Focused Stage Stack */}
      <div className="lg:hidden space-y-3.5">
        <div className="bg-gradient-to-b from-[#FEFCF7] to-[#F6EFE1] dark:from-[#1A2A33] dark:to-[#15232B] rounded-2xl p-2 border border-[#DFD2BA]/95 dark:border-[#283D47]">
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
                      ? 'bg-[#154A52] dark:bg-[#85673B] text-white border border-[#154A52] dark:border-[#C4A265] shadow-xs'
                      : 'bg-[#F3EBD9]/80 dark:bg-[#0E1A22] text-[#252D33] dark:text-[#C8D6DF] border border-[#DFD2BA] dark:border-[#283D47]'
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
                        : 'bg-[#E6DAC4] dark:bg-[#1E313B] text-[#5C5347] dark:text-[#A4B6C2]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          {activeMobileOrders.length === 0 ? (
            <div className="bg-[#FAF5EA] dark:bg-[#17262F] rounded-2xl border border-dashed border-[#D6C7AC] dark:border-[#2C424E] p-9 text-center text-xs font-semibold text-[#6B6254] dark:text-[#93A1AA]">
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
                  className="w-full py-2.5 px-3 rounded-xl bg-[#FEFCF7] dark:bg-[#17262F] hover:bg-[#EFE5D2] dark:hover:bg-[#223540] border border-[#DACDB5] dark:border-[#2C424E] text-xs font-black text-[#154A52] dark:text-[#F0B173] transition-colors cursor-pointer"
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
              className="bg-[#EFE7D6]/65 dark:bg-[#0D1820]/85 rounded-2xl border border-[#DFD2BA]/90 dark:border-[#223540] p-2.5 flex flex-col gap-3 min-h-[360px]"
            >
              {/* Column Header */}
              <div className="relative bg-gradient-to-b from-[#FEFCF7] to-[#F7F1E4] dark:from-[#1B2C36] dark:to-[#15232B] rounded-xl border border-[#DFD2BA]/90 dark:border-[#293E4A] overflow-hidden shadow-[0_2px_8px_-5px_rgba(21,27,31,0.08)]">
                <div aria-hidden="true" className={`h-[2.5px] w-full ${stage.topStripe}`} />
                <div className="px-3 py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${stage.accentText}`} />
                      <h3 className="text-xs font-black text-[#121920] dark:text-white truncate">
                        {stage.title}
                      </h3>
                    </div>
                    <span className="px-2 py-0.5 rounded-lg bg-[#EFE6D4]/90 dark:bg-[#0F1B23] border border-[#DFD2BA]/80 dark:border-[#293E4A] text-[11px] font-black text-[#5C5347] dark:text-[#C8D6DF] tabular-nums leading-none shrink-0">
                      {list.length}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1.5 text-[10.5px] text-[#6B6254] dark:text-[#8CA0AC] tabular-nums">
                    <span>المتبقي: {colTotals.remaining.toLocaleString()} {currencySymbol}</span>
                    {colTotals.urgentOrLate > 0 && (
                      <span className="text-rose-700 dark:text-rose-400 font-black">
                        {colTotals.urgentOrLate} أولوية
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Column Cards */}
              <div className="space-y-3 flex-1">
                {list.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D6C7AC]/85 dark:border-[#263A45] py-12 px-3 text-center text-[11px] font-medium text-[#7D7261] dark:text-[#7D8F9B]">
                    لا توجد طلبات في هذه المرحلة
                  </div>
                ) : (
                  <>
                    {visibleList.map((order) => renderCard(order, stage))}
                    {remainingCount > 0 && (
                      <button
                        type="button"
                        onClick={() => handleLoadMoreStage(stage.status, list.length)}
                        className="w-full py-2.5 px-3 rounded-xl bg-[#FEFCF7] dark:bg-[#17262F] hover:bg-[#EFE5D2] dark:hover:bg-[#223540] border border-[#DACDB5] dark:border-[#2C424E] text-[11px] font-black text-[#154A52] dark:text-[#F0B173] transition-colors cursor-pointer"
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
