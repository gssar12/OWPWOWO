import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CreditCard,
  DollarSign,
  Edit3,
  Flame,
  GraduationCap,
  Layers,
  Palette,
  Phone,
  Printer,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { Order, OrderStatus, TailorShop, User } from '../types';
import {
  analyzeGraduationMembers,
  getDaysUntilIsoDate,
  getGraduationKitLabels,
  getGraduationSafeStartDate,
  getLocalTodayIsoDate,
} from '../utils/graduationOrder';
import { resolveThreadColor } from '../utils/graduationPreview';
import { getGraduationDesignSummaryItems } from '../data/graduationOptions';
import { normalizeArabicText } from '../utils/searchUtils';
import { calculateOrderFinancials } from '../utils/orderFinancials';
import { getCurrencySymbol } from '../utils/currency';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { Button, ModalShell, StatusBadge } from './ui/DesignSystem';
import { ConfirmDialogModal } from './ui/ConfirmDialogModal';
import { GraduationMembersPanel } from './GraduationMembersPanel';
import { GraduationPreviewSVG } from './GraduationPreviewSVG';

interface GraduationOrderDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
  shop: TailorShop;
  currentUser?: User | null;
  onEditOrder: (order: Order) => void;
  onUpdateStatus: (orderId: string, status: OrderStatus) => void;
  onOpenQuickPos?: (order: Order) => void;
  onPrintReceipt?: (order: Order) => void;
  onDeleteOrder?: (orderId: string) => void;
}

const STAGE_SEQUENCE: OrderStatus[] = [
  'received',
  'cutting',
  'sewing',
  'fitting',
  'ready',
  'delivered',
];

