import React, { useMemo, useState } from 'react';
import {
  ClipboardList,
  Package,
  Wallet,
  TrendingUp,
  Download,
  Eye,
  AlertTriangle,
  Layers,
  User as UserIcon,
  Calendar,
  Phone,
  CheckCircle2
} from 'lucide-react';
import { TailorShop, Order, InventoryFabric } from '../../types';
import { AdminRealOperationalMetrics } from './adminTypes';
import { exportOrdersToCsv, exportFabricsToCsv } from '../../utils/adminExportUtils';
import {
  Button,
  StatCard,
  StatStrip,
  SectionCard,
  FilterToolbar,
  StatusBadge,
  EmptyState,
  ModalShell,
  SegmentedTabs,
  Select
} from '../ui/DesignSystem';
import { AdminPageHeader } from './AdminUiPrimitives';

const ORDER_STATUS_LABELS: Record<string, string> = {
  received: 'استلام وقماش',
  cutting: 'مرحلة القص',
  sewing: 'قيد الخياطة',
  fitting: 'مرحلة البروفة',
  ready: 'جاهز للتسليم',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
};

const ORDER_STATUS_TONES: Record<string, 'neutral' | 'amber' | 'emerald' | 'rose' | 'sky' | 'blue'> = {
  received: 'neutral',
  cutting: 'sky',
  sewing: 'amber',
  fitting: 'blue',
  ready: 'emerald',
  delivered: 'emerald',
  cancelled: 'rose',
};

const UNIT_LABELS: Record<string, string> = {
  meter: 'متر',
  yard: 'ياردة',
  roll: 'طاقة',
  piece: 'قطعة'
};

interface OpsTabProps {
  mode: 'orders' | 'inventory';
  shops: TailorShop[];
  shopNameMap: Record<string, string>;
  realOperationalMetrics: AdminRealOperationalMetrics;
  globalOrdersCount: number;
  filteredGlobalOrders: Order[];
  orderSearchQuery: string;
  setOrderSearchQuery: (v: string) => void;
  orderWorkshopFilter: string;
  setOrderWorkshopFilter: (v: string) => void;
  orderStatusFilter: string;
  setOrderStatusFilter: (v: string) => void;
  globalFabricsCount: number;
  filteredGlobalFabrics: InventoryFabric[];
  inventorySearchQuery: string;
  setInventorySearchQuery: (v: string) => void;
  inventoryWorkshopFilter: string;
  setInventoryWorkshopFilter: (v: string) => void;
  inventoryStockFilter: 'all' | 'low' | 'healthy';
  setInventoryStockFilter: (v: 'all' | 'low' | 'healthy') => void;
  canExportBackups?: boolean;
  showToast?: (msg: string) => void;
}

