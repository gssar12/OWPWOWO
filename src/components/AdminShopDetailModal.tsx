import React, { useState } from 'react';
import { 
  Building2, 
  User, 
  Phone, 
  MapPin, 
  ShieldCheck, 
  FileText, 
  Sparkles, 
  Edit3, 
  PlusCircle, 
  Key, 
  Copy, 
  Check, 
  Trash2, 
  AlertTriangle, 
  ExternalLink, 
  Sliders, 
  Download,
  Scissors,
  Layers,
  Lock
} from 'lucide-react';
import { ShopProductTypes, TailorShop } from '../types';
import { getShopSubscriptionDetails, getWorkshopLiveStats } from '../utils/adminStorage';
import { hasAdminPermission } from '../utils/rbacSecurity';
import {
  PRODUCT_TYPE_CATALOG,
  PRODUCT_TYPE_KEYS,
  countEnabledProductTypes,
  getEffectiveProductTypes,
  hasAtLeastOneProductType
} from '../utils/productTypes';
import { Button, ModalShell, StatStrip, StatusBadge } from './ui/DesignSystem';
import { copyTextToClipboard } from '../utils/clipboard';

interface AdminShopDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  shop: TailorShop | null;
  onEdit: (shop: TailorShop) => void;
  onExtend: (shopId: string, days: number) => void;
  onOpenCustomDays?: (shop: TailorShop) => void;
  onDelete: (shopId: string, shopName: string) => void;
  onLoginAsShop?: (shop: TailorShop) => void;
  onOpenPermissions?: (shop: TailorShop) => void;
  onUpdateProductTypes?: (shopId: string, productTypes: ShopProductTypes) => void;
  onExportSingle?: (shop: TailorShop) => void;
}

