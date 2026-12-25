import React, { useEffect, useMemo, useState } from 'react';
import {
  CreditCard,
  Clock,
  CheckCircle2,
  AlertOctagon,
  Download,
  RefreshCw,
  Sliders,
  Calendar,
  MessageCircle,
  Eye,
  MinusCircle,
  PlusCircle,
  Wallet
} from 'lucide-react';
import { TailorShop } from '../../types';
import {
  getShopSubscriptionDetails,
  getAdminPlanMeta,
  ADMIN_PLAN_CATALOG,
  PlatformAnalytics
} from '../../utils/adminStorage';
import { exportSubscriptionsToCsv } from '../../utils/adminExportUtils';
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

interface SubscriptionsTabProps {
  analytics: PlatformAnalytics;
  filteredSubscriptions: TailorShop[];
  subSearchQuery: string;
  setSubSearchQuery: (v: string) => void;
  subStatusFilter: 'all' | 'active' | 'expiring' | 'expired' | 'trial';
  setSubStatusFilter: (v: 'all' | 'active' | 'expiring' | 'expired' | 'trial') => void;
  subPlanFilter: string;
  setSubPlanFilter: (v: string) => void;
  canManageSubscriptions: boolean;
  canExportBackups: boolean;
  onAdjustSubscriptionDays: (shopId: string, deltaDays: number) => void;
  onExtendShop: (shopId: string, days: number) => void;
  onOpenCustomDays: (shop: TailorShop) => void;
  onOpenPlanModal: (shop: TailorShop) => void;
  onToggleAutoRenew: (shop: TailorShop) => void;
  onInspectShop?: (shop: TailorShop) => void;
  getWhatsAppUrlForShop: (shop: TailorShop, mode: 'credentials' | 'renewal') => string;
  showToast: (msg: string) => void;
}

