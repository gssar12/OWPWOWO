import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Plus,
  Edit2,
  Trash2,
  Eye,
  Clock,
  PauseCircle,
  PlayCircle,
  ExternalLink,
  Sliders,
  Download,
  Copy,
  MessageCircle,
  CheckCircle2,
  AlertOctagon,
  FlaskConical,
  RotateCcw,
  Archive
} from 'lucide-react';
import { TailorShop } from '../../types';
import {
  getShopSubscriptionDetails,
  getAdminPlanMeta,
  PlatformAnalytics,
  WorkshopLiveStats
} from '../../utils/adminStorage';
import { exportShopsToCsv } from '../../utils/adminExportUtils';
import {
  Button,
  EmptyState,
  FilterToolbar,
  SectionCard,
  SegmentedTabs,
  Select,
  StatCard,
  StatusBadge
} from '../ui/DesignSystem';
import {
  AdminActionMenu,
  AdminPageHeader,
  AdminTablePagination
} from './AdminUiPrimitives';

interface ShopsTabProps {
  shops: TailorShop[];
  filteredShops: TailorShop[];
  analytics: PlatformAnalytics;
  availableCities: string[];
  workshopStatsMap: Record<string, WorkshopLiveStats>;
  shopSearchQuery: string;
  setShopSearchQuery: (v: string) => void;
  statusFilter: 'all' | 'active' | 'expiring' | 'expired' | 'suspended' | 'trial';
  setStatusFilter: (v: 'all' | 'active' | 'expiring' | 'expired' | 'suspended' | 'trial') => void;
  shopCityFilter: string;
  setShopCityFilter: (v: string) => void;
  shopSortBy: 'default' | 'days_asc' | 'days_desc' | 'orders_desc' | 'revenue_desc' | 'name';
  setShopSortBy: (v: 'default' | 'days_asc' | 'days_desc' | 'orders_desc' | 'revenue_desc' | 'name') => void;
  selectedShopIds: string[];
  setSelectedShopIds: (ids: string[]) => void;
  canEditWorkshops: boolean;
  canDeleteWorkshops: boolean;
  canManageSubscriptions: boolean;
  canSimulateWorkshop: boolean;
  canExportBackups: boolean;
  onOpenNewShop: () => void;
  onEditShop: (shop: TailorShop) => void;
  onInspectShop: (shop: TailorShop) => void;
  onOpenPermissions: (shop: TailorShop) => void;
  onOpenCustomDays: (shop: TailorShop) => void;
  onSimulateShop: (shop: TailorShop) => void;
  onToggleSelectShop: (shopId: string) => void;
  onRequestToggleShopActive: (shopId: string, shopName: string, currentlyActive: boolean) => void;
  onRequestDeleteShop: (shopId: string, shopName: string) => void;
  onBatchExtendSelected: (days: number) => void;
  onBatchToggleSelected: (active: boolean) => void;
  onBatchDeleteSelected: () => void;
  onCopyShopCredentials: (shop: TailorShop) => void;
  getWhatsAppUrlForShop: (shop: TailorShop, mode: 'credentials' | 'renewal') => string;
  onInjectStressLoad?: (shopId: string, shopName: string) => void;
  onResetStressLoad?: (shopId: string, shopName: string) => void;
  showToast: (msg: string) => void;
}