export const AdminShopDetailModal: React.FC<AdminShopDetailModalProps> = ({
  isOpen,
  onClose,
  shop,
  onEdit,
  onExtend,
  onOpenCustomDays,
  onDelete,
  onLoginAsShop,
  onOpenPermissions,
  onUpdateProductTypes,
  onExportSingle
}) => {
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [draftProductTypes, setDraftProductTypes] = useState<ShopProductTypes>(() =>
    getEffectiveProductTypes(shop)
  );
  const [productTypesError, setProductTypesError] = useState('');

  React.useEffect(() => {
    if (shop) {
      setDraftProductTypes(getEffectiveProductTypes(shop));
      setProductTypesError('');
    }
  }, [shop?.id, shop?.availableProductTypes]);

  if (!isOpen || !shop) return null;

  const canManageProductTypes = hasAdminPermission('MANAGE_PRODUCT_TYPES');
  const canSimulateWorkshop = hasAdminPermission('SIMULATE_WORKSHOP');
  const canExportBackups = hasAdminPermission('EXPORT_BACKUPS');
  const canManageShopFeatures = hasAdminPermission('MANAGE_SHOP_FEATURES');
  const savedProductTypes = getEffectiveProductTypes(shop);
  const hasProductTypeChanges = PRODUCT_TYPE_KEYS.some(
    (k) => Boolean(draftProductTypes[k]) !== Boolean(savedProductTypes[k])
  );

  const handleToggleDraftProductType = (key: keyof ShopProductTypes) => {
    if (!canManageProductTypes || !onUpdateProductTypes) return;
    setDraftProductTypes((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!hasAtLeastOneProductType(next)) {
        setProductTypesError('يجب إبقاء نوع تفصيل واحد مفعّل على الأقل لهذا المشغل.');
        return prev;
      }
      setProductTypesError('');
      return next;
    });
  };

  const handleSaveProductTypes = () => {
    if (!canManageProductTypes || !onUpdateProductTypes) return;
    if (!hasAtLeastOneProductType(draftProductTypes)) {
      setProductTypesError('يجب تفعيل نوع تفصيل واحد على الأقل.');
      return;
    }
    setProductTypesError('');
    onUpdateProductTypes(shop.id, { ...draftProductTypes });
  };

  const subDetails = getShopSubscriptionDetails(shop.subscriptionEndDate);
  const liveStats = getWorkshopLiveStats(shop.id);
  const workshopTypeName = 'مشغل أثواب';
  const workshopTypeDesc = 'إدارة تفصيل وخياطة الأثواب الرجالية';

  const statusTone = shop.isTrial
    ? 'sky'
    : subDetails.status === 'active'
    ? 'emerald'
    : subDetails.status === 'expiring'
    ? 'amber'
    : 'rose';

  return (
    <>
      <ModalShell
        isOpen={isOpen}
        onClose={onClose}
        size="2xl"
        mobileFullScreen
        headerTone="navy"
        panelClassName="dark"
        icon={<Building2 className="w-5 h-5 sm:w-6 sm:h-6" />}
        title={shop.name}
        badge={
          <div className="flex items-center gap-1.5 flex-wrap">
            <StatusBadge tone={statusTone} size="xs">
              {shop.isTrial ? 'تجريبي' : subDetails.label}
            </StatusBadge>
            <StatusBadge tone="amber" size="xs">
              {workshopTypeName}
            </StatusBadge>
          </div>
        }
        subtitle={`${shop.city} • ${workshopTypeName} (${workshopTypeDesc})`}
        bodyClassName="p-3.5 sm:p-6 space-y-5"
        footer={
          <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            <div className="grid grid-cols-1 xs:grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              {onLoginAsShop && canSimulateWorkshop && (
                <Button
                  variant="luxury"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onLoginAsShop(shop);
                  }}
                  leftIcon={<ExternalLink className="w-4 h-4" />}
                  className="xs:col-span-2 sm:col-span-1 min-h-[40px]"
                >
                  محاكاة المشغل (Simulation)
                </Button>
              )}
              {hasAdminPermission('EDIT_WORKSHOPS') && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onEdit(shop);
                  }}
                  leftIcon={<Edit3 className="w-4 h-4 text-amber-400" />}
                  className="min-h-[40px]"
                >
                  تعديل البيانات
                </Button>
              )}
              {onExportSingle && canExportBackups && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onExportSingle(shop)}
                  leftIcon={<Download className="w-4 h-4 text-amber-400" />}
                  title="تصدير ملف بيانات المشغل JSON"
                  className="min-h-[40px]"
                >
                  تصدير JSON
                </Button>
              )}
              {hasAdminPermission('DELETE_WORKSHOPS') && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowDeleteConfirm(true)}
                  leftIcon={<Trash2 className="w-4 h-4 text-rose-400" />}
                  className="min-h-[40px] border-rose-500/35 text-rose-300 hover:bg-rose-500/15"
                >
                  حذف المشغل
                </Button>
              )}
            </div>

            <Button variant="secondary" size="md" onClick={onClose} className="w-full sm:w-auto">
              إغلاق
            </Button>
          </div>
        }
      >
        {/* Subscription Banner */}
        <div className="p-4 rounded-2xl bg-[#0F1B23] border border-amber-500/30">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#334448]">
            <div>
              <div className="text-xs font-semibold text-[#93A1AA]">خطة وباقة الاشتراك</div>
              <div className="text-base font-black text-amber-400 flex items-center gap-1.5 mt-0.5">
                <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
                <span>
                  {shop.planName || (shop.subscriptionPeriod === 'quarterly' || shop.planDurationDays === 90 ? 'اشتراك ربع سنوي' : 'اشتراك شهري')}
                </span>
                <span className="text-xs font-normal text-[#93A1AA] tabular-nums">
                  ({shop.planDurationDays || (shop.subscriptionPeriod === 'quarterly' ? 90 : 30)} يوم)
                </span>
              </div>
            </div>

            <div className="text-right sm:text-left">
              <div className="text-xs font-semibold text-[#93A1AA]">حالة الصلاحية</div>
              <div className="text-sm font-bold text-[#C5CDD2] flex items-center gap-1 mt-0.5 tabular-nums">
                {subDetails.status === 'expired' ? (
                  <span className="text-rose-400 font-bold">منتهي منذ {Math.abs(subDetails.daysRemaining)} يوم</span>
                ) : subDetails.status === 'expiring' ? (
                  <span className="text-amber-400 font-bold">متبقي {subDetails.daysRemaining} أيام</span>
                ) : (
                  <span className="text-emerald-400 font-bold">متبقي {subDetails.daysRemaining} يوم</span>
                )}
              </div>
            </div>
          </div>

          <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#C5CDD2] tabular-nums">
              <div>
                <span className="text-[#93A1AA]">البداية: </span>
                <span className="font-mono font-semibold text-white">{shop.subscriptionStartDate}</span>
              </div>
              <div>
                <span className="text-[#93A1AA]">الانتهاء: </span>
                <span className="font-mono font-bold text-amber-400">{shop.subscriptionEndDate}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {hasAdminPermission('MANAGE_SUBSCRIPTIONS') ? (
                <>
                  <Button
                    variant="luxury"
                    size="sm"
                    onClick={() => onExtend(shop.id, 30)}
                    leftIcon={<PlusCircle className="w-3.5 h-3.5" />}
                  >
                    + 30 يوم
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onExtend(shop.id, 90)}
                    leftIcon={<Sparkles className="w-3.5 h-3.5 text-amber-400" />}
                  >
                    + 90 يوم
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onExtend(shop.id, 365)}
                    leftIcon={<ShieldCheck className="w-3.5 h-3.5 text-amber-400" />}
                    className="border-amber-500/35 text-amber-300"
                  >
                    + سنة (365ي)
                  </Button>
                  {onOpenCustomDays && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onOpenCustomDays(shop)}
                    >
                      + مدة مخصصة
                    </Button>
                  )}
                </>
              ) : (
                <StatusBadge tone="neutral" size="xs">
                  اطلاع فقط (مشرف دعم)
                </StatusBadge>
              )}
            </div>
          </div>
        </div>

        {/* Live Workshop Telemetry */}
        <div className="p-4 rounded-2xl bg-[#0F1B23] border border-[#334448] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
              <span>إحصائيات وبيانات المشغل الحية</span>
            </span>
            <span className="text-[11px] text-[#93A1AA] tabular-nums">تاريخ التسجيل: {shop.subscriptionStartDate}</span>
          </div>

          <StatStrip
            columnsClassName="grid-cols-2 sm:grid-cols-3"
            className="bg-[#1D2B33]"
            items={[
              { label: 'الطلبات المسجلة', value: liveStats.ordersCount },
              { label: 'إجمالي المبيعات', value: `${liveStats.totalRevenue.toLocaleString()} ر.س`, tone: 'emerald' },
              { label: 'دفتر العملاء', value: liveStats.clientsCount, tone: 'amber' },
              { label: 'أصناف الأقمشة', value: liveStats.fabricsCount, tone: 'sky' },
              { label: 'طلبات مستعجلة', value: liveStats.urgentOrdersCount, tone: 'rose' },
              { label: 'حسابات الطاقم', value: liveStats.staffCount },
            ]}
          />

          {liveStats.lowStockCount > 0 && (
            <div className="p-2.5 bg-amber-500/12 border border-amber-500/35 rounded-xl text-[11px] text-amber-300 font-bold flex flex-wrap items-center justify-between gap-2">
              <span className="tabular-nums">تنبيه المخزون: {liveStats.lowStockCount} أقمشة منخفضة بحاجة لتوريد</span>
              <span className="text-[10px] text-amber-400 underline shrink-0">متابعة الأرصدة</span>
            </div>
          )}
        </div>

        {/* Control & Simulation Banner */}
        <div className="p-3.5 bg-[#0F1B23] rounded-2xl border border-amber-500/30 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center font-black shrink-0">
              <ShieldCheck className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div>
              <div className="text-xs font-black text-white">التحكم المباشر والمحاكاة</div>
              <div className="text-[11px] text-[#93A1AA]">الدخول بصلاحية الإدارة أو تعديل الميزات البرمجية</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenPermissions && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  onClose();
                  onOpenPermissions(shop);
                }}
                leftIcon={<Sliders className="w-3.5 h-3.5 text-amber-400" />}
                className="flex-1 sm:flex-none min-h-[40px]"
              >
                {canManageShopFeatures || hasAdminPermission('EDIT_WORKSHOPS') ? 'الصلاحيات والميزات' : 'عرض الصلاحيات (اطلاع)'}
              </Button>
            )}

            {onLoginAsShop && canSimulateWorkshop && (
              <Button
                variant="luxury"
                size="sm"
                onClick={() => {
                  onClose();
                  onLoginAsShop(shop);
                }}
                leftIcon={<ExternalLink className="w-3.5 h-3.5" />}
                className="flex-1 sm:flex-none min-h-[40px]"
              >
                دخول المشغل
              </Button>
            )}
          </div>
        </div>

        {/* أنواع التفصيل المتاحة للمشغل (تحكم الأدمن الأعلى فقط) */}
        <div className="p-4 rounded-2xl bg-[#0F1B23] border border-[#334448] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <div className="text-xs font-black text-white flex items-center gap-1.5 flex-wrap">
                  <span>أنواع التفصيل</span>
                  <StatusBadge tone="amber" size="xs">
                    {countEnabledProductTypes(draftProductTypes)} / {PRODUCT_TYPE_KEYS.length} مفعّل
                  </StatusBadge>
                </div>
                <p className="text-[11px] text-[#93A1AA]">
                  تبقى الطلبات والفواتير السابقة محفوظة عند تعطيل أي نوع، ويُمنع إنشاء طلبات جديدة من الأنواع المعطّلة
                </p>
              </div>
            </div>
            <StatusBadge tone={canManageProductTypes ? 'emerald' : 'neutral'} size="xs">
              {canManageProductTypes ? 'مصرح بالتعديل' : 'للاطلاع فقط'}
            </StatusBadge>
          </div>

          {!canManageProductTypes && (
            <div className="p-2.5 bg-[#0A171D] border border-[#334448] rounded-xl text-[11px] text-[#93A1AA] flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>التحكم في تفعيل أو تعطيل أنواع التفصيل يتطلب صلاحية (تخصيص أنواع التفصيل - MANAGE_PRODUCT_TYPES).</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {PRODUCT_TYPE_CATALOG.map((item) => {
              const enabled = Boolean(draftProductTypes[item.key]);
              const isDisabled = !canManageProductTypes || !onUpdateProductTypes;
              return (
                <div
                  key={item.key}
                  className={`p-3 rounded-xl border transition-colors flex items-start justify-between gap-2 ${
                    enabled
                      ? 'bg-[#13222B] border-amber-500/45'
                      : 'bg-[#0A171D] border-[#2A3940] opacity-80'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-xs font-black text-white">{item.label}</div>
                    <p className="text-[10px] text-[#93A1AA] leading-relaxed">{item.description}</p>
                    {item.compositeNote && (
                      <p className="text-[10px] text-sky-300/90 leading-relaxed pt-0.5">{item.compositeNote}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    aria-label={`تفعيل أو تعطيل ${item.label}`}
                    disabled={isDisabled}
                    onClick={() => handleToggleDraftProductType(item.key)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                      isDisabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                    } ${
                      enabled
                        ? 'bg-emerald-500 border-emerald-400'
                        : 'bg-[#22353E] border-[#3E5358]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        enabled ? '-translate-x-6' : '-translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>

          {productTypesError && (
            <div className="p-2.5 bg-rose-500/15 border border-rose-500/40 rounded-xl text-[11px] text-rose-300 font-bold">
              {productTypesError}
            </div>
          )}

          {canManageProductTypes && onUpdateProductTypes && hasProductTypeChanges && (
            <div className="pt-2 border-t border-[#334448] flex flex-wrap items-center justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setDraftProductTypes(savedProductTypes);
                  setProductTypesError('');
                }}
              >
                تراجع
              </Button>
              <Button
                variant="luxury"
                size="sm"
                onClick={handleSaveProductTypes}
                leftIcon={<Check className="w-3.5 h-3.5" />}
              >
                حفظ أنواع التفصيل
              </Button>
            </div>
          )}
        </div>

        {/* Owner & Location Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 bg-[#0F1B23] rounded-2xl border border-[#334448] space-y-3">
            <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
              <User className="w-4 h-4 text-amber-500" />
              <span>بيانات المسؤول</span>
            </div>
            <div className="space-y-2 text-xs">
              <div>
                <span className="text-[#93A1AA] block text-[11px]">الاسم:</span>
                <span className="font-bold text-white text-sm">{shop.ownerName || 'غير محدد'}</span>
              </div>
              <div>
                <span className="text-[#93A1AA] block text-[11px]">رقم الجوال:</span>
                <div className="flex items-center justify-between mt-0.5 gap-2">
                  <span dir="ltr" className="font-mono font-bold text-white tabular-nums">{shop.phone || 'غير مسجل'}</span>
                  {shop.phone && (
                    <a
                      href={`tel:${shop.phone}`}
                      className="min-h-[36px] px-3 py-1.5 bg-[#22353E] border border-[#3E5358] text-white rounded-lg hover:bg-[#283E48] flex items-center gap-1.5 font-semibold text-[11px]"
                    >
                      <Phone className="w-3.5 h-3.5 text-amber-400" />
                      <span>اتصال</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 bg-[#0F1B23] rounded-2xl border border-[#334448] space-y-3">
            <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-amber-500" />
              <span>الموقع والنشاط</span>
            </div>
            <div className="space-y-2 text-xs">
              <div>
                <span className="text-[#93A1AA] block text-[11px]">المدينة والعنوان:</span>
                <span className="font-semibold text-white">
                  {shop.city} {shop.address ? ` - ${shop.address}` : ''}
                </span>
              </div>
              <div>
                <span className="text-[#93A1AA] block text-[11px]">نوع المشغل:</span>
                <span className="font-bold text-amber-400 flex items-center gap-1.5 mt-0.5">
                  <Scissors className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{workshopTypeName} ({workshopTypeDesc})</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Credentials */}
        {shop.username && (
          <div className="p-3.5 bg-[#0F1B23] rounded-2xl border border-amber-500/30 text-xs space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-amber-400 flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-amber-500" />
                <span>بيانات تسجيل الدخول</span>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={async () => {
                  const textToCopy = `بيانات دخول مشغل ${shop.name}:\nنوع المشغل: ${workshopTypeName}\nاسم المستخدم: ${shop.username || 'غير محدد'}`;
                  const ok = await copyTextToClipboard(textToCopy);
                  if (ok) {
                    setCopiedCreds(true);
                    setTimeout(() => setCopiedCreds(false), 2500);
                  }
                }}
                leftIcon={copiedCreds ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-amber-400" />}
                className="min-h-[34px]"
              >
                {copiedCreds ? 'تم النسخ!' : 'نسخ اسم المستخدم'}
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5 font-mono">
              <div className="bg-[#0A171D] px-3 py-2 rounded-xl border border-[#334448] flex items-center justify-between">
                <span className="text-[#93A1AA] font-sans text-[11px]">المستخدم:</span>
                <span dir="ltr" className="font-bold text-white break-all">{shop.username}</span>
              </div>
              <div className="bg-[#0A171D] px-3 py-2 rounded-xl border border-[#334448] flex items-center justify-between">
                <span className="text-[#93A1AA] font-sans text-[11px]">كلمة المرور:</span>
                <span className="font-sans font-bold text-emerald-400 text-[11px]">مشفرة ومحمية (SHA-256)</span>
              </div>
            </div>
          </div>
        )}

        {shop.adminNotes && (
          <div className="p-3.5 bg-[#0F1B23] rounded-xl border border-[#334448] text-xs">
            <div className="font-bold text-[#C5CDD2] flex items-center gap-1.5 mb-1">
              <FileText className="w-3.5 h-3.5 text-amber-400" />
              <span>ملاحظات المشرف الإداري:</span>
            </div>
            <p className="text-[#93A1AA] whitespace-pre-wrap leading-relaxed">{shop.adminNotes}</p>
          </div>
        )}
      </ModalShell>

      {/* Nested Delete Confirmation Modal */}
      <ModalShell
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        size="sm"
        headerTone="rose"
        zIndexClass="z-[70]"
        panelClassName="dark"
        icon={<AlertTriangle className="w-5 h-5" />}
        title="تأكيد حذف المشغل"
        subtitle={shop.name}
        bodyClassName="p-5 space-y-4 text-center"
        footer={
          <div className="w-full grid grid-cols-1 xs:grid-cols-2 gap-2.5">
            <Button
              variant="danger"
              size="md"
              fullWidth
              onClick={() => {
                setShowDeleteConfirm(false);
                onDelete(shop.id, shop.name);
              }}
            >
              نعم، احذف المشغل
            </Button>
            <Button
              variant="secondary"
              size="md"
              fullWidth
              onClick={() => setShowDeleteConfirm(false)}
            >
              تراجع
            </Button>
          </div>
        }
      >
        <div className="p-3.5 bg-rose-500/12 border border-rose-500/35 text-rose-200 rounded-xl text-xs font-bold leading-relaxed">
          سيتم حذف سجل المشغل وحسابات الدخول الخاصة به نهائياً من قاعدة البيانات المحلية.
        </div>
      </ModalShell>
    </>
  );
};
