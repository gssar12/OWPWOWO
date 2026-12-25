import React, { useEffect, useState } from 'react';
import {
  Building2,
  Save,
  Check,
  Download,
  HardDriveDownload,
  AlertCircle
} from 'lucide-react';
import { TailorShop } from '../types';
import { saveShopProfile, syncWorkshopProfileDisplayToServer } from '../utils/authStorage';
import { isShopFeatureEnabled } from '../utils/featureFlags';
import { GhorzahEmblem } from './AppLogo';
import { Button, ModalShell, Select } from './ui/DesignSystem';
import { toast } from './ui/ToastNotification';

interface ShopProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  shop: TailorShop;
  onShopUpdated: (updatedShop: TailorShop) => void;
  onOpenBackup?: () => void;
}

export const ShopProfileModal: React.FC<ShopProfileModalProps> = ({
  isOpen,
  onClose,
  shop,
  onShopUpdated,
  onOpenBackup
}) => {
  const [name, setName] = useState(shop.name);
  const [tagline, setTagline] = useState(shop.tagline || '');
  const [commercialReg, setCommercialReg] = useState(shop.commercialReg || '');
  const [taxNumber, setTaxNumber] = useState(shop.taxNumber || '');
  const [city, setCity] = useState(shop.city);
  const [address, setAddress] = useState(shop.address);
  const [phone, setPhone] = useState(shop.phone);
  const [whatsapp, setWhatsapp] = useState(shop.whatsapp || '');
  const [businessType, setBusinessType] = useState(shop.businessType);
  const [isSavedToast, setIsSavedToast] = useState(false);
  const [nameError, setNameError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setName(shop.name || '');
      setTagline(shop.tagline || '');
      setCommercialReg(shop.commercialReg || '');
      setTaxNumber(shop.taxNumber || '');
      setCity(shop.city || '');
      setAddress(shop.address || '');
      setPhone(shop.phone || '');
      setWhatsapp(shop.whatsapp || '');
      setBusinessType(shop.businessType || 'thobe');
      setIsSavedToast(false);
      setNameError('');
      setIsSaving(false);
    }
  }, [isOpen, shop]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      setNameError('يرجى إدخال اسم المشغل / المحل.');
      return;
    }
    setNameError('');
    setIsSaving(true);

    const updated: TailorShop = {
      ...shop,
      name: trimmedName,
      tagline: tagline.trim(),
      commercialReg: commercialReg.trim(),
      taxNumber: taxNumber.trim(),
      city: city.trim(),
      address: address.trim(),
      phone: phone.trim(),
      whatsapp: whatsapp.trim(),
      workshopType: 'thobe',
      businessType
    };

    try {
      saveShopProfile(updated);
      void syncWorkshopProfileDisplayToServer(updated);
      onShopUpdated(updated);
      setIsSavedToast(true);
      toast.success('تم حفظ وتحديث بيانات المشغل');
      setTimeout(() => {
        setIsSavedToast(false);
        setIsSaving(false);
        onClose();
      }, 700);
    } catch {
      setIsSaving(false);
      toast.error('تعذر حفظ بيانات المشغل، حاول مرة أخرى');
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      mobileFullScreen
      headerTone="navy"
      icon={<Building2 className="w-5 h-5 text-amber-400" />}
      title="ملف وبيانات مشغل الخياطة"
      subtitle="تعديل اسم المشغل، العنوان، الشعار وأرقام التواصل للسندات"
      bodyClassName="p-3.5 sm:p-6 space-y-4 bg-[#ECE2CE] dark:bg-[#131F26]"
      footer={
        <div className="w-full flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="w-full sm:w-auto">
            {onOpenBackup && (
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => {
                  onClose();
                  onOpenBackup();
                }}
                leftIcon={<HardDriveDownload className="w-4 h-4 text-amber-600 dark:text-amber-400" />}
                className="w-full sm:w-auto"
              >
                {isShopFeatureEnabled(shop, 'dataExport')
                  ? 'النسخ الاحتياطي واستعادة البيانات (JSON)'
                  : 'استعادة البيانات من نسخة احتياطية (JSON)'}
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <Button variant="secondary" size="md" disabled={isSaving} onClick={onClose} className="flex-1 sm:flex-none">
              إلغاء
            </Button>
            <Button
              type="submit"
              form="profile-form"
              variant="luxury"
              size="md"
              loading={isSaving}
              disabled={isSaving}
              leftIcon={<Save className="w-4 h-4" />}
              className="flex-1 sm:flex-none"
            >
              حفظ التعديلات
            </Button>
          </div>
        </div>
      }
    >
      {isSavedToast && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-500/40 text-emerald-950 dark:text-emerald-200 text-xs font-bold rounded-xl flex items-center gap-2 animate-in fade-in">
          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>تم حفظ وتحديث بيانات المشغل بنجاح!</span>
        </div>
      )}

      <form onSubmit={handleSubmit} id="profile-form" noValidate className="space-y-4">
        {/* بطاقة استعراض وتحميل شعار «غرزة» المستقل بالوضعين النهاري والليلي */}
        <div className="p-4 rounded-2xl bg-[#F3EBD9] dark:bg-[#1B2B34] border border-[#C9B99B] dark:border-[#304750] shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-black text-[#171C20] dark:text-white">شعار نظام «غرزة» المعتمد</h3>
              <p className="text-[11px] text-[#666B6E] dark:text-[#93A1AA]">معاينة الشعار بالوضعين النهاري والليلي</p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Download className="w-3.5 h-3.5" />}
              className="bg-amber-100 hover:bg-amber-200 text-amber-950 border-amber-300 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:text-amber-300 dark:border-amber-500/40"
              onClick={() => {
                const svgContent = `<svg viewBox="0 0 120 120" width="512" height="512" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="6" y="6" width="108" height="108" rx="28" fill="#F3EBD9" stroke="#D97706" stroke-width="3"/>
  <g transform="translate(12, 12) scale(3)">
    <path d="M 6.22 18.08 A 10 10 0 0 1 6.39 13.24" stroke="#D97706" stroke-width="2.7" stroke-linecap="round"/>
    <path d="M 7.43 10.85 A 10 10 0 0 1 10.85 7.43" stroke="#D97706" stroke-width="2.7" stroke-linecap="round"/>
    <path d="M 13.24 6.39 A 10 10 0 0 1 18.08 6.22" stroke="#D97706" stroke-width="2.7" stroke-linecap="round"/>
    <path d="M 25.78 13.92 A 10 10 0 0 1 13.92 25.78" stroke="#D97706" stroke-width="2.7" stroke-linecap="round"/>
    <g transform="translate(16 16) rotate(45)">
      <path fill-rule="evenodd" clip-rule="evenodd" d="M 0 -13 C 1.65 -13, 2.5 -11.6, 2.35 -9.0 L 1.45 2.5 L 0.4 12.6 C 0.2 13.2, -0.2 13.2, -0.4 12.6 L -1.45 2.5 L -2.35 -9.0 C -2.5 -11.6, -1.65 -13, 0 -13 Z M 0 -10.4 C 0.72 -10.4, 1.0 -9.6, 1.0 -7.8 C 1.0 -6.0, 0.72 -5.2, 0 -5.2 C -0.72 -5.2, -1.0 -6.0, -1.0 -7.8 C -1.0 -9.6, -0.72 -10.4, 0 -10.4 Z" fill="#0F1E36"/>
    </g>
  </g>
</svg>`;
                const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'ghorzah-logo.svg';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                toast.success('تم تحميل شعار غرزة (SVG)');
              }}
            >
              تحميل الشعار (SVG)
            </Button>
          </div>

          <div className="grid grid-cols-1 xs:grid-cols-2 gap-3">
            <div className="p-3 rounded-2xl bg-[#ECE2CE] light-preview-swatch border border-[#C9B99B] flex flex-col items-center justify-center gap-2 shadow-2xs">
              <GhorzahEmblem className="w-16 h-16 shadow-sm" isDark={false} />
              <div className="flex flex-col items-center">
                <span className="text-base font-black text-[#171C20] select-none tracking-tight">غرزة</span>
                <span className="text-[11px] font-bold text-[#4F565B] mt-0.5">الوضع النهاري (بيجي هادئ)</span>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-[#131F26] border border-[#304750] flex flex-col items-center justify-center gap-2 shadow-2xs">
              <GhorzahEmblem className="w-16 h-16 shadow-md" isDark={true} />
              <div className="flex flex-col items-center">
                <span className="text-base font-black text-white select-none tracking-tight">غرزة</span>
                <span className="text-[11px] font-bold text-[#C0AA96] mt-0.5">الوضع الليلي (Dark)</span>
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-[#F3EBD9] dark:bg-[#1B2B34] border border-[#C9B99B] dark:border-[#304750] shadow-xs space-y-4">
        <div>
          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
            اسم المشغل / المحل <span className="text-rose-600">*</span>
          </label>
          <input
            type="text"
            value={name}
            aria-invalid={Boolean(nameError)}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError('');
            }}
            placeholder="مشغل الياقة الملكية"
            className={`kh-input font-bold ${nameError ? 'border-rose-500 focus-visible:outline-rose-500' : ''}`}
          />
          {nameError && (
            <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{nameError}</span>
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
            الشعار اللفظي أو الوصف (يظهر في السندات)
          </label>
          <input
            type="text"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="للخياطة الرجالية الراقية والتفصيل الخليجي"
            className="kh-input"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
              المدينة
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="صنعاء / الرياض"
              className="kh-input"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
              نوع النشاط
            </label>
            <Select
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value as any)}
              className="kh-input"
            >
              <option value="thobe">أثواب رجالية</option>
              <option value="suit">بدل رسمية</option>
              <option value="all">تفصيل أثواب ومشالح</option>
            </Select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
            العنوان التفصيلي
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="الشارع العام - بجانب..."
            className="kh-input"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
              هاتف المحل
            </label>
            <input
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="011xxxxxxx أو 77xxxxxxx"
              className="kh-input text-left tabular-nums"
              dir="ltr"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
              واتساب المحل للإشعارات
            </label>
            <input
              type="tel"
              inputMode="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="05xxxxxxxx أو 7xxxxxxxx"
              className="kh-input text-left tabular-nums"
              dir="ltr"
            />
          </div>
        </div>
        </div>
      </form>
    </ModalShell>
  );
};
