import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Ruler,
  Save,
  Zap,
  Sliders,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  User,
  Users,
  Shirt,
  Sparkles,
} from 'lucide-react';
import {
  Client,
  ClientMeasurements,
  GarmentCategory,
  MeasurementUnit,
  OrderProductType,
  PantsMeasurements,
  ShirtMeasurements,
  TailorShop,
  YalakMeasurements,
} from '../types';
import { GARMENT_OPTIONS } from '../data/mockData';
import { YALAK_MEASUREMENT_FIELDS } from '../data/yalakModels';
import { SHIRT_MEASUREMENT_FIELDS } from '../data/shirtOptions';
import { PANTS_MEASUREMENT_FIELDS } from '../data/pantsOptions';
import { cmToInch, inchToCm } from '../utils/unitConverter';
import { normalizePhoneDigits } from '../utils/phoneUtils';
import { formatCount } from '../utils/currency';
import { getEnabledProductTypes, isProductTypeEnabled } from '../utils/productTypes';
import { reportSmartUiError, clearSmartUiError, reportSmartUiScreen } from '../utils/smartUiContext';
import { ConfirmDialogModal } from './ui/ConfirmDialogModal';
import { Button, ModalShell, SectionHeading, SegmentedTabs, Select } from './ui/DesignSystem';
import { StitchedSectionDivider, ThobeMeasurementGuideSVG } from './ui/GhurzahAestheticArt';

interface ClientModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (clientData: Partial<Client>) => void;
  clientToEdit?: Client | null;
  initialCategory?: GarmentCategory;
  shop?: TailorShop | null;
  allClients?: Client[];
}

const COLLAR_PRESETS = ['قلاب سعودي', 'ياقة واقفة (صيني)', 'كويتي', 'قطري', 'ملكي مزدوج'];
const CUFF_PRESETS = ['كبك مربع', 'كبك دائري', 'سادة بدون كبك', 'كبك فرنسي', 'زر مخفي'];
const POCKET_PRESETS = ['جيب مدبب', 'جيب مربع', 'جيب مخفي', 'بدون جيب'];

