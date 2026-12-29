import React, { useState, useMemo, useEffect, useDeferredValue } from 'react';
import {
  Shirt,
  Plus,
  Layers,
  Search,
  Eye,
  Edit,
  Printer,
  Trash2,
  Receipt,
  Send,
  Settings2,
  Clock,
  Calendar,
  ArrowLeft,
  Check,
  X,
  Link2,
  MoreHorizontal,
  QrCode,
} from 'lucide-react';
import { Order, OrderStatus, TailorShop, User, YalakModelOption } from '../types';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import {
  deleteCustomYalakModel,
  getAllYalakModels,
  isYalakOrder,
  saveCustomYalakModel,
} from '../data/yalakModels';
import { calculateOrderFinancials } from '../utils/orderFinancials';
import { getCurrencySymbol, formatNumber } from '../utils/currency';
import { matchesPhone, matchesQuery } from '../utils/searchUtils';
import { getQuickWhatsAppMessageForOrder } from '../utils/whatsAppStorage';
import { getWhatsAppDirectUrl } from '../utils/phoneUtils';
import { openSafeExternalUrl } from '../utils/navigationUtils';
import { toast } from './ui/ToastNotification';
import { ConfirmDialogModal } from './ui/ConfirmDialogModal';
import { isShopFeatureEnabled } from '../utils/featureFlags';
import { isProductTypeEnabled } from '../utils/productTypes';
import { YalakPreviewStudio } from './YalakPreviewStudio';
import {
  Button,
  EmptyState,
  FilterToolbar,
  ModalShell,
  PageHeader,
  SegmentedTabs,
  Select,
  StatCard,
  StatusBadge,
} from './ui/DesignSystem';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { AnimatedCounter } from './ui/AnimatedCounter';
import yalakVestHeroImg from '../assets/images/ghurza_couture_yalak_4k_1798300835426.jpg';

const LazyOrderBarcodeModal = lazyWithRetry(() =>
  import('./OrderBarcodeModal').then((m) => ({ default: m.OrderBarcodeModal }))
);

interface YalakSectionProps {
  orders: Order[];
  workshopId: string;
  shop?: TailorShop | null;
  currentUser?: User | null;
  onOpenNewYalakOrder: () => void;
  onOpenCombinedOrder: () => void;
  onViewOrder: (order: Order) => void;
  onEditOrder: (order: Order) => void;
  onDeleteOrder: (orderId: string) => void;
  onPrintOrderReceipt: (order: Order) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onOpenQuickPos?: (order: Order) => void;
  onViewLinkedOrder?: (linkedOrderId: string) => void;
  onPreviewCustomerView?: (trackingToken: string) => void;
}

type YalakStageFilter = 'all' | 'new' | 'in_progress' | 'ready' | 'delivered' | 'cancelled';
type YalakReversibleFilter = 'all' | 'single' | 'reversible';

const NEXT_STAGE_MAP: Partial<Record<OrderStatus, { next: OrderStatus; label: string }>> = {
  received: { next: 'cutting', label: 'نقل للقص' },
  cutting: { next: 'sewing', label: 'نقل للخياطة' },
  sewing: { next: 'fitting', label: 'نقل للبروفة' },
  fitting: { next: 'ready', label: 'اعتماد الجاهزية' },
  ready: { next: 'delivered', label: 'تأكيد التسليم' },
};

