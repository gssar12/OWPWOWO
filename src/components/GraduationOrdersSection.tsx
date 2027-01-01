import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CreditCard,
  Edit3,
  Eye,
  Clock,
  GraduationCap,
  Plus,
  Printer,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { Order, OrderStatus, TailorShop, User } from '../types';
import {
  analyzeGraduationMembers,
  getDaysUntilIsoDate,
  getGraduationAlertSummary,
  getGraduationKitLabels,
  getGraduationSafeStartDate,
  getLocalTodayIsoDate,
  isGraduationOrder,
} from '../utils/graduationOrder';
import { calculateOrderFinancials } from '../utils/orderFinancials';
import { getCurrencySymbol } from '../utils/currency';
import { matchesQuery, normalizeArabicText } from '../utils/searchUtils';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import {
  Button,
  EmptyState,
  PageHeader,
  StatusBadge,
} from './ui/DesignSystem';
import { ConfirmDialogModal } from './ui/ConfirmDialogModal';
import { GraduationPreviewSVG } from './GraduationPreviewSVG';
import { GradIncenseAccentSVG } from './ui/GhurzahAestheticArt';
import graduationCeremonyHeroImg from '../assets/images/ghurza_couture_graduation_4k_1798300840640.jpg';

interface GraduationOrdersSectionProps {
  orders: Order[];
  shop?: TailorShop | null;
  currentUser?: User | null;
  onOpenNewGraduationOrder: () => void;
  onViewOrder: (order: Order) => void;
  onEditOrder: (order: Order) => void;
  onDeleteOrder: (orderId: string) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onOpenQuickPos?: (order: Order) => void;
  onPrintOrderReceipt?: (order: Order) => void;
}

type GraduationFilterKey = 'all' | 'soon' | 'active' | 'ready' | 'delivered';

const NEXT_STAGE_MAP: Partial<Record<OrderStatus, { next: OrderStatus; label: string }>> = {
  received: { next: 'cutting', label: 'نقل للقص' },
  cutting: { next: 'sewing', label: 'نقل للخياطة' },
  sewing: { next: 'fitting', label: 'نقل للبروفة' },
  fitting: { next: 'ready', label: 'اعتماد الجاهزية' },
  ready: { next: 'delivered', label: 'تأكيد التسليم' },
};

