import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  User, 
  Phone, 
  MapPin, 
  Calendar, 
  Key, 
  ShieldCheck, 
  Check, 
  Copy, 
  CheckCheck, 
  RefreshCw, 
  Eye, 
  EyeOff, 
  Sparkles,
  Scissors,
  Layers,
  Lock
} from 'lucide-react';
import { TailorShop, SubscriptionPlanId, WorkshopType, ShopProductTypes } from '../types';
import { hasAdminPermission } from '../utils/rbacSecurity';
import {
  DEFAULT_SHOP_PRODUCT_TYPES,
  PRODUCT_TYPE_CATALOG,
  countEnabledProductTypes,
  formatEnabledProductTypesSummary,
  getEffectiveProductTypes,
  hasAtLeastOneProductType
} from '../utils/productTypes';
import { Button, ModalShell, OptionTile, StatusBadge } from './ui/DesignSystem';
import { ADMIN_PLAN_CATALOG, getAdminPlanMeta, resolveNormalizedPlanKey } from '../utils/adminStorage';
import { copyTextToClipboard } from '../utils/clipboard';

interface AdminShopModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (shopData: Omit<TailorShop, 'id'>) => void;
  shopToEdit?: TailorShop | null;
}

export type SubscriptionPlanChoice = SubscriptionPlanId;

export interface PlanDefinition {
  id: SubscriptionPlanChoice;
  name: string;
  durationDays: number;
  durationLabel: string;
  description: string;
  billingLabel: string;
}

export const SUBSCRIPTION_PLAN_OPTIONS: PlanDefinition[] = ADMIN_PLAN_CATALOG.map((p) => ({
  id: p.id,
  name: p.name,
  durationDays: p.durationDays,
  durationLabel: p.durationDays === 365 ? 'سنة (365 يوم)' : `${p.durationDays} يوم`,
  description: p.description,
  billingLabel: p.billingLabel
}));