export const ShopsTab: React.FC<ShopsTabProps> = ({
  shops,
  filteredShops,
  analytics,
  availableCities,
  workshopStatsMap,
  shopSearchQuery,
  setShopSearchQuery,
  statusFilter,
  setStatusFilter,
  shopCityFilter,
  setShopCityFilter,
  shopSortBy,
  setShopSortBy,
  selectedShopIds,
  setSelectedShopIds,
  canEditWorkshops,
  canDeleteWorkshops,
  canManageSubscriptions,
  canSimulateWorkshop,
  canExportBackups,
  onOpenNewShop,
  onEditShop,
  onInspectShop,
  onOpenPermissions,
  onOpenCustomDays,
  onSimulateShop,
  onToggleSelectShop,
  onRequestToggleShopActive,
  onRequestDeleteShop,
  onBatchExtendSelected,
  onBatchToggleSelected,
  onBatchDeleteSelected,
  onCopyShopCredentials,
  getWhatsAppUrlForShop,
  onInjectStressLoad,
  onResetStressLoad,
  showToast
}) => {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setPage(1);
  }, [shopSearchQuery, statusFilter, shopCityFilter, shopSortBy]);

  const paginatedShops = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredShops.slice(start, start + pageSize);
  }, [filteredShops, page, pageSize]);

  const allVisibleSelected =
    paginatedShops.length > 0 && paginatedShops.every((s) => selectedShopIds.includes(s.id));

  const toggleSelectPage = () => {
    if (allVisibleSelected) {
      const pageIds = new Set(paginatedShops.map((s) => s.id));
      setSelectedShopIds(selectedShopIds.filter((id) => !pageIds.has(id)));
    } else {
      const merged = new Set([...selectedShopIds, ...paginatedShops.map((s) => s.id)]);
      setSelectedShopIds(Array.from(merged));
    }
  };

  const getStatusDisplay = (shop: TailorShop) => {
    const sub = getShopSubscriptionDetails(shop.subscriptionEndDate);
    if (shop.archivedAt) {
      return { label: 'مؤرشف', tone: 'neutral' as const, sub };
    }
    if (shop.isActive === false) {
      return { label: 'موقوف', tone: 'rose' as const, sub };
    }
    if (sub.status === 'expired') {
      return { label: 'منتهي', tone: 'rose' as const, sub };
    }
    if (sub.status === 'expiring') {
      return { label: `ينتهي (${sub.daysRemaining} ي)`, tone: 'amber' as const, sub };
    }
    if (shop.isTrial) {
      return { label: `تجريبي (${sub.daysRemaining} ي)`, tone: 'sky' as const, sub };
    }
    return { label: 'نشط', tone: 'emerald' as const, sub };
  };

  const buildRowActions = (shop: TailorShop) => {
    const isArchived = Boolean(shop.archivedAt);
    const isSuspended = shop.isActive === false && !isArchived;
    return [
      {
        id: 'simulate',
        label: 'دخول إداري موثّق',
        icon: <ExternalLink className="w-3.5 h-3.5 text-amber-400" />,
        hidden: !canSimulateWorkshop || isArchived,
        onClick: () => onSimulateShop(shop)
      },
      {
        id: 'edit',
        label: 'تعديل بيانات الورشة',
        icon: <Edit2 className="w-3.5 h-3.5 text-sky-400" />,
        hidden: !canEditWorkshops || isArchived,
        onClick: () => onEditShop(shop)
      },
      {
        id: 'custom-days',
        label: 'تمديد / تخصيص الاشتراك',
        icon: <Clock className="w-3.5 h-3.5 text-amber-400" />,
        hidden: !canManageSubscriptions,
        onClick: () => onOpenCustomDays(shop)
      },
      {
        id: 'permissions',
        label: 'الميزات والحصص',
        icon: <Sliders className="w-3.5 h-3.5 text-sky-400" />,
        hidden: !canEditWorkshops,
        onClick: () => onOpenPermissions(shop)
      },
      {
        id: 'copy-creds',
        label: 'نسخ بيانات الدخول',
        icon: <Copy className="w-3.5 h-3.5 text-[#93A1AA]" />,
        onClick: () => onCopyShopCredentials(shop)
      },
      {
        id: 'whatsapp',
        label: 'مراسلة واتساب',
        icon: <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />,
        hidden: !(shop.whatsapp || shop.phone),
        href: getWhatsAppUrlForShop(shop, 'renewal')
      },
      {
        id: 'stress-inject',
        label: 'حقن بيانات اختبار ضغط',
        icon: <FlaskConical className="w-3.5 h-3.5 text-amber-400" />,
        hidden: !(shop.id === 'shop-stress-test-01' && onInjectStressLoad && canEditWorkshops),
        onClick: () => onInjectStressLoad?.(shop.id, shop.name)
      },
      {
        id: 'stress-reset',
        label: 'تصفير بيانات الاختبار',
        icon: <RotateCcw className="w-3.5 h-3.5 text-[#93A1AA]" />,
        hidden: !(shop.id === 'shop-stress-test-01' && onResetStressLoad && canEditWorkshops),
        onClick: () => onResetStressLoad?.(shop.id, shop.name)
      },
      {
        id: 'toggle-active',
        label: isSuspended ? 'إعادة تفعيل الورشة' : 'إيقاف الورشة مؤقتاً',
        icon: isSuspended ? (
          <PlayCircle className="w-3.5 h-3.5 text-emerald-400" />
        ) : (
          <PauseCircle className="w-3.5 h-3.5 text-rose-400" />
        ),
        hidden: !canEditWorkshops || isArchived,
        danger: !isSuspended,
        onClick: () => onRequestToggleShopActive(shop.id, shop.name, shop.isActive !== false)
      },
      {
        id: 'delete',
        label: 'حذف الورشة نهائياً',
        icon: <Trash2 className="w-3.5 h-3.5 text-rose-400" />,
        hidden: !canDeleteWorkshops,
        danger: true,
        onClick: () => onRequestDeleteShop(shop.id, shop.name)
      }
    ];
  };

  return (
    <div className="space-y-5 animate-in fade-in">
      <AdminPageHeader
        icon={<Building2 className="w-5 h-5" />}
        title="إدارة الورش"
        description="دليل الورش المسجلة بالمنصة مع متابعة حالة الاشتراك، الأداء التشغيلي، وفتح ملف كل ورشة."
        badge={
          <span className="text-xs font-bold text-[#93A1AA] tabular-nums">
            ({shops.length})
          </span>
        }
        secondaryActions={
          canExportBackups ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const ok = exportShopsToCsv(filteredShops, workshopStatsMap);
                showToast(
                  ok
                    ? `تم تصدير (${filteredShops.length}) ورشة إلى CSV بنجاح`
                    : 'تعذر تصدير البيانات'
                );
              }}
              leftIcon={<Download className="w-3.5 h-3.5 text-amber-400" />}
            >
              تصدير CSV
            </Button>
          ) : undefined
        }
        primaryAction={
          canEditWorkshops ? (
            <Button
              variant="luxury"
              size="sm"
              onClick={onOpenNewShop}
              leftIcon={<Plus className="w-4 h-4 stroke-[2.5]" />}
            >
              إضافة ورشة جديدة
            </Button>
          ) : undefined
        }
      />

      {/* Contextual Status KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="إجمالي الورش"
          value={<span className="tabular-nums">{analytics.totalShops}</span>}
          icon={<Building2 className="w-4 h-4" />}
          tone="amber"
          className="atelier-stagger-1"
          onClick={() => setStatusFilter('all')}
        />
        <StatCard
          label="ورش نشطة"
          value={<span className="tabular-nums text-emerald-400">{analytics.activeShops}</span>}
          icon={<CheckCircle2 className="w-4 h-4" />}
          tone="emerald"
          className="atelier-stagger-2"
          onClick={() => setStatusFilter('active')}
        />
        <StatCard
          label="تنتهي قريباً"
          value={<span className="tabular-nums text-amber-300">{analytics.expiringSoonShops}</span>}
          icon={<Clock className="w-4 h-4" />}
          tone="amber"
          className="atelier-stagger-3"
          onClick={() => setStatusFilter('expiring')}
        />
        <StatCard
          label="منتهية أو موقوفة"
          value={
            <span className="tabular-nums text-rose-400">
              {analytics.expiredShops + analytics.suspendedShops}
            </span>
          }
          icon={<AlertOctagon className="w-4 h-4" />}
          tone="rose"
          className="atelier-stagger-4"
          onClick={() => setStatusFilter('expired')}
        />
      </div>

      {/* Filter & Search Toolbar */}
      <FilterToolbar
        searchValue={shopSearchQuery}
        onSearchChange={setShopSearchQuery}
        searchPlaceholder="ابحث باسم الورشة، المالك، رقم الجوال، المدينة، أو اسم المستخدم..."
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={shopCityFilter}
              onChange={(e) => setShopCityFilter(e.target.value)}
              className="kh-input !w-auto min-h-[38px] text-xs font-bold"
            >
              <option value="all">كل المدن</option>
              {availableCities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>

            <Select
              value={shopSortBy}
              onChange={(e) => setShopSortBy(e.target.value as ShopsTabProps['shopSortBy'])}
              className="kh-input !w-auto min-h-[38px] text-xs font-bold"
            >
              <option value="default">الترتيب الافتراضي</option>
              <option value="days_asc">الأقرب للانتهاء</option>
              <option value="days_desc">الأطول صلاحية</option>
              <option value="orders_desc">الأكثر طلبات</option>
              <option value="revenue_desc">الأعلى مبيعات</option>
              <option value="name">أبجدياً</option>
            </Select>
          </div>
        }
        bottomSlot={
          <div className="pt-2 border-t border-[#334448] flex flex-wrap items-center justify-between gap-2">
            <SegmentedTabs<'all' | 'active' | 'expiring' | 'expired' | 'suspended' | 'trial'>
              size="sm"
              value={statusFilter}
              onChange={setStatusFilter}
              items={[
                { id: 'all', label: 'الكل', count: shops.length },
                { id: 'active', label: 'نشطة', count: analytics.activeShops },
                { id: 'trial', label: 'تجريبية', count: analytics.trialShops },
                { id: 'expiring', label: 'قريبة الانتهاء', count: analytics.expiringSoonShops },
                { id: 'expired', label: 'منتهية', count: analytics.expiredShops },
                { id: 'suspended', label: 'موقوفة', count: analytics.suspendedShops }
              ]}
            />
          </div>
        }
      />

      {/* Contextual Bulk Actions Bar */}
      {selectedShopIds.length > 0 && (
        <div className="p-3 rounded-2xl bg-[#16232B] border border-amber-500/40 flex flex-wrap items-center justify-between gap-3 text-xs animate-in fade-in">
          <div className="font-bold text-white tabular-nums">
            تم تحديد <strong className="text-amber-300">{selectedShopIds.length}</strong> ورشة
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canManageSubscriptions && (
              <Button variant="outline" size="sm" onClick={() => onBatchExtendSelected(30)}>
                تمديد +30 يوم
              </Button>
            )}
            {canEditWorkshops && (
              <>
                <Button variant="outline" size="sm" onClick={() => onBatchToggleSelected(true)}>
                  تفعيل المحدد
                </Button>
                <Button variant="outline" size="sm" onClick={() => onBatchToggleSelected(false)}>
                  إيقاف المحدد
                </Button>
              </>
            )}
            {canDeleteWorkshops && (
              <Button variant="danger" size="sm" onClick={onBatchDeleteSelected}>
                حذف المحدد
              </Button>
            )}
            <button
              type="button"
              onClick={() => setSelectedShopIds([])}
              className="px-2.5 py-1.5 text-[#93A1AA] hover:text-white font-bold cursor-pointer"
            >
              إلغاء التحديد
            </button>
          </div>
        </div>
      )}

      {/* Main Content: Empty State / Desktop Enterprise Table / Mobile & Cards View */}
      {filteredShops.length === 0 ? (
        <SectionCard padding="lg">
          <EmptyState
            icon={<Building2 className="w-6 h-6 text-amber-400" />}
            title="لا توجد ورش مطابقة للبحث أو الفلتر"
            description="جرّب مسح عبارة البحث أو اختيار حالة اشتراك أخرى لعرض الورش المسجلة."
            action={
              shopSearchQuery || statusFilter !== 'all' || shopCityFilter !== 'all' ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setShopSearchQuery('');
                    setStatusFilter('all');
                    setShopCityFilter('all');
                  }}
                >
                  إعادة ضبط الفلاتر
                </Button>
              ) : undefined
            }
          />
        </SectionCard>
      ) : (
        <SectionCard padding="md" className="space-y-4 overflow-visible">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#22343E]">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#C5CDD2] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allVisibleSelected}
                onChange={toggleSelectPage}
                aria-label="تحديد كل الورش في الصفحة"
                className="accent-amber-500 rounded cursor-pointer"
              />
              <span>تحديد كل الورش في هذه الصفحة</span>
            </label>
            <span className="text-[11px] font-bold text-[#93A1AA] tabular-nums">
              {paginatedShops.length} من أصل {filteredShops.length} ورشة
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {paginatedShops.map((shop) => {
              const stats = workshopStatsMap[shop.id] || {
                ordersCount: 0,
                clientsCount: 0,
                staffCount: 0,
                fabricsCount: 0,
                totalRevenue: 0,
                urgentOrdersCount: 0
              };
              const { label, tone, sub } = getStatusDisplay(shop);
              const planMeta = getAdminPlanMeta(shop.planId);
              const isSelected = selectedShopIds.includes(shop.id);
              const avatarToneClass =
                tone === 'emerald'
                  ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                  : tone === 'amber'
                  ? 'bg-[#E5944D]/12 border-[#E5944D]/35 text-[#F2B366]'
                  : tone === 'rose'
                  ? 'bg-rose-500/12 border-rose-500/30 text-rose-300'
                  : tone === 'sky'
                  ? 'bg-sky-500/12 border-sky-500/30 text-sky-300'
                  : 'bg-[#1D2F39] border-[#334448] text-[#9EB0BA]';

              return (
                <div
                  key={shop.id}
                  onClick={() => onInspectShop(shop)}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500/10 border-amber-500/50'
                      : 'bg-[#0F1B23] border-[#334448] hover:border-amber-500/40 hover:bg-[#14232D]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="pt-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onToggleSelectShop(shop.id)}
                          aria-label={`تحديد ${shop.name}`}
                          className="accent-amber-500 rounded cursor-pointer"
                        />
                      </div>
                      <div
                        className={`w-9 h-9 rounded-xl border font-black text-xs flex items-center justify-center shrink-0 ${avatarToneClass}`}
                      >
                        {shop.name.trim().charAt(0) || 'و'}
                      </div>
                      <div className="min-w-0">
                        <div className="font-black text-sm text-white flex items-center gap-1.5">
                          <span className="truncate">{shop.name}</span>
                          {shop.archivedAt && (
                            <Archive className="w-3.5 h-3.5 text-[#93A1AA] shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] text-[#93A1AA] mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span>{shop.city || 'الرياض'}</span>
                          <span aria-hidden="true">·</span>
                          <span dir="ltr" className="font-mono text-[10px]">
                            @{shop.username || shop.id}
                          </span>
                        </div>
                      </div>
                    </div>
                    <StatusBadge tone={tone} size="xs" className="shrink-0">
                      {label}
                    </StatusBadge>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-[#E2E8EC] truncate">
                        {shop.ownerName || '—'}
                      </div>
                      <div
                        dir="ltr"
                        className="text-[11px] font-mono text-[#93A1AA] tabular-nums text-right"
                      >
                        {shop.phone || shop.whatsapp || '—'}
                      </div>
                    </div>
                    <div className="text-left">
                      <div className="font-bold text-amber-300 text-xs">
                        {shop.planName || planMeta.name}
                      </div>
                      <div className="text-[11px] text-[#93A1AA] tabular-nums">
                        {shop.subscriptionEndDate} ·{' '}
                        <span
                          className={
                            sub.daysRemaining < 0
                              ? 'text-rose-400 font-bold'
                              : sub.daysRemaining <= 7
                              ? 'text-amber-300 font-bold'
                              : 'text-[#C5CDD2]'
                          }
                        >
                          {sub.daysRemaining < 0
                            ? `منتهي (${Math.abs(sub.daysRemaining)} ي)`
                            : `${sub.daysRemaining} يوم`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#13222B] border border-[#283B45] p-2.5 text-center text-xs tabular-nums">
                    <div>
                      <div className="text-[10px] text-[#93A1AA]">الطلبات</div>
                      <div className="font-black text-white">{stats.ordersCount} طلب</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#93A1AA]">الإيراد المسجل</div>
                      <div className="font-black text-emerald-400">
                        {stats.totalRevenue.toLocaleString()} ر.س
                      </div>
                    </div>
                  </div>

                  <div
                    className="flex items-center justify-between gap-2 pt-2 border-t border-[#22343E]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onInspectShop(shop)}
                      leftIcon={<Eye className="w-3.5 h-3.5 text-amber-400" />}
                      className="flex-1 whitespace-nowrap"
                    >
                      فتح الملف
                    </Button>
                    <AdminActionMenu
                      items={buildRowActions(shop)}
                      triggerLabel={`إجراءات ${shop.name}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <AdminTablePagination
            totalItems={filteredShops.length}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </SectionCard>
      )}
    </div>
  );
};