export const GraduationOrderDetailModal: React.FC<GraduationOrderDetailModalProps> = ({
  isOpen,
  onClose,
  order,
  shop,
  currentUser,
  onEditOrder,
  onUpdateStatus,
  onOpenQuickPos,
  onPrintReceipt,
  onDeleteOrder,
}) => {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const currency = getCurrencySymbol();
  const canDelete = !currentUser || currentUser.role === 'owner';

  const gd = order?.graduationDetails;
  const kitLabels = useMemo(() => getGraduationKitLabels(gd?.components), [gd?.components]);
  const designSummaryItems = useMemo(
    () => getGraduationDesignSummaryItems(gd?.design, gd?.components),
    [gd?.design, gd?.components]
  );
  const resolvedThread = useMemo(() => resolveThreadColor(gd?.threadColor), [gd?.threadColor]);
  const membersList = useMemo(
    () => (Array.isArray(gd?.members) ? gd!.members! : []),
    [gd?.members]
  );
  const membersAnalysis = useMemo(
    () => analyzeGraduationMembers(membersList, normalizeArabicText),
    [membersList]
  );
  const safeStartDate = useMemo(
    () => getGraduationSafeStartDate(gd?.ceremonyDate),
    [gd?.ceremonyDate]
  );
  const daysUntilSafeStart = useMemo(
    () => (safeStartDate ? getDaysUntilIsoDate(safeStartDate, getLocalTodayIsoDate()) : null),
    [safeStartDate]
  );
  const isActive = Boolean(order && order.status !== 'delivered' && order.status !== 'cancelled');
  const isPastSafeStart = isActive && daysUntilSafeStart !== null && daysUntilSafeStart < 0;

  if (!order) return null;

  const quantity = Math.max(1, Number(gd?.quantity) || 1);
  const fabricSourceLabel =
    order.fabricSource === 'inventory' ? 'من مخزون المشغل' : 'قماش من العميل';
  const fabricDetailsLabel =
    order.fabricSource === 'inventory' && order.inventoryFabricName
      ? `${order.inventoryFabricName}${order.inventoryFabricColorName ? ` - ${order.inventoryFabricColorName}` : ''}`
      : order.fabricDetails?.trim() || 'تفصيل لبس تخرج';

  const financials = calculateOrderFinancials(order);
  const currentStageIdx = STAGE_SEQUENCE.indexOf(order.status);
  const nextStage =
    currentStageIdx >= 0 && currentStageIdx < STAGE_SEQUENCE.length - 1
      ? STAGE_SEQUENCE[currentStageIdx + 1]
      : null;
  const nextStageLabel = nextStage
    ? (ORDER_STATUS_CONFIG as Record<string, { label?: string }>)[nextStage]?.label || nextStage
    : null;
  const currentStatusLabel =
    (ORDER_STATUS_CONFIG as Record<string, { label?: string }>)[order.status]?.label || order.status;

  const shopLabel = shop.name?.trim().startsWith('مشغل')
    ? shop.name.trim()
    : `مشغل ${shop.name}`;

  return (
    <>
      <ModalShell
        isOpen={isOpen}
        onClose={onClose}
        size="4xl"
        mobileFullScreen
        headerTone="navy"
        icon={<GraduationCap className="w-5 h-5 text-[#F0B173]" />}
        title={`طلب لبس تخرج #${order.orderNumber}`}
        subtitle={`${shopLabel} · ${order.clientName}${gd?.batchName ? ` · ${gd.batchName}` : ''}`}
        badge={
          <div className="flex items-center gap-1.5 flex-wrap">
            <StatusBadge tone="sky" size="xs">
              {currentStatusLabel}
            </StatusBadge>
            {order.isUrgent && (
              <StatusBadge tone="rose" size="xs" icon={<Flame className="w-3 h-3" />}>
                مستعجل
              </StatusBadge>
            )}
          </div>
        }
        bodyClassName="p-4 sm:p-5 space-y-4 bg-[#EFE6D4] dark:bg-[#101C24]"
        footer={
          <div className="w-full flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 w-full sm:w-auto">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onClose();
                  onEditOrder(order);
                }}
                leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                className="flex-1 sm:flex-initial min-h-[38px] px-2.5 justify-center"
              >
                تعديل
              </Button>
              {onOpenQuickPos && financials.remainingPrice > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onOpenQuickPos(order);
                  }}
                  leftIcon={<CreditCard className="w-3.5 h-3.5 text-[#CC7233] dark:text-[#F0B173]" />}
                  className="flex-1 sm:flex-initial min-h-[38px] px-2.5 justify-center"
                >
                  <span className="sm:hidden">تحصيل</span>
                  <span className="hidden sm:inline">تحصيل المتبقي</span>
                </Button>
              )}
              {onPrintReceipt && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onPrintReceipt(order)}
                  leftIcon={<Printer className="w-3.5 h-3.5" />}
                  className="min-h-[38px] px-2.5 shrink-0"
                >
                  طباعة
                </Button>
              )}
              {canDelete && onDeleteOrder && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  aria-label="حذف الطلب"
                  title="حذف الطلب"
                  className="min-h-[38px] min-w-[38px] sm:px-2.5 rounded-xl border border-rose-300 dark:border-rose-500/40 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold flex items-center justify-center gap-1 shrink-0 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">حذف</span>
                </button>
              )}
            </div>

            {nextStage && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => onUpdateStatus(order.id, nextStage)}
                rightIcon={<ArrowLeft className="w-4 h-4" />}
                className="w-full sm:w-auto min-h-[42px] sm:min-h-[38px] px-4 font-black justify-center"
              >
                نقل إلى: {nextStageLabel}
              </Button>
            )}
          </div>
        }
      >
        {/* Top Row: Stage Progress */}
        <section className="rounded-2xl border border-[#DFD2BA] dark:border-[#2C424D] bg-[#FAF5EA] dark:bg-[#16252E] p-3.5 sm:p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-black text-[#151B1F] dark:text-white">
              مرحلة التنفيذ
            </span>
            <span className="text-[#5C5346] dark:text-[#98ACB8] font-bold">
              {currentStatusLabel}
            </span>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:grid sm:grid-cols-3 lg:grid-cols-6">
            {STAGE_SEQUENCE.map((stage, idx) => {
              const label =
                (ORDER_STATUS_CONFIG as Record<string, { label?: string }>)[stage]?.label || stage;
              const isCurrent = order.status === stage;
              const isDone = currentStageIdx > idx;
              return (
                <button
                  key={stage}
                  type="button"
                  onClick={() => onUpdateStatus(order.id, stage)}
                  aria-pressed={isCurrent}
                  className={`shrink-0 whitespace-nowrap min-h-[38px] px-3 sm:px-2 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#CC7233] ${
                    isCurrent
                      ? 'bg-[#154A52] text-white border-[#154A52] dark:border-[#52BFC9]/60 shadow-2xs'
                      : isDone
                      ? 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/30'
                      : 'bg-[#F3EBD9] dark:bg-[#101C24] text-[#5C5346] dark:text-[#98ACB8] border-[#DFD2BA] dark:border-[#2C424D] hover:border-[#CC7233]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Safe Start Warning if past */}
        {safeStartDate && (
          <div
            role={isPastSafeStart ? 'status' : undefined}
            className={`rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold tabular-nums ${
              isPastSafeStart
                ? 'bg-amber-500/14 border border-amber-500/35 text-amber-900 dark:text-amber-200'
                : 'bg-[#154A52]/8 dark:bg-[#52BFC9]/12 border border-[#154A52]/20 dark:border-[#52BFC9]/25 text-[#154A52] dark:text-[#78D3DC]'
            }`}
          >
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>آخر موعد آمن للبدء (قبل الحفل بـ 14 يوماً): <bdi dir="ltr">{safeStartDate}</bdi></span>
            </span>
            {isPastSafeStart && (
              <span className="font-semibold">
                مضى الموعد الآمن للبدء — يُفضّل المتابعة سريعاً
              </span>
            )}
          </div>
        )}

        {/* Full-Width Preview Showcase on Top + Structured Details Grid Underneath */}
        <div className="space-y-4">
          <div className="w-full">
            <GraduationPreviewSVG
              components={gd?.components}
              design={gd?.design}
              sashEmbroideryText={gd?.sashEmbroideryText}
              threadColor={gd?.threadColor}
              batchName={gd?.batchName}
              quantity={Math.max(1, Number(gd?.quantity) || 1)}
              members={gd?.members}
              showStudioControls
              wideShowcase
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
            {/* 1. العميل والمقاسات */}
            <section className="rounded-2xl border border-[#DFD2BA] dark:border-[#2C424D] bg-[#FAF5EA] dark:bg-[#16252E] p-4 space-y-2.5 text-xs">
              <h3 className="text-sm font-black text-[#151B1F] dark:text-white flex items-center gap-2">
                <UserIcon className="w-4 h-4 text-[#CC7233] dark:text-[#F0B173]" />
                <span>1. العميل والمقاسات</span>
              </h3>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#5C5346] dark:text-[#98ACB8]">العميل</span>
                  <span className="font-black text-[#151B1F] dark:text-white">{order.clientName}</span>
                </div>
                {order.clientPhone && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#5C5346] dark:text-[#98ACB8] flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5" />
                      الجوال
                    </span>
                    <span className="font-mono font-bold text-[#151B1F] dark:text-white tabular-nums" dir="ltr">
                      {order.clientPhone}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 tabular-nums">
                  <span className="text-[#5C5346] dark:text-[#98ACB8]">الكمية واكتمال المقاسات</span>
                  <span className="font-black text-[#151B1F] dark:text-white">
                    {membersAnalysis.completedCount} من {quantity} قطعة
                  </span>
                </div>
              </div>
            </section>

            {/* 2. الموديل والتصميم والتطريز */}
            <section className="rounded-2xl border border-[#DFD2BA] dark:border-[#2C424D] bg-[#FAF5EA] dark:bg-[#16252E] p-4 space-y-2.5 text-xs">
              <h3 className="text-sm font-black text-[#151B1F] dark:text-white flex items-center gap-2">
                <Palette className="w-4 h-4 text-[#CC7233] dark:text-[#F0B173]" />
                <span>2. الموديل والتصميم والتطريز</span>
              </h3>

              {kitLabels.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {kitLabels.map((lbl) => (
                    <span
                      key={lbl}
                      className="px-2.5 py-1 rounded-lg bg-[#154A52]/10 dark:bg-[#52BFC9]/15 border border-[#154A52]/20 dark:border-[#52BFC9]/30 text-[#154A52] dark:text-[#78D3DC] text-[11.5px] font-bold"
                    >
                      {lbl}
                    </span>
                  ))}
                </div>
              )}

              <div className="space-y-2 pt-0.5">
                {gd?.sashEmbroideryText && (
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-[#5C5346] dark:text-[#98ACB8] shrink-0">نص تطريز الوشاح</span>
                    <span className="font-black text-[#151B1F] dark:text-white text-left break-words">
                      {gd.sashEmbroideryText}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#5C5346] dark:text-[#98ACB8]">لون خيط التطريز</span>
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#151B1F] dark:text-white">
                    <span
                      className="w-3 h-3 rounded-full border border-black/15 dark:border-white/25"
                      style={{ backgroundColor: resolvedThread.hex }}
                      aria-hidden="true"
                    />
                    {gd?.threadColor?.trim() || resolvedThread.label}
                  </span>
                </div>
                {gd?.batchName && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#5C5346] dark:text-[#98ACB8]">الجهة / الدفعة</span>
                    <span className="font-bold text-[#151B1F] dark:text-white">{gd.batchName}</span>
                  </div>
                )}
              </div>

              {designSummaryItems.length > 0 && (
                <div className="pt-2.5 mt-1 border-t border-[#E3D6BF] dark:border-[#263A44] grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                  {designSummaryItems.map((item) => (
                    <div key={item.key} className="flex items-center justify-between gap-2">
                      <span className="text-[#5C5346] dark:text-[#98ACB8]">{item.label}</span>
                      <span className="font-bold text-[#151B1F] dark:text-white truncate">{item.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 3. القماش */}
            <section className="rounded-2xl border border-[#DFD2BA] dark:border-[#2C424D] bg-[#FAF5EA] dark:bg-[#16252E] p-4 space-y-2.5 text-xs">
              <h3 className="text-sm font-black text-[#151B1F] dark:text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#CC7233] dark:text-[#F0B173]" />
                <span>3. القماش</span>
              </h3>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#5C5346] dark:text-[#98ACB8]">المصدر</span>
                  <span className="font-black text-[#151B1F] dark:text-white">{fabricSourceLabel}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#5C5346] dark:text-[#98ACB8]">التفاصيل</span>
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#151B1F] dark:text-white text-left break-words">
                    {order.inventoryFabricColorHex && (
                      <span
                        className="w-3 h-3 rounded-full border border-black/15 dark:border-white/25 shrink-0"
                        style={{ backgroundColor: order.inventoryFabricColorHex }}
                        aria-hidden="true"
                      />
                    )}
                    {fabricDetailsLabel}
                  </span>
                </div>
                {typeof order.fabricMeters === 'number' && order.fabricMeters > 0 && (
                  <div className="flex items-center justify-between gap-2 tabular-nums">
                    <span className="text-[#5C5346] dark:text-[#98ACB8]">الأمتار</span>
                    <span className="font-bold text-[#151B1F] dark:text-white">
                      {order.fabricMeters} متر
                    </span>
                  </div>
                )}
                {order.fabricLocation && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#5C5346] dark:text-[#98ACB8]">مكان الحفظ</span>
                    <span className="font-bold text-[#151B1F] dark:text-white">
                      {order.fabricLocation}
                    </span>
                  </div>
                )}
              </div>
            </section>

            {/* 4. السعر والمواعيد */}
            <section className="rounded-2xl border border-[#DFD2BA] dark:border-[#2C424D] bg-[#FAF5EA] dark:bg-[#16252E] p-4 space-y-3 text-xs">
              <h3 className="text-sm font-black text-[#151B1F] dark:text-white flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-[#CC7233] dark:text-[#F0B173]" />
                <span>4. السعر والمواعيد</span>
              </h3>

              <div className="space-y-2 tabular-nums">
                {gd?.ceremonyDate && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#5C5346] dark:text-[#98ACB8] flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      تاريخ الحفل
                    </span>
                    <span className="font-black text-[#151B1F] dark:text-white">
                      <bdi dir="ltr">{gd.ceremonyDate}</bdi>
                    </span>
                  </div>
                )}
                {safeStartDate && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#5C5346] dark:text-[#98ACB8] flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 text-[#CC7233]" />
                      آخر موعد آمن للبدء
                    </span>
                    <span className="font-bold text-[#151B1F] dark:text-white">
                      <bdi dir="ltr">{safeStartDate}</bdi>
                    </span>
                  </div>
                )}
                {order.receivedDate && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#5C5346] dark:text-[#98ACB8]">تاريخ الاستلام</span>
                    <span className="font-bold text-[#151B1F] dark:text-white">
                      <bdi dir="ltr">{order.receivedDate}</bdi>
                    </span>
                  </div>
                )}
                {order.fittingDate && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#5C5346] dark:text-[#98ACB8]">موعد البروفة</span>
                    <span className="font-bold text-[#151B1F] dark:text-white">
                      <bdi dir="ltr">{order.fittingDate}</bdi>
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#5C5346] dark:text-[#98ACB8]">موعد التسليم</span>
                  <span className="font-bold text-[#151B1F] dark:text-white">
                    {order.deliveryDate ? <bdi dir="ltr">{order.deliveryDate}</bdi> : 'غير محدد'}
                  </span>
                </div>
              </div>

              <div className="pt-2.5 border-t border-[#E3D6BF] dark:border-[#263A44] space-y-2 tabular-nums">
                {typeof gd?.bulkDiscountPct === 'number' && gd.bulkDiscountPct > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#5C5346] dark:text-[#98ACB8]">خصم الكمية</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      {gd.bulkDiscountPct}%
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-[#5C5346] dark:text-[#98ACB8]">الإجمالي</span>
                  <span className="font-black text-[#151B1F] dark:text-white">
                    {financials.totalPrice} {currency}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#5C5346] dark:text-[#98ACB8]">المدفوع / العربون</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    {financials.totalPaid} {currency}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1.5 border-t border-[#E3D6BF] dark:border-[#263A44]">
                  <span className="font-bold text-[#151B1F] dark:text-white">المتبقي</span>
                  <span
                    className={
                      financials.remainingPrice > 0
                        ? 'font-black text-rose-700 dark:text-rose-400'
                        : 'font-black text-emerald-700 dark:text-emerald-400'
                    }
                  >
                    {financials.remainingPrice > 0
                      ? `${financials.remainingPrice} ${currency}`
                      : 'مدفوع بالكامل'}
                  </span>
                </div>
              </div>

              {order.notes && (
                <div className="pt-2.5 border-t border-[#E3D6BF] dark:border-[#263A44] text-[11.5px] text-[#4A4338] dark:text-[#B8C7D0]">
                  <span className="font-bold block mb-0.5 text-[#151B1F] dark:text-white">ملاحظات:</span>
                  <p className="leading-relaxed whitespace-pre-wrap">{order.notes}</p>
                </div>
              )}
            </section>
          </div>
        </div>

        {/* Members List (Read-only with size summary & clipboard copy buttons) */}
        <GraduationMembersPanel
          members={Array.isArray(gd?.members) ? gd!.members! : []}
          quantity={Math.max(1, Number(gd?.quantity) || 1)}
          readOnly
        />
      </ModalShell>

      <ConfirmDialogModal
        isOpen={confirmDeleteOpen}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          if (onDeleteOrder) {
            onDeleteOrder(order.id);
            onClose();
          }
        }}
        title="حذف طلب لبس التخرج"
        description={`هل أنت متأكد من حذف الطلب #${order.orderNumber}؟`}
        confirmLabel="نعم، احذف"
        cancelLabel="إلغاء"
        variant="danger"
      />
    </>
  );
};