export const ClientModal: React.FC<ClientModalProps> = ({
  isOpen,
  onClose,
  onSave,
  clientToEdit,
  initialCategory = 'thobe',
  shop,
  allClients = [],
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [parentClientId, setParentClientId] = useState('');
  const [parentRelation, setParentRelation] = useState('ابن');
  const [category, setCategory] = useState<GarmentCategory>(initialCategory);
  const [unit, setUnit] = useState<MeasurementUnit>('inch');
  const [measurements, setMeasurements] = useState<Partial<ClientMeasurements>>({});
  const [yalakMeasurements, setYalakMeasurements] = useState<YalakMeasurements>({ unit: 'inch' });
  const [showYalakSection, setShowYalakSection] = useState(false);
  const [shirtMeasurements, setShirtMeasurements] = useState<ShirtMeasurements>({ unit: 'cm' });
  const [showShirtSection, setShowShirtSection] = useState(false);
  const [pantsMeasurements, setPantsMeasurements] = useState<PantsMeasurements>({ unit: 'cm' });
  const [showPantsSection, setShowPantsSection] = useState(false);
  const [formError, setFormError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);

  const [isSimplifiedMode, setIsSimplifiedMode] = useState(true);
  const [showAllMeasurements, setShowAllMeasurements] = useState(false);
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);
  const [showStylePrefs, setShowStylePrefs] = useState(false);

  useEffect(() => {
    setFormError('');
    setIsSubmitting(false);
    setShowExitConfirm(false);
    if (clientToEdit) {
      setName(clientToEdit.name);
      setPhone(clientToEdit.phone);
      setCity(clientToEdit.city || '');
      setAddress(clientToEdit.address || '');
      setNotes(clientToEdit.notes || '');
      setParentClientId(clientToEdit.parentClientId || '');
      setParentRelation(clientToEdit.parentRelation || 'ابن');
      setCategory(clientToEdit.category || 'thobe');
      setUnit(clientToEdit.measurements?.unit || 'inch');
      setMeasurements(clientToEdit.measurements || {});
      setShowOptionalDetails(
        Boolean(clientToEdit.city || clientToEdit.address || clientToEdit.notes || clientToEdit.parentClientId)
      );
      setShowStylePrefs(
        Boolean(
          clientToEdit.measurements?.collarType ||
            clientToEdit.measurements?.cuffType ||
            clientToEdit.measurements?.pocketType
        )
      );
      if (clientToEdit.yalakMeasurements) {
        setYalakMeasurements(clientToEdit.yalakMeasurements);
        setShowYalakSection(true);
      } else {
        setYalakMeasurements({ unit: clientToEdit.measurements?.unit || 'inch' });
        setShowYalakSection(clientToEdit.category === 'yalak');
      }
      if (clientToEdit.shirtMeasurements) {
        setShirtMeasurements(clientToEdit.shirtMeasurements);
        setShowShirtSection(true);
      } else {
        setShirtMeasurements({ unit: 'cm' });
        setShowShirtSection(clientToEdit.category === 'shirt');
      }
      if (clientToEdit.pantsMeasurements) {
        setPantsMeasurements(clientToEdit.pantsMeasurements);
        setShowPantsSection(true);
      } else {
        setPantsMeasurements({ unit: 'cm' });
        setShowPantsSection(clientToEdit.category === 'pants');
      }
    } else {
      setName('');
      setPhone('');
      setCity('');
      setAddress('');
      setNotes('');
      setParentClientId('');
      setParentRelation('ابن');
      const enabledTypes = getEnabledProductTypes(shop);
      const isInitialEnabled =
        initialCategory &&
        (['thobe', 'yalak', 'shirt', 'pants', 'suit'] as const).includes(initialCategory as OrderProductType)
          ? isProductTypeEnabled(shop, initialCategory as OrderProductType)
          : false;
      const defaultCat: GarmentCategory = isInitialEnabled
        ? initialCategory
        : (enabledTypes[0] || initialCategory || 'thobe');
      setCategory(defaultCat);
      setUnit('inch');
      setMeasurements({
        unit: 'inch',
        category: defaultCat,
        collarType: 'قلاب سعودي',
        cuffType: 'كبك مربع',
        pocketType: 'جيب مدبب',
      });
      setYalakMeasurements({ unit: 'inch' });
      setShowYalakSection(defaultCat === 'yalak');
      setShirtMeasurements({ unit: 'cm' });
      setShowShirtSection(defaultCat === 'shirt');
      setPantsMeasurements({ unit: 'cm' });
      setShowPantsSection(defaultCat === 'pants');
      setShowOptionalDetails(false);
      setShowStylePrefs(false);
    }
  }, [clientToEdit, isOpen, initialCategory, shop]);

  const availableGarmentOptions = useMemo(() => {
    const legacyCategory = clientToEdit?.category;
    return GARMENT_OPTIONS.filter((opt) => {
      if (legacyCategory && opt.id === legacyCategory) return true;
      if (opt.id === 'thobe' || opt.id === 'yalak' || opt.id === 'shirt' || opt.id === 'pants' || opt.id === 'suit') {
        return isProductTypeEnabled(shop, opt.id as OrderProductType);
      }
      if (opt.id === 'shirt_pants') {
        return isProductTypeEnabled(shop, 'shirt') && isProductTypeEnabled(shop, 'pants');
      }
      return true;
    });
  }, [shop, clientToEdit?.category]);

  const guardianCandidates = useMemo(() => {
    return allClients
      .filter((c) => c.id !== clientToEdit?.id && !c.parentClientId)
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  }, [allClients, clientToEdit?.id]);

  const selectedGuardian = useMemo(
    () => guardianCandidates.find((c) => c.id === parentClientId) || null,
    [guardianCandidates, parentClientId]
  );

  const handleUnitToggle = (newUnit: MeasurementUnit) => {
    if (newUnit === unit) return;
    const convert = newUnit === 'cm' ? inchToCm : cmToInch;

    const updated: Record<string, unknown> = { ...measurements, unit: newUnit };
    const numKeys = [
      'totalLength', 'shoulder', 'sleeveLength', 'chest', 'waist', 'hips', 'neck',
      'wrist', 'thobeFrontLength', 'thobeBackLength', 'thobeBottomWidth', 'bustHeight',
      'armHole', 'skirtLength', 'flareWidth', 'neckDepth', 'backWidth', 'jacketLength',
      'pantsLength', 'pantsWaist', 'thighCircumference', 'crotchDepth', 'pantsHemWidth',
    ];
    numKeys.forEach((k) => {
      const val = (measurements as Record<string, unknown>)[k];
      if (typeof val === 'number' && !isNaN(val)) {
        updated[k] = convert(val);
      }
    });
    setUnit(newUnit);
    setMeasurements(updated as Partial<ClientMeasurements>);
  };

  const handleYalakUnitToggle = (newUnit: MeasurementUnit) => {
    const currentUnit = yalakMeasurements.unit || 'inch';
    if (newUnit === currentUnit) return;
    const convert = newUnit === 'cm' ? inchToCm : cmToInch;
    const updated: YalakMeasurements = { ...yalakMeasurements, unit: newUnit };
    YALAK_MEASUREMENT_FIELDS.forEach((f) => {
      const val = yalakMeasurements[f.key];
      if (typeof val === 'number' && !isNaN(val)) {
        updated[f.key] = convert(val);
      }
    });
    setYalakMeasurements(updated);
  };

  const handleNumberChange = (field: keyof ClientMeasurements, valStr: string) => {
    const parsed = valStr === '' ? undefined : parseFloat(valStr);
    const val = parsed !== undefined && !isNaN(parsed) ? Math.max(0, parsed) : undefined;
    setMeasurements((prev) => ({
      ...prev,
      [field]: val,
      ...(field === 'totalLength' ? { thobeFrontLength: val } : {}),
    }));
  };

  const handleYalakNumberChange = (
    field: keyof Pick<
      YalakMeasurements,
      'length' | 'chest' | 'waist' | 'shoulder' | 'neckOpening' | 'armhole' | 'backWidth' | 'frontClosureLength'
    >,
    valStr: string
  ) => {
    const parsed = valStr === '' ? undefined : parseFloat(valStr);
    const val = parsed !== undefined && !isNaN(parsed) ? Math.max(0, parsed) : undefined;
    setYalakMeasurements((prev) => ({
      ...prev,
      [field]: val,
    }));
  };

  const handleShirtUnitToggle = (newUnit: MeasurementUnit) => {
    const currentUnit = shirtMeasurements.unit || 'cm';
    if (newUnit === currentUnit) return;
    const convert = newUnit === 'cm' ? inchToCm : cmToInch;
    const updated: ShirtMeasurements = { ...shirtMeasurements, unit: newUnit };
    SHIRT_MEASUREMENT_FIELDS.forEach((f) => {
      const val = shirtMeasurements[f.key];
      if (typeof val === 'number' && !isNaN(val)) {
        updated[f.key] = convert(val);
      }
    });
    setShirtMeasurements(updated);
  };

  const handleShirtNumberChange = (
    field: keyof Pick<ShirtMeasurements, 'neck' | 'shoulder' | 'chest' | 'waist' | 'sleeveLength' | 'length'>,
    valStr: string
  ) => {
    const parsed = valStr === '' ? undefined : parseFloat(valStr);
    const val = parsed !== undefined && !isNaN(parsed) ? Math.max(0, parsed) : undefined;
    setShirtMeasurements((prev) => ({
      ...prev,
      [field]: val,
    }));
  };

  const handlePantsUnitToggle = (newUnit: MeasurementUnit) => {
    const currentUnit = pantsMeasurements.unit || 'cm';
    if (newUnit === currentUnit) return;
    const convert = newUnit === 'cm' ? inchToCm : cmToInch;
    const updated: PantsMeasurements = { ...pantsMeasurements, unit: newUnit };
    PANTS_MEASUREMENT_FIELDS.forEach((f) => {
      const val = pantsMeasurements[f.key];
      if (typeof val === 'number' && !isNaN(val)) {
        updated[f.key] = convert(val);
      }
    });
    setPantsMeasurements(updated);
  };

  const handlePantsNumberChange = (
    field: keyof Pick<PantsMeasurements, 'waist' | 'hips' | 'thigh' | 'knee' | 'length' | 'hemWidth'>,
    valStr: string
  ) => {
    const parsed = valStr === '' ? undefined : parseFloat(valStr);
    const val = parsed !== undefined && !isNaN(parsed) ? Math.max(0, parsed) : undefined;
    setPantsMeasurements((prev) => ({
      ...prev,
      [field]: val,
    }));
  };

  const recordedCoreCount = useMemo(() => {
    const coreValues = [
      measurements.totalLength ?? measurements.thobeFrontLength,
      measurements.shoulder,
      measurements.sleeveLength,
      measurements.chest,
      measurements.neck,
      measurements.wrist,
    ];
    return coreValues.filter((v) => typeof v === 'number' && !isNaN(v) && v > 0).length;
  }, [measurements]);

  const hasAnyYalakInput = useMemo(() => {
    return (
      YALAK_MEASUREMENT_FIELDS.some((f) => {
        const v = yalakMeasurements[f.key];
        return typeof v === 'number' && !isNaN(v) && v > 0;
      }) || Boolean(yalakMeasurements.notes?.trim())
    );
  }, [yalakMeasurements]);

  const hasAnyShirtInput = useMemo(() => {
    return (
      SHIRT_MEASUREMENT_FIELDS.some((f) => {
        const v = shirtMeasurements[f.key];
        return typeof v === 'number' && !isNaN(v) && v > 0;
      }) || Boolean(shirtMeasurements.notes?.trim())
    );
  }, [shirtMeasurements]);

  const hasAnyPantsInput = useMemo(() => {
    return (
      PANTS_MEASUREMENT_FIELDS.some((f) => {
        const v = pantsMeasurements[f.key];
        return typeof v === 'number' && !isNaN(v) && v > 0;
      }) || Boolean(pantsMeasurements.notes?.trim())
    );
  }, [pantsMeasurements]);

  const hasDirtyChanges = useMemo(() => {
    if (!isOpen) return false;
    if (clientToEdit) {
      const yalakDirty = clientToEdit.yalakMeasurements
        ? JSON.stringify(yalakMeasurements) !== JSON.stringify(clientToEdit.yalakMeasurements)
        : hasAnyYalakInput;
      const shirtDirty = clientToEdit.shirtMeasurements
        ? JSON.stringify(shirtMeasurements) !== JSON.stringify(clientToEdit.shirtMeasurements)
        : hasAnyShirtInput;
      const pantsDirty = clientToEdit.pantsMeasurements
        ? JSON.stringify(pantsMeasurements) !== JSON.stringify(clientToEdit.pantsMeasurements)
        : hasAnyPantsInput;
      return (
        name.trim() !== (clientToEdit.name || '').trim() ||
        phone.trim() !== (clientToEdit.phone || '').trim() ||
        city.trim() !== (clientToEdit.city || '').trim() ||
        address.trim() !== (clientToEdit.address || '').trim() ||
        notes.trim() !== (clientToEdit.notes || '').trim() ||
        category !== (clientToEdit.category || 'thobe') ||
        unit !== (clientToEdit.measurements?.unit || 'inch') ||
        JSON.stringify(measurements) !== JSON.stringify(clientToEdit.measurements || {}) ||
        yalakDirty ||
        shirtDirty ||
        pantsDirty
      );
    }
    return (
      name.trim() !== '' ||
      phone.trim() !== '' ||
      city.trim() !== '' ||
      address.trim() !== '' ||
      notes.trim() !== '' ||
      recordedCoreCount > 0 ||
      hasAnyYalakInput ||
      hasAnyShirtInput ||
      hasAnyPantsInput
    );
  }, [
    isOpen,
    clientToEdit,
    name,
    phone,
    city,
    address,
    notes,
    category,
    unit,
    measurements,
    yalakMeasurements,
    shirtMeasurements,
    pantsMeasurements,
    recordedCoreCount,
    hasAnyYalakInput,
    hasAnyShirtInput,
    hasAnyPantsInput,
  ]);

  const handleAttemptClose = () => {
    if (isSubmitting) return;
    if (hasDirtyChanges) {
      setShowExitConfirm(true);
    } else {
      onClose();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError('');
    const normalizedPhone = normalizePhoneDigits(phone).trim();
    if (!name.trim()) {
      const errMsg = 'يرجى كتابة اسم العميل بالكامل حتى يسهل البحث عنه لاحقاً';
      setFormError(errMsg);
      reportSmartUiError('client_modal', errMsg);
      nameInputRef.current?.focus();
      nameInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (!normalizedPhone) {
      const errMsg = 'يرجى كتابة رقم جوال العميل للتواصل وإشعارات الواتساب';
      setFormError(errMsg);
      reportSmartUiError('client_modal', errMsg);
      phoneInputRef.current?.focus();
      phoneInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (normalizedPhone.replace(/\D/g, '').length < 7) {
      const errMsg = 'رقم الجوال المدخل قصير جداً؛ يرجى التأكد من كتابة الرقم كاملاً';
      setFormError(errMsg);
      reportSmartUiError('client_modal', errMsg);
      phoneInputRef.current?.focus();
      phoneInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    clearSmartUiError('client_modal');

    setIsSubmitting(true);
    try {
      const clientPayload: Partial<Client> = {
        name: name.trim(),
        phone: normalizedPhone,
        city: city.trim(),
        address: address.trim(),
        notes: notes.trim(),
        parentClientId: parentClientId || undefined,
        parentClientName: selectedGuardian?.name || (parentClientId ? clientToEdit?.parentClientName : undefined),
        parentRelation: parentClientId ? parentRelation : undefined,
        category,
        measurements: {
          ...(measurements as ClientMeasurements),
          unit,
          category,
        },
        ...(showYalakSection && hasAnyYalakInput
          ? { yalakMeasurements }
          : clientToEdit?.yalakMeasurements && showYalakSection
          ? { yalakMeasurements }
          : {}),
        ...(showShirtSection && hasAnyShirtInput
          ? { shirtMeasurements }
          : clientToEdit?.shirtMeasurements && showShirtSection
          ? { shirtMeasurements }
          : {}),
        ...(showPantsSection && hasAnyPantsInput
          ? { pantsMeasurements }
          : clientToEdit?.pantsMeasurements && showPantsSection
          ? { pantsMeasurements }
          : {}),
      };

      onSave(clientPayload);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <ModalShell
        isOpen={isOpen}
        onClose={handleAttemptClose}
        closeOnBackdropClick={!hasDirtyChanges}
        title={clientToEdit ? `تعديل ملف العميل: ${clientToEdit.name}` : 'تسجيل عميل ومقاسات جديدة'}
        subtitle="بيانات الاتصال، تفضيلات التفصيل، وسجل المقاسات المعتمد"
        icon={<Ruler className="w-5 h-5" />}
        headerTone="navy"
        size="3xl"
        mobileFullScreen
        bodyClassName="p-3.5 sm:p-6 space-y-5 bg-[#FBF3E2] dark:bg-[#141E26]"
        footer={
          <div className="w-full flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 pb-[env(safe-area-inset-bottom)]">
            <span className="text-xs font-bold text-[#7A6B50] dark:text-[#A9B7C0] tabular-nums text-center sm:text-right">
              تم إدخال <strong className="font-black text-[#1E2B33] dark:text-[#F0A85E]">{formatCount(recordedCoreCount)}</strong> من 6 مقاسات أساسية (اختيارية)
            </span>
            <div className="flex items-center gap-2 sm:gap-2.5 w-full sm:w-auto sm:mr-auto justify-end">
              <Button variant="secondary" size="md" onClick={handleAttemptClose} disabled={isSubmitting} className="flex-1 sm:flex-none">
                إلغاء
              </Button>
              <Button
                id="guide-client-save-btn"
                type="submit"
                form="client-form"
                variant="luxury"
                size="md"
                loading={isSubmitting}
                leftIcon={<Save className="w-4 h-4" />}
                className="flex-1 sm:flex-none"
              >
                {isSubmitting ? 'جاري الحفظ...' : 'حفظ بيانات العميل'}
              </Button>
            </div>
          </div>
        }
      >
        <form onSubmit={handleSubmit} noValidate id="client-form" className="space-y-5 focus:outline-none">
          {formError && (
            <div
              role="alert"
              className="atelier-field-shake p-3 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 text-rose-800 dark:text-rose-200 rounded-xl text-xs font-bold flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

        {/* 1. Contact Info */}
        <div id="guide-client-form-fields" className="bg-[#FFFCF5] dark:bg-[#244951] p-4 sm:p-5 rounded-2xl border border-[#DECDA6] dark:border-[#345E67] shadow-xs space-y-4">
          <SectionHeading title="بيانات العميل والتواصل" icon={<User className="w-4 h-4" />} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5] mb-1">
                اسم العميل بالكامل <span className="text-rose-600">*</span>
              </label>
              <input
                ref={nameInputRef}
                type="text"
                required
                placeholder="مثال: صالح بن محمد"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (formError) setFormError('');
                }}
                className="kh-input w-full px-3.5 py-2 text-sm font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5] mb-1">
                رقم الهاتف (الواتساب) <span className="text-rose-600">*</span>
              </label>
              <input
                ref={phoneInputRef}
                type="tel"
                inputMode="tel"
                required
                placeholder="05xxxxxxxx / 7xxxxxxxx"
                value={phone}
                onChange={(e) => {
                  setPhone(normalizePhoneDigits(e.target.value));
                  if (formError) setFormError('');
                }}
                className="kh-input w-full px-3.5 py-2 min-h-[44px] text-sm text-left font-medium tabular-nums"
                dir="ltr"
              />
            </div>

            <div className="sm:col-span-2 pt-1">
              <button
                type="button"
                onClick={() => setShowOptionalDetails((v) => !v)}
                aria-expanded={showOptionalDetails}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-dashed border-[#D1BC8E] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#141E26] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] text-xs font-bold text-[#1E2B33] dark:text-[#A9B7C0] flex items-center justify-between gap-2 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#264B53] dark:focus-visible:outline-[#F0A85E]"
              >
                <span>
                  {showOptionalDetails
                    ? 'إخفاء البيانات الاختيارية (المدينة، العنوان، الملاحظات، العائلة)'
                    : 'إضافة بيانات اختيارية (المدينة، العنوان، الملاحظات، ربط عائلي)'}
                </span>
                {showOptionalDetails ? (
                  <ChevronUp className="w-4 h-4 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0" />
                )}
              </button>
            </div>

            {showOptionalDetails && (
              <>
                <div>
                  <label className="block text-xs font-bold text-[#111820] dark:text-[#D5DEE4] mb-1">
                    المدينة
                  </label>
                  <input
                    type="text"
                    placeholder="مثال: الرياض / صنعاء / جدة"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="kh-input w-full px-3.5 py-2 text-sm font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#111820] dark:text-[#D5DEE4] mb-1">
                    العنوان / الحي
                  </label>
                  <input
                    type="text"
                    placeholder="الحي أو الشارع"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="kh-input w-full px-3.5 py-2 text-sm font-medium"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#111820] dark:text-[#D5DEE4] mb-1">
                    ملاحظات القوام والجسم وتفضيلات العميل
                  </label>
                  <input
                    type="text"
                    placeholder="مثال: كتف أيمن مائل، يحب الوسع الخفيف في الصدر"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="kh-input w-full px-3.5 py-2 text-sm font-medium"
                  />
                </div>

                {guardianCandidates.length > 0 && (
                  <div className="sm:col-span-2 p-3 rounded-xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label className="inline-flex items-center gap-1.5 text-xs font-black text-[#1E2B33] dark:text-[#A9B7C0]">
                        <Users className="w-3.5 h-3.5 shrink-0" />
                        <span>ربط تحت ولي أمر / رقم عائلة (للأبناء والتابعين)</span>
                      </label>
                      {selectedGuardian?.phone && (
                        <button
                          type="button"
                          onClick={() => {
                            setPhone(normalizePhoneDigits(selectedGuardian.phone));
                            if (!city && selectedGuardian.city) setCity(selectedGuardian.city);
                          }}
                          className="text-[11px] font-black text-[#A65C1B] dark:text-[#F0A85E] hover:underline cursor-pointer"
                        >
                          نسخ رقم ولي الأمر ({selectedGuardian.phone})
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="sm:col-span-2">
                        <Select
                          aria-label="اختيار ولي الأمر"
                          value={parentClientId}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            setParentClientId(nextId);
                            if (nextId && !phone.trim()) {
                              const found = guardianCandidates.find((c) => c.id === nextId);
                              if (found?.phone) {
                                setPhone(normalizePhoneDigits(found.phone));
                              }
                              if (!city && found?.city) {
                                setCity(found.city);
                              }
                            }
                          }}
                          className="kh-input w-full px-3 py-2 text-xs font-bold"
                        >
                          <option value="">عميل مستقل (غير تابع)</option>
                          {guardianCandidates.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} {c.phone ? `(${c.phone})` : ''}
                            </option>
                          ))}
                        </Select>
                      </div>
                      {parentClientId && (
                        <div>
                          <Select
                            aria-label="صلة القرابة"
                            value={parentRelation}
                            onChange={(e) => setParentRelation(e.target.value)}
                            className="kh-input w-full px-3 py-2 text-xs font-bold"
                          >
                            <option value="ابن">ابن</option>
                            <option value="أخ">أخ</option>
                            <option value="والد">والد</option>
                            <option value="قريب / تابع">قريب / تابع</option>
                          </Select>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        <StitchedSectionDivider />

        {/* 2. Category, Unit & Style Preferences */}
        <div className="p-4 sm:p-5 bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#E08A3C]/35 dark:border-[#E08A3C]/35 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex-1">
              <label className="block text-xs font-bold text-[#111820] dark:text-stone-100 mb-1">
                نوع الملبوس الأساسي
              </label>
              <Select
                value={category}
                onChange={(e) => {
                  const nextCat = e.target.value as GarmentCategory;
                  setCategory(nextCat);
                  if (nextCat === 'yalak') setShowYalakSection(true);
                  if (nextCat === 'shirt') setShowShirtSection(true);
                  if (nextCat === 'pants') setShowPantsSection(true);
                }}
                className="kh-input w-full sm:w-auto min-w-[200px] px-3.5 py-2 text-sm font-bold"
              >
                {availableGarmentOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111820] dark:text-stone-100 mb-1">
                وحدة شريط القياس
              </label>
              <SegmentedTabs
                size="sm"
                value={unit}
                onChange={(v) => handleUnitToggle(v)}
                items={[
                  { id: 'inch', label: 'بالبوصة (Inch)' },
                  { id: 'cm', label: 'بالسنتيمتر (cm)' },
                ]}
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[#E08A3C]/20 dark:border-[#E08A3C]/25 space-y-3">
            <button
              type="button"
              onClick={() => setShowStylePrefs((v) => !v)}
              aria-expanded={showStylePrefs}
              className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#FBF3E2] dark:bg-[#141E26] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] text-xs font-bold text-[#7A6B50] dark:text-[#A9B7C0] flex items-center justify-between gap-2 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#264B53] dark:focus-visible:outline-[#F0A85E]"
            >
              <span>تفضيلات التفصيل الاختيارية (الياقة، الكبك، الجيب)</span>
              {showStylePrefs ? (
                <ChevronUp className="w-4 h-4 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" />
              )}
            </button>

            {showStylePrefs && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#7A6B50] dark:text-[#F2F4F5] mb-1">
                    الياقة المفضلة
                  </label>
                  <Select
                    value={measurements.collarType || 'قلاب سعودي'}
                    onChange={(e) =>
                      setMeasurements((prev) => ({ ...prev, collarType: e.target.value }))
                    }
                    className="kh-input w-full px-3 py-2 text-xs font-bold"
                  >
                    {COLLAR_PRESETS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#7A6B50] dark:text-[#F2F4F5] mb-1">
                    الكبك المفضل
                  </label>
                  <Select
                    value={measurements.cuffType || 'كبك مربع'}
                    onChange={(e) =>
                      setMeasurements((prev) => ({ ...prev, cuffType: e.target.value }))
                    }
                    className="kh-input w-full px-3 py-2 text-xs font-bold"
                  >
                    {CUFF_PRESETS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#7A6B50] dark:text-[#F2F4F5] mb-1">
                    الجيب المفضل
                  </label>
                  <Select
                    value={measurements.pocketType || 'جيب مدبب'}
                    onChange={(e) =>
                      setMeasurements((prev) => ({ ...prev, pocketType: e.target.value }))
                    }
                    className="kh-input w-full px-3 py-2 text-xs font-bold"
                  >
                    {POCKET_PRESETS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            )}
          </div>
        </div>

        <StitchedSectionDivider />

        {/* 3. Main Thobe / Garment Measurements */}
        <div id="guide-client-measurements-section" className="bg-[#FFFCF5] dark:bg-[#244951] p-4 sm:p-5 rounded-2xl border border-[#DECDA6] dark:border-[#345E67] shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-[#FBF3E2] dark:bg-[#141E26] rounded-2xl border border-[#DECDA6] dark:border-[#345E67]">
            <SegmentedTabs
              size="sm"
              value={isSimplifiedMode ? 'simple' : 'full'}
              onChange={(v) => setIsSimplifiedMode(v === 'simple')}
              items={[
                { id: 'simple', label: 'الوضع السريع (6 قياسات)', icon: <Zap className="w-3.5 h-3.5" /> },
                { id: 'full', label: 'الوضع الكامل التفصيلي', icon: <Sliders className="w-3.5 h-3.5" /> },
              ]}
            />
            <span className="text-xs text-[#7A6B50] dark:text-[#A9B7C0] font-medium">
              الوحدة المعتمدة:{' '}
              <strong className="text-[#1E2B33] dark:text-white">
                {unit === 'inch' ? 'إنش (بوصة)' : 'سنتيمتر (سم)'}
              </strong>
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] bg-[#FBF3E2] dark:bg-[#141E26] px-3 py-2 rounded-xl border border-[#DECDA6] dark:border-[#345E67]">
            <span>القياسات اختيارية عند التسجيل السريع — ويفضل إكمال القياسات الأساسية قبل القص.</span>
            <span className="font-bold text-[#1E2B33] dark:text-[#A9B7C0] shrink-0">التبديل بين الإنش والسم يحوّل الأرقام تلقائياً</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[175px_1fr] gap-4 items-center">
            <div className="rounded-2xl border border-dashed border-[#E08A3C]/50 dark:border-[#345E67] bg-[#FBF3E2]/90 dark:bg-[#141E26]/85 p-3 flex flex-col items-center justify-center">
              <ThobeMeasurementGuideSVG
                unitLabel={unit === 'inch' ? 'إنش' : 'سم'}
                className="w-[152px] h-auto"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
            {[
              {
                field: 'totalLength' as const,
                value: measurements.totalLength ?? measurements.thobeFrontLength,
                label: '1. الطول الكامل',
                recommended: true,
                ph: unit === 'inch' ? '58.5' : '148',
                hint: 'من أعلى الكتف للأسفل',
              },
              {
                field: 'shoulder' as const,
                value: measurements.shoulder,
                label: '2. عرض الكتف',
                recommended: true,
                ph: unit === 'inch' ? '18' : '45',
                hint: 'من عظمة الكتف للأخرى',
              },
              {
                field: 'sleeveLength' as const,
                value: measurements.sleeveLength,
                label: '3. طول الكم',
                recommended: true,
                ph: unit === 'inch' ? '24.5' : '62',
                hint: 'من الكتف إلى المعصم',
              },
              {
                field: 'chest' as const,
                value: measurements.chest,
                label: '4. الصدر (الوسع)',
                recommended: true,
                ph: unit === 'inch' ? '44' : '105',
                hint: 'محيط الصدر كاملاً',
              },
              {
                field: 'neck' as const,
                value: measurements.neck,
                label: '5. الرقبة (الياقة)',
                recommended: false,
                ph: unit === 'inch' ? '16' : '41',
                hint: 'محيط الرقبة مريح',
              },
              {
                field: 'wrist' as const,
                value: measurements.wrist,
                label: '6. المعصم / الكبك',
                recommended: false,
                ph: unit === 'inch' ? '9.5' : '24',
                hint: 'محيط طرف الكم',
              },
            ].map((item) => (
              <div
                key={item.field}
                className="p-2.5 sm:p-3 bg-[#F9F3E6] dark:bg-[#141E26] rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] focus-within:border-[#E08A3C] dark:focus-within:border-[#E08A3C] transition-colors"
              >
                <label className="flex flex-wrap items-center justify-between gap-1 text-[11px] sm:text-xs font-bold text-[#111820] dark:text-[#F0A85E] mb-1">
                  <span>{item.label}</span>
                  {item.recommended && (
                    <span className="text-[10px] font-semibold text-[#A65C1B] dark:text-[#E08A3C]">أساسي</span>
                  )}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  placeholder={item.ph}
                  value={item.value ?? ''}
                  onChange={(e) => handleNumberChange(item.field, e.target.value)}
                  className="kh-input w-full px-2.5 sm:px-3 py-2 text-base text-center font-black tabular-nums"
                />
                <span className="text-[10px] text-[#5F6B75] dark:text-[#A9B7C0] block text-center mt-1 leading-tight">
                  {item.hint}
                </span>
              </div>
            ))}
            </div>
          </div>

          {(!isSimplifiedMode || showAllMeasurements) && (
            <div className="space-y-4 pt-3 border-t border-[#D1BC8E] dark:border-[#345E67]">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {[
                  { field: 'thobeBackLength' as const, label: 'طول الخلف', ph: unit === 'inch' ? '59' : '150' },
                  { field: 'waist' as const, label: 'محيط الخصر', ph: unit === 'inch' ? '40' : '95' },
                  { field: 'hips' as const, label: 'محيط الورك', ph: unit === 'inch' ? '46' : '110' },
                  { field: 'thobeBottomWidth' as const, label: 'وسع الجلوة', ph: unit === 'inch' ? '32' : '80' },
                  { field: 'flareWidth' as const, label: 'وسع الذيل / الكلوش', ph: unit === 'inch' ? '60' : '160' },
                ].map((sub) => (
                  <div key={sub.field}>
                    <label className="block text-xs font-bold text-[#111820] dark:text-[#D5DEE4] mb-1">
                      {sub.label}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      placeholder={sub.ph}
                      value={(measurements[sub.field] as number | undefined) ?? ''}
                      onChange={(e) => handleNumberChange(sub.field, e.target.value)}
                      className="kh-input w-full px-3 py-2 text-sm text-center font-bold tabular-nums"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111820] dark:text-[#D5DEE4] mb-1">
                  ملاحظات الخياط الفنية على المقاس
                </label>
                <input
                  type="text"
                  placeholder="تفاصيل إضافية لورشة القص والخياطة"
                  value={measurements.specialNotes || ''}
                  onChange={(e) =>
                    setMeasurements((prev) => ({ ...prev, specialNotes: e.target.value }))
                  }
                  className="kh-input w-full px-3.5 py-2 text-sm font-medium"
                />
              </div>
            </div>
          )}

          {isSimplifiedMode && (
            <div className="pt-1 flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="md"
                onClick={() => setShowAllMeasurements(!showAllMeasurements)}
                leftIcon={
                  showAllMeasurements ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )
                }
                className="flex-1"
              >
                {showAllMeasurements
                  ? 'إخفاء القياسات الإضافية'
                  : 'إضافة قياسات الخلف والخصر والجلوة'}
              </Button>
              {(isProductTypeEnabled(shop, 'yalak') || showYalakSection) && (
                <Button
                  variant={showYalakSection ? 'primary' : 'outline'}
                  size="md"
                  onClick={() => setShowYalakSection((v) => !v)}
                  leftIcon={<Shirt className="w-4 h-4" />}
                >
                  {showYalakSection ? 'إخفاء مقاسات اليلق' : 'مقاسات اليلق (السديري)'}
                </Button>
              )}
              {(isProductTypeEnabled(shop, 'shirt') || showShirtSection) && (
                <Button
                  variant={showShirtSection ? 'success' : 'outline'}
                  size="md"
                  onClick={() => setShowShirtSection((v) => !v)}
                  leftIcon={<Shirt className="w-4 h-4" />}
                >
                  {showShirtSection ? 'إخفاء مقاسات القميص' : 'مقاسات القميص'}
                </Button>
              )}
              {(isProductTypeEnabled(shop, 'pants') || showPantsSection) && (
                <Button
                  variant={showPantsSection ? 'primary' : 'outline'}
                  size="md"
                  onClick={() => setShowPantsSection((v) => !v)}
                  leftIcon={<Ruler className="w-4 h-4" />}
                >
                  {showPantsSection ? 'إخفاء مقاسات البنطال' : 'مقاسات البنطال'}
                </Button>
              )}
            </div>
          )}

          {!isSimplifiedMode && (
            <div className="pt-1 flex flex-wrap items-center gap-2">
              {(isProductTypeEnabled(shop, 'yalak') || showYalakSection) && (
                <Button
                  variant={showYalakSection ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => setShowYalakSection((v) => !v)}
                  leftIcon={<Shirt className="w-4 h-4" />}
                >
                  {showYalakSection
                    ? 'إخفاء قسم مقاسات اليلق (السديري)'
                    : 'إضافة / تعديل مقاسات اليلق (السديري) المستقلة'}
                </Button>
              )}
              {(isProductTypeEnabled(shop, 'shirt') || showShirtSection) && (
                <Button
                  variant={showShirtSection ? 'success' : 'outline'}
                  size="sm"
                  onClick={() => setShowShirtSection((v) => !v)}
                  leftIcon={<Shirt className="w-4 h-4" />}
                >
                  {showShirtSection
                    ? 'إخفاء قسم مقاسات القميص'
                    : 'إضافة / تعديل مقاسات القميص المستقلة'}
                </Button>
              )}
              {(isProductTypeEnabled(shop, 'pants') || showPantsSection) && (
                <Button
                  variant={showPantsSection ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => setShowPantsSection((v) => !v)}
                  leftIcon={<Ruler className="w-4 h-4" />}
                >
                  {showPantsSection
                    ? 'إخفاء قسم مقاسات البنطال'
                    : 'إضافة / تعديل مقاسات البنطال المستقلة'}
                </Button>
              )}
            </div>
          )}
        </div>

        {/* 4. Optional Independent Yalak Measurements */}
        {showYalakSection && (
          <div className="p-4 sm:p-5 bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#264B53]/30 dark:border-[#345E67]/35 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#1E2B33] dark:text-[#A9B7C0]" />
                <span className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-white">
                  مقاسات اليلق (السديري) المستقلة
                </span>
              </div>
              <SegmentedTabs
                size="sm"
                value={yalakMeasurements.unit || 'inch'}
                onChange={(v) => handleYalakUnitToggle(v)}
                items={[
                  { id: 'inch', label: 'إنش' },
                  { id: 'cm', label: 'سم' },
                ]}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {YALAK_MEASUREMENT_FIELDS.map((f) => (
                <div key={f.key}>
                  <label className="block text-[11px] font-bold text-[#111820] dark:text-[#D5DEE4] mb-1">
                    {f.label}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder={yalakMeasurements.unit === 'cm' ? f.placeholderCm : f.placeholderInch}
                    value={yalakMeasurements[f.key] ?? ''}
                    onChange={(e) => handleYalakNumberChange(f.key, e.target.value)}
                    className="kh-input w-full px-3 py-2 text-sm text-center font-bold tabular-nums"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#111820] dark:text-[#D5DEE4] mb-1">
                ملاحظات مقاس اليلق
              </label>
              <input
                type="text"
                placeholder="مثال: تفصيل ضيق عند الخصر أو فتحة إبط مريحة فوق الثوب"
                value={yalakMeasurements.notes || ''}
                onChange={(e) =>
                  setYalakMeasurements((prev) => ({ ...prev, notes: e.target.value }))
                }
                className="kh-input w-full px-3.5 py-2 text-sm font-medium"
              />
            </div>
          </div>
        )}

        {/* 5. Optional Independent Shirt Measurements */}
        {showShirtSection && (
          <div className="p-4 sm:p-5 bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#264B53]/30 dark:border-[#345E67]/35 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Shirt className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0]" />
                <span className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-white">
                  مقاسات القميص الرجالي المستقلة
                </span>
              </div>
              <SegmentedTabs
                size="sm"
                value={shirtMeasurements.unit || 'cm'}
                onChange={(v) => handleShirtUnitToggle(v)}
                items={[
                  { id: 'cm', label: 'سم' },
                  { id: 'inch', label: 'إنش' },
                ]}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {SHIRT_MEASUREMENT_FIELDS.map((f) => (
                <div key={f.key}>
                  <label className="block text-[11px] font-bold text-[#111820] dark:text-[#D5DEE4] mb-1">
                    {f.label}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder={shirtMeasurements.unit === 'inch' ? f.placeholderInch : f.placeholderCm}
                    value={shirtMeasurements[f.key] ?? ''}
                    onChange={(e) => handleShirtNumberChange(f.key, e.target.value)}
                    className="kh-input w-full px-3 py-2 text-sm text-center font-bold tabular-nums"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#111820] dark:text-[#D5DEE4] mb-1">
                ملاحظات مقاس القميص
              </label>
              <input
                type="text"
                placeholder="مثال: قصة مريحة عند الصدر أو تقصير بسيط في الكم"
                value={shirtMeasurements.notes || ''}
                onChange={(e) =>
                  setShirtMeasurements((prev) => ({ ...prev, notes: e.target.value }))
                }
                className="kh-input w-full px-3.5 py-2 text-sm font-medium"
              />
            </div>
          </div>
        )}

        {/* 6. Optional Independent Men's Pants Measurements */}
        {showPantsSection && (
          <div className="p-4 sm:p-5 bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#E08A3C]/30 dark:border-[#E08A3C]/35 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Ruler className="w-4 h-4 text-[#E08A3C] dark:text-[#F0A85E]" />
                <span className="text-xs sm:text-sm font-black text-[#111820] dark:text-white">
                  مقاسات البنطال الرجالي المستقلة
                </span>
              </div>
              <SegmentedTabs
                size="sm"
                value={pantsMeasurements.unit || 'cm'}
                onChange={(v) => handlePantsUnitToggle(v)}
                items={[
                  { id: 'cm', label: 'سم' },
                  { id: 'inch', label: 'إنش' },
                ]}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {PANTS_MEASUREMENT_FIELDS.map((f) => (
                <div key={f.key}>
                  <label className="block text-[11px] font-bold text-[#111820] dark:text-[#D5DEE4] mb-1">
                    {f.label}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder={pantsMeasurements.unit === 'inch' ? f.placeholderInch : f.placeholderCm}
                    value={pantsMeasurements[f.key] ?? ''}
                    onChange={(e) => handlePantsNumberChange(f.key, e.target.value)}
                    className="kh-input w-full px-3 py-2 text-sm text-center font-bold tabular-nums"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#111820] dark:text-[#D5DEE4] mb-1">
                ملاحظات مقاس البنطال
              </label>
              <input
                type="text"
                placeholder="مثال: كسرة خفيفة عند الخصر أو طول بدون ثنية سفلية"
                value={pantsMeasurements.notes || ''}
                onChange={(e) =>
                  setPantsMeasurements((prev) => ({ ...prev, notes: e.target.value }))
                }
                className="kh-input w-full px-3.5 py-2 text-sm font-medium"
              />
            </div>
          </div>
        )}

      </form>
      </ModalShell>

      <ConfirmDialogModal
        isOpen={showExitConfirm}
        title="هل تريد إغلاق ملف العميل؟"
        description="توجد بيانات أو مقاسات غير محفوظة سيتم تجاهلها عند الإغلاق."
        confirmLabel="نعم، أغلق بدون حفظ"
        cancelLabel="متابعة التعديل"
        variant="warning"
        emphasizeCancel
        onConfirm={() => {
          setShowExitConfirm(false);
          onClose();
        }}
        onCancel={() => setShowExitConfirm(false)}
      />
    </>
  );
};
