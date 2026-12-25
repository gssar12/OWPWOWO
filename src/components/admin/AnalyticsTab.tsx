import React, { useMemo } from 'react';
import {
  Building2,
  TrendingUp,
  CreditCard,
  MapPin,
  Wallet,
  Download,
  BarChart3,
  PieChart,
  Award
} from 'lucide-react';
import { Order, TailorShop } from '../../types';
import { PlatformAnalytics, WorkshopLiveStats, getAdminPlanMeta } from '../../utils/adminStorage';
import { exportExecutiveReportCsv } from '../../utils/adminExportUtils';
import { AdminRealOperationalMetrics, TopWorkshopLeaderboardItem } from './adminTypes';
import { Button, StatCard, SectionCard, StatStrip } from '../ui/DesignSystem';
import { AnimatedCounter } from '../ui/AnimatedCounter';
import { AdminPageHeader } from './AdminUiPrimitives';

interface AnalyticsTabProps {
  analytics: PlatformAnalytics;
  realOperationalMetrics: AdminRealOperationalMetrics;
  thobeShopsCount: number;
  registeredAccountsCount: number;
  shops?: TailorShop[];
  orders?: Order[];
  workshopStatsMap?: Record<string, WorkshopLiveStats>;
  topWorkshopsLeaderboard?: TopWorkshopLeaderboardItem[];
  canExportBackups?: boolean;
  showToast?: (msg: string) => void;
}

const PLAN_DONUT_COLORS = [
  '#E5944D',
  '#10B981',
  '#38BDF8',
  '#A78BFA',
  '#F59E0B',
  '#FB7185',
  '#94A3B8'
];

const STAGE_SERIES: Array<{ key: string; label: string; colorClass: string }> = [
  { key: 'received', label: 'استلام وقماش', colorClass: 'bg-stone-400' },
  { key: 'cutting', label: 'مرحلة القص', colorClass: 'bg-sky-400' },
  { key: 'sewing', label: 'قيد الخياطة', colorClass: 'bg-amber-400' },
  { key: 'fitting', label: 'مرحلة البروفة', colorClass: 'bg-indigo-400' },
  { key: 'ready', label: 'جاهز للتسليم', colorClass: 'bg-emerald-400' },
  { key: 'delivered', label: 'تم التسليم', colorClass: 'bg-emerald-600' }
];