const YalakSectionComponent: React.FC<YalakSectionProps> = ({
  orders,
  workshopId,
  shop,
  currentUser,
  onOpenNewYalakOrder,
  onOpenCombinedOrder,
  onViewOrder,
  onEditOrder,
  onDeleteOrder,
  onPrintOrderReceipt,
  onUpdateOrderStatus,
  onOpenQuickPos,
  onViewLinkedOrder,
  onPreviewCustomerView,
}) => {
  const canDeleteOrders = !currentUser || currentUser.role === 'owner';
  const whatsappEnabled = isShopFeatureEnabled(shop, 'whatsappAlerts');
  const yalakEnabled = isProductTypeEnabled(shop, 'yalak');
  const combinedThobeYalakEnabled = yalakEnabled && isProductTypeEnabled(shop, 'thobe');
  const [currencySymbol, setCurrencySymbol] = useState(getCurrencySymbol());
  useEffect(() => {
    const onCurr = () => setCurrencySymbol(getCurrencySymbol());
    window.addEventListener('currencyChange', onCurr);
    return () => window.removeEventListener('currencyChange', onCurr);
  }, []);

  const [searchTerm, setSearchTerm] = useState('');
  const deferredSearch = useDeferredValue(searchTerm);
  const [stageFilter, setStageFilter] = useState<YalakStageFilter>('all');
  const [reversibleFilter, setReversibleFilter] = useState<YalakReversibleFilter>('all');
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);
  const [openMenuOrderId, setOpenMenuOrderId] = useState<string | null>(null);
  const [barcodeModalOrder, setBarcodeModalOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (!openMenuOrderId) return;
    const handleOutside = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('[data-yalak-menu]')) {
        setOpenMenuOrderId(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuOrderId(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openMenuOrderId]);

  // Extensible Model Manager Drawer
  const [isModelsManagerOpen, setIsModelsManagerOpen] = useState(false);
  const [models, setModels] = useState<YalakModelOption[]>(() => getAllYalakModels(workshopId));
  const [newModelName, setNewModelName] = useState('');
  const [newModelDesc, setNewModelDesc] = useState('');
  const [newModelReversible, setNewModelReversible] = useState(false);

  useEffect(() => {
    setModels(getAllYalakModels(workshopId));
  }, [workshopId, isModelsManagerOpen]);

  const yalakOrders = useMemo(() => orders.filter(isYalakOrder), [orders]);
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const stats = useMemo(() => {
    let totalCount = yalakOrders.length;
    let activeCount = 0;
    let readyCount = 0;
    let totalRevenue = 0;
    let totalRemaining = 0;
    let cNew = 0;
    let cProg = 0;
    let cDelivered = 0;
    let cCancelled = 0;

    for (const o of yalakOrders) {
      if (o.status === 'cancelled') {
        cCancelled++;
        continue;
      }
      const fin = calculateOrderFinancials(o);
      totalRevenue += fin.totalPrice;
      totalRemaining += fin.remainingPrice;

      if (o.status === 'received') {
        cNew++;
        activeCount++;
      } else if (o.status === 'cutting' || o.status === 'sewing') {
        cProg++;
        activeCount++;
      } else if (o.status === 'ready' || o.status === 'fitting') {
        readyCount++;
        activeCount++;
      } else if (o.status === 'delivered') {
        cDelivered++;
      }
    }

    return {
      totalCount,
      activeCount,
      readyCount,
      totalRevenue: parseFloat(totalRevenue.toFixed(2)),
      totalRemaining: parseFloat(totalRemaining.toFixed(2)),
      new: cNew,
      in_progress: cProg,
      delivered: cDelivered,
      cancelled: cCancelled,
    };
  }, [yalakOrders]);

  const filteredYalakOrders = useMemo(() => {
    const q = deferredSearch.trim();
    return yalakOrders.filter((o) => {
      if (q) {
        const hit =
          matchesQuery(o.orderNumber, q) ||
          matchesQuery(o.clientName, q) ||
          matchesPhone(o.clientPhone, q) ||
          matchesQuery(o.yalakDetails?.modelName, q) ||
          matchesQuery(o.yalakDetails?.faceOneColorName, q) ||
          matchesQuery(o.yalakDetails?.faceTwoColorName, q) ||
          matchesQuery(o.fabricDetails, q);
        if (!hit) return false;
      }

      if (stageFilter === 'new' && o.status !== 'received') return false;
      if (
        stageFilter === 'in_progress' &&
        o.status !== 'cutting' &&
        o.status !== 'sewing'
      ) {
        return false;
      }
      if (stageFilter === 'ready' && o.status !== 'ready' && o.status !== 'fitting') return false;
      if (stageFilter === 'delivered' && o.status !== 'delivered') return false;
      if (stageFilter === 'cancelled' && o.status !== 'cancelled') return false;

      if (reversibleFilter === 'single' && o.yalakDetails?.isReversible) return false;
      if (reversibleFilter === 'reversible' && !o.yalakDetails?.isReversible) return false;

      return true;
    });
  }, [yalakOrders, deferredSearch, stageFilter, reversibleFilter]);

  const handleQuickWhatsApp = (order: Order) => {
    if (!whatsappEnabled) {
      toast.error('ميزة تنبيهات ورسائل واتساب غير مفعّلة في باقة المشغل الحالية');
      return;
    }
    if (!order.clientPhone?.trim()) {
      toast.error('لا يوجد رقم هاتف مسجل لهذا العميل');
      return;
    }
    const { label, message } = getQuickWhatsAppMessageForOrder(order, null);
    const url = getWhatsAppDirectUrl(order.clientPhone, message);
    if (url) {
      openSafeExternalUrl(url);
      toast.success(`إرسال واتساب: ${label}`, order.clientName);
    }
  };

  const handleSaveModel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModelName.trim()) {
      toast.error('يرجى كتابة اسم الموديل');
      return;
    }
    saveCustomYalakModel(
      {
        name: newModelName.trim(),
        description: newModelDesc.trim() || 'موديل سديري مخصص للمشغل',
        isReversible: newModelReversible,
      },
      workshopId
    );
    setModels(getAllYalakModels(workshopId));
    setNewModelName('');
    setNewModelDesc('');
    setNewModelReversible(false);
    toast.success('تمت إضافة موديل اليلق الجديد بنجاح');
  };

  const handleDeleteModel = (id: string) => {
    const updated = deleteCustomYalakModel(id, workshopId);
    setModels(updated);
    toast.info('تم حذف الموديل المخصص');
  };

  return (
    <div className="space-y-4 sm:space-y-5 pb-4">
      <PageHeader
        tone="sky"
        icon={<Shirt className="w-5 h-5" />}
        title="قسم تفصيل اليلقات (السديري)"
        subtitle="إدارة متكاملة لطلبات السديري بمقاساته وموديلاته وألوانه وتسعيره المستقل"
        backdropImage={yalakVestHeroImg}
        backdropAlt="يلق وسديري رجالي فاخر بتفصيل يدوي"
        backdropPositionClass="object-[50%_20%]"
        actions={
          <>
            {combinedThobeYalakEnabled && (
              <Button
                variant="outline"
                size="md"
                className="flex-1 sm:flex-none bg-[#0D2A33]/80! hover:bg-[#153E4A]/95! text-white! border-[#F0A85E]/30! backdrop-blur-sm"
                leftIcon={<Layers className="w-4 h-4 text-[#F0A85E] shrink-0" />}
                onClick={onOpenCombinedOrder}
              >
                طلب مشترك (ثوب + يلق)
              </Button>
            )}

            {yalakEnabled && (
              <Button
                id="btn-new-yalak-section"
                variant="luxury"
                size="md"
                className="flex-1 sm:flex-none font-black atelier-gold-sheen border border-amber-200/45 shadow-lg shadow-black/25"
                leftIcon={<Plus className="w-4 h-4 shrink-0" />}
                onClick={onOpenNewYalakOrder}
              >
                طلب يلق جديد
              </Button>
            )}
          </>
        }
      />

      {!yalakEnabled && (
        <div className="p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/35 text-xs font-bold text-amber-950 dark:text-amber-200">
          تم إيقاف إضافة طلبات اليلق الجديدة لهذا المشغل من الإدارة العليا، وتبقى جميع الطلبات السابقة متاحة للمتابعة والتحديث والفوترة.
        </div>
      )}

      {/* Independent Yalak KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          label="إجمالي طلبات اليلق"
          value={<AnimatedCounter value={stats.totalCount} />}
          className="atelier-stagger-1"
          tone="sky"
          icon={<Shirt className="w-4 h-4" />}
          hint={`نشط حالياً: ${stats.activeCount}`}
        />
        <StatCard
          label="جاهز للتسليم / البروفة"
          value={<span className="text-emerald-700 dark:text-emerald-400"><AnimatedCounter value={stats.readyCount} /></span>}
          className="atelier-stagger-2"
          tone="emerald"
          icon={<Check className="w-4 h-4" />}
          hint={`تم تسليم ${stats.delivered} طلب`}
        />
        <StatCard
          label="إيرادات اليلقات (المعتمدة)"
          value={<><AnimatedCounter value={stats.totalRevenue} /> {currencySymbol}</>}
          className="atelier-stagger-3"
          tone="default"
          hint="منفصلة تماماً عن الأثواب"
        />
        <StatCard
          label="متبقي قيد التحصيل"
          value={<span className="text-amber-700 dark:text-amber-400"><AnimatedCounter value={stats.totalRemaining} /> {currencySymbol}</span>}
          className="atelier-stagger-4"
          tone="amber"
          icon={<Receipt className="w-4 h-4" />}
          hint="ذمم طلبات اليلقات"
        />
      </div>

      {/* Filter & Search Bar */}
      <FilterToolbar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="بحث برقم الطلب، اسم العميل، الهاتف، موديل اليلق، أو اللون..."
        bottomSlot={
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-2 border-t border-stone-100 dark:border-[#334448]">
            <SegmentedTabs
              size="sm"
              value={stageFilter}
              onChange={(val) => setStageFilter(val)}
              items={[
                { id: 'all', label: 'الكل', count: stats.totalCount },
                { id: 'new', label: 'جديد', count: stats.new },
                { id: 'in_progress', label: 'قيد العمل', count: stats.in_progress },
                { id: 'ready', label: 'جاهز', count: stats.readyCount },
                { id: 'delivered', label: 'تم التسليم', count: stats.delivered },
                { id: 'cancelled', label: 'ملغي', count: stats.cancelled },
              ]}
            />

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 w-full sm:w-auto">
              <Select
                value={reversibleFilter}
                onChange={(e) => setReversibleFilter(e.target.value as 'all' | 'single' | 'reversible')}
                aria-label="تصفية حسب نوع الوجه"
                className="kh-input !min-h-[42px] sm:!min-h-[36px] !py-1 !px-3 text-xs font-bold flex-1 sm:flex-none w-auto min-w-[130px]"
              >
                <option value="all">كل الموديلات</option>
                <option value="single">وجه واحد فقط</option>
                <option value="reversible">ذو وجهين</option>
              </Select>

              <Button
                variant="outline"
                size="sm"
                className="min-h-[42px] sm:min-h-[36px] flex-1 sm:flex-none whitespace-nowrap"
                leftIcon={<Settings2 className="w-3.5 h-3.5 shrink-0" />}
                onClick={() => setIsModelsManagerOpen(true)}
              >
                الموديلات ({models.length})
              </Button>
            </div>
          </div>
        }
      />

      {/* Orders List */}
      {filteredYalakOrders.length === 0 ? (
        <EmptyState
          icon={<Shirt className="w-6 h-6 text-[#1B5363] dark:text-[#9AC9D6]" />}
          backdropImage={yalakVestHeroImg}
          backdropAlt="يلق وسديري رجالي فاخر بتفصيل يدوي"
          title={
            yalakOrders.length === 0
              ? 'لا توجد طلبات يلق مسجلة حتى الآن'
              : 'لا توجد طلبات يلق مطابقة لخيارات البحث'
          }
          description="يمكنك إنشاء طلب تفصيل يلق (سديري) مستقل مباشرة أو إنشاء طلب مشترك يجمع الثوب واليلق لعميل واحد."
          action={
            yalakEnabled ? (
              <Button
                variant="sky"
                size="md"
                leftIcon={<Plus className="w-4 h-4" />}
                onClick={onOpenNewYalakOrder}
              >
                طلب يلق جديد
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredYalakOrders.map((order) => {
            const fin = calculateOrderFinancials(order);
            const statusCfg = ORDER_STATUS_CONFIG[order.status];
            const nextStage = NEXT_STAGE_MAP[order.status];
            const yDetails = order.yalakDetails;
            const isOverdue =
              order.status !== 'delivered' &&
              order.status !== 'cancelled' &&
              Boolean(order.deliveryDate && order.deliveryDate < todayStr);

            const paidRatio =
              fin.totalPrice > 0
                ? Math.min(100, Math.max(0, Math.round((fin.totalPaid / fin.totalPrice) * 100)))
                : 0;

            return (
              <article
                key={order.id}
                onClick={() => onViewOrder(order)}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-3.5 cursor-pointer transition-all bg-[#FBF6EB] dark:bg-[#152527] hover:shadow-[0_10px_28px_rgba(20,60,66,0.09)] relative ${
                  openMenuOrderId === order.id ? 'z-30' : ''
                } ${
                  isOverdue
                    ? 'border-rose-400/70 dark:border-rose-500/45'
                    : 'border-[#DCCCB1] dark:border-[#2C4547] hover:border-[#B8894A]/75 dark:hover:border-[#C8A96E]/60'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    {/* Live Compact Yalaq Garment Thumbnail */}
                    <div className="w-[74px] h-[94px] sm:w-[82px] sm:h-[104px] shrink-0">
                      <YalakPreviewStudio
                        compact
                        showControls={false}
                        showSummary={false}
                        initialLayerMode="yalak_only"
                        yalakDesign={yDetails}
                        measurements={order.yalakMeasurements}
                        className="w-full h-full"
                      />
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-black text-xs text-[#9E6E36] dark:text-[#DFC48C] tabular-nums">
                              #{order.orderNumber}
                            </span>
                            {order.isUrgent && (
                              <span title="مستعجل" className="inline-flex items-center gap-0.5 text-[10px] font-black text-rose-600 dark:text-rose-400">
                                <Clock className="w-3.5 h-3.5 shrink-0" />
                                مستعجل
                              </span>
                            )}
                          </div>
                          <h3 className="font-black text-sm text-[#122628] dark:text-[#FBF6EB] truncate mt-0.5">
                            {order.clientName}
                          </h3>
                          <div className="text-[11px] font-mono text-[#6A6050] dark:text-[#A4B5B2] tabular-nums text-right" dir="ltr">
                            {order.clientPhone}
                          </div>
                        </div>

                        <div className="text-left shrink-0 space-y-1">
                          <span
                            className={`inline-block px-2.5 py-1 text-[10.5px] font-black rounded-lg border ${
                              statusCfg?.color ||
                              'bg-[#ECE2CE] dark:bg-[#1F3538] text-[#1E2B33] dark:text-[#A9B7C0] border-[#D1BC8E] dark:border-[#334B4E]'
                            }`}
                          >
                            {statusCfg?.label || order.status}
                          </span>
                          <div className="text-xs font-black text-[#122628] dark:text-[#FBF6EB] tabular-nums">
                            {formatNumber(fin.totalPrice)} {currencySymbol}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#5C5345] dark:text-[#B9C5C2] pt-0.5">
                        <span className="font-black text-[#1E2B33] dark:text-[#A9B7C0] truncate">
                          {yDetails?.modelName || order.garmentType}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                            style={{ backgroundColor: yDetails?.faceOneColor || '#18181b' }}
                          />
                          <span>{yDetails?.faceOneColorName || '—'}</span>
                        </span>
                        {yDetails?.isReversible && yDetails.faceTwoColorName && (
                          <span className="inline-flex items-center gap-1 text-[#8C6830] dark:text-[#DFC48C]">
                            <span>/</span>
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                              style={{ backgroundColor: yDetails.faceTwoColor || '#c8b294' }}
                            />
                            <span>{yDetails.faceTwoColorName}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F0E2C6]/85 dark:bg-[#141E26] border border-[#E2D4BA] dark:border-[#345E67] p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#1E2B33] dark:text-[#A9B7C0] font-bold truncate">
                        {yDetails?.collarName ? `${yDetails.collarName} · ` : ''}
                        {order.fabricDetails}
                      </span>
                      <span className="tabular-nums font-semibold text-[#5C5345] dark:text-[#B9C5C2] shrink-0">
                        طول {order.yalakMeasurements?.length ?? '—'} · صدر {order.yalakMeasurements?.chest ?? '—'} · كتف{' '}
                        {order.yalakMeasurements?.shoulder ?? '—'} ({order.yalakMeasurements?.unit === 'inch' ? 'إنش' : 'سم'})
                      </span>
                    </div>

                    {/* Subtle Payment Progress Hairline Bar */}
                    <div className="space-y-1.5 pt-1.5 border-t border-[#E2D4BA]/80 dark:border-[#345E67]">
                      <div className="h-1.5 w-full rounded-full bg-[#E5D8BF] dark:bg-[#244951] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            fin.remainingPrice <= 0 ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-[#B8894A] dark:bg-[#C8A96E]'
                          }`}
                          style={{ width: `${paidRatio}%` }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                        <span
                          className={`font-bold inline-flex items-center gap-1 ${
                            isOverdue ? 'text-rose-600 dark:text-rose-400' : 'text-[#6A6050] dark:text-[#A4B5B2]'
                          }`}
                        >
                          <Calendar className="w-3 h-3 shrink-0" />
                          <span>تسليم {order.deliveryDate}</span>
                        </span>

                        <div className="flex items-center gap-2">
                          <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                            مدفوع {formatNumber(fin.totalPaid)} {currencySymbol}
                          </span>
                          {fin.remainingPrice > 0 && (
                            <span className="font-black text-[#9E6E36] dark:text-[#DFC48C]">
                              · متبقي {formatNumber(fin.remainingPrice)} {currencySymbol}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {order.linkedOrderNumber && (
                      <div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onViewLinkedOrder && order.linkedOrderId) {
                              onViewLinkedOrder(order.linkedOrderId);
                            }
                          }}
                          className="inline-flex items-center gap-1 text-[11px] text-amber-800 dark:text-amber-300 font-bold hover:underline cursor-pointer"
                        >
                          <Link2 className="w-3 h-3" />
                          <span>مرتبط بثوب #{order.linkedOrderNumber}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2.5 border-t border-[#E2D4BA] dark:border-[#253A44]" onClick={(e) => e.stopPropagation()}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<Eye className="w-3.5 h-3.5 text-amber-400" />}
                      onClick={() => onViewOrder(order)}
                      className="min-h-[34px] px-2.5 text-[11px]"
                    >
                      التفاصيل
                    </Button>

                    {nextStage ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="min-h-[34px] px-2.5 text-[11px] bg-[#1E2B33]/10 dark:bg-[#1E2B33]/35 text-[#1E2B33] dark:text-[#A9B7C0] border-[#1E2B33]/25 dark:border-[#345E67]/35"
                        rightIcon={<ArrowLeft className="w-3.5 h-3.5" />}
                        onClick={() => onUpdateOrderStatus(order.id, nextStage.next)}
                      >
                        {nextStage.label}
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<Printer className="w-3.5 h-3.5" />}
                        onClick={() => onPrintOrderReceipt(order)}
                        className="min-h-[34px] px-2.5 text-[11px]"
                      >
                        طباعة
                      </Button>
                    )}

                    {onOpenQuickPos && fin.remainingPrice > 0 ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="min-h-[34px] px-2.5 text-[11px] bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300 border-amber-200 dark:border-amber-500/30"
                        leftIcon={<Receipt className="w-3.5 h-3.5" />}
                        onClick={() => onOpenQuickPos(order)}
                      >
                        تحصيل
                      </Button>
                    ) : whatsappEnabled ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="min-h-[34px] px-2.5 text-[11px] bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30"
                        leftIcon={<Send className="w-3.5 h-3.5" />}
                        onClick={() => handleQuickWhatsApp(order)}
                      >
                        واتساب
                      </Button>
                    ) : null}
                  </div>

                  <div className="relative" data-yalak-menu>
                    <button
                      type="button"
                      onClick={() => setOpenMenuOrderId((prev) => (prev === order.id ? null : order.id))}
                      aria-expanded={openMenuOrderId === order.id}
                      aria-label="خيارات إضافية"
                      className="w-8 h-8 rounded-lg border border-stone-200 dark:border-[#345E67] bg-stone-50 dark:bg-[#141E26] hover:bg-stone-100 dark:hover:bg-[#264B53] text-stone-700 dark:text-stone-200 inline-flex items-center justify-center cursor-pointer"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>

                    {openMenuOrderId === order.id && (
                      <div className="absolute left-0 bottom-full mb-1.5 w-48 rounded-2xl bg-[#FFFCF5] dark:bg-[#244951] border border-[#D1BC8E] dark:border-[#345E67] shadow-xl py-1.5 z-40 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuOrderId(null);
                            setBarcodeModalOrder(order);
                          }}
                          className="w-full px-3.5 py-2 text-right font-bold text-[#1E2B33] dark:text-amber-300 hover:bg-amber-50/70 dark:hover:bg-amber-500/10 flex items-center gap-2 cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5 shrink-0" />
                          <span>باركود وتفصيل العميل</span>
                        </button>
                        {whatsappEnabled && onOpenQuickPos && fin.remainingPrice > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuOrderId(null);
                              handleQuickWhatsApp(order);
                            }}
                            className="w-full px-3.5 py-2 text-right font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50/70 dark:hover:bg-emerald-500/15 flex items-center gap-2 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5 shrink-0" />
                            <span>إرسال واتساب</span>
                          </button>
                        )}
                        {nextStage && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuOrderId(null);
                              onPrintOrderReceipt(order);
                            }}
                            className="w-full px-3.5 py-2 text-right font-bold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-[#22353E] flex items-center gap-2 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5 shrink-0" />
                            <span>طباعة الفاتورة</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuOrderId(null);
                            onEditOrder(order);
                          }}
                          className="w-full px-3.5 py-2 text-right font-bold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-[#22353E] flex items-center gap-2 cursor-pointer"
                        >
                          <Edit className="w-3.5 h-3.5 shrink-0" />
                          <span>تعديل الطلب</span>
                        </button>
                        {canDeleteOrders && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuOrderId(null);
                              setOrderToDelete(order);
                            }}
                            className="w-full px-3.5 py-2 text-right font-bold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 flex items-center gap-2 cursor-pointer border-t border-stone-100 dark:border-[#334448] mt-1 pt-2"
                          >
                            <Trash2 className="w-3.5 h-3.5 shrink-0" />
                            <span>حذف الطلب</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Extensible Models Manager Modal */}
      <ModalShell
        isOpen={isModelsManagerOpen}
        onClose={() => setIsModelsManagerOpen(false)}
        headerTone="navy"
        size="xl"
        icon={<Settings2 className="w-5 h-5 text-[#DFC48C]" />}
        title="إدارة موديلات اليلق (السديري)"
        subtitle="الموديلات الأساسية قابلة للتوسعة بإضافة موديلات مخصصة للمشغل"
      >
        <div className="space-y-4">
          <div className="space-y-2">
            {models.map((m) => (
              <div
                key={m.id}
                className="p-3.5 rounded-2xl bg-[#FBF6EB] dark:bg-[#112022] border border-[#DCCCB1] dark:border-[#2B4345] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black text-xs sm:text-sm text-[#122628] dark:text-[#FBF6EB]">
                      {m.name}
                    </span>
                    <StatusBadge tone={m.isReversible ? 'amber' : 'emerald'} size="xs">
                      {m.isReversible ? 'ذو وجهين' : 'وجه واحد'}
                    </StatusBadge>
                  </div>
                  <p className="text-[11px] text-[#6A6050] dark:text-[#A4B5B2] mt-0.5">
                    {m.description}
                  </p>
                </div>
                {m.isCustom && (
                  <button
                    type="button"
                    onClick={() => handleDeleteModel(m.id)}
                    className="min-h-[38px] min-w-[38px] p-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer shrink-0 flex items-center justify-center"
                    title="حذف الموديل المخصص"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <form
            onSubmit={handleSaveModel}
            className="p-4 rounded-2xl bg-[#F6EFE2]/80 dark:bg-[#0F1C1E] border border-[#DCCCB1] dark:border-[#2B4345] space-y-3"
          >
            <div className="text-xs font-black text-[#122628] dark:text-[#FBF6EB]">
              إضافة موديل يلق جديد
            </div>
            <input
              type="text"
              value={newModelName}
              onChange={(e) => setNewModelName(e.target.value)}
              placeholder="اسم الموديل الجديد"
              className="kh-input"
            />
            <input
              type="text"
              value={newModelDesc}
              onChange={(e) => setNewModelDesc(e.target.value)}
              placeholder="وصف الموديل (اختياري)"
              className="kh-input"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="flex items-center gap-2 text-xs font-bold text-[#3D352A] dark:text-[#D5C9B4] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newModelReversible}
                  onChange={(e) => setNewModelReversible(e.target.checked)}
                  className="w-4 h-4 accent-[#143C42]"
                />
                <span>يدعم الوجهين (لون وجه أول + لون وجه ثاني)</span>
              </label>
              <Button
                type="submit"
                variant="primary"
                size="md"
                leftIcon={<Check className="w-4 h-4 text-[#DFC48C]" />}
              >
                إضافة الموديل
              </Button>
            </div>
          </form>
        </div>
      </ModalShell>

      {/* Delete Confirmation */}
      <ConfirmDialogModal
        isOpen={Boolean(orderToDelete)}
        title="تأكيد حذف طلب اليلق"
        description={
          orderToDelete
            ? `هل أنت متأكد من حذف طلب اليلق رقم #${orderToDelete.orderNumber} للعميل "${orderToDelete.clientName}"؟`
            : ''
        }
        confirmLabel="نعم، احذف الطلب"
        cancelLabel="تراجع"
        variant="danger"
        onConfirm={() => {
          if (orderToDelete) {
            onDeleteOrder(orderToDelete.id);
          }
          setOrderToDelete(null);
        }}
        onCancel={() => setOrderToDelete(null)}
      />

      {barcodeModalOrder && shop && (
        <React.Suspense fallback={null}>
          <LazyOrderBarcodeModal
            isOpen={Boolean(barcodeModalOrder)}
            onClose={() => setBarcodeModalOrder(null)}
            order={barcodeModalOrder}
            shop={shop}
            onPreviewCustomerView={onPreviewCustomerView}
          />
        </React.Suspense>
      )}
    </div>
  );
};

export const YalakSection = React.memo(YalakSectionComponent);