export const OpsTab: React.FC<OpsTabProps> = ({
  mode,
  shops,
  shopNameMap,
  realOperationalMetrics,
  globalOrdersCount,
  filteredGlobalOrders,
  orderSearchQuery,
  setOrderSearchQuery,
  orderWorkshopFilter,
  setOrderWorkshopFilter,
  orderStatusFilter,
  setOrderStatusFilter,
  globalFabricsCount,
  filteredGlobalFabrics,
  inventorySearchQuery,
  setInventorySearchQuery,
  inventoryWorkshopFilter,
  setInventoryWorkshopFilter,
  inventoryStockFilter,
  setInventoryStockFilter,
  canExportBackups = true,
  showToast
}) => {
  const [selectedOrderForInspect, setSelectedOrderForInspect] = useState<Order | null>(null);

  const inventoryStats = useMemo(() => {
    let lowCount = 0;
    let outCount = 0;
    let totalUnits = 0;
    let estimatedCostValue = 0;

    filteredGlobalFabrics.forEach((f) => {
      const qty = Number(f.quantity) || 0;
      totalUnits += qty;
      if (qty <= 0) outCount++;
      else if (qty <= (Number(f.minAlertThreshold) || 0)) lowCount++;
      estimatedCostValue += qty * (Number(f.purchasePrice) || 0);
    });

    return {
      totalSkus: filteredGlobalFabrics.length,
      lowCount,
      outCount,
      totalUnits: Math.round(totalUnits * 10) / 10,
      estimatedCostValue: Math.round(estimatedCostValue)
    };
  }, [filteredGlobalFabrics]);

  if (mode === 'orders') {
    return (
      <div className="space-y-5 animate-in fade-in">
        <AdminPageHeader
          icon={<ClipboardList className="w-5 h-5" />}
          title="الطلبات العالمية"
          description="متابعة شاملة لجميع طلبات التفصيل عبر المشاغل المسجلة وحالة التحصيل ومراحل التنفيذ."
          badge={
            <StatusBadge tone="amber" size="xs">
              {filteredGlobalOrders.length} / {globalOrdersCount} طلب
            </StatusBadge>
          }
          secondaryActions={
            canExportBackups ? (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Download className="w-3.5 h-3.5 text-amber-400" />}
                onClick={() => {
                  const ok = exportOrdersToCsv(filteredGlobalOrders, shopNameMap);
                  showToast?.(ok ? `تم تصدير (${filteredGlobalOrders.length}) طلب إلى CSV بنجاح` : 'تعذر تصدير الطلبات');
                }}
              >
                تصدير CSV
              </Button>
            ) : undefined
          }
        />

        {/* Orders Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            label="إجمالي الطلبات المسجلة"
            value={realOperationalMetrics.totalOrders}
            icon={<ClipboardList className="w-4 h-4" />}
          />
          <StatCard
            label="إجمالي قيمة الفواتير"
            value={
              <span className="text-emerald-400">
                {realOperationalMetrics.totalOrderRevenue.toLocaleString()} <span className="text-xs font-bold">ر.س</span>
              </span>
            }
            tone="emerald"
            icon={<TrendingUp className="w-4 h-4" />}
          />
          <StatCard
            label="العربون المحصّل"
            value={
              <span className="text-amber-400">
                {realOperationalMetrics.totalCollectedDeposits.toLocaleString()} <span className="text-xs font-bold">ر.س</span>
              </span>
            }
            tone="amber"
            icon={<Wallet className="w-4 h-4" />}
          />
          <StatCard
            label="الرصيد المتبقي للتحصيل"
            value={
              <span className="text-rose-400">
                {realOperationalMetrics.totalRemainingBalances.toLocaleString()} <span className="text-xs font-bold">ر.س</span>
              </span>
            }
            tone="rose"
            icon={<Wallet className="w-4 h-4" />}
          />
        </div>

        <FilterToolbar
          searchValue={orderSearchQuery}
          onSearchChange={setOrderSearchQuery}
          searchPlaceholder="بحث برقم الطلب، اسم العميل، الهاتف..."
          rightSlot={
            <>
              <Select
                value={orderWorkshopFilter}
                onChange={(e) => setOrderWorkshopFilter(e.target.value)}
                className="kh-input w-full sm:!w-auto min-h-[44px] sm:min-h-[38px] text-xs font-bold min-w-[140px]"
              >
                <option value="all">كل المشاغل</option>
                {shops.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </Select>

              <Select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="kh-input w-full sm:!w-auto min-h-[44px] sm:min-h-[38px] text-xs font-bold min-w-[145px]"
              >
                <option value="all">كل الحالات</option>
                <option value="urgent">طلبات مستعجلة فقط</option>
                <option value="received">استلام وقماش</option>
                <option value="cutting">مرحلة القص</option>
                <option value="sewing">قيد الخياطة</option>
                <option value="fitting">مرحلة البروفة</option>
                <option value="ready">جاهز للتسليم</option>
                <option value="delivered">تم التسليم</option>
                <option value="cancelled">ملغي</option>
              </Select>
            </>
          }
          bottomSlot={
            <div className="pt-2 border-t border-[#334448]">
              <SegmentedTabs
                size="sm"
                value={orderStatusFilter}
                onChange={setOrderStatusFilter}
                items={[
                  { id: 'all', label: 'الكل', count: globalOrdersCount },
                  { id: 'urgent', label: 'مستعجل', count: realOperationalMetrics.urgentOrdersCount },
                  { id: 'received', label: 'استلام' },
                  { id: 'cutting', label: 'قص' },
                  { id: 'sewing', label: 'خياطة' },
                  { id: 'fitting', label: 'بروفة' },
                  { id: 'ready', label: 'جاهز' },
                  { id: 'delivered', label: 'مسلم', count: realOperationalMetrics.deliveredOrdersCount }
                ]}
              />
            </div>
          }
        />

        <SectionCard padding="md" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-amber-400 shrink-0" />
              <span>سجل طلبيات التفصيل المركزية بالمنصة</span>
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#93A1AA] tabular-nums">
                {filteredGlobalOrders.length} من {globalOrdersCount}
              </span>
              {canExportBackups && filteredGlobalOrders.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const ok = exportOrdersToCsv(filteredGlobalOrders, shopNameMap);
                    showToast?.(ok ? `تم تصدير (${filteredGlobalOrders.length}) طلب إلى ملف CSV بنجاح` : 'تعذر تصدير الطلبات');
                  }}
                  leftIcon={<Download className="w-3.5 h-3.5 text-amber-400" />}
                >
                  تصدير CSV
                </Button>
              )}
            </div>
          </div>

          {filteredGlobalOrders.length === 0 ? (
            <EmptyState
              icon={<ClipboardList className="w-6 h-6" />}
              title="لا توجد طلبيات مطابقة"
              description="عدّل فلاتر البحث أو المشغل لعرض الطلبيات المسجلة."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {filteredGlobalOrders.map((ord) => (
                <div
                  key={ord.id}
                  onClick={() => setSelectedOrderForInspect(ord)}
                  className="rounded-2xl border border-[#334448] bg-[#0F1B23] p-4 flex flex-col justify-between gap-3 hover:border-amber-500/40 hover:bg-[#14232D] transition-colors cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-black text-sm text-amber-300 tabular-nums">#{ord.orderNumber}</span>
                        <span className="font-bold text-sm text-white truncate">{ord.clientName}</span>
                      </div>
                      <div className="text-[11px] text-amber-400/90 font-semibold truncate mt-0.5">
                        {(ord.workshopId && shopNameMap[ord.workshopId]) || ord.workshopId || '—'}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1 justify-end shrink-0">
                      <StatusBadge tone={ORDER_STATUS_TONES[ord.status] || 'neutral'} size="xs">
                        {ORDER_STATUS_LABELS[ord.status] || ord.status}
                      </StatusBadge>
                      {ord.isUrgent && <StatusBadge tone="rose" size="xs">مستعجل</StatusBadge>}
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#13222B] border border-[#283B45] p-2.5 text-xs space-y-1">
                    <div className="font-semibold text-[#E5ECEF]">{ord.garmentType}</div>
                    <div className="text-[11px] text-[#93A1AA] truncate">
                      {ord.fabricDetails || 'قماش عميل'}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#22343E] text-xs">
                    <div className="space-y-0.5 tabular-nums">
                      <div className="text-[11px] text-[#C5CDD2]">التسليم: {ord.deliveryDate || '—'}</div>
                      <div className="font-black text-emerald-400">{ord.totalPrice} ريال</div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<Eye className="w-3.5 h-3.5 text-amber-400" />}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedOrderForInspect(ord);
                      }}
                    >
                      عرض
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        {/* Order Quick-Inspect Modal */}
        <ModalShell
          isOpen={Boolean(selectedOrderForInspect)}
          onClose={() => setSelectedOrderForInspect(null)}
          title={selectedOrderForInspect ? `تفاصيل الطلب المركزي #${selectedOrderForInspect.orderNumber}` : ''}
          subtitle={
            selectedOrderForInspect
              ? `${(selectedOrderForInspect.workshopId && shopNameMap[selectedOrderForInspect.workshopId]) || 'مشغل عام'} · ${selectedOrderForInspect.clientName}`
              : undefined
          }
          icon={<ClipboardList className="w-5 h-5 text-amber-400" />}
          headerTone="navy"
          size="md"
          panelClassName="dark"
          bodyClassName="p-5 sm:p-6 space-y-4 text-xs"
          footer={
            <Button variant="outline" size="md" onClick={() => setSelectedOrderForInspect(null)}>
              إغلاق
            </Button>
          }
        >
          {selectedOrderForInspect && (() => {
            const ord = selectedOrderForInspect;
            const total = Number(ord.totalPrice) || 0;
            const paid = Number(ord.deposit) || 0;
            const rem = typeof ord.remainingPrice === 'number' ? ord.remainingPrice : Math.max(0, total - paid);
            return (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#334448]">
                  <div className="flex items-center gap-2">
                    <StatusBadge tone={ORDER_STATUS_TONES[ord.status] || 'neutral'} size="sm">
                      {ORDER_STATUS_LABELS[ord.status] || ord.status}
                    </StatusBadge>
                    {ord.isUrgent && <StatusBadge tone="rose" size="sm">مستعجل</StatusBadge>}
                  </div>
                  <span className="font-mono text-[#93A1AA] text-[11px]">{ord.id}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#0F1B23] p-3.5 rounded-2xl border border-[#334448]">
                  <div className="space-y-1">
                    <div className="text-[10px] text-[#93A1AA] flex items-center gap-1">
                      <UserIcon className="w-3 h-3 text-amber-400" />
                      <span>العميل</span>
                    </div>
                    <div className="font-bold text-white">{ord.clientName}</div>
                    <div className="text-[11px] text-[#C5CDD2] tabular-nums flex items-center gap-1" dir="ltr">
                      <Phone className="w-3 h-3 text-emerald-400" />
                      <span>{ord.clientPhone || '—'}</span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[10px] text-[#93A1AA] flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-sky-400" />
                      <span>مواعيد التنفيذ</span>
                    </div>
                    <div className="text-[#C5CDD2] tabular-nums">الاستلام: <strong className="text-white"><bdi dir="ltr">{ord.receivedDate || '—'}</bdi></strong></div>
                    <div className="text-[#C5CDD2] tabular-nums">التسليم: <strong className="text-amber-300"><bdi dir="ltr">{ord.deliveryDate || '—'}</bdi></strong></div>
                  </div>
                </div>

                <div className="grid grid-cols-1 xs:grid-cols-3 gap-2.5 text-center bg-[#0F1B23] p-3 rounded-2xl border border-[#334448]">
                  <div className="min-w-0">
                    <div className="text-[10px] text-[#93A1AA]">الإجمالي</div>
                    <div className="text-sm font-black text-white tabular-nums mt-0.5 truncate">{total.toLocaleString()} ر.س</div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] text-[#93A1AA]">المدفوع</div>
                    <div className="text-sm font-black text-emerald-400 tabular-nums mt-0.5 truncate">{paid.toLocaleString()} ر.س</div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] text-[#93A1AA]">المتبقي</div>
                    <div className={`text-sm font-black tabular-nums mt-0.5 truncate ${rem > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {rem.toLocaleString()} ر.س
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#0F1B23] border border-[#334448] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[#93A1AA]">نوع التفصيل والموديل:</span>
                    <span className="font-bold text-white">{ord.garmentType}{ord.thobeModelName ? ` · ${ord.thobeModelName}` : ''}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#93A1AA]">تفاصيل القماش:</span>
                    <span className="font-semibold text-amber-300">{ord.fabricDetails || 'قماش عميل'}</span>
                  </div>
                  {ord.notes && (
                    <div className="pt-2 border-t border-[#334448] text-[#C5CDD2]">
                      <span className="text-[#93A1AA] block mb-0.5">ملاحظات الطلب:</span>
                      <p className="leading-relaxed">{ord.notes}</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </ModalShell>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-in fade-in">
      <AdminPageHeader
        icon={<Package className="w-5 h-5" />}
        title="مخزون الأقمشة العام"
        description="مراقبة كميات الأقمشة والخامات عبر جميع المشاغل وتنبيهات النفاد والانخفاض."
        badge={
          <StatusBadge tone="sky" size="xs">
            {filteredGlobalFabrics.length} / {globalFabricsCount} صنف
          </StatusBadge>
        }
        secondaryActions={
          canExportBackups ? (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Download className="w-3.5 h-3.5 text-amber-400" />}
              onClick={() => {
                const ok = exportFabricsToCsv(filteredGlobalFabrics, shopNameMap);
                showToast?.(ok ? `تم تصدير (${filteredGlobalFabrics.length}) صنف قماش إلى CSV بنجاح` : 'تعذر تصدير المخزون');
              }}
            >
              تصدير CSV
            </Button>
          ) : undefined
        }
      />

      <StatStrip
        columnsClassName="grid-cols-2 lg:grid-cols-5"
        items={[
          { label: 'أصناف الخامات المعروضة', value: inventoryStats.totalSkus },
          { label: 'إجمالي وحدات المخزون', value: inventoryStats.totalUnits.toLocaleString(), tone: 'sky' },
          { label: 'أصناف منخفضة الكمية', value: inventoryStats.lowCount, tone: inventoryStats.lowCount > 0 ? 'amber' : 'emerald' },
          { label: 'أصناف نافدة (0)', value: inventoryStats.outCount, tone: inventoryStats.outCount > 0 ? 'rose' : 'emerald' },
          { label: 'القيمة التقديرية للتكلفة', value: `${inventoryStats.estimatedCostValue.toLocaleString()} ر.س`, tone: 'emerald' }
        ]}
      />

      <FilterToolbar
        searchValue={inventorySearchQuery}
        onSearchChange={setInventorySearchQuery}
        searchPlaceholder="بحث باسم القماش، اللون، الموقع..."
        rightSlot={
          <>
            <Select
              value={inventoryWorkshopFilter}
              onChange={(e) => setInventoryWorkshopFilter(e.target.value)}
              className="kh-input w-full sm:!w-auto min-h-[44px] sm:min-h-[38px] text-xs font-bold min-w-[140px]"
            >
              <option value="all">كل المشاغل</option>
              {shops.map(s => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </Select>

            <Select
              value={inventoryStockFilter}
              onChange={(e) => setInventoryStockFilter(e.target.value as OpsTabProps['inventoryStockFilter'])}
              className="kh-input w-full sm:!w-auto min-h-[44px] sm:min-h-[38px] text-xs font-bold min-w-[165px]"
            >
              <option value="all">كل مستويات المخزون</option>
              <option value="low">مخزون منخفض (تحت حد التنبيه)</option>
              <option value="healthy">مخزون آمن ومكتمل</option>
            </Select>
          </>
        }
      />

      <SectionCard padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
            <Package className="w-5 h-5 text-amber-400 shrink-0" />
            <span>سجل وجرد مخزون الأقمشة والخامات</span>
          </h3>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#93A1AA] tabular-nums">
              {filteredGlobalFabrics.length} من {globalFabricsCount}
            </span>
            {canExportBackups && filteredGlobalFabrics.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const ok = exportFabricsToCsv(filteredGlobalFabrics, shopNameMap);
                  showToast?.(ok ? `تم تصدير (${filteredGlobalFabrics.length}) صنف مخزون إلى ملف CSV بنجاح` : 'تعذر تصدير المخزون');
                }}
                leftIcon={<Download className="w-3.5 h-3.5 text-amber-400" />}
              >
                تصدير CSV
              </Button>
            )}
          </div>
        </div>

        {filteredGlobalFabrics.length === 0 ? (
          <EmptyState
            icon={<Package className="w-6 h-6" />}
            title="لا توجد خامات مطابقة"
            description="جرّب تغيير معايير البحث أو مستوى المخزون لعرض الأصناف."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredGlobalFabrics.map((fab) => {
              const isLow = fab.quantity <= fab.minAlertThreshold;
              const unitLabel = UNIT_LABELS[fab.unit] || fab.unit;
              return (
                <div
                  key={fab.id}
                  className="rounded-2xl border border-[#334448] bg-[#0F1B23] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 font-black text-sm text-white">
                        {isLow ? (
                          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                        ) : (
                          <Layers className="w-4 h-4 text-amber-400 shrink-0" />
                        )}
                        <span className="truncate">{fab.name}</span>
                      </div>
                      <div className="text-[11px] text-amber-400 font-semibold truncate mt-0.5">
                        {(fab.workshopId && shopNameMap[fab.workshopId]) || fab.workshopId || '—'}
                      </div>
                    </div>
                    <StatusBadge tone={isLow ? 'rose' : 'emerald'} size="xs" className="shrink-0">
                      {isLow ? 'مخزون منخفض' : 'آمن'}
                    </StatusBadge>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs text-[#C5CDD2]">
                    <span>اللون: <strong className="text-white">{fab.color || '—'}</strong></span>
                    <span className="text-[#93A1AA] truncate">{fab.location || 'الرف الرئيسي'}</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#13222B] border border-[#283B45] p-2.5 text-center text-xs tabular-nums">
                    <div>
                      <div className="text-[10px] text-[#93A1AA]">الكمية</div>
                      <div className="font-black text-white">{fab.quantity} {unitLabel}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#93A1AA]">حد التنبيه</div>
                      <div className="font-bold text-[#C5CDD2]">{fab.minAlertThreshold} {unitLabel}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#93A1AA]">سعر الوحدة</div>
                      <div className="font-bold text-emerald-400">
                        {fab.purchasePrice ? `${fab.purchasePrice} ريال` : '—'}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>
    </div>
  );
};
