import React, { useState, useEffect } from 'react';
import { 
  Settings, 
  Calendar, 
  Scissors, 
  MessageCircle, 
  Download, 
  Users, 
  AlertTriangle, 
  Check, 
  Save, 
  Sliders,
  Lock,
  ShieldAlert,
  Sparkles
} from 'lucide-react';
import { TailorShop, ShopFeatures } from '../types';
import { DEFAULT_SHOP_FEATURES, getAdminPlanMeta, resolveNormalizedPlanKey } from '../utils/adminStorage';
import { hasAdminPermission } from '../utils/rbacSecurity';
import { Button, ModalShell, OptionTile, StatusBadge } from './ui/DesignSystem';

interface AdminShopPermissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  shop: TailorShop | null;
  onUpdateFeatures: (shopId: string, features: Partial<ShopFeatures>) => void;
  onUpdateCustomDate: (shopId: string, newEndDate: string) => void;
  onUpdateSuspension: (shopId: string, suspend: boolean, reason?: string) => void;
  onResetShopOrders: (shopId: string) => void;
  onUpdateQuotas?: (shopId: string, quotas: { maxStaffAllowed?: number; maxOrdersMonthly?: number | 'unlimited' }) => void;
  onSaveAllChanges?: (payload: {
    shopId: string;
    features?: Partial<ShopFeatures>;
    quotas?: { maxStaffAllowed?: number; maxOrdersMonthly?: number | 'unlimited' };
    customEndDate?: string;
    suspension?: { suspend: boolean; reason?: string };
  }) => boolean;
}