export const SubscriptionsTab: React.FC<SubscriptionsTabProps> = ({
  analytics,
  filteredSubscriptions,
  subSearchQuery,
  setSubSearchQuery,
  subStatusFilter,
  setSubStatusFilter,
  subPlanFilter,
  setSubPlanFilter,
  canManageSubscriptions,
  canExportBackups,
  onAdjustSubscriptionDays,
  onExtendShop,
  onOpenCustomDays,
  onOpenPlanModal,
  onToggleAutoRenew,
  onInspectShop,
  getWhatsAppUrlForShop,
  showToast
}) => {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setPage(1);
  }, [subSearchQuery, subStatusFilter, subPlanFilter]);

  const paginatedSubs = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredSubscriptions.slice(start, start + pageSize);
  }, [filteredSubscriptions, page, pageSize]);

  const buildRowActions = (shop: TailorShop) => [
    {
      id: 'extend-year',
      label: 'تجديد سنوي (+365 يوم)',
      icon: <PlusCircle className="w-3.5 h-3.5 text-emerald-400" />,
      hidden: !canManageSubscriptions,
      onClick: () => onExtendShop(shop.id, 365)
    },
    {
      id: 'change-plan',
      label: 'تغيير الباقة',
      icon: <Sliders className="w-3.5 h-3.5 text-amber-400" />,
      hidden: !canManageSubscriptions,
      onClick: () => onOpenPlanModal(shop)
    },
    {
      id: 'custom-date',
      label: 'تخصيص مدة أو تاريخ انتهاء',
      icon: <Calendar className="w-3.5 h-3.5 text-sky-400" />,
      hidden: !canManageSubscriptions,
      onClick: () => onOpenCustomDays(shop)
    },
    {
      id: 'auto-renew',
      label: shop.autoRenew ? 'إيقاف التجديد التلقائي' : 'تفعيل التجديد التلقائي',
      icon: <RefreshCw className="w-3.5 h-3.5 text-sky-400" />,
      hidden: !canManageSubscriptions,
      onClick: () => onToggleAutoRenew(shop)
    },
    {
      id: 'whatsapp',
      label: 'إرسال تذكير تجديد (واتساب)',
      icon: <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />,
      hidden: !(shop.whatsapp || shop.phone),
      href: getWhatsAppUrlForShop(shop, 'renewal')
    },
    {
      id: 'inspect',
      label: 'فتح ملف الورشة',
      icon: <Eye className="w-3.5 h-3.5 text-amber-400" />,
      hidden: !onInspectShop,
      onClick: () => onInspectShop?.(shop)
    },
    {
      id: 'deduct-7',
      label: 'خصم 7 أيام من الصلاحية',
      icon: <MinusCircle className="w-3.5 h-3.5 text-rose-400" />,
      hidden: !canManageSubscriptions,
      danger: true,
      onClick: () => onAdjustSubscriptionDays(shop.id, -7)
    }
  ];

  const getValidityPct = (shop: TailorShop, daysRemaining: number): number => {
    if (daysRemaining <= 0) return 0;
    const startMs = shop.subscriptionStartDate ? Date.parse(shop.subscriptionStartDate) : NaN;
    const endMs = shop.subscriptionEndDate ? Date.parse(shop.subscriptionEndDate) : NaN;
    const totalDays =
      !Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs > startMs
        ? Math.max(7, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)))
        : daysRemaining > 45
        ? 365
        : 30;
    return Math.min(100, Math.max(6, Math.round((daysRemaining / totalDays) * 100)));
  };

  return (
    <div className="space-y-5 animate-in fade-in">
      <AdminPageHeader
        icon={<CreditCard className="w-5 h-5" />}
        title="الاشتراكات والتجديد"
        description="متابعة تواريخ انتهاء اشتراكات الورش، التمديد السريع، تغيير الباقات، وإدارة التجديد التلقائي."
        secondaryActions={
          canExportBackups ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const ok = exportSubscriptionsToCsv(filteredSubscriptions);
                showToast(
                  ok
                    ? `تم تصدير (${filteredSubscriptions.length}) اشتراك إلى CSV بنجاح`
                    : 'تعذر تصدير الاشتراكات'
                );
              }}
              leftIcon={<Download className="w-3.5 h-3.5 text-amber-400" />}
            >
              تصدير CSV
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="اشتراكات سارية"
          value={<span className="tabular-nums text-emerald-400">{analytics.activeShops}</span>}
          icon={<CheckCircle2 className="w-4 h-4" />}
          tone="emerald"
          className="atelier-stagger-1"
          onClick={() => setSubStatusFilter('active')}
        />
        <StatCard
          label="تنتهي خلال 7 أيام"
          value={<span className="tabular-nums text-amber-300">{analytics.expiringSoonShops}</span>}
          icon={<Clock className="w-4 h-4" />}
          tone="amber"
          className="atelier-stagger-2"
          onClick={() => setSubStatusFilter('expiring')}
        />
        <StatCard
          label="اشتراكات منتهية"
          value={<span className="tabular-nums text-rose-400">{analytics.expiredShops}</span>}
          icon={<AlertOctagon className="w-4 h-4" />}
          tone="rose"
          className="atelier-stagger-3"
          onClick={() => setSubStatusFilter('expired')}
        />
        <StatCard
          label="الدخل الشهري المتوقع (MRR)"
          value={
            <span className="tabular-nums text-sky-300">
              {analytics.estimatedMRR.toLocaleString()} ر.س
            </span>
          }
          icon={<Wallet className="w-4 h-4" />}
          tone="sky"
          className="atelier-stagger-4"
        />
      </div>

      <FilterToolbar
        searchValue={subSearchQuery}
        onSearchChange={setSubSearchQuery}
        searchPlaceholder="ابحث باسم الورشة، المالك، رقم الجوال، أو الباقة..."
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={subPlanFilter}
              onChange={(e) => setSubPlanFilter(e.target.value)}
              className="kh-input !w-auto min-h-[38px] text-xs font-bold"
            >
              <option value="all">كل الباقات</option>
              {ADMIN_PLAN_CATALOG.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name}
                </option>
              ))}
            </Select>
          </div>
        }
        bottomSlot={
          <div className="pt-2 border-t border-[#334448]">
            <SegmentedTabs<'all' | 'active' | 'expiring' | 'expired' | 'trial'>
              size="sm"
              value={subStatusFilter}
              onChange={setSubStatusFilter}
              items={[
                { id: 'all', label: 'الكل', count: analytics.totalShops },
                { id: 'active', label: 'سارية', count: analytics.activeShops },
                { id: 'trial', label: 'تجريبية', count: analytics.trialShops },
                { id: 'expiring', label: 'تنتهي قريباً', count: analytics.expiringSoonShops },
                { id: 'expired', label: 'منتهية', count: analytics.expiredShops }
              ]}
            />
          </div>
        }
      />

      {filteredSubscriptions.length === 0 ? (
        <SectionCard padding="lg">
          <EmptyState
            icon={<CreditCard className="w-6 h-6 text-amber-400" />}
            title="لا توجد اشتراكات مطابقة للبحث"
            description="جرّب تغيير حالة الاشتراك أو اختيار باقة أخرى."
            action={
              subSearchQuery || subStatusFilter !== 'all' || subPlanFilter !== 'all' ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSubSearchQuery('');
                    setSubStatusFilter('all');
                    setSubPlanFilter('all');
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
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {paginatedSubs.map((shop) => {
              const sub = getShopSubscriptionDetails(shop.subscriptionEndDate);
              const planMeta = getAdminPlanMeta(shop.planId);
              const badgeTone: 'emerald' | 'amber' | 'rose' | 'sky' =
                sub.status === 'expired'
                  ? 'rose'
                  : sub.status === 'expiring'
                  ? 'amber'
                  : shop.isTrial
                  ? 'sky'
                  : 'emerald';
              const badgeLabel =
                sub.status === 'expired'
                  ? `منتهي (${Math.abs(sub.daysRemaining)} ي)`
                  : sub.status === 'expiring'
                  ? `ينتهي خلال ${sub.daysRemaining} ي`
                  : shop.isTrial
                  ? `تجريبي (${sub.daysRemaining} ي)`
                  : `ساري (${sub.daysRemaining} ي)`;
              const validityPct = getValidityPct(shop, sub.daysRemaining);
              const barColor =
                badgeTone === 'rose'
                  ? 'bg-rose-500'
                  : badgeTone === 'amber'
                  ? 'bg-amber-400'
                  : badgeTone === 'sky'
                  ? 'bg-sky-400'
                  : 'bg-emerald-400';
              const avatarTone =
                badgeTone === 'rose'
                  ? 'bg-rose-500/12 border-rose-500/30 text-rose-300'
                  : badgeTone === 'amber'
                  ? 'bg-[#E5944D]/12 border-[#E5944D]/35 text-[#F2B366]'
                  : badgeTone === 'sky'
                  ? 'bg-sky-500/12 border-sky-500/30 text-sky-300'
                  : 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300';

              return (
                <div
                  key={shop.id}
                  onClick={() => onInspectShop?.(shop)}
                  className="rounded-2xl border border-[#334448] bg-[#0F1B23] p-4 flex flex-col justify-between gap-3 hover:border-amber-500/40 hover:bg-[#14232D] transition-colors cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl border font-black text-xs flex items-center justify-center shrink-0 ${avatarTone}`}
                      >
                        {shop.name.trim().charAt(0) || 'و'}
                      </div>
                      <div className="min-w-0">
                        <div className="font-black text-sm text-white truncate">{shop.name}</div>
                        <div className="text-[11px] text-[#93A1AA] mt-0.5 truncate">
                          {shop.ownerName || '—'} · {shop.city || 'الرياض'}
                        </div>
                      </div>
                    </div>
                    <StatusBadge tone={badgeTone} size="xs" className="shrink-0">
                      {badgeLabel}
                    </StatusBadge>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-bold text-amber-300">{shop.planName || planMeta.name}</div>
                      <div className="text-[11px] text-[#93A1AA] tabular-nums">
                        {planMeta.monthlyEquivalentPrice} ر.س / شهر
                      </div>
                    </div>
                    <div onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        disabled={!canManageSubscriptions}
                        onClick={() => onToggleAutoRenew(shop)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer disabled:opacity-45 ${
                          shop.autoRenew
                            ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                            : 'bg-[#13222B] border-[#334448] text-[#93A1AA] hover:text-white'
                        }`}
                      >
                        {shop.autoRenew ? 'تجديد تلقائي' : 'تجديد يدوي'}
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#13222B] border border-[#283B45] p-2.5 space-y-1.5 text-xs tabular-nums">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#93A1AA]">البداية: {shop.subscriptionStartDate || '—'}</span>
                      <span className="font-mono font-bold text-white">ينتهي: {shop.subscriptionEndDate}</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#0F1B23] overflow-hidden border border-[#283B45]">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                        style={{ width: `${validityPct}%` }}
                      />
                    </div>
                  </div>

                  <div
                    className="flex items-center justify-between gap-2 pt-1 border-t border-[#22343E]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {canManageSubscriptions ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onExtendShop(shop.id, 30)}
                        className="flex-1 border-amber-500/35 text-amber-300 hover:bg-amber-500/15 whitespace-nowrap"
                      >
                        تمديد +30 يوم
                      </Button>
                    ) : onInspectShop ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onInspectShop(shop)}
                        leftIcon={<Eye className="w-3.5 h-3.5 text-amber-400" />}
                        className="flex-1"
                      >
                        التفاصيل
                      </Button>
                    ) : (
                      <span />
                    )}
                    <AdminActionMenu
                      items={buildRowActions(shop)}
                      triggerLabel={`خيارات اشتراك ${shop.name}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <AdminTablePagination
            totalItems={filteredSubscriptions.length}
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
