import React, { useEffect, useState } from 'react';
import {
  Save,
  RefreshCw,
  Sliders,
  Sparkles,
  Bell,
  ShieldCheck,
  Megaphone
} from 'lucide-react';
import type { GlobalPlatformSettings, PlatformAnnouncement } from '../../types';
import {
  normalizeGlobalPlatformSettings,
  saveGlobalPlatformSettingsApi
} from '../../services/adminControlApi';
import { Button, SectionCard, Select, StatusBadge } from '../ui/DesignSystem';
import { AdminPageHeader } from './AdminUiPrimitives';

interface GlobalSettingsTabProps {
  settings: GlobalPlatformSettings | null;
  syncSource?: 'server' | 'local';
  canManageSettings: boolean;
  canManageAnnouncements?: boolean;
  announcement?: PlatformAnnouncement | null;
  announcementTitle?: string;
  setAnnouncementTitle?: (v: string) => void;
  announcementMsg?: string;
  setAnnouncementMsg?: (v: string) => void;
  announcementType?: 'info' | 'warning' | 'success';
  setAnnouncementType?: (v: 'info' | 'warning' | 'success') => void;
  isAnnouncementActive?: boolean;
  setIsAnnouncementActive?: (v: boolean) => void;
  onSaveAnnouncement?: (e: React.FormEvent) => void;
  isLoading: boolean;
  onRefresh: () => void;
  onSettingsSaved: (next: GlobalPlatformSettings, persistedTo?: 'server' | 'local') => void;
  showToast: (msg: string) => void;
}

