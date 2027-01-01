import React, { useState } from 'react';
import {
  Activity,
  Server,
  HardDrive,
  AlertOctagon,
  RefreshCw,
  CheckCircle2,
  Clock,
  Cpu
} from 'lucide-react';
import type { SystemMonitoringSnapshot, SystemErrorRecord } from '../../types';
import { updateSystemErrorStatusApi } from '../../services/adminControlApi';
import {
  Button,
  EmptyState,
  SectionCard,
  Select,
  StatCard,
  StatusBadge
} from '../ui/DesignSystem';
import { AdminPageHeader } from './AdminUiPrimitives';

interface MonitoringTabProps {
  snapshot: SystemMonitoringSnapshot | null;
  isLoading: boolean;
  canManageSettings: boolean;
  onRefresh: () => void;
  onErrorRecordUpdated: (record: SystemErrorRecord) => void;
  showToast: (msg: string) => void;
}

function formatUptime(sec: number): string {
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (days > 0) return `${days}ي ${hours}س ${mins}د`;
  if (hours > 0) return `${hours}س ${mins}د`;
  return `${mins}د ${sec % 60}ث`;
}

function formatKb(kb: number): string {
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function formatTimeAr(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('ar-SA', {
    timeZone: 'Asia/Riyadh',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

export const MonitoringTab: React.FC<MonitoringTabProps> = ({
  snapshot,
  isLoading,
  canManageSettings,
  onRefresh,
  onErrorRecordUpdated,
  showToast
}) => {
  const [updatingErrorId, setUpdatingErrorId] = useState<string | null>(null);

  const handleUpdateErrorStatus = async (errorId: string, status: SystemErrorRecord['status']) => {
    setUpdatingErrorId(errorId);
    const res = await updateSystemErrorStatusApi(errorId, status);
    setUpdatingErrorId(null);
    if (res.success && res.data) {
      onErrorRecordUpdated(res.data);
      showToast('تم تحديث حالة الخطأ في سجل المراقبة.');
    } else {
      showToast(res.error || 'تعذر تحديث حالة الخطأ.');
    }
  };

  if (!snapshot) {
    if (isLoading) {
      return (
        <div className="space-y-5 animate-in fade-in">
          <div className="h-24 rounded-2xl atelier-skeleton border border-[#345E67]/50" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-32 rounded-2xl atelier-skeleton border border-[#345E67]/40" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 h-60 rounded-2xl atelier-skeleton border border-[#345E67]/40" />
            <div className="lg:col-span-6 h-60 rounded-2xl atelier-skeleton border border-[#345E67]/40" />
          </div>
        </div>
      );
    }

    return (
      <SectionCard padding="lg" className="space-y-4">
        <EmptyState
          icon={<Activity className="w-6 h-6 text-[#F0A85E]" />}
          title="تنتظر مزامنة قياسات الخادم الحية"
          description="تعتمد هذه الشاشة على قياسات الخادم المباشرة (الأداء، الذاكرة، التخزين، وسجل الأخطاء). اضغط أدناه للمزامنة الفورية."
          action={
            <Button
              variant="luxury"
              size="sm"
              loading={isLoading}
              onClick={onRefresh}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              مزامنة وجلب القياسات الحية
            </Button>
          }
        />
      </SectionCard>
    );
  }

  const openErrorsCount = snapshot.errors.filter((e) => e.status !== 'resolved').length;
  const totalStorageKb = snapshot.storageFiles.reduce((sum, f) => sum + (f.sizeKb || 0), 0);
  const derivedHealth: 'healthy' | 'degraded' | 'critical' =
    snapshot.apiMetrics.server5xx > 0 || snapshot.apiMetrics.errorRatePct >= 5
      ? 'critical'
      : snapshot.apiMetrics.p95LatencyMs > 1200 || snapshot.services.some((s) => s.status === 'degraded')
      ? 'degraded'
      : 'healthy';

  const healthTone = derivedHealth === 'healthy' ? 'emerald' : derivedHealth === 'degraded' ? 'amber' : 'rose';
  const healthLabel =
    derivedHealth === 'healthy'
      ? 'سليم ومستقر'
      : derivedHealth === 'degraded'
      ? 'أداء متراجع / بطء جزئي'
      : 'تنبيه حرج (أخطاء خادم)';

  const heapUtilizationPct =
    snapshot.memory.heapTotalMb > 0
      ? Math.min(100, Math.round((snapshot.memory.heapUsedMb / snapshot.memory.heapTotalMb) * 100))
      : 0;
  const successRatePct =
    snapshot.apiMetrics.totalRequests > 0
      ? Math.round((snapshot.apiMetrics.success2xx / snapshot.apiMetrics.totalRequests) * 100)
      : 100;

  return (
    <div className="space-y-5 animate-in fade-in">
      <AdminPageHeader
        icon={<Activity className="w-5 h-5" />}
        title="مراقبة النظام والأداء"
        description={`وقت التشغيل المتواصل: ${formatUptime(snapshot.uptimeSeconds)} · Node ${snapshot.nodeVersion} · آخر قراءة: ${formatTimeAr(snapshot.capturedAt)}`}
        badge={<StatusBadge tone={healthTone} size="xs">{healthLabel}</StatusBadge>}
        secondaryActions={
          <Button
            variant="outline"
            size="sm"
            loading={isLoading}
            onClick={onRefresh}
            leftIcon={<RefreshCw className="w-3.5 h-3.5 text-sky-400" />}
          >
            تحديث القراءات الحية
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard
          label="إجمالي طلبات API المسجلة"
          value={<span className="tabular-nums">{snapshot.apiMetrics.totalRequests.toLocaleString()}</span>}
          tone="sky"
          icon={<Server className="w-4 h-4" />}
          hint={
            <div className="space-y-1.5">
              <div className="tabular-nums">
                نجاح {successRatePct}% · 2xx: {snapshot.apiMetrics.success2xx} · 5xx: {snapshot.apiMetrics.server5xx}
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#141E26] overflow-hidden border border-[#345E67]/70">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-[#5CD1B0] to-[#217860] transition-[width] duration-500"
                  style={{ width: `${Math.max(4, successRatePct)}%` }}
                />
              </div>
            </div>
          }
        />
        <StatCard
          label="متوسط زمن الاستجابة / P95"
          value={<span className="tabular-nums text-amber-300">{snapshot.apiMetrics.avgLatencyMs}ms / {snapshot.apiMetrics.p95LatencyMs}ms</span>}
          tone={snapshot.apiMetrics.p95LatencyMs > 1200 ? 'amber' : 'emerald'}
          icon={<Clock className="w-4 h-4" />}
          hint={`بطيئة (>1ث): ${snapshot.apiMetrics.slowRequestsCount} · نسبة الخطأ: ${snapshot.apiMetrics.errorRatePct}%`}
        />
        <StatCard
          label="ذاكرة العملية (RSS / Heap)"
          value={<span className="tabular-nums">{snapshot.memory.rssMb} MB</span>}
          tone="default"
          icon={<Cpu className="w-4 h-4" />}
          hint={
            <div className="space-y-1.5">
              <div className="tabular-nums">
                Heap: {snapshot.memory.heapUsedMb} / {snapshot.memory.heapTotalMb} MB ({heapUtilizationPct}%)
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#141E26] overflow-hidden border border-[#345E67]/70">
                <div
                  className={`h-full rounded-full transition-[width] duration-500 ${
                    heapUtilizationPct > 85
                      ? 'bg-gradient-to-l from-[#E87E8B] to-[#B94A58]'
                      : 'bg-gradient-to-l from-[#F0A85E] to-[#E08A3C]'
                  }`}
                  style={{ width: `${Math.max(4, heapUtilizationPct)}%` }}
                />
              </div>
            </div>
          }
        />
        <StatCard
          label="حجم التخزين والأخطاء المفتوحة"
          value={<span className="tabular-nums">{formatKb(totalStorageKb)}</span>}
          tone={openErrorsCount > 0 ? 'rose' : 'emerald'}
          icon={<HardDrive className="w-4 h-4" />}
          hint={`${snapshot.storageFiles.filter((f) => f.exists).length} ملف بيانات · ${openErrorsCount} خطأ غير محلول`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SectionCard padding="lg" className="lg:col-span-6 space-y-3.5">
          <h3 className="text-sm font-black text-white border-b border-[#334448] pb-3 flex items-center gap-2">
            <Server className="w-4 h-4 text-amber-400" />
            <span>حالة الخدمات والمكوّنات الأساسية</span>
          </h3>
          <div className="space-y-2 text-xs">
            {snapshot.services.map((svc) => (
              <div key={svc.id} className="p-3 rounded-xl bg-[#1E2B33] border border-[#334448] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-bold text-white">{svc.name}</div>
                  <div className="text-[11px] text-[#93A1AA] mt-0.5">{svc.detail}</div>
                </div>
                <StatusBadge
                  tone={svc.status === 'operational' ? 'emerald' : svc.status === 'degraded' ? 'amber' : 'neutral'}
                  size="xs"
                >
                  {svc.status === 'operational' ? 'تعمل' : svc.status === 'degraded' ? 'متراجعة' : 'غير مفعّلة'}
                </StatusBadge>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard padding="lg" className="lg:col-span-6 space-y-3.5">
          <h3 className="text-sm font-black text-white border-b border-[#334448] pb-3 flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-sky-400" />
            <span>أحجام ملفات التخزين الفعلية على الخادم (.data)</span>
          </h3>
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1 text-xs">
            {snapshot.storageFiles.length === 0 ? (
              <div className="p-3 rounded-xl bg-[#1E2B33] border border-[#334448] text-[#93A1AA]">
                لا توجد ملفات تخزين منشأة بعد.
              </div>
            ) : (
              snapshot.storageFiles.map((f) => (
                <div key={f.name} className="p-2.5 rounded-xl bg-[#1E2B33] border border-[#334448] flex items-center justify-between gap-2">
                  <span dir="ltr" className="font-mono text-[#C5CDD2] truncate">{f.name}</span>
                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <StatusBadge tone={f.exists ? 'emerald' : 'neutral'} size="xs">
                      {f.exists ? 'موجود' : 'فارغ'}
                    </StatusBadge>
                    <span className="font-mono font-bold text-amber-300">{formatKb(f.sizeKb)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </SectionCard>
      </div>

      <SectionCard padding="lg" className="space-y-3.5">
        <h3 className="text-sm font-black text-white border-b border-[#334448] pb-3">
          أكثر نقاط النهاية (API Endpoints) استخداماً وزمن استجابتها الفعلي
        </h3>
        {snapshot.apiMetrics.topEndpoints.length === 0 ? (
          <EmptyState icon={<Clock className="w-5 h-5 text-amber-400" />} title="لم يتم تسجيل طلبات API بعد منذ بدء التشغيل" className="!bg-[#1E2B33]" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 text-xs">
            {snapshot.apiMetrics.topEndpoints.map((ep) => (
              <div
                key={ep.route}
                className="rounded-xl bg-[#1E2B33] border border-[#334448] p-3 space-y-2"
              >
                <div className="font-mono text-[#C5CDD2] truncate" dir="ltr" title={ep.route}>
                  {ep.route}
                </div>
                <div className="grid grid-cols-3 gap-2 text-center tabular-nums pt-1.5 border-t border-[#22343E]">
                  <div>
                    <div className="text-[10px] text-[#93A1AA]">الطلبات</div>
                    <div className="font-bold text-white">{ep.count}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#93A1AA]">المتوسط</div>
                    <div className="font-bold text-amber-300">{ep.avgMs} ms</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#93A1AA]">الأخطاء</div>
                    <div className={ep.errors > 0 ? 'text-rose-400 font-black' : 'text-emerald-400 font-bold'}>
                      {ep.errors}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard padding="lg" className="space-y-3.5">
        <div className="flex items-center justify-between gap-2 border-b border-[#334448] pb-3">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <AlertOctagon className="w-4 h-4 text-rose-400" />
            <span>سجل الأخطاء الحقيقية المجمّعة ({snapshot.errors.length})</span>
          </h3>
          <StatusBadge tone={openErrorsCount > 0 ? 'rose' : 'emerald'} size="xs">
            {openErrorsCount > 0 ? `${openErrorsCount} قيد المتابعة` : 'خالي من الأخطاء المفتوحة'}
          </StatusBadge>
        </div>

        {snapshot.errors.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="w-6 h-6 text-emerald-400" />}
            title="لا توجد أخطاء خادم مسجلة"
            description="تظهر هنا أخطاء HTTP 5xx والاستثناءات غير المتوقعة فور حدوثها مع تجميع التكرار."
            className="!bg-[#1E2B33]"
          />
        ) : (
          <div className="space-y-2.5 text-xs">
            {snapshot.errors.map((err) => (
              <div key={err.id} className="p-3.5 rounded-xl bg-[#1E2B33] border border-[#334448] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone={err.severity === 'critical' ? 'rose' : 'amber'} size="xs">
                      HTTP {err.statusCode}
                    </StatusBadge>
                    <span dir="ltr" className="font-mono font-bold text-white">{err.method} {err.endpoint}</span>
                    <span className="text-[11px] text-amber-300 font-bold tabular-nums">×{err.occurrences}</span>
                  </div>
                  <div className="text-[11px] text-[#C5CDD2]">{err.message}</div>
                  <div className="text-[10px] text-[#93A1AA] tabular-nums">
                    أول ظهور: {formatTimeAr(err.timestamp)} · آخر ظهور: {formatTimeAr(err.lastSeenAt)} · القسم: {err.module}
                  </div>
                </div>
                <div className="shrink-0 flex items-center gap-2">
                  <Select
                    disabled={!canManageSettings || updatingErrorId === err.id}
                    value={err.status}
                    onChange={(e) => void handleUpdateErrorStatus(err.id, e.target.value as SystemErrorRecord['status'])}
                    className="kh-input !w-auto text-xs"
                  >
                    <option value="open">مفتوح</option>
                    <option value="investigating">قيد الفحص</option>
                    <option value="resolved">تم الحل</option>
                  </Select>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
};