export const AdminShopModal: React.FC<AdminShopModalProps> = ({
  isOpen,
  onClose,
  onSave,
  shopToEdit
}) => {
  const [name, setName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('صنعاء');
  const [workshopType, setWorkshopType] = useState<WorkshopType>('thobe');
  const [username, setUsername] = useState('');
  const [tempPassword, setTempPassword] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanChoice>('monthly');
  const [subscriptionStartDate, setSubscriptionStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [subscriptionEndDate, setSubscriptionEndDate] = useState(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [adminNotes, setAdminNotes] = useState('');
  const [availableProductTypes, setAvailableProductTypes] = useState<ShopProductTypes>(() => ({
    ...DEFAULT_SHOP_PRODUCT_TYPES
  }));
  const [productTypesError, setProductTypesError] = useState('');
  const canEditWorkshops = hasAdminPermission('EDIT_WORKSHOPS');
  const canManageProductTypes = hasAdminPermission('MANAGE_PRODUCT_TYPES');

  const [showPassword, setShowPassword] = useState(false);
  const [isSuccessView, setIsSuccessView] = useState(false);
  const [createdShopInfo, setCreatedShopInfo] = useState<{
    name: string;
    ownerName: string;
    username: string;
    tempPassword: string;
    phone: string;
    city: string;
    workshopType: string;
    workshopTypeDesc: string;
    productTypesSummary: string;
    period: string;
    startDate: string;
    endDate: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const csprngIndex = (max: number): number => {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] % max;
  };

  const generateRandomDigits = (digits: number = 4): string => {
    let out = '';
    for (let i = 0; i < digits; i++) {
      out += String(csprngIndex(10));
    }
    return out;
  };

  const generateRandomPassword = () => {
    const letters = 'abcdefghkmnpqrstuvwxyz';
    const digits = '23456789';
    let code = letters.charAt(csprngIndex(letters.length)) + letters.charAt(csprngIndex(letters.length));
    for (let i = 0; i < 4; i++) {
      code += digits.charAt(csprngIndex(digits.length));
    }
    return code;
  };

  const calculateEndDate = (startDateStr: string, planChoice: SubscriptionPlanChoice): string => {
    const plan = SUBSCRIPTION_PLAN_OPTIONS.find(p => p.id === planChoice) || SUBSCRIPTION_PLAN_OPTIONS[0];
    const [year, month, day] = startDateStr.split('-').map(Number);
    const start = new Date(year, month - 1, day);
    start.setDate(start.getDate() + plan.durationDays);
    
    const y = start.getFullYear();
    const m = String(start.getMonth() + 1).padStart(2, '0');
    const d = String(start.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const handlePlanChange = (planChoice: SubscriptionPlanChoice) => {
    setSelectedPlan(planChoice);
    setSubscriptionEndDate(calculateEndDate(subscriptionStartDate, planChoice));
  };

  const handleStartDateChange = (dateStr: string) => {
    setSubscriptionStartDate(dateStr);
    setSubscriptionEndDate(calculateEndDate(dateStr, selectedPlan));
  };

  useEffect(() => {
    if (shopToEdit) {
      setName(shopToEdit.name || '');
      setOwnerName(shopToEdit.ownerName || '');
      setPhone(shopToEdit.phone || '');
      setCity(shopToEdit.city || 'صنعاء');
      setWorkshopType('thobe');
      setUsername(shopToEdit.username || (shopToEdit.phone ? `tailor_${shopToEdit.phone.slice(-4)}` : 'tailor_user'));
      setTempPassword('');
      setAdminNotes(shopToEdit.adminNotes || '');
      
      const planChoice: SubscriptionPlanChoice = resolveNormalizedPlanKey(shopToEdit);
      setSelectedPlan(planChoice);
      const start = shopToEdit.subscriptionStartDate || new Date().toISOString().slice(0, 10);
      setSubscriptionStartDate(start);
      setSubscriptionEndDate(shopToEdit.subscriptionEndDate || calculateEndDate(start, planChoice));
      setAvailableProductTypes(getEffectiveProductTypes(shopToEdit));
      setProductTypesError('');
      setShowPassword(false);
      setIsSuccessView(false);
    } else {
      setName('');
      setOwnerName('');
      setPhone('');
      setCity('صنعاء');
      setWorkshopType('thobe');
      const generatedPass = generateRandomPassword();
      setTempPassword(generatedPass);
      setShowPassword(true);
      setUsername(`tailor_${generateRandomDigits(4)}`);
      setSelectedPlan('monthly');
      setAdminNotes('');
      const start = new Date().toISOString().slice(0, 10);
      setSubscriptionStartDate(start);
      setSubscriptionEndDate(calculateEndDate(start, 'monthly'));
      setAvailableProductTypes({ ...DEFAULT_SHOP_PRODUCT_TYPES });
      setProductTypesError('');
      setIsSuccessView(false);
      setCreatedShopInfo(null);
      setCopied(false);
    }
  }, [shopToEdit, isOpen]);

  const handleToggleProductType = (key: keyof ShopProductTypes) => {
    if (!canManageProductTypes || !canEditWorkshops) return;
    setAvailableProductTypes((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!hasAtLeastOneProductType(next)) {
        setProductTypesError('يجب تفعيل نوع تفصيل واحد على الأقل للمشغل.');
        return prev;
      }
      setProductTypesError('');
      return next;
    });
  };

  const handleApplyProductPreset = (preset: ShopProductTypes) => {
    if (!canManageProductTypes || !canEditWorkshops) return;
    setAvailableProductTypes({ ...preset });
    setProductTypesError('');
  };

  const handlePhoneChange = (val: string) => {
    setPhone(val);
    if (!shopToEdit && (!username || username.startsWith('tailor_'))) {
      const clean = val.replace(/\D/g, '');
      if (clean.length >= 4) {
        setUsername(`tailor_${clean.slice(-4)}`);
      }
    }
  };

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAdminPermission('EDIT_WORKSHOPS')) {
      return;
    }
    if (!name.trim()) return;
    if (canManageProductTypes && !hasAtLeastOneProductType(availableProductTypes)) {
      setProductTypesError('يجب تفعيل نوع تفصيل واحد على الأقل للمشغل.');
      return;
    }

    const finalUsername = username.trim() || `tailor_${generateRandomDigits(4)}`;
    const finalPassword = shopToEdit ? tempPassword.trim() : (tempPassword.trim() || generateRandomPassword());
    const planMeta = getAdminPlanMeta(selectedPlan);
    const planId: SubscriptionPlanId = selectedPlan;
    const resolvedEndDate = subscriptionEndDate || calculateEndDate(subscriptionStartDate, selectedPlan);
    const chosenType: WorkshopType = 'thobe';

    const shopPayload: Omit<TailorShop, 'id'> = {
      ...(shopToEdit ? {
        tagline: shopToEdit.tagline,
        commercialReg: shopToEdit.commercialReg,
        taxNumber: shopToEdit.taxNumber,
        address: shopToEdit.address || '',
        featuresEnabled: shopToEdit.featuresEnabled,
        suspensionReason: shopToEdit.suspensionReason
      } : {
        address: ''
      }),
      name: name.trim(),
      ownerName: ownerName.trim() || 'صاحب المحل',
      phone: phone.trim(),
      whatsapp: phone.trim(),
      city: city.trim(),
      workshopType: chosenType,
      businessType: chosenType,
      planId,
      planName: planMeta.name,
      planDurationDays: planMeta.durationDays,
      subscriptionStartDate,
      subscriptionEndDate: resolvedEndDate,
      isTrial: selectedPlan === 'trial',
      autoRenew: shopToEdit ? shopToEdit.autoRenew !== false : true,
      username: finalUsername,
      ...(finalPassword ? { tempPassword: finalPassword } : {}),
      subscriptionPeriod: planMeta.period,
      maxStaffAllowed: shopToEdit?.maxStaffAllowed ?? planMeta.maxStaffDefault,
      maxOrdersMonthly: shopToEdit?.maxOrdersMonthly ?? planMeta.maxOrdersDefault,
      adminNotes: adminNotes.trim(),
      isActive: shopToEdit ? shopToEdit.isActive !== false : true,
      ...(canManageProductTypes ? { availableProductTypes: { ...availableProductTypes } } : {})
    };

    onSave(shopPayload);

    if (shopToEdit) {
      onClose();
      return;
    }

    const effectiveTypesForSummary = canManageProductTypes ? availableProductTypes : DEFAULT_SHOP_PRODUCT_TYPES;
    const planConfigSummary = SUBSCRIPTION_PLAN_OPTIONS.find(p => p.id === selectedPlan) || SUBSCRIPTION_PLAN_OPTIONS[0];
    setCreatedShopInfo({
      name: name.trim(),
      ownerName: ownerName.trim() || 'صاحب المحل',
      username: finalUsername,
      tempPassword: finalPassword,
      phone: phone.trim(),
      city: city.trim(),
      workshopType: 'مشغل أثواب',
      workshopTypeDesc: 'إدارة تفصيل وخياطة الأثواب الرجالية',
      productTypesSummary: formatEnabledProductTypesSummary(effectiveTypesForSummary),
      period: `${planConfigSummary.name} (${planConfigSummary.durationLabel})`,
      startDate: subscriptionStartDate,
      endDate: resolvedEndDate
    });
    setIsSuccessView(true);
  };

  const handleCopyCredentials = async () => {
    if (!createdShopInfo) return;
    const textToCopy = `بيانات دخول مشغل الخياطة:\n\nالمشغل: ${createdShopInfo.name}\nنوع المشغل: ${createdShopInfo.workshopType} (${createdShopInfo.workshopTypeDesc})\nأنواع التفصيل المتاحة: ${createdShopInfo.productTypesSummary}\nالمسؤول: ${createdShopInfo.ownerName}\nالهاتف: ${createdShopInfo.phone}\nاسم المستخدم: ${createdShopInfo.username}\nكلمة المرور: ${createdShopInfo.tempPassword}\nالباقة: ${createdShopInfo.period}\nالصلاحية: من ${createdShopInfo.startDate} حتى ${createdShopInfo.endDate}\n\nرابط المنصة: ${window.location.origin}`;

    const ok = await copyTextToClipboard(textToCopy);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  const handleResetForAnotherShop = () => {
    setName('');
    setOwnerName('');
    setPhone('');
    setCity('صنعاء');
    setWorkshopType('thobe');
    setTempPassword(generateRandomPassword());
    setUsername(`tailor_${generateRandomDigits(4)}`);
    setSelectedPlan('monthly');
    setAvailableProductTypes({ ...DEFAULT_SHOP_PRODUCT_TYPES });
    setProductTypesError('');
    const start = new Date().toISOString().slice(0, 10);
    setSubscriptionStartDate(start);
    setSubscriptionEndDate(calculateEndDate(start, 'monthly'));
    setIsSuccessView(false);
    setCreatedShopInfo(null);
    setCopied(false);
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      mobileFullScreen
      headerTone="navy"
      panelClassName="dark"
      icon={<Building2 className="w-5 h-5" />}
      title={
        isSuccessView
          ? 'تم تسجيل بيانات المشغل بنجاح'
          : shopToEdit
          ? `تعديل مشغل: ${shopToEdit.name}`
          : 'إضافة مشغل خياطة جديد'
      }
      subtitle={
        isSuccessView
          ? 'يمكنك الآن نسخ بيانات الدخول وإرسالها للمشترك فوراً'
          : 'تسجيل المشغل في المنصة وتحديد باقة الاشتراك وبيانات الدخول'
      }
      bodyClassName="p-3.5 sm:p-6 pb-6 space-y-5"
      footer={
        !isSuccessView ? (
          <div className="w-full flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-2 sm:gap-3 px-1">
            <Button variant="secondary" size="md" onClick={onClose} className="w-full sm:w-auto shrink-0">
              إلغاء
            </Button>
            <Button
              type="submit"
              form="admin-shop-form"
              variant={canEditWorkshops ? 'luxury' : 'secondary'}
              size="md"
              disabled={!canEditWorkshops}
              leftIcon={<Check className="w-4 h-4" />}
              className="w-full sm:w-auto shrink-0"
            >
              {canEditWorkshops
                ? shopToEdit
                  ? 'حفظ التعديلات'
                  : 'اعتماد وحفظ المشغل'
                : 'محجوب أمنياً (اطلاع فقط)'}
            </Button>
          </div>
        ) : undefined
      }
    >
      {isSuccessView && createdShopInfo ? (
        <div className="py-2 sm:py-4 space-y-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 flex items-center justify-center mx-auto">
            <Check className="w-7 h-7 stroke-[2.5]" />
          </div>

          <div>
            <h3 className="text-xl font-black text-white">
              تم اعتماد وحفظ بيانات المشغل بنجاح
            </h3>
            <p className="text-xs text-[#93A1AA] mt-1">
              المشغل <strong className="text-amber-400 font-bold">{createdShopInfo.name}</strong> جاهز الآن للعمل.
            </p>
          </div>

          <div className="p-5 bg-[#1E2B33] border border-amber-500/35 rounded-2xl text-right space-y-3.5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#334448] pb-2.5">
              <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-amber-500" />
                <span>بيانات الاشتراك وحساب الدخول</span>
              </div>
              <StatusBadge tone="amber" size="xs">
                {createdShopInfo.period}
              </StatusBadge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[#93A1AA] block text-[11px]">اسم المشغل:</span>
                <span className="font-bold text-white text-sm">{createdShopInfo.name}</span>
              </div>
              <div>
                <span className="text-[#93A1AA] block text-[11px]">نوع المشغل:</span>
                <span className="font-bold text-amber-400 text-sm flex items-center gap-1.5">
                  <Scissors className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{createdShopInfo.workshopType}</span>
                </span>
              </div>
              <div>
                <span className="text-[#93A1AA] block text-[11px]">المدير المسؤول:</span>
                <span className="font-semibold text-[#C5CDD2]">{createdShopInfo.ownerName}</span>
              </div>
              <div>
                <span className="text-[#93A1AA] block text-[11px]">رقم الهاتف:</span>
                <span dir="ltr" className="font-mono font-bold text-[#C5CDD2] tabular-nums">{createdShopInfo.phone}</span>
              </div>
              <div>
                <span className="text-[#93A1AA] block text-[11px]">المدينة:</span>
                <span className="font-semibold text-[#C5CDD2]">{createdShopInfo.city}</span>
              </div>
              <div>
                <span className="text-[#93A1AA] block text-[11px]">أنواع التفصيل المتاحة:</span>
                <span className="text-[11px] text-emerald-300 font-bold">{createdShopInfo.productTypesSummary}</span>
              </div>
            </div>

            <div className="bg-[#141E26] p-3.5 rounded-xl border border-[#334448] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#93A1AA] font-medium">اسم المستخدم:</span>
                <span dir="ltr" className="font-mono font-bold text-amber-300 bg-[#22353E] px-2.5 py-1 rounded-lg text-xs border border-[#3E5358] break-all">
                  {createdShopInfo.username}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#93A1AA] font-medium">كلمة المرور المؤقتة:</span>
                <span dir="ltr" className="font-mono font-bold text-emerald-400 bg-[#22353E] px-2.5 py-1 rounded-lg text-xs border border-[#3E5358] break-all">
                  {createdShopInfo.tempPassword}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#334448] text-[11px] text-[#93A1AA]">
                <span>فترة الاشتراك:</span>
                <span className="font-mono text-[#C5CDD2] tabular-nums">{createdShopInfo.startDate} إلى {createdShopInfo.endDate}</span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <Button
              variant={copied ? 'success' : 'luxury'}
              size="lg"
              fullWidth
              onClick={handleCopyCredentials}
              leftIcon={copied ? <CheckCheck className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            >
              {copied ? 'تم نسخ البيانات بنجاح!' : 'نسخ بيانات الدخول للمشترك'}
            </Button>

            <div className="grid grid-cols-1 xs:grid-cols-2 gap-2 pt-1">
              <Button variant="secondary" size="md" fullWidth onClick={handleResetForAnotherShop}>
                + إضافة مشغل آخر
              </Button>
              <Button variant="primary" size="md" fullWidth onClick={onClose}>
                إغلاق والعودة
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} id="admin-shop-form" className="space-y-4">
          {!canEditWorkshops && (
            <div className="p-3 bg-amber-500/10 border border-amber-500/35 text-amber-200 rounded-2xl text-xs flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <span>حسابك الإداري يملك صلاحيات الاطلاع فقط ولا يملك تصريح إنشاء أو تعديل بيانات المشاغل.</span>
            </div>
          )}

          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#C5CDD2] mb-1">
                  اسم المشغل / المحل <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: مشغل الياقة الملكية"
                    className="kh-input pr-9 text-right"
                  />
                  <Building2 className="w-4 h-4 text-[#93A1AA] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#C5CDD2] mb-1">
                  اسم المالك / المسؤول <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="مثال: المعلم أحمد اليماني"
                    className="kh-input pr-9 text-right"
                  />
                  <User className="w-4 h-4 text-[#93A1AA] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* تخصص المشغل المعتمد */}
            <div className="bg-[#1E2B33] p-3.5 rounded-2xl border border-[#334448] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center shrink-0">
                  <Scissors className="w-4 h-4 text-amber-400" />
                </div>
                <div>
                  <div className="font-black text-xs text-white">مشغل أثواب رجالية</div>
                  <div className="text-[11px] text-[#93A1AA]">إدارة تفصيل وخياطة الأثواب الرجالية والمشالح</div>
                </div>
              </div>
              <StatusBadge tone="amber" size="xs">
                التخصص المعتمد
              </StatusBadge>
            </div>

            {/* أنواع التفصيل المتاحة للمشغل (تحكم الأدمن الأعلى فقط) */}
            <div className="bg-[#1E2B33] p-3.5 sm:p-4 rounded-2xl border border-[#334448] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center shrink-0">
                    <Layers className="w-4 h-4 text-amber-400" />
                  </div>
                  <div>
                    <div className="text-xs font-black text-white flex items-center gap-1.5">
                      <span>أنواع التفصيل</span>
                      <span className="text-[10px] font-bold text-amber-300 bg-amber-500/15 border border-amber-500/35 px-2 py-0.5 rounded-lg tabular-nums">
                        {countEnabledProductTypes(availableProductTypes)} / {PRODUCT_TYPE_CATALOG.length} مفعّل
                      </span>
                    </div>
                    <p className="text-[11px] text-[#93A1AA]">
                      تخصيص المنتجات المتاحة للطلبات الجديدة وشاشة التصميم لهذا المشغل بشكل مستقل عن الصلاحيات والاشتراكات
                    </p>
                  </div>
                </div>
                <StatusBadge tone={canManageProductTypes ? 'emerald' : 'neutral'} size="xs">
                  {canManageProductTypes ? 'مصرح بالتعديل' : 'للاطلاع فقط'}
                </StatusBadge>
              </div>

              {!canManageProductTypes && (
                <div className="p-2.5 bg-[#141E26] border border-[#334448] rounded-xl text-[11px] text-[#93A1AA] flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>تعديل أنواع التفصيل المتاحة يتطلب صلاحية (تخصيص أنواع التفصيل - MANAGE_PRODUCT_TYPES).</span>
                </div>
              )}

              {canManageProductTypes && canEditWorkshops && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleApplyProductPreset({ thobe: true, yalak: true, shirt: true, pants: true, suit: true })}
                    className="px-2.5 py-1.5 min-h-[34px] sm:py-1 sm:min-h-0 rounded-lg text-[11px] font-bold bg-[#1D2B33] hover:bg-[#243742] text-[#C5CDD2] border border-[#334448] cursor-pointer"
                  >
                    مشغل متكامل (الكل)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyProductPreset({ thobe: true, yalak: false, shirt: false, pants: false, suit: false })}
                    className="px-2.5 py-1.5 min-h-[34px] sm:py-1 sm:min-h-0 rounded-lg text-[11px] font-bold bg-[#1D2B33] hover:bg-[#243742] text-amber-300 border border-[#334448] cursor-pointer"
                  >
                    أثواب فقط
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyProductPreset({ thobe: false, yalak: false, shirt: true, pants: true, suit: false })}
                    className="px-2.5 py-1.5 min-h-[34px] sm:py-1 sm:min-h-0 rounded-lg text-[11px] font-bold bg-[#1D2B33] hover:bg-[#243742] text-emerald-300 border border-[#334448] cursor-pointer"
                  >
                    قمصان وبناطيل
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyProductPreset({ thobe: false, yalak: false, shirt: false, pants: false, suit: true })}
                    className="px-2.5 py-1.5 min-h-[34px] sm:py-1 sm:min-h-0 rounded-lg text-[11px] font-bold bg-[#1D2B33] hover:bg-[#243742] text-sky-300 border border-[#334448] cursor-pointer"
                  >
                    بدلات فقط
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PRODUCT_TYPE_CATALOG.map((item) => {
                  const enabled = Boolean(availableProductTypes[item.key]);
                  const isDisabled = !canManageProductTypes || !canEditWorkshops;
                  return (
                    <div
                      key={item.key}
                      className={`p-3 rounded-xl border transition-colors flex items-start justify-between gap-2.5 ${
                        enabled
                          ? 'bg-[#13222B] border-amber-500/45'
                          : 'bg-[#141E26] border-[#2A3940] opacity-80'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-xs font-black text-white">{item.label}</div>
                        <p className="text-[11px] text-[#93A1AA] leading-relaxed">{item.description}</p>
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
                        onClick={() => handleToggleProductType(item.key)}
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
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#C5CDD2] mb-1">
                  رقم الهاتف / الواتساب <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    placeholder="770000000 أو 0500000000"
                    dir="ltr"
                    className="kh-input pr-9 pl-3 text-right placeholder:text-right font-mono tabular-nums"
                  />
                  <Phone className="w-4 h-4 text-[#93A1AA] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#C5CDD2] mb-1">
                  المدينة <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="صنعاء، الرياض، عدن..."
                    className="kh-input pr-9 text-right"
                  />
                  <MapPin className="w-4 h-4 text-[#93A1AA] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[#1E2B33] p-3.5 sm:p-4 rounded-2xl border border-[#334448] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                <Key className="w-4 h-4 text-amber-500" />
                <span>بيانات حساب دخول المشغل</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<RefreshCw className="w-3 h-3" />}
                onClick={() => {
                  setTempPassword(generateRandomPassword());
                  if (phone) {
                    const clean = phone.replace(/\D/g, '');
                    setUsername(`tailor_${clean.slice(-4) || generateRandomDigits(4)}`);
                  }
                }}
                className="text-amber-400 hover:text-amber-300 min-h-[32px]"
              >
                توليد جديد
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#C5CDD2] mb-1">
                  اسم المستخدم <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="username"
                  dir="ltr"
                  className="kh-input font-mono text-left"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#C5CDD2] mb-1">
                  {shopToEdit ? 'كلمة مرور جديدة (اختياري)' : <>كلمة المرور <span className="text-rose-500">*</span></>}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required={!shopToEdit}
                    minLength={4}
                    value={tempPassword}
                    onChange={(e) => setTempPassword(e.target.value)}
                    placeholder={shopToEdit ? 'اتركه فارغاً للإبقاء على الحالية' : '4 خانات فأكثر'}
                    dir="ltr"
                    className="kh-input pl-10 font-mono text-left"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute left-1.5 sm:left-2.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 p-1.5 sm:p-1 flex items-center justify-center text-[#93A1AA] hover:text-white cursor-pointer"
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-bold text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>مدة وباقة الاشتراك <span className="text-rose-500">*</span></span>
              </label>
              <StatusBadge tone="amber" size="xs">
                يتم احتساب تاريخ الانتهاء تلقائياً
              </StatusBadge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SUBSCRIPTION_PLAN_OPTIONS.map((plan) => {
                const isSelected = selectedPlan === plan.id;
                return (
                  <OptionTile
                    key={plan.id}
                    selected={isSelected}
                    tone="amber"
                    onClick={() => handlePlanChange(plan.id)}
                    className="p-3 rounded-2xl flex flex-col justify-between min-h-[76px]"
                  >
                    <div className="flex items-center justify-between gap-2 w-full mb-1">
                      <span className="font-bold text-xs text-white truncate">{plan.name}</span>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-lg tabular-nums shrink-0 ${
                          isSelected ? 'bg-amber-500 text-stone-950' : 'bg-[#22353E] text-[#93A1AA] border border-[#3E5358]'
                        }`}
                      >
                        {plan.billingLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#93A1AA] mt-0.5 line-clamp-2 leading-relaxed">
                      {plan.description}
                    </p>
                  </OptionTile>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#1E2B33] p-4 rounded-2xl border border-[#334448]">
            <div>
              <label className="block text-xs font-bold text-[#C5CDD2] mb-1">
                تاريخ بدء الاشتراك <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="date"
                  required
                  value={subscriptionStartDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="kh-input pr-9 text-right tabular-nums"
                />
                <Calendar className="w-4 h-4 text-[#93A1AA] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#C5CDD2] mb-1 flex items-center justify-between">
                <span>تاريخ انتهاء الاشتراك</span>
                <span className="text-[10px] font-bold text-emerald-300 bg-emerald-500/15 px-1.5 py-0.5 rounded border border-emerald-500/35">
                  محسوب تلقائياً
                </span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  readOnly
                  tabIndex={-1}
                  value={subscriptionEndDate}
                  className="kh-input pr-9 font-mono font-bold text-amber-300 text-right cursor-not-allowed select-all tabular-nums"
                />
                <Calendar className="w-4 h-4 text-amber-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#C5CDD2] mb-1">
              ملاحظات إدارية خاصة
            </label>
            <textarea
              rows={2}
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              placeholder="ملاحظات حول طريقة السداد، الشروط، تفاصيل الاتفاق..."
              className="kh-input min-h-[76px]"
            />
          </div>
        </form>
      )}
    </ModalShell>
  );
};