export const GlobalSettingsTab: React.FC<GlobalSettingsTabProps> = ({
  settings,
  syncSource = 'server',
  canManageSettings,
  canManageAnnouncements = false,
  announcement = null,
  announcementTitle = '',
  setAnnouncementTitle,
  announcementMsg = '',
  setAnnouncementMsg,
  announcementType = 'info',
  setAnnouncementType,
  isAnnouncementActive = false,
  setIsAnnouncementActive,
  onSaveAnnouncement,
  isLoading,
  onRefresh,
  onSettingsSaved,
  showToast
}) => {
  const [draft, setDraft] = useState<GlobalPlatformSettings>(() =>
    normalizeGlobalPlatformSettings(settings)
  );
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (settings) {
      setDraft(normalizeGlobalPlatformSettings(settings));
    }
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    const res = await saveGlobalPlatformSettingsApi(draft);
    setIsSaving(false);
    if (res.success && res.data) {
      setDraft(res.data);
      onSettingsSaved(res.data, res.persistedTo);
      showToast(
        res.persistedTo === 'local'
          ? 'تم حفظ إعدادات المنصة محلياً في هذه الجلسة السحابية.'
          : 'تم حفظ الإعدادات المركزية للمنصة وتفعيلها على الخادم.'
      );
    } else {
      showToast(res.error || 'تعذر حفظ الإعدادات العامة.');
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in">
      <AdminPageHeader
        title="إعدادات المنصة"
        description="الهوية الافتراضية، سياسات التسجيل والتجربة، التعميم الرسمي للورش، وحوكمة المساعد الذكي."
        badge={
          syncSource === 'server' ? (
            <StatusBadge tone="emerald" size="xs">
              مطبّقة على الخادم
            </StatusBadge>
          ) : (
            <StatusBadge tone="amber" size="xs">
              نسخة محفوظة محلياً
            </StatusBadge>
          )
        }
        secondaryActions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={isLoading}
            onClick={onRefresh}
            leftIcon={<RefreshCw className="w-3.5 h-3.5 text-sky-400" />}
          >
            تحديث
          </Button>
        }
        primaryAction={
          canManageSettings ? (
            <Button
              type="submit"
              form="ghurza-global-settings-form"
              variant="luxury"
              size="sm"
              loading={isSaving}
              leftIcon={<Save className="w-4 h-4" />}
            >
              حفظ الإعدادات
            </Button>
          ) : undefined
        }
      />

      {syncSource === 'local' && (
        <div className="p-3.5 rounded-2xl bg-amber-950/35 border border-amber-500/35 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 text-xs text-amber-100">
          <p className="leading-relaxed">
            أنت تستعرض حالياً النسخة المحفوظة محلياً لإعدادات المنصة (جلسة بصمة/سحابية أو خادم غير متصل). يمكنك التعديل والحفظ بسلاسة أو إعادة المزامنة مع الخادم في أي وقت.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={isLoading}
            onClick={onRefresh}
            leftIcon={<RefreshCw className="w-3.5 h-3.5 text-amber-300" />}
            className="shrink-0"
          >
            مزامنة مع الخادم
          </Button>
        </div>
      )}

      <form
        id="ghurza-global-settings-form"
        onSubmit={(e) => void handleSave(e)}
        className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs"
      >
        <SectionCard padding="lg" className="space-y-3.5">
          <h3 className="text-sm font-black text-white border-b border-[#334448] pb-2.5 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            <span>هوية المنصة وبيانات الدعم</span>
          </h3>
          <div>
            <label className="block font-bold text-[#C5CDD2] mb-1">اسم المنصة الرسمي</label>
            <input
              type="text"
              disabled={!canManageSettings}
              value={draft.platformName}
              onChange={(e) => setDraft({ ...draft, platformName: e.target.value })}
              className="kh-input"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">بريد الدعم الفني</label>
              <input
                type="email"
                dir="ltr"
                disabled={!canManageSettings}
                value={draft.supportEmail}
                onChange={(e) => setDraft({ ...draft, supportEmail: e.target.value })}
                className="kh-input font-mono text-left"
              />
            </div>
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">هاتف الدعم المباشر</label>
              <input
                type="text"
                dir="ltr"
                disabled={!canManageSettings}
                value={draft.supportPhone}
                onChange={(e) => setDraft({ ...draft, supportPhone: e.target.value })}
                className="kh-input font-mono text-left"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">واتساب الدعم المباشر</label>
              <input
                type="text"
                dir="ltr"
                disabled={!canManageSettings}
                value={draft.supportWhatsapp}
                onChange={(e) => setDraft({ ...draft, supportWhatsapp: e.target.value })}
                className="kh-input font-mono text-left"
              />
            </div>
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">العملة الافتراضية</label>
              <input
                type="text"
                disabled={!canManageSettings}
                value={draft.defaultCurrency}
                onChange={(e) => setDraft({ ...draft, defaultCurrency: e.target.value })}
                className="kh-input"
              />
            </div>
          </div>
        </SectionCard>

        <SectionCard padding="lg" className="space-y-3.5">
          <h3 className="text-sm font-black text-white border-b border-[#334448] pb-2.5 flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-400" />
            <span>سياسات التسجيل والتجربة والتنبيهات</span>
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">مدة التجربة (يوم)</label>
              <input
                type="number"
                min="1"
                max="90"
                disabled={!canManageSettings}
                value={draft.defaultTrialDays}
                onChange={(e) =>
                  setDraft({ ...draft, defaultTrialDays: Math.min(90, Math.max(1, Number(e.target.value) || 14)) })
                }
                className="kh-input font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">تنبيه قرب الانتهاء (يوم)</label>
              <input
                type="number"
                min="1"
                max="60"
                disabled={!canManageSettings}
                value={draft.expiryWarningDays}
                onChange={(e) =>
                  setDraft({ ...draft, expiryWarningDays: Math.max(1, Number(e.target.value) || 10) })
                }
                className="kh-input font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">الباقة الافتراضية</label>
              <input
                type="text"
                dir="ltr"
                disabled={!canManageSettings}
                value={draft.defaultPlanId}
                onChange={(e) => setDraft({ ...draft, defaultPlanId: e.target.value })}
                className="kh-input font-mono text-left"
              />
            </div>
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">عتبة أخطاء الخادم (%)</label>
              <input
                type="number"
                min="1"
                max="50"
                disabled={!canManageSettings}
                value={draft.errorRateAlertThresholdPct}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    errorRateAlertThresholdPct: Math.max(1, Number(e.target.value) || 5)
                  })
                }
                className="kh-input font-mono"
              />
            </div>
          </div>
          <label className="p-3 rounded-xl bg-[#1E2B33] border border-[#334448] flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              disabled={!canManageSettings}
              checked={draft.allowPublicRegistration}
              onChange={(e) => setDraft({ ...draft, allowPublicRegistration: e.target.checked })}
              className="mt-0.5 accent-amber-500"
            />
            <div>
              <div className="font-bold text-white">السماح بالتسجيل الذاتي العام للورش</div>
              <div className="text-[11px] text-[#93A1AA] mt-0.5">
                يتحكم بإتاحة بوابة إنشاء ورشة جديدة للعملاء أم حصرها عبر الإدارة العليا.
              </div>
            </div>
          </label>
        </SectionCard>

        <SectionCard padding="lg" className="space-y-3.5">
          <h3 className="text-sm font-black text-white border-b border-[#334448] pb-2.5 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>حوكمة المساعد الذكي</span>
          </h3>
          <label className="p-3 rounded-xl bg-[#1E2B33] border border-[#334448] flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              disabled={!canManageSettings}
              checked={draft.aiAssistantEnabled}
              onChange={(e) => setDraft({ ...draft, aiAssistantEnabled: e.target.checked })}
              className="mt-0.5 accent-amber-500"
            />
            <div>
              <div className="font-bold text-white">تفعيل المساعد الذكي على مستوى المنصة</div>
              <div className="text-[11px] text-[#93A1AA] mt-0.5">
                عند التعطيل، يوقف الخادم مسار <code dir="ltr">/api/assistant/chat</code> فوراً لجميع الورش.
              </div>
            </div>
          </label>
          <div>
            <label className="block font-bold text-[#C5CDD2] mb-1">
              الحد الأقصى لاستفسارات العرض التجريبي (في الساعة)
            </label>
            <input
              type="number"
              min="1"
              max="100"
              disabled={!canManageSettings}
              value={draft.aiDemoHourlyLimit}
              onChange={(e) =>
                setDraft({ ...draft, aiDemoHourlyLimit: Math.min(100, Math.max(1, Number(e.target.value) || 5)) })
              }
              className="kh-input font-mono"
            />
          </div>
        </SectionCard>

        <SectionCard padding="lg" className="space-y-3.5">
          <h3 className="text-sm font-black text-white border-b border-[#334448] pb-2.5 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-amber-400" />
            <span>المزايا الافتراضية لأي ورشة جديدة</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(
              [
                ['thobeCustomizer', 'المخصص البصري للثوب'],
                ['whatsappAlerts', 'تنبيهات واتساب'],
                ['dataExport', 'تصدير البيانات'],
                ['staffManagement', 'إدارة الموظفين'],
                ['fabricCalculator', 'حاسبة الأقمشة'],
                ['tailorGuide', 'المساعد الذكي للخياط']
              ] as Array<[keyof GlobalPlatformSettings['defaultFeatures'], string]>
            ).map(([key, label]) => (
              <label
                key={String(key)}
                className="p-2.5 rounded-xl bg-[#1E2B33] border border-[#334448] flex items-center gap-2 cursor-pointer"
              >
                <input
                  type="checkbox"
                  disabled={!canManageSettings}
                  checked={Boolean(draft.defaultFeatures[key])}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      defaultFeatures: { ...draft.defaultFeatures, [key]: e.target.checked }
                    })
                  }
                  className="accent-amber-500"
                />
                <span className="font-bold text-white">{label}</span>
              </label>
            ))}
          </div>
          {draft.updatedAt && (
            <div className="text-[10px] text-[#93A1AA] pt-2 border-t border-[#22353E]">
              آخر تحديث محفوظ:{' '}
              <span className="tabular-nums">{draft.updatedAt.slice(0, 19).replace('T', ' ')}</span>
              {draft.updatedBy ? ` · ${draft.updatedBy}` : ''}
            </div>
          )}
          {canManageSettings && (
            <div className="pt-3 border-t border-[#22353E] flex justify-end">
              <Button
                type="submit"
                variant="luxury"
                size="sm"
                loading={isSaving}
                leftIcon={<Save className="w-4 h-4" />}
              >
                حفظ إعدادات المنصة
              </Button>
            </div>
          )}
        </SectionCard>
      </form>

      {/* Platform Broadcast Announcement (Cleanly grouped under Platform Settings) */}
      {onSaveAnnouncement && setAnnouncementTitle && setAnnouncementMsg && setAnnouncementType && setIsAnnouncementActive && (
        <SectionCard padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#334448] pb-3">
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-black text-white">التعميم والإشعار الرسمي لكافة الورش</h3>
            </div>
            {announcement?.isActive && (
              <StatusBadge tone="emerald" size="xs">
                تعميم نشط حالياً
              </StatusBadge>
            )}
          </div>

          <form onSubmit={onSaveAnnouncement} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-[#93A1AA] mb-1">عنوان التعميم</label>
                <input
                  type="text"
                  value={announcementTitle}
                  onChange={(e) => setAnnouncementTitle(e.target.value)}
                  placeholder="مثال: تحديث جديد في نظام مقاسات الأثواب..."
                  disabled={!canManageAnnouncements}
                  className="kh-input"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#93A1AA] mb-1">نوع الإشعار</label>
                <Select
                  value={announcementType}
                  onChange={(e) => setAnnouncementType(e.target.value as 'info' | 'warning' | 'success')}
                  disabled={!canManageAnnouncements}
                  className="kh-input"
                >
                  <option value="info">معلومات وتحديثات</option>
                  <option value="warning">تنبيه صيانة / اشتراك</option>
                  <option value="success">ميزة جديدة مفعّلة</option>
                </Select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#93A1AA] mb-1">نص الرسالة للورش</label>
              <textarea
                rows={2}
                value={announcementMsg}
                onChange={(e) => setAnnouncementMsg(e.target.value)}
                placeholder="اكتب نص التعميم ليظهر في أعلى لوحة تحكم الورش..."
                disabled={!canManageAnnouncements}
                className="kh-input min-h-[72px] resize-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isAnnouncementActive}
                  onChange={(e) => setIsAnnouncementActive(e.target.checked)}
                  disabled={!canManageAnnouncements}
                  className="w-4 h-4 accent-amber-500 rounded"
                />
                <span className="text-[#C5CDD2] font-bold text-xs">
                  تفعيل ظهور التعميم فوراً في شريط كافة الورش
                </span>
              </label>

              {canManageAnnouncements && (
                <Button
                  type="submit"
                  variant="luxury"
                  size="sm"
                  leftIcon={<Megaphone className="w-3.5 h-3.5" />}
                >
                  حفظ ونشر التعميم
                </Button>
              )}
            </div>
          </form>
        </SectionCard>
      )}
    </div>
  );
};
