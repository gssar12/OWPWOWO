import React from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Plus,
  Eye,
  AlertOctagon,
  ExternalLink,
  Award,
  MessageCircle,
  History,
  CreditCard,
  ShieldCheck,
  LifeBuoy,
  Activity,
  Settings,
  Megaphone,
  ArrowUpLeft,
  LayoutGrid,
  Wallet
} from 'lucide-react';
import { formatCount, formatNumber } from '../../utils/currency';
import { TailorShop, PlatformAnnouncement, AdminActionLog } from '../../types';
import {
  AdminAlert,
  PlatformAnalytics,
  getShopSubscriptionDetails
} from '../../utils/adminStorage';
import type { ServerSecurityOverview } from '../../utils/authStorage';
import { AdminRealOperationalMetrics, AdminTab, TopWorkshopLeaderboardItem } from './adminTypes';
import { Button, EmptyState, SectionCard, StatCard, StatusBadge } from '../ui/DesignSystem';
import { AnimatedCounter } from '../ui/AnimatedCounter';
import { AdminPageHeader } from './AdminUiPrimitives';

interface OverviewTabProps {
  shops: TailorShop[];
  analytics: PlatformAnalytics;
  realOperationalMetrics: AdminRealOperationalMetrics;
  registeredAccountsCount: number;
  topWorkshopsLeaderboard: TopWorkshopLeaderboardItem[];
  alerts: AdminAlert[];
  adminActionLogs: AdminActionLog[];
  announcement: PlatformAnnouncement | null;
  announcementTitle: string;
  setAnnouncementTitle: (v: string) => void;
  announcementMsg: string;
  setAnnouncementMsg: (v: string) => void;
  announcementType: 'info' | 'warning' | 'success';
  setAnnouncementType: (v: 'info' | 'warning' | 'success') => void;
  isAnnouncementActive: boolean;
  setIsAnnouncementActive: (v: boolean) => void;
  canEditWorkshops: boolean;
  canSimulateWorkshop: boolean;
  canPurgePlatform: boolean;
  canManageSubscriptions: boolean;
  canManageAnnouncements: boolean;
  canExportBackups: boolean;
  backupFileInputRef: React.RefObject<HTMLInputElement | null>;
  onImportBackupFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExportPlatformBackup: () => void;
  onOpenNewShop: () => void;
  onSelectTab: (tab: AdminTab) => void;
  onSetShopStatusFilter: (status: 'all' | 'active' | 'expiring' | 'expired' | 'suspended' | 'trial') => void;
  onSetOrderStatusFilter: (status: string) => void;
  onSimulateShop: (shop: TailorShop) => void;
  onInspectShop: (shop: TailorShop) => void;
  onExtendShop: (shopId: string, days: number) => void;
  onSaveAnnouncement: (e: React.FormEvent) => void;
  getWhatsAppUrlForShop: (shop: TailorShop, mode: 'credentials' | 'renewal') => string;
  firebaseUserEmail?: string | null;
  isAdminCloudAuthorized?: boolean;
  isVaultSyncing?: boolean;
  onConnectGoogleCloud?: () => void;
  onSyncCloudVault?: () => void;
  onDisconnectGoogleCloud?: () => void;
  securityOverview?: ServerSecurityOverview | null;
  confirmedSubscriptionRevenue?: number;
  pendingSubscriptionRevenue?: number;
  openSupportTicketsCount?: number;
  openSystemErrorsCount?: number;
  serverHealthStatus?: 'healthy' | 'degraded' | 'critical';
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  shops,
  analytics,
  realOperationalMetrics,
  registeredAccountsCount,
  topWorkshopsLeaderboard,
  alerts,
  adminActionLogs,
  announcement,
  canEditWorkshops,
  canSimulateWorkshop,
  canManageSubscriptions,
  onOpenNewShop,
  onSelectTab,
  onSetShopStatusFilter,
  onSimulateShop,
  onInspectShop,
  onExtendShop,
  getWhatsAppUrlForShop,
  confirmedSubscriptionRevenue = 0,
  pendingSubscriptionRevenue = 0,
  openSupportTicketsCount = 0,
  openSystemErrorsCount = 0,
  serverHealthStatus = 'healthy'
}) => {
  const pipeline = React.useMemo(() => {
    let activePaid = 0;
    let trial = 0;
    let expiring = 0;
    let expired = 0;
    let suspended = 0;
    const urgentShops: Array<{ shop: TailorShop; daysRemaining: number; status: 'expiring' | 'expired' }> = [];

    shops.forEach((s) => {
      if (s.isActive === false || s.archivedAt) {
        suspended++;
        return;
      }
      const sub = getShopSubscriptionDetails(s.subscriptionEndDate);
      if (sub.status === 'expired') {
        expired++;
        urgentShops.push({ shop: s, daysRemaining: sub.daysRemaining, status: 'expired' });
      } else if (sub.status === 'expiring') {
        expiring++;
        urgentShops.push({ shop: s, daysRemaining: sub.daysRemaining, status: 'expiring' });
      } else if (s.isTrial) {
        trial++;
      } else {
        activePaid++;
      }
    });

    urgentShops.sort((a, b) => a.daysRemaining - b.daysRemaining);
    return { activePaid, trial, expiring, expired, suspended, urgentShops };
  }, [shops]);

  const totalShopsCount = Math.max(1, shops.length);
  const collectionRate = realOperationalMetrics.totalOrderRevenue > 0
    ? Math.round((realOperationalMetrics.totalCollectedDeposits / realOperationalMetrics.totalOrderRevenue) * 100)
    : 100;
  const maxTopRevenue = Math.max(
    1,
    ...topWorkshopsLeaderboard.slice(0, 5).map((item) => item.stats.totalRevenue || 0)
  );

  const getActivityDotTone = (action: string): string => {
    const a = action || '';
    if (a.includes('حذف') || a.includes('تطهير') || a.includes('إيقاف') || a.includes('أرشفة')) {
      return 'bg-rose-400 ring-rose-500/25';
    }
    if (a.includes('إنشاء') || a.includes('إضافة') || a.includes('استعادة') || a.includes('تفعيل')) {
      return 'bg-emerald-400 ring-emerald-500/25';
    }
    if (a.includes('محاكاة') || a.includes('دخول')) {
      return 'bg-sky-400 ring-sky-500/25';
    }
    return 'bg-[#E08A3C] ring-[#E08A3C]/25';
  };

  return (
    <div className="space-y-5 animate-in fade-in">
      {/* Standardized Executive Header */}
      <AdminPageHeader
        icon={<LayoutGrid className="w-5 h-5" />}
        title="مركز القيادة"
        description="ملخص تنفيذي لحالة المنصة، الاشتراكات العاجلة، صحة الخدمات، والنشاط الإداري الأخير."
        badge={
          <StatusBadge
            tone={serverHealthStatus === 'healthy' ? 'emerald' : serverHealthStatus === 'degraded' ? 'amber' : 'rose'}
            size="xs"
          >
            {serverHealthStatus === 'healthy'
              ? 'النظام مستقر'
              : serverHealthStatus === 'degraded'
              ? 'أداء متراجع'
              : 'تنبيه خادم'}
          </StatusBadge>
        }
        secondaryActions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => onSelectTab('analytics')}
            leftIcon={<ArrowUpLeft className="w-3.5 h-3.5 text-amber-400" />}
          >
            التقارير والتحليلات
          </Button>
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

      {/* Row 1: Primary 4 Platform KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          label="إجمالي الورش"
          value={<AnimatedCounter value={analytics.totalShops} />}
          icon={<Building2 className="w-4 h-4" />}
          hint={`${registeredAccountsCount} حساب مستخدم مسجل`}
          tone="amber"
          className="atelier-stagger-1"
          onClick={() => {
            onSetShopStatusFilter('all');
            onSelectTab('shops');
          }}
        />
        <StatCard
          label="الورش النشطة"
          value={<AnimatedCounter value={analytics.activeShops} />}
          icon={<CheckCircle2 className="w-4 h-4" />}
          hint="تعمل وتستقبل الطلبات"
          tone="emerald"
          className="atelier-stagger-2"
          onClick={() => {
            onSetShopStatusFilter('active');
            onSelectTab('shops');
          }}
        />
        <StatCard
          label="تنتهي قريباً (7 أيام)"
          value={<AnimatedCounter value={analytics.expiringSoonShops} />}
          icon={<Clock className="w-4 h-4" />}
          hint="تتطلب تذكيراً وتجديداً"
          tone="amber"
          className="atelier-stagger-3"
          onClick={() => {
            onSetShopStatusFilter('expiring');
            onSelectTab('shops');
          }}
        />
        <StatCard
          label="اشتراكات منتهية"
          value={<AnimatedCounter value={analytics.expiredShops} />}
          icon={<AlertOctagon className="w-4 h-4" />}
          hint="تحتاج متابعة وتجديد"
          tone="rose"
          className="atelier-stagger-4"
          onClick={() => {
            onSetShopStatusFilter('expired');
            onSelectTab('shops');
          }}
        />
      </div>

      {/* Row 2: Focused SaaS Financial & Operational Strip */}
      <div className="relative atelier-luxe-frame bg-gradient-to-l from-[#1C2C35] via-[#192730] to-[#15222A] border border-[#334954] rounded-2xl overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-l from-transparent via-[#E08A3C]/35 to-transparent"
        />
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-[#2B3F4A]">
          <button
            type="button"
            onClick={() => onSelectTab('finance')}
            className="group p-4 text-right hover:bg-[#22353E]/65 transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-bold text-[#9EB0BA] flex items-center justify-between gap-2">
              <span className="truncate">الدخل الشهري المتكرر (MRR)</span>
              <span className="w-7 h-7 rounded-lg bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center shrink-0">
                <Wallet className="w-3.5 h-3.5 text-emerald-400" />
              </span>
            </div>
            <div className="text-xl font-black text-emerald-400 tabular-nums mt-2 tracking-tight">
              <AnimatedCounter value={analytics.estimatedMRR} />{' '}
              <span className="text-[11px] font-bold text-[#93A1AA]">ر.س</span>
            </div>
            <div className="text-[11px] text-[#93A1AA] mt-1.5 tabular-nums">
              سنوياً: <strong className="text-white">{formatNumber(analytics.estimatedARR)} ر.س</strong>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('finance')}
            className="group p-4 text-right hover:bg-[#22353E]/65 transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-bold text-[#9EB0BA] flex items-center justify-between gap-2">
              <span className="truncate">إيراد الاشتراكات المؤكد</span>
              <span className="w-7 h-7 rounded-lg bg-[#E08A3C]/12 border border-[#E08A3C]/25 flex items-center justify-center shrink-0">
                <CreditCard className="w-3.5 h-3.5 text-[#E08A3C]" />
              </span>
            </div>
            <div className="text-xl font-black text-white tabular-nums mt-2 tracking-tight">
              {formatNumber(confirmedSubscriptionRevenue)}{' '}
              <span className="text-[11px] font-bold text-[#93A1AA]">ر.س</span>
            </div>
            <div className="text-[11px] text-[#93A1AA] mt-1.5 tabular-nums">
              مستحق للتحصيل: <strong className="text-amber-300">{formatNumber(pendingSubscriptionRevenue)} ر.س</strong>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('orders')}
            className="group p-4 text-right hover:bg-[#22353E]/65 transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-bold text-[#9EB0BA] flex items-center justify-between gap-2">
              <span className="truncate">الطلبات ومبيعات الورش</span>
              <span className="w-7 h-7 rounded-lg bg-sky-500/12 border border-sky-500/25 flex items-center justify-center shrink-0">
                <Building2 className="w-3.5 h-3.5 text-sky-400" />
              </span>
            </div>
            <div className="text-xl font-black text-white tabular-nums mt-2 tracking-tight">
              {formatCount(realOperationalMetrics.totalOrders)}{' '}
              <span className="text-[11px] font-bold text-[#93A1AA]">طلب</span>
            </div>
            <div className="mt-1.5 space-y-1">
              <div className="text-[11px] text-[#93A1AA] flex items-center justify-between gap-2 tabular-nums">
                <span>تحصيل {collectionRate}%</span>
                <span>{realOperationalMetrics.urgentOrdersCount} مستعجل</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#1E2B33] overflow-hidden border border-[#2A3D47]">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-emerald-400 to-sky-400 transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(4, collectionRate))}%` }}
                />
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab(openSystemErrorsCount > 0 ? 'monitoring' : 'support')}
            className="group p-4 text-right hover:bg-[#22353E]/65 transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-bold text-[#9EB0BA] flex items-center justify-between gap-2">
              <span className="truncate">الدعم والمراقبة</span>
              <span className="w-7 h-7 rounded-lg bg-sky-500/12 border border-sky-500/25 flex items-center justify-center shrink-0">
                <LifeBuoy className="w-3.5 h-3.5 text-sky-400" />
              </span>
            </div>
            <div className="text-xl font-black text-amber-300 tabular-nums mt-2 tracking-tight">
              {openSupportTicketsCount}{' '}
              <span className="text-[11px] font-bold text-[#93A1AA]">تذكرة مفتوحة</span>
            </div>
            <div
              className={`text-[11px] mt-1.5 tabular-nums font-bold ${
                openSystemErrorsCount > 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {openSystemErrorsCount > 0 ? `${openSystemErrorsCount} خطأ خادم مفتوح` : 'الخادم مستقر (0 أخطاء)'}
            </div>
          </button>
        </div>
      </div>

      {/* Row 3: Subscription Lifecycle & Actionable Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SectionCard padding="lg" className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#334448] pb-3">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-black text-white">دورة حياة الاشتراكات</h3>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('subscriptions')}
              className="text-xs text-amber-400 hover:text-amber-300 font-bold cursor-pointer"
            >
              عرض كل الاشتراكات
            </button>
          </div>

          <div className="w-full h-3 bg-[#0D1820] rounded-full overflow-hidden flex border border-[#345E67] p-[2px] gap-[2px]">
            {pipeline.activePaid > 0 && (
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${(pipeline.activePaid / totalShopsCount) * 100}%` }}
                title={`مدفوعة سارية: ${pipeline.activePaid}`}
              />
            )}
            {pipeline.trial > 0 && (
              <div
                className="h-full rounded-full bg-sky-500 transition-all duration-500"
                style={{ width: `${(pipeline.trial / totalShopsCount) * 100}%` }}
                title={`تجريبية: ${pipeline.trial}`}
              />
            )}
            {pipeline.expiring > 0 && (
              <div
                className="h-full rounded-full bg-amber-500 transition-all duration-500"
                style={{ width: `${(pipeline.expiring / totalShopsCount) * 100}%` }}
                title={`تنتهي قريباً: ${pipeline.expiring}`}
              />
            )}
            {pipeline.expired > 0 && (
              <div
                className="h-full rounded-full bg-rose-500 transition-all duration-500"
                style={{ width: `${(pipeline.expired / totalShopsCount) * 100}%` }}
                title={`منتهية: ${pipeline.expired}`}
              />
            )}
            {pipeline.suspended > 0 && (
              <div
                className="h-full rounded-full bg-stone-500 transition-all duration-500"
                style={{ width: `${(pipeline.suspended / totalShopsCount) * 100}%` }}
                title={`موقوفة/مؤرشفة: ${pipeline.suspended}`}
              />
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
            {[
              { id: 'active' as const, label: 'سارية', count: pipeline.activePaid, text: 'text-emerald-400', bar: 'bg-emerald-500' },
              { id: 'trial' as const, label: 'تجريبية', count: pipeline.trial, text: 'text-sky-400', bar: 'bg-sky-500' },
              { id: 'expiring' as const, label: 'قريبة الانتهاء', count: pipeline.expiring, text: 'text-amber-300', bar: 'bg-amber-500' },
              { id: 'expired' as const, label: 'منتهية', count: pipeline.expired, text: 'text-rose-400', bar: 'bg-rose-500' },
              { id: 'suspended' as const, label: 'موقوفة', count: pipeline.suspended, text: 'text-[#C5CDD2]', bar: 'bg-stone-500' }
            ].map((seg) => {
              const pct = shops.length > 0 ? Math.round((seg.count / totalShopsCount) * 100) : 0;
              return (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => {
                    onSetShopStatusFilter(seg.id);
                    onSelectTab('shops');
                  }}
                  className="relative overflow-hidden p-2.5 rounded-xl bg-[#1E2B33] hover:bg-[#1B2D38] border border-[#2C404B] hover:border-[#425E6B] text-right cursor-pointer transition-colors"
                >
                  <div className="text-[#93A1AA] truncate text-[10px] font-bold">{seg.label}</div>
                  <div className="flex items-baseline justify-between gap-1 mt-1 tabular-nums">
                    <span className={`text-base font-black ${seg.text}`}>{seg.count}</span>
                    <span className="text-[10px] font-bold text-[#7F939E]">{pct}%</span>
                  </div>
                  <div className="mt-2 h-[2px] w-full bg-[#1C2D36] rounded-full overflow-hidden">
                    <div className={`h-full ${seg.bar}`} style={{ width: `${Math.max(seg.count > 0 ? 10 : 0, pct)}%` }} />
                  </div>
                </button>
              );
            })}
          </div>

          {pipeline.urgentShops.length > 0 && (
            <div className="pt-3 border-t border-[#2E424D] space-y-2">
              <div className="text-[11px] font-black text-amber-300 flex items-center justify-between">
                <span>متابعة عاجلة للتجديد ({pipeline.urgentShops.length})</span>
                <span className="text-[10px] font-semibold text-[#93A1AA]">الأقرب للانتهاء أولاً</span>
              </div>
              <div className="space-y-1.5">
                {pipeline.urgentShops.slice(0, 4).map(({ shop, daysRemaining, status }) => (
                  <div
                    key={shop.id}
                    className="p-2.5 rounded-xl bg-[#1E2B33] hover:bg-[#162630] border border-[#2C404B] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl border font-black text-xs flex items-center justify-center shrink-0 ${
                          status === 'expired'
                            ? 'bg-rose-500/12 border-rose-500/35 text-rose-300'
                            : 'bg-amber-500/12 border-amber-500/35 text-amber-300'
                        }`}
                      >
                        {shop.name.trim().charAt(0) || 'و'}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">{shop.name}</div>
                        <div className="text-[11px] text-[#93A1AA] tabular-nums">
                          {status === 'expired'
                            ? `منتهي منذ ${Math.abs(daysRemaining)} يوم`
                            : `متبقي ${daysRemaining} يوم (${shop.subscriptionEndDate})`}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-1.5 shrink-0">
                      {(shop.whatsapp || shop.phone) && (
                        <a
                          href={getWhatsAppUrlForShop(shop, 'renewal')}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-8 h-8 flex items-center justify-center rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/35 transition-colors"
                          title="تذكير واتساب"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {canManageSubscriptions && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onExtendShop(shop.id, 30)}
                          className="border-amber-500/35 text-amber-300 hover:bg-amber-500/15"
                        >
                          +30 يوم
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        size="icon"
                        onClick={() => onInspectShop(shop)}
                        title="فتح ملف الورشة"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </SectionCard>

        <SectionCard padding="lg" className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#334448] pb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-black text-white">التنبيهات المهمة ({alerts.length})</h3>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('alerts')}
              className="text-xs text-amber-400 hover:text-amber-300 font-bold cursor-pointer"
            >
              مركز التنبيهات
            </button>
          </div>

          {alerts.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="w-6 h-6 text-emerald-400" />}
              title="لا توجد تنبيهات حرجة حالياً"
              description="جميع الاشتراكات والورش ضمن الحالة الطبيعية."
              className="border-none py-8"
            />
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {alerts.slice(0, 5).map((alert) => {
                const targetShop = alert.shopId ? shops.find((s) => s.id === alert.shopId) : undefined;
                return (
                  <div
                    key={alert.id}
                    className="p-3 bg-[#1E2B33] rounded-xl border border-[#334448] flex items-center justify-between gap-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-white flex items-center gap-1.5">
                        <StatusBadge tone={alert.severity === 'high' ? 'rose' : 'amber'} size="xs">
                          {alert.severity === 'high' ? 'عاجل' : 'تنبيه'}
                        </StatusBadge>
                        <span className="truncate">{alert.title}</span>
                      </div>
                      <div className="text-[11px] text-[#93A1AA] truncate mt-0.5">{alert.description}</div>
                    </div>
                    {targetShop && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onInspectShop(targetShop)}
                        className="shrink-0"
                      >
                        فحص
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>
      </div>

      {/* Row 4: Top Workshops & Recent Admin Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SectionCard padding="lg" className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between border-b border-[#334448] pb-3">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-black text-white">أبرز الورش نشاطاً</h3>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('shops')}
              className="text-xs text-amber-400 hover:text-amber-300 font-bold cursor-pointer"
            >
              دليل الورش
            </button>
          </div>

          {topWorkshopsLeaderboard.length === 0 ? (
            <EmptyState
              icon={<Building2 className="w-6 h-6" />}
              title="لا توجد ورش مسجلة حالياً"
              className="border-none py-8"
            />
          ) : (
            <div className="space-y-2.5">
              {topWorkshopsLeaderboard.slice(0, 5).map(({ shop, stats, sub }, idx) => {
                const revenuePct = Math.max(
                  6,
                  Math.round(((stats.totalRevenue || 0) / maxTopRevenue) * 100)
                );
                return (
                  <div
                    key={shop.id}
                    onClick={() => onInspectShop(shop)}
                    className="p-3 bg-[#1E2B33] hover:bg-[#172832] rounded-xl border border-[#2C404B] hover:border-[#425E6B] flex flex-col xs:flex-row xs:items-center justify-between gap-3 text-xs cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span
                        className={`w-7 h-7 rounded-xl tabular-nums font-black text-[11px] flex items-center justify-center shrink-0 border ${
                          idx === 0
                            ? 'bg-gradient-to-br from-[#F2B366] to-[#B87542] text-stone-950 border-[#F2B366]/60 shadow-[0_2px_10px_rgba(229,148,77,0.28)]'
                            : idx === 1
                            ? 'bg-stone-300 text-stone-950 border-white/40'
                            : idx === 2
                            ? 'bg-[#8A542B]/80 text-amber-100 border-[#E08A3C]/50'
                            : 'bg-[#1D2F39] text-[#9EB0BA] border-[#345E67]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-white truncate">{shop.name}</div>
                        <div className="text-[11px] text-[#93A1AA] flex flex-wrap items-center gap-1.5 mt-0.5 tabular-nums">
                          <span>{shop.city || 'الرياض'}</span>
                          <span>·</span>
                          <span>{stats.ordersCount} طلب</span>
                          <span>·</span>
                          <span className="text-emerald-400 font-bold">
                            {stats.totalRevenue.toLocaleString()} ر.س
                          </span>
                        </div>
                        <div className="mt-2 w-full max-w-[240px] h-1 rounded-full bg-[#192933] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              idx === 0
                                ? 'bg-gradient-to-l from-[#E08A3C] to-emerald-400'
                                : 'bg-emerald-500/75'
                            }`}
                            style={{ width: `${revenuePct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                    <div
                      className="flex items-center justify-end gap-1.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span
                        className={`hidden sm:inline-block text-[11px] font-bold tabular-nums px-2 py-0.5 rounded-md bg-[#16252F] border border-[#2B3F4A] ${
                          sub.daysRemaining < 0
                            ? 'text-rose-400'
                            : sub.daysRemaining <= 7
                            ? 'text-amber-300'
                            : 'text-[#C5CDD2]'
                        }`}
                      >
                        {sub.daysRemaining < 0 ? 'منتهي' : `${sub.daysRemaining} يوم`}
                      </span>
                      {canSimulateWorkshop && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onSimulateShop(shop)}
                          leftIcon={<ExternalLink className="w-3 h-3" />}
                        >
                          محاكاة
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        size="icon"
                        onClick={() => onInspectShop(shop)}
                        title="فتح ملف الورشة"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>

        <SectionCard padding="lg" className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#334448] pb-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-black text-white">النشاط الإداري الأخير</h3>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('logs')}
              className="text-xs text-amber-400 hover:text-amber-300 font-bold cursor-pointer"
            >
              سجل التدقيق
            </button>
          </div>

          {adminActionLogs.length === 0 ? (
            <EmptyState
              icon={<History className="w-6 h-6" />}
              title="لا توجد عمليات مسجلة مؤخراً"
              className="border-none py-8"
            />
          ) : (
            <div className="relative max-h-80 overflow-y-auto ps-3.5 pe-1 text-xs">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-2 bottom-2 start-1.5 w-[1px] bg-gradient-to-b from-[#E08A3C]/45 via-[#345E67] to-transparent"
              />
              <div className="space-y-2.5">
                {adminActionLogs.slice(0, 6).map((log) => (
                  <div
                    key={log.id}
                    className="relative p-2.5 bg-[#1E2B33] hover:bg-[#15242E] rounded-xl border border-[#2C404B] space-y-1 transition-colors"
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute top-3.5 -start-[17px] w-2.5 h-2.5 rounded-full ring-4 ${getActivityDotTone(log.action)}`}
                    />
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-amber-300 truncate">{log.action}</span>
                      <span dir="ltr" className="font-mono text-[#93A1AA] text-[10px] tabular-nums shrink-0">
                        {log.timestamp}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-white font-semibold truncate">
                        {log.targetShopName}
                      </span>
                      {log.adminUser && (
                        <span className="text-[10px] text-[#93A1AA] truncate shrink-0">
                          {log.adminUser}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </SectionCard>
      </div>

      {/* Compact Quick Governance Links Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <button
          type="button"
          onClick={() => onSelectTab('global_settings')}
          className="group atelier-luxe-frame atelier-card-interactive p-3.5 rounded-2xl bg-[#182630] hover:bg-[#1E303C] border border-[#345E67] hover:border-[#E08A3C]/45 text-right transition-all cursor-pointer flex items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#E08A3C]/12 border border-[#E08A3C]/30 flex items-center justify-center shrink-0">
              <Megaphone className="w-4 h-4 text-[#E08A3C]" />
            </span>
            <div className="min-w-0">
              <div className="font-black text-white truncate">التعميم وإعدادات المنصة</div>
              <div className="text-[11px] text-[#93A1AA] mt-0.5 truncate">
                {announcement?.isActive ? 'تعميم نشط حالياً' : 'الهوية، التسجيل، والتعميمات'}
              </div>
            </div>
          </div>
          <ArrowUpLeft className="w-4 h-4 text-[#7F939E] group-hover:text-amber-300 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('admins')}
          className="group atelier-luxe-frame atelier-card-interactive p-3.5 rounded-2xl bg-[#182630] hover:bg-[#1E303C] border border-[#345E67] hover:border-[#E08A3C]/45 text-right transition-all cursor-pointer flex items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#E08A3C]/12 border border-[#E08A3C]/30 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4 text-[#E08A3C]" />
            </span>
            <div className="min-w-0">
              <div className="font-black text-white truncate">الإداريون والصلاحيات</div>
              <div className="text-[11px] text-[#93A1AA] mt-0.5 truncate">
                إدارة الأدوار ومصفوفة الوصول
              </div>
            </div>
          </div>
          <ArrowUpLeft className="w-4 h-4 text-[#7F939E] group-hover:text-amber-300 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('monitoring')}
          className="group atelier-luxe-frame atelier-card-interactive p-3.5 rounded-2xl bg-[#182630] hover:bg-[#1E303C] border border-[#345E67] hover:border-emerald-500/40 text-right transition-all cursor-pointer flex items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4 text-emerald-400" />
            </span>
            <div className="min-w-0">
              <div className="font-black text-white truncate">مراقبة النظام</div>
              <div className="text-[11px] text-[#93A1AA] mt-0.5 truncate">
                حالة الخدمات والأداء والأخطاء
              </div>
            </div>
          </div>
          <ArrowUpLeft className="w-4 h-4 text-[#7F939E] group-hover:text-emerald-300 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('settings')}
          className="group atelier-luxe-frame atelier-card-interactive p-3.5 rounded-2xl bg-[#182630] hover:bg-[#1E303C] border border-[#345E67] hover:border-sky-500/40 text-right transition-all cursor-pointer flex items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-sky-500/12 border border-sky-500/30 flex items-center justify-center shrink-0">
              <Settings className="w-4 h-4 text-sky-400" />
            </span>
            <div className="min-w-0">
              <div className="font-black text-white truncate">الأمان والنسخ الاحتياطي</div>
              <div className="text-[11px] text-[#93A1AA] mt-0.5 truncate">
                السياسات، الدخول الآمن، والنسخ السحابي
              </div>
            </div>
          </div>
          <ArrowUpLeft className="w-4 h-4 text-[#7F939E] group-hover:text-sky-300 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
        </button>
      </div>
    </div>
  );
};