export const AdminShopPermissionsModal: React.FC<AdminShopPermissionsModalProps> = ({
  isOpen,
  onClose,
  shop,
  onUpdateFeatures,
  onUpdateCustomDate,
  onUpdateSuspension,
  onResetShopOrders,
  onUpdateQuotas,
  onSaveAllChanges
}) => {
  const [features, setFeatures] = useState<ShopFeatures>(DEFAULT_SHOP_FEATURES);
  const [maxStaffAllowed, setMaxStaffAllowed] = useState<number | ''>(10);
  const [ordersUnlimited, setOrdersUnlimited] = useState<boolean>(true);
  const [maxOrdersMonthlyNum, setMaxOrdersMonthlyNum] = useState<number | ''>(200);
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [isSuspended, setIsSuspended] = useState<boolean>(false);
  const [suspensionReason, setSuspensionReason] = useState<string>('');
  const [confirmResetOrders, setConfirmResetOrders] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  const canEditWorkshops = hasAdminPermission('EDIT_WORKSHOPS');
  const canManageShopFeatures = hasAdminPermission('MANAGE_SHOP_FEATURES');
  const canManageSubscriptions = hasAdminPermission('MANAGE_SUBSCRIPTIONS');
  const hasAnyEditablePermission = canEditWorkshops || canManageShopFeatures || canManageSubscriptions;

  useEffect(() => {
    if (shop) {
      const planMeta = getAdminPlanMeta(resolveNormalizedPlanKey(shop));
      setFeatures({
        ...DEFAULT_SHOP_FEATURES,
        ...(shop.featuresEnabled || {})
      });
      setMaxStaffAllowed(typeof shop.maxStaffAllowed === 'number' ? shop.maxStaffAllowed : planMeta.maxStaffDefault);
      const effectiveOrders = shop.maxOrdersMonthly ?? planMeta.maxOrdersDefault;
      if (effectiveOrders === 'unlimited') {
        setOrdersUnlimited(true);
        setMaxOrdersMonthlyNum(200);
      } else {
        setOrdersUnlimited(false);
        setMaxOrdersMonthlyNum(Number(effectiveOrders) || 100);
      }
      setCustomEndDate(shop.subscriptionEndDate || new Date().toISOString().slice(0, 10));
      setIsSuspended(shop.isActive === false);
      setSuspensionReason(shop.suspensionReason || '');
      setConfirmResetOrders(false);
      setSaveSuccess(false);
    }
  }, [shop, isOpen]);

  if (!isOpen || !shop) return null;

  const toggleFeature = (key: keyof ShopFeatures) => {
    if (!canManageShopFeatures) return;
    setFeatures(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const handleSaveAll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop) return;
    if (!hasAnyEditablePermission) return;

    const currentSuspended = shop.isActive === false;
    const hasDateChange = Boolean(canManageSubscriptions && customEndDate && customEndDate !== shop.subscriptionEndDate);
    const hasSuspensionChange = Boolean(canEditWorkshops && (isSuspended !== currentSuspended || suspensionReason !== (shop.suspensionReason || '')));
    const resolvedOrdersLimit: number | 'unlimited' = ordersUnlimited ? 'unlimited' : Math.max(10, Math.round(Number(maxOrdersMonthlyNum) || 50));
    const resolvedStaffLimit = Math.max(1, Math.min(200, Math.round(Number(maxStaffAllowed) || 1)));
    const quotasPayload = canManageShopFeatures
      ? { maxStaffAllowed: resolvedStaffLimit, maxOrdersMonthly: resolvedOrdersLimit }
      : undefined;

    if (onSaveAllChanges) {
      const requiresPinModal = onSaveAllChanges({
        shopId: shop.id,
        features: canManageShopFeatures ? features : undefined,
        quotas: quotasPayload,
        customEndDate: hasDateChange ? customEndDate : undefined,
        suspension: hasSuspensionChange ? { suspend: isSuspended, reason: suspensionReason } : undefined
      });
      if (requiresPinModal) {
        return;
      }
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        onClose();
      }, 900);
      return;
    }

    if (canManageShopFeatures) {
      onUpdateFeatures(shop.id, features);
      if (quotasPayload && onUpdateQuotas) {
        onUpdateQuotas(shop.id, quotasPayload);
      }
    }

    if (hasDateChange) {
      onUpdateCustomDate(shop.id, customEndDate);
    }

    if (hasSuspensionChange) {
      onUpdateSuspension(shop.id, isSuspended, suspensionReason);
    }

    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
      onClose();
    }, 1200);
  };

  const handleResetOrdersConfirmed = () => {
    if (!shop || !canEditWorkshops) return;
    onResetShopOrders(shop.id);
    setConfirmResetOrders(false);
  };

  const featureItems: Array<{
    key: keyof ShopFeatures;
    label: string;
    desc: string;
    icon: React.ReactNode;
    activeTone?: string;
  }> = [
    {
      key: 'thobeCustomizer',
      label: 'المخصص البصري للثوب',
      desc: 'الياقات والكبك والجيوب',
      icon: <Scissors className="w-4 h-4" />,
    },
    {
      key: 'tailorGuide',
      label: 'دليل الخياط والمساعد الذكي',
      desc: 'توجيهات التفصيل والمساعد الذكي',
      icon: <Sparkles className="w-4 h-4" />,
    },
    {
      key: 'whatsappAlerts',
      label: 'رسائل وتنبيهات واتساب',
      desc: 'إشعار العملاء بجاهزية الثوب',
      icon: <MessageCircle className="w-4 h-4" />,
      activeTone: 'bg-emerald-500/15 text-emerald-300',
    },
    {
      key: 'dataExport',
      label: 'تصدير الدفاتر والنسخ',
      desc: 'تنزيل ملفات النسخ الاحتياطية',
      icon: <Download className="w-4 h-4" />,
    },
    {
      key: 'staffManagement',
      label: 'إدارة طاقم العمل',
      desc: 'حسابات الخياطين والموظفين',
      icon: <Users className="w-4 h-4" />,
    },
  ];

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      mobileFullScreen
      zIndexClass="z-[60]"
      headerTone="navy"
      panelClassName="dark"
      icon={<Sliders className="w-5 h-5" />}
      title="إدارة صلاحيات وميزات المشغل"
      subtitle={shop.name}
      bodyClassName="p-3.5 sm:p-6 space-y-5"
      footer={
        <div className="w-full flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-2.5 sm:gap-3">
          {hasAnyEditablePermission ? (
            <Button
              type="submit"
              form="permissions-form"
              variant="luxury"
              size="md"
              leftIcon={<Save className="w-4 h-4" />}
              className="w-full sm:flex-1"
            >
              حفظ جميع الصلاحيات والتعديلات
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="md"
              disabled
              leftIcon={<Lock className="w-4 h-4" />}
              className="w-full sm:flex-1"
            >
              للمطالعة فقط (لا تملك صلاحية تعديل أو إلغاء تشغيل)
            </Button>
          )}
          <Button variant="secondary" size="md" onClick={onClose} className="w-full sm:w-auto">
            إغلاق
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSaveAll} id="permissions-form" className="space-y-5">
        {!hasAnyEditablePermission && (
          <div className="p-3 bg-amber-500/12 border border-amber-500/35 text-amber-200 rounded-2xl text-xs flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
            <span>حسابك يملك صلاحيات الاطلاع فقط. تم قفل خيارات تجميد المشغل وتعديل ميزاته واشتراكه.</span>
          </div>
        )}

        {saveSuccess && (
          <div className="p-3 bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 rounded-2xl text-xs font-bold text-center flex items-center justify-center gap-2">
            <Check className="w-4 h-4 text-emerald-400" />
            <span>تم حفظ الصلاحيات والإعدادات بنجاح!</span>
          </div>
        )}

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-black text-white flex items-center gap-2">
              <Settings className="w-4 h-4 text-amber-400" />
              <span>الميزات والوحدات البرمجية المتاحة</span>
            </span>
            <span className="text-[11px] text-[#93A1AA]">تفعيل أو تعطيل فوري</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {featureItems.map((item) => {
              const active = Boolean(features[item.key]);
              return (
                <OptionTile
                  key={item.key}
                  selected={active}
                  tone="amber"
                  disabled={!canManageShopFeatures}
                  onClick={() => toggleFeature(item.key)}
                  className={`p-3 rounded-2xl flex items-center justify-between gap-2 min-h-[64px] ${
                    !canManageShopFeatures ? '!cursor-not-allowed' : ''
                  } ${!active ? 'opacity-75' : ''}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        active
                          ? item.activeTone || 'bg-amber-500/15 text-amber-300'
                          : 'bg-[#22353E] text-[#93A1AA]'
                      }`}
                    >
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{item.label}</div>
                      <div className="text-[10px] text-[#93A1AA] truncate">{item.desc}</div>
                    </div>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                      active
                        ? 'bg-amber-500 border-amber-400 text-stone-950'
                        : 'bg-[#22353E] border-[#3E5358]'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </span>
                </OptionTile>
              );
            })}
          </div>
        </div>

        {/* Operational Quota Limits */}
        <div className="p-4 bg-[#0F1B23] rounded-2xl border border-[#334448] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              <Users className="w-4 h-4 text-sky-400 shrink-0" />
              <span>الحصص والحدود التشغيلية للمشغل</span>
            </span>
            <span className="text-[11px] text-[#93A1AA]">التحكم بسقف الموظفين والطلبات الشهرية</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">الحد الأقصى للطاقم والموظفين</label>
              <input
                type="number"
                min={1}
                max={200}
                disabled={!canManageShopFeatures}
                value={maxStaffAllowed}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === '') setMaxStaffAllowed('');
                  else {
                    const parsed = parseInt(raw, 10);
                    if (!Number.isNaN(parsed)) setMaxStaffAllowed(Math.max(0, parsed));
                  }
                }}
                className={`kh-input font-mono tabular-nums ${!canManageShopFeatures ? 'opacity-60 cursor-not-allowed' : ''}`}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold text-[#C5CDD2]">سقف الطلبات الشهرية</label>
                <label className={`flex items-center gap-1.5 text-[11px] text-amber-300 ${canManageShopFeatures ? 'cursor-pointer' : 'opacity-60'}`}>
                  <input
                    type="checkbox"
                    checked={ordersUnlimited}
                    disabled={!canManageShopFeatures}
                    onChange={(e) => setOrdersUnlimited(e.target.checked)}
                    className="rounded text-amber-500"
                  />
                  <span>غير محدود</span>
                </label>
              </div>
              {ordersUnlimited ? (
                <div className="kh-input font-bold text-emerald-300 flex items-center justify-between opacity-85">
                  <span>طلبات غير محدودة</span>
                  <span className="font-mono text-[11px]">∞</span>
                </div>
              ) : (
                <input
                  type="number"
                  min={10}
                  max={50000}
                  disabled={!canManageShopFeatures}
                  value={maxOrdersMonthlyNum}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === '') setMaxOrdersMonthlyNum('');
                    else {
                      const parsed = parseInt(raw, 10);
                      if (!Number.isNaN(parsed)) setMaxOrdersMonthlyNum(Math.max(0, parsed));
                    }
                  }}
                  className={`kh-input font-mono tabular-nums ${!canManageShopFeatures ? 'opacity-60 cursor-not-allowed' : ''}`}
                />
              )}
            </div>
          </div>
        </div>

        <div className="p-4 bg-[#0F1B23] rounded-2xl border border-[#334448] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
              <span>تعديل تاريخ نهاية الاشتراك بدقة</span>
            </span>
            <span className="text-[11px] text-[#93A1AA] font-mono tabular-nums">الحالي: {shop.subscriptionEndDate}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={customEndDate}
              disabled={!canManageSubscriptions}
              onChange={(e) => setCustomEndDate(e.target.value)}
              className={`kh-input w-full xs:flex-1 font-mono tabular-nums ${
                !canManageSubscriptions ? 'opacity-60 cursor-not-allowed' : ''
              }`}
            />
            <Button
              variant="secondary"
              size="md"
              disabled={!canManageSubscriptions}
              onClick={() => {
                const d = new Date();
                d.setDate(d.getDate() + 30);
                setCustomEndDate(d.toISOString().slice(0, 10));
              }}
              className="text-amber-300"
            >
              +شهر
            </Button>
            <Button
              variant="secondary"
              size="md"
              disabled={!canManageSubscriptions}
              onClick={() => {
                const d = new Date();
                d.setFullYear(d.getFullYear() + 1);
                setCustomEndDate(d.toISOString().slice(0, 10));
              }}
              className="text-amber-300"
            >
              +سنة
            </Button>
          </div>
          {!canManageSubscriptions && (
            <p className="text-[11px] text-[#93A1AA]">خاصية تعديل موعد انتهاء الاشتراك تتطلب تصريح (MANAGE_SUBSCRIPTIONS).</p>
          )}
        </div>

        <div className="p-4 bg-[#0F1B23] rounded-2xl border border-[#334448] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>حالة تجميد المشغل (تعليق وإلغاء التشغيل)</span>
            </span>
            <label className={`flex items-center gap-2 min-h-[38px] sm:min-h-0 ${canEditWorkshops ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}>
              <StatusBadge tone={isSuspended ? 'rose' : 'emerald'} size="xs">
                {isSuspended ? 'الحساب معلق (تشغيل متوقف)' : 'الحساب نشط (قيد التشغيل)'}
              </StatusBadge>
              <input
                type="checkbox"
                checked={isSuspended}
                disabled={!canEditWorkshops}
                onChange={(e) => {
                  if (canEditWorkshops) setIsSuspended(e.target.checked);
                }}
                className="rounded text-rose-500 w-4 h-4 cursor-pointer"
              />
            </label>
          </div>

          {!canEditWorkshops && (
            <div className="p-2.5 bg-rose-500/12 border border-rose-500/35 rounded-xl text-[11px] text-rose-300 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>محجوب أمنياً: لا تملك صلاحية تجميد المشغل أو إلغاء تشغيله (يتطلب صلاحية تعديل المشاغل).</span>
            </div>
          )}

          {isSuspended && (
            <div className="space-y-1.5 animate-in fade-in">
              <label className="block text-[11px] font-bold text-rose-300">
                رسالة وسبب التعليق (تظهر لمدير المشغل عند محاولة الدخول):
              </label>
              <input
                type="text"
                value={suspensionReason}
                disabled={!canEditWorkshops}
                onChange={(e) => setSuspensionReason(e.target.value)}
                placeholder="مثال: يرجى التواصل مع الإدارة لتجديد الاشتراك السنوي أو مراجعة الحساب"
                className={`kh-input ${
                  canEditWorkshops ? 'border-rose-500/45 focus:border-rose-400' : 'opacity-60 cursor-not-allowed'
                }`}
              />
            </div>
          )}
        </div>

        <div className="p-4 bg-rose-500/10 rounded-2xl border border-rose-500/30 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-rose-300 block">تصفير دفتر طلبيات المشغل</span>
              <span className="text-[11px] text-[#93A1AA] block">حذف الطلبات المسجلة فقط مع الاحتفاظ بملف المشغل والعملاء</span>
            </div>
            {!canEditWorkshops ? (
              <StatusBadge tone="neutral" size="xs" icon={<Lock className="w-3 h-3" />}>
                محجوب
              </StatusBadge>
            ) : !confirmResetOrders ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmResetOrders(true)}
                className="border-rose-500/40 text-rose-300 hover:bg-rose-500/15"
              >
                تصفير الطلبات
              </Button>
            ) : (
              <div className="flex items-center gap-1.5 animate-in fade-in">
                <Button variant="danger" size="sm" onClick={handleResetOrdersConfirmed}>
                  تأكيد التصفير
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setConfirmResetOrders(false)}>
                  إلغاء
                </Button>
              </div>
            )}
          </div>
        </div>
      </form>
    </ModalShell>
  );
};