export const GraduationOrdersSection: React.FC<GraduationOrdersSectionProps> = ({
  orders,
  currentUser,
  onOpenNewGraduationOrder,
  onViewOrder,
  onEditOrder,
  onDeleteOrder,
  onUpdateOrderStatus,
  onOpenQuickPos,
  onPrintOrderReceipt,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<GraduationFilterKey>('all');
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);

  const currency = getCurrencySymbol();
  const todayIso = getLocalTodayIsoDate();
  const canDelete = !currentUser || currentUser.role === 'owner';

  const graduationOrders = useMemo(
    () => orders.filter((o) => isGraduationOrder(o)),
    [orders]
  );

  const alertSummary = useMemo(
    () => getGraduationAlertSummary(graduationOrders, todayIso),
    [graduationOrders, todayIso]
  );

  const stats = useMemo(() => {
    let totalPieces = 0;
    let totalRemaining = 0;
    let readyCount = 0;
    let activeCount = 0;
    let deliveredCount = 0;

    for (const o of graduationOrders) {
      totalPieces += Math.max(1, Number(o.graduationDetails?.quantity) || 1);
      if (o.status !== 'cancelled') {
        totalRemaining += calculateOrderFinancials(o).remainingPrice;
      }
      if (o.status === 'ready') readyCount += 1;
      if (o.status === 'delivered') deliveredCount += 1;
      if (o.status !== 'delivered' && o.status !== 'cancelled') activeCount += 1;
    }

    return {
      totalOrders: graduationOrders.length,
      soonCount: alertSummary.totalAlertCount,
      totalPieces,
      totalRemaining: parseFloat(totalRemaining.toFixed(2)),
      readyCount,
      activeCount,
      deliveredCount,
    };
  }, [graduationOrders, alertSummary.totalAlertCount]);

  const soonIdSet = useMemo(() => {
    const s = new Set<string>();
    for (const o of alertSummary.urgentDeliveryOrders) s.add(o.id);
    for (const o of alertSummary.startSoonOrders) s.add(o.id);
    return s;
  }, [alertSummary]);

  const filteredOrders = useMemo(() => {
    let list = graduationOrders;
    if (filter === 'soon') {
      list = list.filter((o) => soonIdSet.has(o.id));
    } else if (filter === 'active') {
      list = list.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled');
    } else if (filter === 'ready') {
      list = list.filter((o) => o.status === 'ready');
    } else if (filter === 'delivered') {
      list = list.filter((o) => o.status === 'delivered');
    }

    const q = searchTerm.trim();
    if (q) {
      list = list.filter((o) => {
        const gd = o.graduationDetails;
        const memberMatch = Array.isArray(gd?.members)
          ? gd!.members!.some((m) => matchesQuery(m.name || '', q) || matchesQuery(m.sizeOrHeight || '', q))
          : false;
        return (
          matchesQuery(o.orderNumber, q) ||
          matchesQuery(o.clientName, q) ||
          (o.clientPhone || '').includes(q) ||
          matchesQuery(gd?.batchName || '', q) ||
          matchesQuery(gd?.sashEmbroideryText || '', q) ||
          memberMatch
        );
      });
    }

    // Sort: soonest ceremony first, then newest
    return [...list].sort((a, b) => {
      const ca = a.graduationDetails?.ceremonyDate || '9999-12-31';
      const cb = b.graduationDetails?.ceremonyDate || '9999-12-31';
      if (ca !== cb) return ca.localeCompare(cb);
      return (b.receivedDate || '').localeCompare(a.receivedDate || '');
    });
  }, [graduationOrders, filter, soonIdSet, searchTerm]);

  const filterItems = useMemo(
    () => [
      { id: 'all' as const, label: 'الكل', count: stats.totalOrders },
      { id: 'soon' as const, label: 'حفل قريب', count: stats.soonCount },
      { id: 'active' as const, label: 'قيد التنفيذ', count: stats.activeCount },
      { id: 'ready' as const, label: 'جاهز', count: stats.readyCount },
      { id: 'delivered' as const, label: 'تم التسليم', count: stats.deliveredCount },
    ],
    [stats]
  );

  return (
    <div className="space-y-3.5 sm:space-y-4 pb-8" data-testid="graduation-orders-section">
      {/* Editorial Graduation Atelier Header */}
      <PageHeader
        icon={<GraduationCap className="w-6 h-6" aria-hidden="true" />}
        title="طلبات لبس التخرج"
        subtitle="أطقم التخرج، التطريز، ومقاسات الخريجين في مكان واحد"
        backdropImage={graduationCeremonyHeroImg}
        backdropAlt="روب ووشاح وقبعة تخرج مطرزة فاخرة"
        backdropPositionClass="object-[50%_28%]"
        actions={
          <Button
            type="button"
            variant="luxury"
            size="md"
            onClick={onOpenNewGraduationOrder}
            leftIcon={<Plus className="w-4 h-4 stroke-[2.5]" />}
            className="w-full sm:w-auto min-h-[44px] font-black justify-center shrink-0 atelier-gold-sheen border border-amber-200/45 shadow-lg shadow-black/25"
          >
            طلب لبس تخرج جديد
          </Button>
        }
      />

      {/* Compact Interactive KPI Strip (2x2 on mobile, 4-col on desktop) */}
      {graduationOrders.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3" data-testid="graduation-stats-strip">
          <button
            type="button"
            onClick={() => setFilter('all')}
            aria-pressed={filter === 'all'}
            className={`rounded-xl border px-3 py-2.5 text-right transition-all duration-150 motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E08A3C] ${
              filter === 'all'
                ? 'border-[#1B5363] bg-[#1B5363]/8 dark:bg-[#9AC9D6]/14 ring-1 ring-[#1B5363]/25'
                : 'border-[#DFD2BA] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#244951] hover:border-[#E08A3C]/70'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5 text-[11px] font-bold text-[#6E6557] dark:text-[#98ACB8]">
              <span className="truncate">إجمالي الطلبات</span>
              <GraduationCap className="w-3.5 h-3.5 text-[#1B5363] dark:text-[#9AC9D6] shrink-0" aria-hidden="true" />
            </div>
            <div className="text-lg sm:text-xl font-black text-[#1E2B33] dark:text-white mt-0.5 tabular-nums leading-tight">
              {stats.totalOrders}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setFilter((prev) => (prev === 'soon' ? 'all' : 'soon'))}
            aria-pressed={filter === 'soon'}
            className={`rounded-xl border px-3 py-2.5 text-right transition-all duration-150 motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E08A3C] ${
              filter === 'soon'
                ? 'border-amber-600 bg-amber-500/14 ring-1 ring-amber-500/35'
                : stats.soonCount > 0
                ? 'border-amber-500/45 bg-amber-50/70 dark:bg-amber-950/20 hover:border-amber-500'
                : 'border-[#DFD2BA] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#244951] hover:border-[#E08A3C]/70'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5 text-[11px] font-bold text-[#6E6557] dark:text-[#98ACB8]">
              <span className="truncate">حفلات قريبة</span>
              <Calendar
                className={`w-3.5 h-3.5 shrink-0 ${
                  stats.soonCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-[#8A7963]'
                }`}
                aria-hidden="true"
              />
            </div>
            <div
              className={`text-lg sm:text-xl font-black mt-0.5 tabular-nums leading-tight ${
                stats.soonCount > 0 ? 'text-amber-800 dark:text-amber-300' : 'text-[#1E2B33] dark:text-white'
              }`}
            >
              {stats.soonCount}
            </div>
          </button>

          <div className="rounded-xl border border-[#DFD2BA] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#244951] px-3 py-2.5">
            <div className="flex items-center justify-between gap-1.5 text-[11px] font-bold text-[#6E6557] dark:text-[#98ACB8]">
              <span className="truncate">إجمالي القطع</span>
              <Users className="w-3.5 h-3.5 text-[#1B5363] dark:text-[#9AC9D6] shrink-0" aria-hidden="true" />
            </div>
            <div className="text-lg sm:text-xl font-black text-[#1E2B33] dark:text-white mt-0.5 tabular-nums leading-tight">
              {stats.totalPieces}
            </div>
          </div>

          <div className="rounded-xl border border-[#DFD2BA] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#244951] px-3 py-2.5">
            <div className="flex items-center justify-between gap-1.5 text-[11px] font-bold text-[#6E6557] dark:text-[#98ACB8]">
              <span className="truncate">المتبقي للتحصيل</span>
              <CreditCard
                className={`w-3.5 h-3.5 shrink-0 ${
                  stats.totalRemaining > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
                aria-hidden="true"
              />
            </div>
            <div
              className={`text-base sm:text-lg font-black mt-0.5 tabular-nums leading-tight truncate ${
                stats.totalRemaining > 0
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {stats.totalRemaining > 0 ? `${stats.totalRemaining} ${currency}` : 'خالص'}
            </div>
          </div>
        </div>
      )}

      {/* Mobile-First Search & Horizontally Scrollable Filter Strip */}
      {graduationOrders.length > 0 && (
        <div className="rounded-2xl border border-[#DFD2BA] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#244951] p-2.5 sm:p-3.5 space-y-2.5 shadow-2xs">
          <div className="relative">
            <Search className="w-4 h-4 text-[#8A7963] dark:text-[#8CA0AC] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث برقم الطلب، العميل، الجهة، أو اسم خريج..."
              aria-label="البحث في طلبات لبس التخرج"
              className="kh-input w-full pr-9 pl-9 py-2 text-xs sm:text-sm min-h-[42px]"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="مسح البحث"
                className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#6E6557] hover:bg-[#ECE2CE] dark:hover:bg-[#264B53] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="تصفية طلبات لبس التخرج"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 -mx-0.5 px-0.5"
          >
            {filterItems.map((item) => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(item.id)}
                  className={`shrink-0 min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#E08A3C] ${
                    active
                      ? 'bg-[#1B5363] text-white border-[#1B5363] dark:border-[#9AC9D6]/60 shadow-2xs'
                      : 'bg-[#F0E2C6] dark:bg-[#141E26] text-[#4A4338] dark:text-[#CBD8E0] border-[#DFD2BA] dark:border-[#345E67] hover:border-[#E08A3C]'
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10.5px] font-black tabular-nums leading-none ${
                      active
                        ? 'bg-white/18 text-[#F0A85E]'
                        : 'bg-[#E6DAC4]/80 dark:bg-[#1B2D38] text-[#5C5346] dark:text-[#98ACB8]'
                    }`}
                  >
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Orders List or Editorial Welcoming Empty State */}
      {graduationOrders.length === 0 ? (
        <section className="relative rounded-[24px] overflow-hidden border border-[#DFD2BA] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#244951] shadow-[0_8px_28px_-16px_rgba(23,28,32,0.16)]">
          {/* Ceremonial emerald & gold sash ribbon accent */}
          <div
            aria-hidden="true"
            className="h-1.5 w-full bg-gradient-to-l from-[#1E2B33] via-[#E08A3C] to-[#1E2B33] dark:from-[#1B5C4E] dark:via-[#F0A85E] dark:to-[#1B5C4E]"
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 relative h-48 sm:h-56 lg:h-auto lg:min-h-[280px] overflow-hidden bg-[#0E2830]">
              <img
                src={graduationCeremonyHeroImg}
                alt="طقم تخرج فاخر بروب ووشاح مطرز وقبعة"
                loading="eager"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[#0A1F26]/16 dark:bg-[#08171D]/30"
              />
            </div>

            <div className="lg:col-span-7 p-5 sm:p-8 text-center lg:text-right space-y-5">
              <div className="inline-flex w-12 h-12 rounded-2xl bg-[#1B5363]/10 dark:bg-[#9AC9D6]/15 border border-[#C8A25B]/45 items-center justify-center">
                <GraduationCap className="w-6 h-6 text-[#E08A3C] dark:text-[#F0A85E]" aria-hidden="true" />
              </div>

              <div className="space-y-1.5 max-w-lg mx-auto lg:mx-0">
                <h2 className="text-base sm:text-xl font-black text-[#1E2B33] dark:text-white">
                  ابدأ أول طلب لبس تخرج
                </h2>
                <p className="text-xs sm:text-sm text-[#6E6557] dark:text-[#98ACB8] leading-relaxed">
                  صمّم الطقم مع المعاينة المباشرة، وأضف قائمة الخريجين بضغطة واحدة لمتابعة المقاسات وموعد الحفل.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-right">
                <div className="rounded-xl bg-[#F0E2C6]/85 dark:bg-[#141E26] border border-[#E3D6BF] dark:border-[#345E67] px-3 py-2.5 flex items-center gap-2.5">
                  <GraduationCap className="w-4 h-4 text-[#E08A3C] dark:text-[#F0A85E] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-xs font-black text-[#1E2B33] dark:text-white">معاينة حية للطقم</div>
                    <div className="text-[11px] text-[#6E6557] dark:text-[#8CA0AC] truncate">روب، قبعة، ووشاح مطرز</div>
                  </div>
                </div>
                <div className="rounded-xl bg-[#F0E2C6]/85 dark:bg-[#141E26] border border-[#E3D6BF] dark:border-[#345E67] px-3 py-2.5 flex items-center gap-2.5">
                  <Users className="w-4 h-4 text-[#1B5363] dark:text-[#9AC9D6] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-xs font-black text-[#1E2B33] dark:text-white">لصق قائمة واتساب</div>
                    <div className="text-[11px] text-[#6E6557] dark:text-[#8CA0AC] truncate">توزيع الخريجين وكشف النقص</div>
                  </div>
                </div>
                <div className="rounded-xl bg-[#F0E2C6]/85 dark:bg-[#141E26] border border-[#E3D6BF] dark:border-[#345E67] px-3 py-2.5 flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-xs font-black text-[#1E2B33] dark:text-white">تنبيه موعد الحفل</div>
                    <div className="text-[11px] text-[#6E6557] dark:text-[#8CA0AC] truncate">حساب آخر موعد آمن للبدء</div>
                  </div>
                </div>
              </div>

              <div className="pt-1 flex items-center justify-center lg:justify-start gap-3">
                <Button
                  type="button"
                  variant="luxury"
                  size="md"
                  onClick={onOpenNewGraduationOrder}
                  leftIcon={<Plus className="w-4 h-4" />}
                  className="w-full sm:w-auto min-h-[44px] px-6 font-black justify-center atelier-gold-sheen"
                >
                  إنشاء طلب لبس تخرج
                </Button>
                <GradIncenseAccentSVG className="hidden sm:block w-8 h-10 shrink-0 opacity-85" />
              </div>
            </div>
          </div>
        </section>
      ) : filteredOrders.length === 0 ? (
        <EmptyState
          icon={<Search className="w-6 h-6" />}
          backdropImage={graduationCeremonyHeroImg}
          backdropAlt="روب ووشاح وقبعة تخرج مطرزة فاخرة"
          title="لا توجد نتائج مطابقة"
          description="جرّب تغيير كلمة البحث أو اختيار تصنيف آخر لعرض الطلبات."
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchTerm('');
                  setFilter('all');
                }}
              >
                عرض جميع طلبات التخرج
              </Button>
            }
          />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredOrders.map((order) => {
            const gd = order.graduationDetails;
            const kitLabels = getGraduationKitLabels(gd?.components);
            const qty = Math.max(1, Number(gd?.quantity) || 1);
            const safeStart = getGraduationSafeStartDate(gd?.ceremonyDate);
            const daysUntilSafe = safeStart
              ? getDaysUntilIsoDate(safeStart, todayIso)
              : null;
            const isActive = order.status !== 'delivered' && order.status !== 'cancelled';
            const isPastSafeStart = isActive && daysUntilSafe !== null && daysUntilSafe < 0;
            const isSoonSafeStart =
              isActive && daysUntilSafe !== null && daysUntilSafe >= 0 && daysUntilSafe <= 14;
            const members = Array.isArray(gd?.members) ? gd!.members! : [];
            const membersStats = analyzeGraduationMembers(members, normalizeArabicText);
            const completionPct = Math.min(
              100,
              Math.round((membersStats.completedCount / qty) * 100)
            );
            const hasMissingSizes = members.length > 0 && membersStats.missingSizeCount > 0;
            const fin = calculateOrderFinancials(order);
            const statusLabel =
              (ORDER_STATUS_CONFIG as Record<string, { label?: string }>)[order.status]
                ?.label || order.status;
            const nextAction = NEXT_STAGE_MAP[order.status];

            return (
              <article
                key={order.id}
                data-testid={`graduation-order-card-${order.id}`}
                onClick={() => onViewOrder(order)}
                className="rounded-2xl border border-[#DFD2BA] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#244951] p-4 flex flex-col justify-between gap-3.5 cursor-pointer transition-all hover:border-[#E08A3C]/70 dark:hover:border-[#E08A3C]/60 hover:shadow-md"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <GraduationPreviewSVG
                        components={gd?.components}
                        design={gd?.design}
                        sashEmbroideryText={gd?.sashEmbroideryText}
                        threadColor={gd?.threadColor}
                        batchName={gd?.batchName}
                        members={gd?.members}
                        compact
                        className="w-12 h-16 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <bdi
                            dir="ltr"
                            className="px-1.5 py-0.5 rounded-md bg-[#1B5363] dark:bg-[#141E26] text-[#F0A85E] border border-[#E08A3C]/35 font-mono text-[11px] font-black tabular-nums"
                          >
                            #{order.orderNumber}
                          </bdi>
                          {order.isUrgent && (
                            <StatusBadge tone="rose" size="xs" icon={<Clock className="w-3 h-3" />}>
                              مستعجل
                            </StatusBadge>
                          )}
                        </div>
                        <h3 className="font-black text-sm text-[#1E2B33] dark:text-white truncate mt-1">
                          {gd?.batchName || order.clientName}
                        </h3>
                        {gd?.batchName && (
                          <div className="text-[11px] text-[#5C5346] dark:text-[#98ACB8] truncate">
                            {order.clientName}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="text-left shrink-0 space-y-1">
                      <StatusBadge
                        tone={
                          order.status === 'delivered'
                            ? 'emerald'
                            : order.status === 'ready'
                              ? 'sky'
                              : isPastSafeStart
                                ? 'amber'
                                : 'neutral'
                        }
                        size="xs"
                      >
                        {statusLabel}
                      </StatusBadge>
                      <div className="text-xs font-black text-[#1E2B33] dark:text-white tabular-nums">
                        {fin.totalPrice.toLocaleString('en-US')} {currency}
                      </div>
                      <div
                        className={`text-[11px] font-black tabular-nums ${
                          fin.remainingPrice > 0
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {fin.remainingPrice > 0
                          ? `متبقي ${fin.remainingPrice.toLocaleString('en-US')} ${currency}`
                          : 'مدفوع'}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#EFE4CF]/70 dark:bg-[#141E26] border border-[#E2D4BA] dark:border-[#345E67] p-3 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#4A4338] dark:text-[#CBD8E0]">
                        {kitLabels.length > 0 ? kitLabels.join(' · ') : order.garmentType}
                      </span>
                      <span className="text-[11px] font-bold text-[#6E6557] dark:text-[#8CA0AC] tabular-nums">
                        العدد: {qty}
                      </span>
                    </div>

                    {gd?.sashEmbroideryText && (
                      <div className="text-[11px] text-[#6E6557] dark:text-[#98ACB8] truncate">
                        التطريز:{' '}
                        <span className="font-bold text-[#1E2B33] dark:text-white">
                          {gd.sashEmbroideryText}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#E2D4BA] dark:border-[#22353E] text-[11px] tabular-nums">
                      <span className="font-black text-[#1E2B33] dark:text-white">
                        الحفل:{' '}
                        {gd?.ceremonyDate ? (
                          <bdi dir="ltr">{gd.ceremonyDate}</bdi>
                        ) : (
                          <span className="text-[#6E6557] dark:text-[#8CA0AC] font-semibold">
                            غير محدد
                          </span>
                        )}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <span
                          className={
                            hasMissingSizes
                              ? 'text-amber-700 dark:text-amber-400 font-black'
                              : membersStats.completedCount >= qty && members.length > 0
                                ? 'text-emerald-700 dark:text-emerald-400 font-black'
                                : 'text-[#5C5346] dark:text-[#98ACB8] font-bold'
                          }
                        >
                          مقاسات: {membersStats.completedCount}/{qty}
                        </span>
                        {hasMissingSizes && (
                          <span className="text-[10px] font-black text-amber-700 dark:text-amber-300">
                            (ناقص {membersStats.missingSizeCount})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-[#DFD2BA] dark:bg-[#233642] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          hasMissingSizes
                            ? 'bg-amber-500'
                            : completionPct >= 100
                              ? 'bg-emerald-600'
                              : 'bg-[#1B5363]'
                        }`}
                        style={{ width: `${completionPct}%` }}
                      />
                    </div>

                    {safeStart && (isPastSafeStart || isSoonSafeStart) && (
                      <div
                        className={`text-[10px] font-bold flex items-center gap-1 ${
                          isPastSafeStart
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-[#1B5363] dark:text-[#9AC9D6]'
                        }`}
                      >
                        <AlertCircle className="w-3 h-3 shrink-0" />
                        <span>موعد البدء المقترح: <bdi dir="ltr">{safeStart}</bdi></span>
                      </div>
                    )}
                  </div>
                </div>

                <div
                  className="flex flex-wrap items-center justify-between gap-1.5 pt-2.5 border-t border-[#E2D4BA] dark:border-[#345E67]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={() => onViewOrder(order)}
                      leftIcon={<Eye className="w-3.5 h-3.5 text-[#F0A85E]" />}
                    >
                      التفاصيل
                    </Button>
                    {nextAction && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onUpdateOrderStatus(order.id, nextAction.next)}
                        className="font-black !border-[#1B5363]/40 !text-[#1B5363] dark:!text-[#9AC9D6]"
                      >
                        {nextAction.label}
                      </Button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onEditOrder(order)}
                      title="تعديل الطلب"
                      aria-label={`تعديل الطلب ${order.orderNumber}`}
                      className="w-8 h-8 rounded-lg border border-[#D5C6AE] dark:border-[#345E67] bg-[#F0E2C6]/65 dark:bg-[#141E26] text-[#3E372E] dark:text-[#CBD8E0] hover:border-[#E08A3C] flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    {onOpenQuickPos && fin.remainingPrice > 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenQuickPos(order)}
                        title="تحصيل المتبقي"
                        aria-label={`تحصيل المتبقي للطلب ${order.orderNumber}`}
                        className="w-8 h-8 rounded-lg border border-[#E08A3C]/35 text-[#A65C1B] dark:text-[#F0A85E] hover:bg-[#E08A3C]/12 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {onPrintOrderReceipt && (
                      <button
                        type="button"
                        onClick={() => onPrintOrderReceipt(order)}
                        title="طباعة الإيصال"
                        aria-label={`طباعة الطلب ${order.orderNumber}`}
                        className="w-8 h-8 rounded-lg border border-[#D5C6AE] dark:border-[#345E67] text-[#4A4338] dark:text-[#CBD8E0] hover:bg-[#ECE2CE] dark:hover:bg-[#264B53] flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setOrderToDelete(order)}
                        title="حذف الطلب"
                        aria-label={`حذف الطلب ${order.orderNumber}`}
                        className="w-8 h-8 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialogModal
        isOpen={Boolean(orderToDelete)}
        onCancel={() => setOrderToDelete(null)}
        onConfirm={() => {
          if (orderToDelete) {
            onDeleteOrder(orderToDelete.id);
            setOrderToDelete(null);
          }
        }}
        title="حذف طلب لبس التخرج"
        description={
          orderToDelete
            ? `هل أنت متأكد من حذف الطلب #${orderToDelete.orderNumber}؟`
            : ''
        }
        confirmLabel="نعم، احذف"
        cancelLabel="إلغاء"
        variant="danger"
      />
    </div>
  );
};