export const AnalyticsTab: React.FC<AnalyticsTabProps> = ({
  analytics,
  realOperationalMetrics,
  thobeShopsCount,
  registeredAccountsCount,
  shops = [],
  orders = [],
  workshopStatsMap = {},
  topWorkshopsLeaderboard = [],
  canExportBackups = true,
  showToast
}) => {
  const collectionRate = realOperationalMetrics.totalOrderRevenue > 0
    ? Math.round((realOperationalMetrics.totalCollectedDeposits / realOperationalMetrics.totalOrderRevenue) * 100)
    : 100;
  const avgOrderValue = realOperationalMetrics.totalOrders > 0
    ? Math.round(realOperationalMetrics.totalOrderRevenue / realOperationalMetrics.totalOrders)
    : 0;
  const activeCompliancePct = analytics.totalShops > 0
    ? Math.round((analytics.activeShops / analytics.totalShops) * 100)
    : 0;

  // Compute last 6 months orders & revenue buckets from real stored orders
  const monthlySeries = useMemo(() => {
    const now = new Date();
    const buckets: Array<{ key: string; label: string; count: number; revenue: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('ar-SA', { month: 'short' });
      buckets.push({ key: ym, label, count: 0, revenue: 0 });
    }
    const bucketMap = new Map(buckets.map((b) => [b.key, b]));
    orders.forEach((o) => {
      if (o.status === 'cancelled') return;
      const dateStr = (o.receivedDate || o.deliveryDate || '').slice(0, 7);
      const bucket = bucketMap.get(dateStr);
      if (bucket) {
        bucket.count += 1;
        bucket.revenue += Number(o.totalPrice) || 0;
      }
    });
    return buckets;
  }, [orders]);

  const maxMonthlyRevenue = Math.max(1, ...monthlySeries.map((m) => m.revenue));

  // Production stage counts from real orders
  const stageDistribution = useMemo(() => {
    const counts: Record<string, number> = {};
    orders.forEach((o) => {
      counts[o.status] = (counts[o.status] || 0) + 1;
    });
    const totalActive = Math.max(1, orders.filter((o) => o.status !== 'cancelled').length);
    return STAGE_SERIES.map((st) => ({
      ...st,
      count: counts[st.key] || 0,
      pct: Math.round(((counts[st.key] || 0) / totalActive) * 100)
    }));
  }, [orders]);

  // SVG Donut segments for MRR by plan
  const donutSegments = useMemo(() => {
    const totalMrr = analytics.planStats.reduce((sum, p) => sum + p.mrr, 0);
    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    return {
      totalMrr,
      radius,
      circumference,
      arcs: analytics.planStats
        .filter((p) => p.mrr > 0 || p.count > 0)
        .map((p, idx) => {
          const ratio = totalMrr > 0 ? p.mrr / totalMrr : (analytics.totalShops > 0 ? p.count / analytics.totalShops : 0);
          const dash = ratio * circumference;
          const arc = {
            ...p,
            color: PLAN_DONUT_COLORS[idx % PLAN_DONUT_COLORS.length],
            dash,
            offset,
            pct: Math.round(ratio * 100)
          };
          offset += dash;
          return arc;
        })
    };
  }, [analytics.planStats, analytics.totalShops]);

  return (
    <div className="space-y-5 animate-in fade-in">
      <AdminPageHeader
        icon={<BarChart3 className="w-5 h-5" />}
        title="التقارير والتحليلات"
        description="قراءة تحليلية مباشرة لمؤشرات النمو والاشتراكات والإيرادات التشغيلية عبر جميع المشاغل."
        primaryAction={
          canExportBackups ? (
            <Button
              variant="luxury"
              size="sm"
              onClick={() => {
                const ok = exportExecutiveReportCsv(analytics, shops, orders, workshopStatsMap);
                showToast?.(ok ? 'تم تصدير التقرير التنفيذي الشامل CSV بنجاح' : 'تعذر تصدير التقرير');
              }}
              leftIcon={<Download className="w-3.5 h-3.5" />}
            >
              تصدير التقرير التنفيذي CSV
            </Button>
          ) : undefined
        }
      />

      {/* SaaS Revenue KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
        <StatCard
          label="الدخل الشهري المتكرر (MRR)"
          className="atelier-stagger-1"
          value={
            <span className="text-emerald-400">
              <AnimatedCounter value={analytics.estimatedMRR} /> <span className="text-sm font-bold">ريال</span>
            </span>
          }
          tone="emerald"
          icon={<Wallet className="w-4 h-4" />}
          hint={
            <span className="tabular-nums">
              من {analytics.activeShops + analytics.expiringSoonShops} مشغل ساري الاشتراك
            </span>
          }
        />

        <StatCard
          label="الدخل السنوي المتوقع (ARR)"
          className="atelier-stagger-2"
          value={
            <span className="text-amber-400">
              <AnimatedCounter value={analytics.estimatedARR} /> <span className="text-sm font-bold">ريال</span>
            </span>
          }
          tone="amber"
          icon={<TrendingUp className="w-4 h-4" />}
          hint="تقدير سنوي بناءً على الباقات الحالية"
        />

        <StatCard
          label="معدل التزام المشاغل النشطة"
          className="atelier-stagger-3"
          value={<span className="text-sky-400"><AnimatedCounter value={activeCompliancePct} suffix="%" /></span>}
          tone="sky"
          icon={<Building2 className="w-4 h-4" />}
          hint={
            <span className="tabular-nums">
              {analytics.activeShops} من أصل {analytics.totalShops} مشغل
            </span>
          }
        />
      </div>

      {/* BI Charts Grid: Monthly Revenue Trend SVG + MRR Donut SVG */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <SectionCard padding="lg" className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#334448] pb-3">
            <h4 className="text-sm font-black text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-amber-400" />
              <span>اتجاه مبيعات الطلبات (آخر 6 أشهر)</span>
            </h4>
            <span className="text-[11px] text-[#93A1AA] tabular-nums">
              إجمالي الطلبات: {realOperationalMetrics.totalOrders}
            </span>
          </div>

          <div className="w-full pt-2">
            <svg viewBox="0 0 540 190" className="w-full h-48 overflow-visible" role="img" aria-label="اتجاه المبيعات الشهري">
              <defs>
                <linearGradient id="adminRevenueBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F0B173" />
                  <stop offset="55%" stopColor="#E5944D" />
                  <stop offset="100%" stopColor="#CC7233" />
                </linearGradient>
                <linearGradient id="adminRevenueEmptyGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2A404B" />
                  <stop offset="100%" stopColor="#1B2B34" />
                </linearGradient>
              </defs>

              {[0.25, 0.5, 0.75, 1].map((frac) => {
                const y = 150 - frac * 120;
                return (
                  <line
                    key={frac}
                    x1="16"
                    y1={y}
                    x2="524"
                    y2={y}
                    stroke="#283A44"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                );
              })}
              <line x1="16" y1="150" x2="524" y2="150" stroke="#364F59" strokeWidth="1.25" />

              {monthlySeries.map((m, idx) => {
                const slotWidth = 508 / monthlySeries.length;
                const barWidth = 34;
                const x = 16 + idx * slotWidth + (slotWidth - barWidth) / 2;
                const barHeight = Math.max(4, Math.round((m.revenue / maxMonthlyRevenue) * 120));
                const y = 150 - barHeight;
                return (
                  <g key={m.key} className="group cursor-default">
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={barHeight}
                      rx="7"
                      fill={m.revenue > 0 ? 'url(#adminRevenueBarGrad)' : 'url(#adminRevenueEmptyGrad)'}
                      className="atelier-bar-rise transition-opacity duration-150 group-hover:opacity-90"
                      style={{
                        transformBox: 'fill-box',
                        transformOrigin: 'bottom center',
                        animationDelay: `${idx * 55}ms`,
                      }}
                    />
                    <text
                      x={x + barWidth / 2}
                      y={y - 6}
                      textAnchor="middle"
                      fill="#F0E6D4"
                      fontSize="10"
                      fontWeight="700"
                    >
                      {m.revenue > 0 ? m.revenue.toLocaleString() : '0'}
                    </text>
                    <text
                      x={x + barWidth / 2}
                      y="170"
                      textAnchor="middle"
                      fill="#93A1AA"
                      fontSize="11"
                      fontWeight="700"
                    >
                      {m.label}
                    </text>
                    <text
                      x={x + barWidth / 2}
                      y="184"
                      textAnchor="middle"
                      fill="#6E8086"
                      fontSize="9"
                    >
                      {m.count} ط
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </SectionCard>

        <SectionCard padding="lg" className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-[#334448] pb-3">
            <h4 className="text-sm font-black text-white flex items-center gap-2">
              <PieChart className="w-4 h-4 text-emerald-400" />
              <span>توزيع الإيرادات حسب الباقات</span>
            </h4>
            <span className="text-xs font-black text-emerald-400 tabular-nums">
              {analytics.estimatedMRR.toLocaleString()} ر.س
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="relative w-36 h-36 shrink-0">
              <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90 drop-shadow-[0_4px_12px_rgba(4,10,14,0.35)]">
                <circle
                  cx="70"
                  cy="70"
                  r={donutSegments.radius}
                  fill="transparent"
                  stroke="#13212A"
                  strokeWidth="16"
                />
                {donutSegments.arcs.map((arc) => (
                  <circle
                    key={arc.planId}
                    cx="70"
                    cy="70"
                    r={donutSegments.radius}
                    fill="transparent"
                    stroke={arc.color}
                    strokeWidth="16"
                    strokeDasharray={`${arc.dash} ${donutSegments.circumference}`}
                    strokeDashoffset={-arc.offset}
                    className="transition-all duration-500"
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[10px] font-bold text-[#93A1AA]">MRR</span>
                <span className="text-sm font-black text-white tabular-nums">
                  <AnimatedCounter value={analytics.estimatedMRR} />
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-1.5 text-xs">
              {donutSegments.arcs.length === 0 ? (
                <div className="text-[#93A1AA] text-center py-4">لا توجد باقات مفعّلة حالياً</div>
              ) : (
                donutSegments.arcs.map((arc) => (
                  <div key={arc.planId} className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg hover:bg-[#0F1B23]/80 transition-colors">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: arc.color }}
                      />
                      <span className="font-bold text-white truncate">{arc.name}</span>
                    </div>
                    <span className="tabular-nums text-[#C5CDD2] shrink-0">
                      {arc.count} · <strong className="text-emerald-400">{arc.mrr.toLocaleString()}</strong>
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </SectionCard>
      </div>

      {/* Platform Workshop Financial Cashflow & Collection Health */}
      <SectionCard padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-black text-white flex items-center gap-2">
            <Wallet className="w-4 h-4 text-emerald-400" />
            <span>كفاءة التحصيل والسيولة المالية عبر المشاغل</span>
          </h4>
          <span className="text-xs font-black text-emerald-400 tabular-nums">
            نسبة التحصيل: {collectionRate}%
          </span>
        </div>

        <StatStrip
          columnsClassName="grid-cols-1 xs:grid-cols-2 lg:grid-cols-4"
          items={[
            {
              label: 'إجمالي مبيعات الفواتير',
              value: `${realOperationalMetrics.totalOrderRevenue.toLocaleString()} ر.س`,
            },
            {
              label: 'المبالغ المحصّلة فعلياً',
              value: `${realOperationalMetrics.totalCollectedDeposits.toLocaleString()} ر.س`,
              tone: 'emerald',
            },
            {
              label: 'الذمم المتبقية بالمشاغل',
              value: `${realOperationalMetrics.totalRemainingBalances.toLocaleString()} ر.س`,
              tone: 'rose',
            },
            {
              label: 'متوسط قيمة الفاتورة',
              value: `${avgOrderValue.toLocaleString()} ر.س`,
              tone: 'amber',
            },
          ]}
        />

        <div className="space-y-1.5">
          <div className="w-full h-2.5 bg-[#0C161D] rounded-full overflow-hidden flex shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]">
            <div
              className="atelier-progress-fill h-full bg-gradient-to-l from-[#1F8F5A] to-[#4CD493]"
              style={{ width: `${Math.min(100, Math.max(0, collectionRate))}%` }}
            />
            <div
              className="atelier-progress-fill h-full bg-gradient-to-l from-[#CC7233] to-[#F0B173]"
              style={{ width: `${Math.max(0, 100 - Math.min(100, collectionRate))}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#93A1AA] tabular-nums">
            <span>محصّل: {realOperationalMetrics.totalCollectedDeposits.toLocaleString()} ر.س</span>
            <span>متبقي: {realOperationalMetrics.totalRemainingBalances.toLocaleString()} ر.س</span>
          </div>
        </div>
      </SectionCard>

      {/* Plans & Cities & Stage Pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <SectionCard padding="lg" className="space-y-4">
          <h4 className="text-sm font-black text-white flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-amber-400" />
            <span>توزيع المشاغل حسب الباقات</span>
          </h4>
          <div className="space-y-2.5 text-xs">
            {analytics.planStats.map(ps => {
              const pct = analytics.totalShops > 0 ? Math.round((ps.count / analytics.totalShops) * 100) : 0;
              const unitPrice = getAdminPlanMeta(ps.planId).monthlyEquivalentPrice;
              return (
                <div key={ps.planId} className="p-3 bg-[#0F1B23] rounded-2xl border border-[#334448] space-y-1.5 hover:border-[#E5944D]/45 transition-colors">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">{ps.name}</span>
                    <span className="tabular-nums font-bold text-amber-400">{ps.count} مشغل ({pct}%)</span>
                  </div>
                  <div className="w-full h-2 bg-[#22353E] rounded-full overflow-hidden">
                    <div className="atelier-progress-fill h-full bg-gradient-to-l from-[#CC7233] to-[#F0B173] rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="text-[10px] text-[#93A1AA] flex items-center justify-between tabular-nums">
                    <span>المكافئ الشهري: {unitPrice} ر.س</span>
                    <span className="text-emerald-400 font-bold">إيراد: {ps.mrr.toLocaleString()} ر.س</span>
                  </div>
                </div>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard padding="lg" className="space-y-4">
          <h4 className="text-sm font-black text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-400" />
            <span>التوزيع الجغرافي للمشاغل</span>
          </h4>
          <div className="space-y-2.5 text-xs">
            {analytics.cityStats.map(({ city, count }) => {
              const pct = analytics.totalShops > 0 ? Math.round((count / analytics.totalShops) * 100) : 0;
              return (
                <div key={city} className="p-3 bg-[#0F1B23] rounded-2xl border border-[#334448] space-y-1.5 hover:border-emerald-500/40 transition-colors">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">{city}</span>
                    <span className="tabular-nums font-bold text-emerald-400">{count} مشغل ({pct}%)</span>
                  </div>
                  <div className="w-full h-1.5 bg-[#22353E] rounded-full overflow-hidden">
                    <div className="atelier-progress-fill h-full bg-gradient-to-l from-[#1F8F5A] to-[#4CD493] rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard padding="lg" className="space-y-4">
          <h4 className="text-sm font-black text-white flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-sky-400" />
            <span>توزيع مراحل الإنتاج بالمشاغل</span>
          </h4>
          <div className="space-y-2.5 text-xs">
            {stageDistribution.map((st) => (
              <div key={st.key} className="p-2.5 bg-[#0F1B23] rounded-2xl border border-[#334448] space-y-1.5 hover:border-sky-500/40 transition-colors">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">{st.label}</span>
                  <span className="tabular-nums font-bold text-[#C5CDD2]">{st.count} طلب ({st.pct}%)</span>
                </div>
                <div className="w-full h-1.5 bg-[#22353E] rounded-full overflow-hidden">
                  <div className={`atelier-progress-fill h-full rounded-full ${st.colorClass}`} style={{ width: `${st.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      {/* Top Workshops Benchmark Table */}
      {topWorkshopsLeaderboard.length > 0 && (
        <SectionCard padding="lg" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-black text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-400" />
              <span>مقارنة أداء المشاغل (Top Workshops Benchmark)</span>
            </h4>
            <span className="text-[11px] text-[#93A1AA] tabular-nums">
              أعلى {Math.min(8, topWorkshopsLeaderboard.length)} مشغل
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {topWorkshopsLeaderboard.slice(0, 8).map(({ shop, stats }, idx) => (
              <div
                key={shop.id}
                className="p-3.5 rounded-2xl bg-[#0F1B23] border border-[#334448] atelier-card-interactive space-y-3 text-xs flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">{shop.name}</div>
                    <div className="text-[11px] text-[#93A1AA] mt-0.5">{shop.city || 'الرياض'}</div>
                  </div>
                  <span className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-400 font-black tabular-nums flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-center bg-[#192830] rounded-xl p-2 border border-[#334448]/70">
                  <div>
                    <span className="text-[10px] text-[#93A1AA] block">الطلبات</span>
                    <strong className="tabular-nums text-amber-300">{stats.ordersCount}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#93A1AA] block">العملاء</span>
                    <strong className="tabular-nums text-[#C5CDD2]">{stats.clientsCount}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#93A1AA] block">الطاقم</span>
                    <strong className="tabular-nums text-sky-300">{stats.staffCount}</strong>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#334448]">
                  <span className="text-[11px] text-[#93A1AA]">إجمالي المبيعات</span>
                  <span className="tabular-nums font-black text-emerald-400">
                    {stats.totalRevenue.toLocaleString()} ر.س
                  </span>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {/* Specialty & Central Operations Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SectionCard padding="lg" className="space-y-4">
          <h4 className="text-sm font-black text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-amber-400" />
            <span>توزيع المشاغل حسب التخصص</span>
          </h4>
          <StatStrip
            columnsClassName="grid-cols-2"
            items={[
              {
                label: 'مشاغل الأثواب الرجالية',
                value: thobeShopsCount,
                tone: 'amber',
              },
              {
                label: 'المشاغل النشطة',
                value: analytics.activeShops,
                tone: 'emerald',
              },
            ]}
          />
        </SectionCard>

        <SectionCard padding="lg" className="space-y-4">
          <h4 className="text-sm font-black text-white flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <span>ملخص التشغيل المركزي</span>
          </h4>
          <StatStrip
            columnsClassName="grid-cols-1 xs:grid-cols-3 sm:grid-cols-3"
            items={[
              {
                label: 'إجمالي الطلبات',
                value: realOperationalMetrics.totalOrders,
              },
              {
                label: 'حسابات الطاقم',
                value: registeredAccountsCount,
                tone: 'sky',
              },
              {
                label: 'أصناف المخزون',
                value: realOperationalMetrics.totalFabricsCount,
                tone: 'amber',
              },
            ]}
          />
        </SectionCard>
      </div>
    </div>
  );
};
