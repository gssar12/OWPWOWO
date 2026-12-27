import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  Calendar,
  Check,
  ClipboardCheck,
  CreditCard,
  Edit3,
  Clock,
  GraduationCap,
  Layers,
  Palette,
  Phone,
  Search,
  User,
  Wallet,
  X,
} from 'lucide-react';
import {
  Client,
  FabricColorVariant,
  GraduationDesignOptions,
  GraduationKitComponents,
  GraduationMember,
  InventoryFabric,
  Order,
  OrderStatus,
  TailorShop,
} from '../types';
import {
  analyzeGraduationMembers,
  applyGraduationBulkDiscount,
  DEFAULT_GRADUATION_KIT,
  GRADUATION_KIT_ITEMS,
  getDaysUntilIsoDate,
  getGraduationKitLabels,
  getGraduationSafeStartDate,
  getLocalTodayIsoDate,
  getSuggestedGraduationDeliveryDate,
  isDeliveryAfterCeremony,
  parseIsoDateUtc,
} from '../utils/graduationOrder';
import {
  GraduationPreviewZoom,
  resolveThreadColor,
} from '../utils/graduationPreview';
import {
  getGraduationDesignSummaryItems,
  resolveGraduationDesign,
} from '../data/graduationOptions';
import {
  getSelectableFabricColors,
} from '../utils/fabricColors';
import { getCurrencySymbol } from '../utils/currency';
import { normalizePhoneDigits } from '../utils/phoneUtils';
import { matchesQuery, normalizeArabicText } from '../utils/searchUtils';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import {
  ModalShell,
  ORDER_MODAL_BODY_CLASS,
  ORDER_MODAL_CARD_CLASS,
  ORDER_MODAL_INSET_CLASS,
  ORDER_MODAL_VIEWPORT_CLASS,
  OptionTile,
  OrderUrgentHeaderToggle,
  OrderWizardFooter,
  OrderWizardStepper,
  SegmentedTabs,
  Select,
  StatusBadge,
} from './ui/DesignSystem';
import {
  OrderDatesFieldGroup,
  validateOrderDates,
} from './ui/OrderDatesFieldGroup';
import { InventoryFabricColorPicker } from './InventoryFabricColorPicker';
import { GraduationMembersPanel } from './GraduationMembersPanel';
import { GraduationPreviewSVG } from './GraduationPreviewSVG';
import { GraduationDesignControls } from './GraduationDesignControls';

interface GraduationOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  shop: TailorShop;
  existingClients: Client[];
  inventoryFabrics?: InventoryFabric[];
  editingOrder?: Order | null;
  preselectedClient?: Client | null;
  onSaveOrder: (
    payload: Partial<Order>,
    clientHint?: { existingClientId?: string; name: string; phone: string }
  ) => void;
}

const GRADUATION_WIZARD_STEPS = [
  { step: 1, label: 'العميل والمقاسات', shortDesc: 'بيانات العميل وقائمة الخريجين' },
  { step: 2, label: 'الموديل والتصميم', shortDesc: 'مكوّنات الطقم والتطريز والمعاينة' },
  { step: 3, label: 'القماش', shortDesc: 'مصدر القماش والأمتار' },
  { step: 4, label: 'السعر والمواعيد', shortDesc: 'الحسابات والحفل والتسليم' },
  { step: 5, label: 'المراجعة', shortDesc: 'تأكيد وحفظ الطلب' },
];

const STAGE_OPTIONS: OrderStatus[] = [
  'received',
  'cutting',
  'sewing',
  'fitting',
  'ready',
  'delivered',
];

export const GraduationOrderModal: React.FC<GraduationOrderModalProps> = ({
  isOpen,
  onClose,
  shop,
  existingClients,
  inventoryFabrics = [],
  editingOrder,
  preselectedClient,
  onSaveOrder,
}) => {
  const isEditing = Boolean(editingOrder);
  const currency = getCurrencySymbol();
  const todayIso = getLocalTodayIsoDate();

  const [currentStep, setCurrentStep] = useState<number>(1);
  const stepperScrollRef = useRef<HTMLDivElement>(null);
  const activeStepBtnRef = useRef<HTMLButtonElement>(null);

  const initialClientId =
    editingOrder?.clientId || editingOrder?.customerId || preselectedClient?.id || '';

  const [clientMode, setClientMode] = useState<'existing' | 'new'>(
    !initialClientId && existingClients.length === 0 ? 'new' : 'existing'
  );
  const [selectedClientId, setSelectedClientId] = useState<string>(initialClientId);
  const [clientSearch, setClientSearch] = useState('');
  const [clientName, setClientName] = useState(
    editingOrder?.clientName || preselectedClient?.name || ''
  );
  const [clientPhone, setClientPhone] = useState(
    editingOrder?.clientPhone || preselectedClient?.phone || ''
  );

  // Step 1: Members & Quantity
  const [quantity, setQuantity] = useState<number>(() =>
    Math.max(1, Number(editingOrder?.graduationDetails?.quantity) || 1)
  );
  const [members, setMembers] = useState<GraduationMember[]>(() => {
    if (Array.isArray(editingOrder?.graduationDetails?.members)) {
      return editingOrder.graduationDetails.members.map((m, idx) => ({
        id: m.id || `gm-${idx}-${Date.now()}`,
        name: m.name || '',
        sizeOrHeight: m.sizeOrHeight || '',
        notes: m.notes || '',
      }));
    }
    return [];
  });

  const handleMembersChange = (next: GraduationMember[]) => {
    setMembers(next);
    if (next.length > quantity) {
      setQuantity(next.length);
    }
  };

  // Step 2: Model, Kit Components, Embroidery & Live Preview
  const [components, setComponents] = useState<GraduationKitComponents>(() => ({
    robe: editingOrder?.graduationDetails?.components?.robe ?? DEFAULT_GRADUATION_KIT.robe,
    cap: editingOrder?.graduationDetails?.components?.cap ?? DEFAULT_GRADUATION_KIT.cap,
    sash: editingOrder?.graduationDetails?.components?.sash ?? DEFAULT_GRADUATION_KIT.sash,
  }));
  const [sashEmbroideryText, setSashEmbroideryText] = useState(
    editingOrder?.graduationDetails?.sashEmbroideryText || ''
  );
  const [threadColor, setThreadColor] = useState(
    editingOrder?.graduationDetails?.threadColor || ''
  );
  const [batchName, setBatchName] = useState(
    editingOrder?.graduationDetails?.batchName || ''
  );
  const [design, setDesign] = useState<Required<GraduationDesignOptions>>(() =>
    resolveGraduationDesign(editingOrder?.graduationDetails?.design)
  );
  const [previewZoom, setPreviewZoom] = useState<GraduationPreviewZoom>('fit');
  const [previewMemberIndex, setPreviewMemberIndex] = useState(0);
  const namedMembers = useMemo(
    () => members.map((m) => (m.name || '').trim()).filter(Boolean),
    [members]
  );
  const effectivePreviewMemberIndex =
    namedMembers.length > 0 ? Math.min(previewMemberIndex, namedMembers.length - 1) : 0;
  const previewRobeColor = design.robeColor;
  const previewSashColor = design.sashColor;
  const setPreviewRobeColor = (hex: string) =>
    setDesign((prev) => ({ ...prev, robeColor: hex }));
  const setPreviewSashColor = (hex: string) =>
    setDesign((prev) => ({ ...prev, sashColor: hex }));
  const previewDockRef = useRef<HTMLDivElement | null>(null);
  const handleFocusPreviewZoom = (nextZoom: GraduationPreviewZoom) => {
    setPreviewZoom(nextZoom);
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      previewDockRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };
  const handleChangeDesign = (patch: Partial<GraduationDesignOptions>) =>
    setDesign((prev) => ({ ...prev, ...patch }));

  // Step 3: Fabric (reuses standard Order fabric fields)
  const [fabricSource, setFabricSource] = useState<'inventory' | 'client_provided'>(
    editingOrder?.fabricSource === 'inventory' ? 'inventory' : 'client_provided'
  );
  const [selectedFabricId, setSelectedFabricId] = useState<string>(
    editingOrder?.inventoryFabricId || ''
  );
  const [selectedFabricColorId, setSelectedFabricColorId] = useState<string>(
    editingOrder?.inventoryFabricColorId || ''
  );
  const [selectedFabricColorName, setSelectedFabricColorName] = useState<string>(
    editingOrder?.inventoryFabricColorName || ''
  );
  const [selectedFabricColorHex, setSelectedFabricColorHex] = useState<string>(
    editingOrder?.inventoryFabricColorHex || ''
  );
  const [fabricDetails, setFabricDetails] = useState<string>(
    editingOrder?.fabricDetails || 'تفصيل لبس تخرج'
  );
  const [fabricMeters, setFabricMeters] = useState<number | ''>(
    typeof editingOrder?.fabricMeters === 'number' && editingOrder.fabricMeters > 0
      ? editingOrder.fabricMeters
      : ''
  );
  const [fabricLocation, setFabricLocation] = useState<string>(
    editingOrder?.fabricLocation || ''
  );

  // Step 4: Pricing, Dates & Status
  const [basePrice, setBasePrice] = useState<number | ''>(() => {
    if (!editingOrder) return '';
    const pct = editingOrder.graduationDetails?.bulkDiscountPct;
    if (typeof pct === 'number' && pct > 0 && pct < 100 && editingOrder.totalPrice > 0) {
      return parseFloat((editingOrder.totalPrice / (1 - pct / 100)).toFixed(2));
    }
    return editingOrder.totalPrice || '';
  });
  const [bulkDiscountPct, setBulkDiscountPct] = useState<number | ''>(() =>
    typeof editingOrder?.graduationDetails?.bulkDiscountPct === 'number'
      ? editingOrder.graduationDetails.bulkDiscountPct
      : ''
  );
  const hasExistingPayments = Boolean(
    editingOrder?.payments && editingOrder.payments.length > 0
  );
  const [deposit, setDeposit] = useState<number | ''>(() => {
    if (!editingOrder) return '';
    if (Array.isArray(editingOrder.payments) && editingOrder.payments.length > 0) {
      return parseFloat(
        editingOrder.payments.reduce((s, p) => s + (Number(p.amount) || 0), 0).toFixed(2)
      );
    }
    return editingOrder.deposit ?? '';
  });
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'transfer'>(() => {
    const pm = editingOrder?.paymentMethod;
    return pm === 'card' || pm === 'transfer' ? pm : 'cash';
  });
  const [status, setStatus] = useState<OrderStatus>(editingOrder?.status || 'received');
  const [isUrgent, setIsUrgent] = useState<boolean>(Boolean(editingOrder?.isUrgent));
  const [ceremonyDate, setCeremonyDate] = useState(
    editingOrder?.graduationDetails?.ceremonyDate || ''
  );
  const [receivedDate, setReceivedDate] = useState(editingOrder?.receivedDate || todayIso);
  const [deliveryDate, setDeliveryDate] = useState(editingOrder?.deliveryDate || todayIso);
  const [isDeliveryDateManuallySet, setIsDeliveryDateManuallySet] = useState<boolean>(
    Boolean(editingOrder?.deliveryDate)
  );
  const [fittingDate, setFittingDate] = useState(editingOrder?.fittingDate || '');
  const [notes, setNotes] = useState(editingOrder?.notes || '');

  const [formError, setFormError] = useState<string | null>(null);

  const selectedKitLabels = useMemo(
    () => getGraduationKitLabels(components),
    [components]
  );

  const designSummaryItems = useMemo(
    () => getGraduationDesignSummaryItems(design, components),
    [design, components]
  );

  const resolvedThread = useMemo(
    () => resolveThreadColor(threadColor),
    [threadColor]
  );

  const membersAnalysis = useMemo(
    () => analyzeGraduationMembers(members, normalizeArabicText),
    [members]
  );

  const selectedInventoryFabric = useMemo(
    () => inventoryFabrics.find((f) => f.id === selectedFabricId) || null,
    [inventoryFabrics, selectedFabricId]
  );

  const hasRegisteredInventoryColors = useMemo(() => {
    if (!selectedInventoryFabric) return false;
    return getSelectableFabricColors(selectedInventoryFabric).hasAnyRegisteredColors;
  }, [selectedInventoryFabric]);

  const safeStartDate = useMemo(
    () => getGraduationSafeStartDate(ceremonyDate),
    [ceremonyDate]
  );
  const daysUntilSafeStart = useMemo(
    () => (safeStartDate ? getDaysUntilIsoDate(safeStartDate, todayIso) : null),
    [safeStartDate, todayIso]
  );
  const isPastSafeStart = daysUntilSafeStart !== null && daysUntilSafeStart < 0;

  const isLateDelivery = useMemo(
    () => isDeliveryAfterCeremony(deliveryDate, ceremonyDate),
    [deliveryDate, ceremonyDate]
  );

  const discountCalc = useMemo(
    () => applyGraduationBulkDiscount(Number(basePrice) || 0, bulkDiscountPct),
    [basePrice, bulkDiscountPct]
  );
  const finalTotal = discountCalc.finalTotal;
  const numericDeposit = Math.max(0, Number(deposit) || 0);
  const remainingAmount = Math.max(0, parseFloat((finalTotal - numericDeposit).toFixed(2)));

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim();
    if (!q) return existingClients.slice(0, 20);
    return existingClients
      .filter((c) => matchesQuery(c.name, q) || (c.phone && c.phone.includes(q)))
      .slice(0, 20);
  }, [existingClients, clientSearch]);

  const activeClient = useMemo(
    () => existingClients.find((c) => c.id === selectedClientId) || null,
    [existingClients, selectedClientId]
  );

  const resolvedClientName = useMemo(
    () =>
      clientMode === 'new'
        ? clientName.trim()
        : activeClient?.name?.trim() || clientName.trim(),
    [clientMode, clientName, activeClient]
  );

  const resolvedClientPhone = useMemo(
    () =>
      clientMode === 'new'
        ? normalizePhoneDigits(clientPhone).trim()
        : activeClient?.phone || normalizePhoneDigits(clientPhone).trim(),
    [clientMode, clientPhone, activeClient]
  );

  const handleToggleKit = (key: keyof GraduationKitComponents) => {
    setComponents((prev) => ({ ...prev, [key]: !prev[key] }));
    setFormError(null);
  };

  const handleSelectClient = (client: Client) => {
    setClientMode('existing');
    setSelectedClientId(client.id);
    setClientName(client.name);
    setClientPhone(client.phone || '');
    setFormError(null);
  };

  const handleSelectInventoryFabricColor = (variant: FabricColorVariant | null) => {
    if (!variant) {
      setSelectedFabricColorId('');
      setSelectedFabricColorName('');
      setSelectedFabricColorHex('');
      return;
    }
    setSelectedFabricColorId(variant.id);
    setSelectedFabricColorName(variant.name);
    setSelectedFabricColorHex(variant.colorHex || '');
  };

  const handleCeremonyDateChange = (nextDate: string) => {
    setCeremonyDate(nextDate);
    const shouldAutoSuggest = !isDeliveryDateManuallySet || !deliveryDate.trim();
    if (shouldAutoSuggest) {
      const suggested = getSuggestedGraduationDeliveryDate(nextDate);
      if (suggested) {
        setDeliveryDate(suggested);
      }
    }
  };

  const validateStep = (step: number): string | null => {
    if (step === 1) {
      if (!resolvedClientName) {
        return 'يرجى اختيار عميل مسجل أو إدخال اسم العميل أو المنسق.';
      }
    }
    if (step === 2) {
      if (selectedKitLabels.length === 0) {
        return 'يرجى اختيار مكوّن واحد على الأقل من مكوّنات طقم التخرج.';
      }
    }
    if (step === 4) {
      const dCheck = validateOrderDates(receivedDate, deliveryDate, fittingDate);
      if (!dCheck.valid) {
        return dCheck.error || 'تاريخ التسليم لا يمكن أن يسبق تاريخ الاستلام.';
      }
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep(currentStep);
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    setCurrentStep((prev) => Math.min(GRADUATION_WIZARD_STEPS.length, prev + 1));
  };

  const handleBack = () => {
    setFormError(null);
    setCurrentStep((prev) => Math.max(1, prev - 1));
  };

  const handleGoStep = (step: number) => {
    setFormError(null);
    setCurrentStep(Math.max(1, Math.min(GRADUATION_WIZARD_STEPS.length, step)));
  };

  const handleSave = () => {
    setFormError(null);

    if (!resolvedClientName) {
      setCurrentStep(1);
      setFormError('يرجى اختيار عميل مسجل أو إدخال اسم العميل أو المنسق.');
      return;
    }

    if (selectedKitLabels.length === 0) {
      setCurrentStep(2);
      setFormError('يرجى اختيار مكوّن واحد على الأقل من مكوّنات طقم التخرج.');
      return;
    }

    const dCheck = validateOrderDates(receivedDate, deliveryDate, fittingDate);
    if (!dCheck.valid) {
      setCurrentStep(4);
      setFormError(dCheck.error || 'تاريخ التسليم لا يمكن أن يسبق تاريخ الاستلام.');
      return;
    }

    const cleanedMembers = members
      .filter((m) => m.name.trim() || m.sizeOrHeight.trim() || m.notes?.trim())
      .map((m, idx) => ({
        id: m.id || `gm-${Date.now()}-${idx}`,
        name: m.name.trim(),
        sizeOrHeight: m.sizeOrHeight.trim(),
        ...(m.notes?.trim() ? { notes: m.notes.trim() } : {}),
      }));

    const kitLabelText = selectedKitLabels.join(' + ');
    const safeQty = Math.max(1, Math.round(Number(quantity) || 1));

    const resolvedFabricDetails =
      fabricSource === 'inventory' && selectedInventoryFabric
        ? `${selectedInventoryFabric.name}${selectedFabricColorName ? ` - ${selectedFabricColorName}` : ''}`
        : fabricDetails.trim() || 'تفصيل لبس تخرج';

    const payload: Partial<Order> = {
      ...(editingOrder ? { id: editingOrder.id, orderNumber: editingOrder.orderNumber } : {}),
      clientId: clientMode === 'existing' && selectedClientId ? selectedClientId : undefined,
      clientName: resolvedClientName,
      clientPhone: resolvedClientPhone,
      type: editingOrder?.type || 'thobe',
      category: editingOrder?.category || 'thobe',
      garmentType: `طقم لبس تخرج (${kitLabelText})`,
      fabricSource,
      fabricDetails: resolvedFabricDetails,
      ...(typeof fabricMeters === 'number' && fabricMeters > 0 ? { fabricMeters } : {}),
      ...(fabricLocation.trim() ? { fabricLocation: fabricLocation.trim() } : {}),
      ...(fabricSource === 'inventory' && selectedInventoryFabric
        ? {
            inventoryFabricId: selectedInventoryFabric.id,
            inventoryFabricName: selectedInventoryFabric.name,
            ...(selectedFabricColorId ? { inventoryFabricColorId: selectedFabricColorId } : {}),
            ...(selectedFabricColorName
              ? { inventoryFabricColorName: selectedFabricColorName }
              : {}),
            ...(selectedFabricColorHex
              ? { inventoryFabricColorHex: selectedFabricColorHex }
              : {}),
          }
        : {}),
      status,
      isUrgent,
      receivedDate: parseIsoDateUtc(receivedDate) ? receivedDate : todayIso,
      fittingDate: parseIsoDateUtc(fittingDate) ? fittingDate : undefined,
      deliveryDate: parseIsoDateUtc(deliveryDate)
        ? deliveryDate
        : parseIsoDateUtc(ceremonyDate)
          ? getSuggestedGraduationDeliveryDate(ceremonyDate) || ceremonyDate
          : todayIso,
      totalPrice: finalTotal,
      deposit: numericDeposit,
      paidAmount: numericDeposit,
      remainingPrice: remainingAmount,
      paymentMethod,
      ...(editingOrder?.payments ? { payments: editingOrder.payments } : {}),
      notes: notes.trim(),
      orderCategory: 'graduation',
      graduationDetails: {
        components: {
          robe: Boolean(components.robe),
          cap: Boolean(components.cap),
          sash: Boolean(components.sash),
        },
        ...(parseIsoDateUtc(ceremonyDate) ? { ceremonyDate } : {}),
        ...(sashEmbroideryText ? { sashEmbroideryText } : {}),
        ...(threadColor.trim() ? { threadColor: threadColor.trim() } : {}),
        ...(batchName.trim() ? { batchName: batchName.trim() } : {}),
        quantity: safeQty,
        ...(discountCalc.appliedPct > 0 ? { bulkDiscountPct: discountCalc.appliedPct } : {}),
        ...(cleanedMembers.length > 0 ? { members: cleanedMembers } : {}),
        design: { ...design },
      },
    };

    onSaveOrder(payload, {
      existingClientId:
        clientMode === 'existing' && selectedClientId ? selectedClientId : undefined,
      name: resolvedClientName,
      phone: resolvedClientPhone,
    });
    onClose();
  };

  const shopLabel = shop.name?.trim().startsWith('مشغل')
    ? shop.name.trim()
    : `مشغل ${shop.name}`;

  const currentStatusLabel =
    (ORDER_STATUS_CONFIG as Record<string, { label?: string }>)[status]?.label || status;

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="full"
      mobileFullScreen
      closeOnBackdropClick={false}
      headerTone="navy"
      icon={<GraduationCap className="w-5 h-5 text-[#F0A85E]" />}
      title={
        isEditing
          ? `تعديل طلب لبس تخرج #${editingOrder?.orderNumber}`
          : 'إنشاء طلب لبس تخرج جديد'
      }
      subtitle={`${shopLabel} · طلب تفصيل لبس تخرج`}
      badge={
        isUrgent ? (
          <StatusBadge tone="rose" size="xs" icon={<Clock className="w-3 h-3" />}>
            مستعجل VIP
          </StatusBadge>
        ) : undefined
      }
      headerActions={<OrderUrgentHeaderToggle checked={isUrgent} onChange={setIsUrgent} />}
      bodyClassName={ORDER_MODAL_BODY_CLASS}
      footer={
        <OrderWizardFooter
          currentStep={currentStep}
          totalSteps={GRADUATION_WIZARD_STEPS.length}
          currentLabel={GRADUATION_WIZARD_STEPS[currentStep - 1]?.label}
          onBack={handleBack}
          onNext={handleNext}
          onSubmit={handleSave}
          submitLabel={isEditing ? 'حفظ التعديلات' : 'حفظ وتأكيد الطلب'}
          submitButtonId="btn-save-graduation-order"
          nextVariant="luxury"
          submitVariant="primary"
        />
      }
    >
      {/* Unified Horizontal Progress Stepper */}
      <OrderWizardStepper
        steps={GRADUATION_WIZARD_STEPS}
        currentStep={currentStep}
        onStepClick={handleGoStep}
        tone="amber"
        scrollRef={stepperScrollRef}
        activeStepBtnRef={activeStepBtnRef}
      />

      {/* Scrollable Step Viewport */}
      <div className={ORDER_MODAL_VIEWPORT_CLASS}>
        <div className="max-w-6xl mx-auto space-y-4">
          {formError && (
            <div
              role="alert"
              className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-500/40 rounded-2xl text-rose-800 dark:text-rose-200 text-xs font-bold flex items-center justify-between gap-2 shadow-2xs"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{formError}</span>
              </div>
              <button
                type="button"
                onClick={() => setFormError(null)}
                className="text-rose-600 dark:text-rose-400 hover:text-rose-900 dark:hover:text-white p-1 cursor-pointer"
                aria-label="إغلاق التنبيه"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* STEP 1: العميل والمقاسات */}
          {currentStep === 1 && (
            <div className="space-y-4">
              <section className={`${ORDER_MODAL_CARD_CLASS} space-y-4`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#D1BC8E]/55 dark:border-[#345E67]">
                  <div>
                    <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                      <User className="w-4 h-4 text-[#E08A3C] dark:text-[#F0A85E]" />
                      <span>الخطوة 1: بيانات العميل ومقاسات الخريجين</span>
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-[#A9B7C0] mt-0.5">
                      حدد العميل أو المنسق وأضف أسماء ومقاسات الخريجين أولاً ثم انتقل لتحديد مكوّنات الطقم والمعاينة
                    </p>
                  </div>

                  {!isEditing && existingClients.length > 0 && (
                    <SegmentedTabs<'existing' | 'new'>
                      size="sm"
                      value={clientMode}
                      onChange={(val) => {
                        setClientMode(val);
                        if (val === 'new') setSelectedClientId('');
                      }}
                      items={[
                        { id: 'existing', label: 'عميل مسجل', count: existingClients.length },
                        { id: 'new', label: 'عميل جديد +' },
                      ]}
                    />
                  )}
                </div>

                {clientMode === 'existing' && !isEditing && existingClients.length > 0 && (
                  <div className={`${ORDER_MODAL_INSET_CLASS} p-4 rounded-2xl space-y-3`}>
                    <div className="relative">
                      <Search className="w-4 h-4 text-[#8A7963] dark:text-[#8CA0AC] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={clientSearch}
                        onChange={(e) => setClientSearch(e.target.value)}
                        placeholder="ابحث باسم العميل أو رقم الجوال..."
                        className="kh-input pr-9 text-xs sm:text-sm min-h-[42px]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-44 overflow-y-auto overscroll-contain pe-0.5">
                      {filteredClients.map((c) => {
                        const active = selectedClientId === c.id;
                        return (
                          <OptionTile
                            key={c.id}
                            selected={active}
                            tone="amber"
                            onClick={() => handleSelectClient(c)}
                            className="p-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-black text-stone-900 dark:text-white truncate">
                                {c.name}
                              </div>
                              <div
                                className="text-[11px] text-stone-500 dark:text-[#A9B7C0] tabular-nums"
                                dir="ltr"
                              >
                                {c.phone || 'بدون رقم'}
                              </div>
                            </div>
                          </OptionTile>
                        );
                      })}
                      {filteredClients.length === 0 && (
                        <div className="sm:col-span-2 lg:col-span-3 text-center py-4 text-xs text-stone-500 dark:text-[#A9B7C0]">
                          لا يوجد عملاء مطابقون — يمكنك التحويل إلى «عميل جديد +»
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                      اسم العميل أو المنسق <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={clientName}
                      onChange={(e) => {
                        setClientName(e.target.value);
                        if (clientMode === 'existing' && selectedClientId && e.target.value !== activeClient?.name) {
                          setClientMode('new');
                          setSelectedClientId('');
                        }
                      }}
                      placeholder="مثال: أحمد العتيبي"
                      className="kh-input text-xs sm:text-sm font-bold min-h-[42px]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                      رقم الجوال
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      placeholder="05XXXXXXXX"
                      className="kh-input text-xs sm:text-sm font-bold text-right tabular-nums min-h-[42px]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                      عدد القطع / الخريجين
                    </label>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={quantity}
                      onChange={(e) =>
                        setQuantity(Math.max(1, Math.round(Number(e.target.value) || 1)))
                      }
                      className="kh-input text-xs sm:text-sm font-black text-center tabular-nums min-h-[42px]"
                    />
                  </div>
                </div>
              </section>

              {/* Measurements equivalent: Graduation members list */}
              <GraduationMembersPanel
                members={members}
                quantity={quantity}
                onChange={handleMembersChange}
                title="مقاسات وقائمة الخريجين"
              />
            </div>
          )}

          {/* STEP 2: الموديل والتصميم والمعاينة الحية */}
          {currentStep === 2 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
              {/* Live Studio Showcase — sticky dock on mobile (< lg), sticky side showcase on desktop (lg:) */}
              <div
                ref={previewDockRef}
                data-testid="graduation-step2-preview-dock"
                className="lg:col-span-5 sticky -top-4 sm:-top-5 lg:top-2 [@media(max-height:460px)]:static z-20 -mt-2 sm:-mt-3 lg:mt-0 -mx-3 px-3 pt-2 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 lg:py-0 bg-[#E6DBC7]/96 dark:bg-[#131F26]/96 lg:bg-transparent lg:dark:bg-transparent backdrop-blur-xs lg:backdrop-blur-none border-b border-[#D1BC8E]/80 dark:border-[#345E67]/80 lg:border-b-0 shadow-2xs lg:shadow-none"
              >
                <GraduationPreviewSVG
                  components={components}
                  design={design}
                  sashEmbroideryText={sashEmbroideryText}
                  threadColor={threadColor}
                  batchName={batchName}
                  quantity={quantity}
                  zoom={previewZoom}
                  onZoomChange={setPreviewZoom}
                  robeColor={previewRobeColor}
                  sashColor={previewSashColor}
                  onRobeColorChange={setPreviewRobeColor}
                  onSashColorChange={setPreviewSashColor}
                  members={members}
                  activeMemberIndex={effectivePreviewMemberIndex}
                  onActiveMemberIndexChange={setPreviewMemberIndex}
                  showStudioControls
                  mobileStickyMode
                  wideShowcase
                />
              </div>

              {/* Details & Design Controls Beside Preview on Desktop */}
              <div className="lg:col-span-7 w-full space-y-4 min-w-0">
                <section className={`${ORDER_MODAL_CARD_CLASS} space-y-4`}>
                  <div className="pb-3 border-b border-[#D1BC8E]/55 dark:border-[#345E67]">
                    <h3 className="text-sm sm:text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                      <Palette className="w-4 h-4 text-[#E08A3C] dark:text-[#F0A85E] shrink-0" />
                      <span>مكوّنات الطقم والتصميم والتطريز</span>
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-[#A9B7C0] mt-0.5 leading-relaxed">
                      اختر القطع المطلوبة واكتب نص تطريز الوشاح ولون الخيط لتنعكس فوراً على المعاينة
                    </p>
                  </div>

                  {/* Kit Components */}
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-stone-700 dark:text-stone-300 block">
                      مكوّنات الطقم المطلوبة <span className="text-rose-600">*</span>
                    </span>
                    <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                      {GRADUATION_KIT_ITEMS.map((item) => {
                        const checked = Boolean(components[item.key]);
                        return (
                          <button
                            key={item.key}
                            type="button"
                            role="checkbox"
                            aria-checked={checked}
                            onClick={() => handleToggleKit(item.key)}
                            className={`min-h-[54px] sm:min-h-[52px] px-2 sm:px-3.5 py-2 sm:py-2.5 rounded-xl border text-[11px] sm:text-xs font-black flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-1.5 sm:gap-2 text-center sm:text-right cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#E08A3C] ${
                              checked
                                ? 'bg-[#1B5363] dark:bg-[#1D5B65] text-white border-[#1B5363] dark:border-[#9AC9D6]/60 shadow-2xs'
                                : 'bg-[#FBF3E2] dark:bg-[#1E2B33] text-[#4A4338] dark:text-[#B8C7D0] border-[#D1BC8E] dark:border-[#345E67] hover:border-[#8A6B3E]'
                            }`}
                          >
                            <span className="leading-tight">{item.label}</span>
                            <span
                              className={`w-4 h-4 sm:w-5 sm:h-5 rounded-md flex items-center justify-center shrink-0 border ${
                                checked
                                  ? 'bg-[#C4A265] border-[#F0A85E] text-[#1E2B33]'
                                  : 'border-[#B9AA92] dark:border-[#3D5663] bg-transparent'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[3]" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Embroidery & Batch Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#D1BC8E]/45 dark:border-[#345E67]">
                    <div className="space-y-1.5 sm:col-span-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                          نص تطريز الوشاح (كما سيُطرَّز حرفياً)
                        </label>
                        <button
                          type="button"
                          onClick={() => handleFocusPreviewZoom('sash')}
                          className="text-[11px] font-bold text-[#1B5363] dark:text-[#9AC9D6] hover:underline flex items-center gap-1 cursor-pointer"
                          title="تركيز المعاينة على الشال والتطريز"
                        >
                          <Palette className="w-3 h-3 text-[#E08A3C]" />
                          <span>تركيز الشال</span>
                        </button>
                      </div>
                      <input
                        type="text"
                        value={sashEmbroideryText}
                        onChange={(e) => setSashEmbroideryText(e.target.value)}
                        placeholder={
                          namedMembers.length > 0
                            ? 'تلقائي حسب اسم كل خريج (أو اكتب نصاً موحداً أو {الاسم} · 2027)'
                            : 'مثال: عبدالله محمد · دفعة 2027'
                        }
                        className="kh-input text-xs sm:text-sm font-bold min-h-[42px]"
                      />
                      {namedMembers.length > 0 && (
                        <div
                          data-testid="step2-member-preview-switcher"
                          className="rounded-xl bg-[#F0E2C6]/75 dark:bg-[#1E2B33]/75 border border-[#DFD2BA] dark:border-[#345E67] p-2 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]">
                            <span className="font-bold text-[#4A4338] dark:text-[#CBD8E0]">
                              {!sashEmbroideryText.trim() || /\{(?:الاسم|اسم_الخريج|name|student)\}/i.test(sashEmbroideryText)
                                ? `معاينة الوشاح باسم الخريج (${effectivePreviewMemberIndex + 1} من ${namedMembers.length}):`
                                : 'أسماء الخريجين المسجلين:'}
                            </span>
                            {sashEmbroideryText.trim() && !/\{(?:الاسم|اسم_الخريج|name|student)\}/i.test(sashEmbroideryText) && (
                              <button
                                type="button"
                                onClick={() => setSashEmbroideryText('')}
                                className="text-[11px] font-bold text-[#A65C1B] dark:text-[#F0A85E] hover:underline cursor-pointer"
                              >
                                عرض أسماء الخريجين تلقائياً
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                            {namedMembers.map((studentName, idx) => {
                              const isActive =
                                idx === effectivePreviewMemberIndex &&
                                (!sashEmbroideryText.trim() || /\{(?:الاسم|اسم_الخريج|name|student)\}/i.test(sashEmbroideryText));
                              return (
                                <button
                                  key={`${studentName}-${idx}`}
                                  type="button"
                                  aria-pressed={isActive}
                                  onClick={() => {
                                    if (
                                      sashEmbroideryText.trim() &&
                                      !/\{(?:الاسم|اسم_الخريج|name|student)\}/i.test(sashEmbroideryText)
                                    ) {
                                      setSashEmbroideryText('');
                                    }
                                    setPreviewMemberIndex(idx);
                                  }}
                                  className={`shrink-0 px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#E08A3C] ${
                                    isActive
                                      ? 'bg-[#1B5363] text-white border-[#1B5363] shadow-2xs'
                                      : 'bg-white/85 dark:bg-[#1E2B33] text-[#1E2B33] dark:text-[#CBD8E0] border-[#DFD2BA] dark:border-[#345E67] hover:border-[#8A6B3E]'
                                  }`}
                                >
                                  <span
                                    className={`text-[10px] font-black tabular-nums ${
                                      isActive ? 'text-[#F0A85E]' : 'text-[#8A7963] dark:text-[#8CA0AC]'
                                    }`}
                                  >
                                    {idx + 1}.
                                  </span>
                                  <span>{studentName}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                        لون خيط التطريز
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          value={threadColor}
                          onChange={(e) => setThreadColor(e.target.value)}
                          placeholder="مثال: ذهبي، فضي، عنابي..."
                          className="kh-input text-xs sm:text-sm font-bold pl-10 min-h-[42px]"
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-black/20 dark:border-white/25 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          style={{ backgroundColor: resolvedThread.hex }}
                          title={resolvedThread.label}
                          aria-hidden="true"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                        اسم الجهة / الدفعة (اختياري)
                      </label>
                      <input
                        type="text"
                        value={batchName}
                        onChange={(e) => setBatchName(e.target.value)}
                        placeholder="مثال: جامعة الملك سعود - هندسة"
                        className="kh-input text-xs sm:text-sm font-bold min-h-[42px]"
                      />
                    </div>
                  </div>
                </section>

                {/* Detailed Tailoring Controls: Cap, Tassel, Sash, Trim, Robe Cut, Sleeves, Collar */}
                <GraduationDesignControls
                  components={components}
                  design={design}
                  onChangeDesign={handleChangeDesign}
                  onApplyPreset={(preset) => {
                    setDesign(resolveGraduationDesign(preset.design));
                    if (preset.threadColor && !threadColor.trim()) {
                      setThreadColor(preset.threadColor);
                    }
                  }}
                  onFocusZoom={handleFocusPreviewZoom}
                />
              </div>
            </div>
          )}

          {/* STEP 3: القماش */}
          {currentStep === 3 && (
            <section className={`${ORDER_MODAL_CARD_CLASS} space-y-4`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#D1BC8E]/55 dark:border-[#345E67]">
                <div>
                  <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#E08A3C] dark:text-[#F0A85E]" />
                    <span>الخطوة 3: القماش والمصدر</span>
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-[#A9B7C0] mt-0.5">
                    حدد إن كان القماش من مخزون المشغل أو قماشاً خارجياً من العميل، وحدد الأمتار أو مكان الحفظ
                  </p>
                </div>

                <SegmentedTabs<'inventory' | 'client_provided'>
                  size="sm"
                  value={fabricSource}
                  onChange={setFabricSource}
                  items={[
                    { id: 'inventory', label: 'من مخزون المشغل' },
                    { id: 'client_provided', label: 'قماش من العميل' },
                  ]}
                />
              </div>

              {fabricSource === 'inventory' ? (
                inventoryFabrics.length > 0 ? (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                        اختر القماش من المخزون
                      </label>
                      <Select
                        value={selectedFabricId}
                        onChange={(e) => {
                          setSelectedFabricId(e.target.value);
                          setSelectedFabricColorId('');
                          setSelectedFabricColorName('');
                          setSelectedFabricColorHex('');
                        }}
                      >
                        <option value="">— اختر قماشاً من المخزون —</option>
                        {inventoryFabrics.map((fab) => (
                          <option key={fab.id} value={fab.id}>
                            {fab.name} {fab.color ? `(${fab.color})` : ''} — المتوفر: {fab.quantity}{' '}
                            {fab.unit || 'متر'}
                            {fab.location ? ` · رف: ${fab.location}` : ''}
                          </option>
                        ))}
                      </Select>
                    </div>

                    {selectedInventoryFabric && (
                      <>
                        <div className="p-3.5 bg-[#1B5363]/8 dark:bg-[#1E616B]/25 border border-[#1B5363]/25 dark:border-[#9AC9D6]/35 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs text-[#1E2B33] dark:text-[#F2F4F5]">
                          <div className="min-w-0 flex-1">
                            <span className="font-black block text-sm break-words">
                              القماش المحدد: {selectedInventoryFabric.name}
                            </span>
                            <span className="text-[#1B5363] dark:text-[#9AC9D6] text-xs">
                              اللون:{' '}
                              {(hasRegisteredInventoryColors && selectedFabricColorName) ||
                                selectedInventoryFabric.color ||
                                '—'}{' '}
                              · المكان: {selectedInventoryFabric.location || 'المستودع الرئيسي'}
                            </span>
                          </div>
                          <div className="text-left font-black text-sm text-stone-900 dark:text-white shrink-0 tabular-nums">
                            {selectedInventoryFabric.quantity}{' '}
                            {selectedInventoryFabric.unit || 'متر'} متوفرة
                          </div>
                        </div>

                        <InventoryFabricColorPicker
                          fabric={selectedInventoryFabric}
                          selectedColorId={selectedFabricColorId}
                          selectedColorName={selectedFabricColorName}
                          requestedMeters={Number(fabricMeters) || 0}
                          onSelectColor={handleSelectInventoryFabricColor}
                          title="الألوان المسجلة لهذا القماش في المخزون"
                        />
                      </>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                          الأمتار المستهلكة (اختياري)
                        </label>
                        <input
                          type="number"
                          step="0.25"
                          min="0"
                          value={fabricMeters}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw === '') setFabricMeters('');
                            else {
                              const parsed = parseFloat(raw);
                              if (!Number.isNaN(parsed)) setFabricMeters(Math.max(0, parsed));
                            }
                          }}
                          placeholder="مثال: 3.5"
                          className="kh-input font-bold tabular-nums min-h-[42px]"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                          ملاحظة إضافية للخامة (اختياري)
                        </label>
                        <input
                          type="text"
                          value={fabricDetails}
                          onChange={(e) => setFabricDetails(e.target.value)}
                          placeholder="مثال: كريب للروب + ساتان للوشاح"
                          className="kh-input font-bold min-h-[42px]"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className={`${ORDER_MODAL_INSET_CLASS} p-6 text-center space-y-2 text-xs`}>
                    <p className="font-bold text-stone-700 dark:text-stone-200">
                      لا توجد أقمشة مسجلة في المخزون حالياً.
                    </p>
                    <p className="text-stone-500 dark:text-[#A9B7C0]">
                      يمكنك التحويل إلى «قماش من العميل» لكتابة تفاصيل الخامة يدوياً.
                    </p>
                  </div>
                )
              ) : (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                      تفاصيل القماش / الخامة
                    </label>
                    <input
                      type="text"
                      value={fabricDetails}
                      onChange={(e) => setFabricDetails(e.target.value)}
                      placeholder="مثال: روب كريب أسود مطفي + وشاح ساتان بترولي"
                      className="kh-input font-bold min-h-[42px]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                        أمتار القماش (اختياري)
                      </label>
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        value={fabricMeters}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') setFabricMeters('');
                          else {
                            const parsed = parseFloat(raw);
                            if (!Number.isNaN(parsed)) setFabricMeters(Math.max(0, parsed));
                          }
                        }}
                        placeholder="0"
                        className="kh-input font-bold tabular-nums min-h-[42px]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                        مكان الحفظ بالمشغل (اختياري)
                      </label>
                      <input
                        type="text"
                        value={fabricLocation}
                        onChange={(e) => setFabricLocation(e.target.value)}
                        placeholder="مثال: رف أقمشة التخرج 2"
                        className="kh-input font-bold min-h-[42px]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* STEP 4: السعر والمواعيد */}
          {currentStep === 4 && (
            <section className={`${ORDER_MODAL_CARD_CLASS} space-y-5`}>
              <div className="pb-3 border-b border-[#D1BC8E]/55 dark:border-[#345E67]">
                <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-[#E08A3C] dark:text-[#F0A85E]" />
                  <span>الخطوة 4: السعر، الدفع، والمواعيد</span>
                </h3>
                <p className="text-xs text-stone-500 dark:text-[#A9B7C0] mt-0.5">
                  أدخل السعر والعربون وخصم الكمية إن وُجد، وحدد تاريخ الحفل ومواعيد الاستلام والبروفة والتسليم
                </p>
              </div>

              {/* Financial Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                    إجمالي السعر قبل الخصم ({currency})
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="0.01"
                    value={basePrice}
                    onChange={(e) =>
                      setBasePrice(e.target.value === '' ? '' : Number(e.target.value))
                    }
                    placeholder="0"
                    className="kh-input text-base font-black tabular-nums min-h-[44px]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                    خصم كمية (%)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    step={1}
                    value={bulkDiscountPct}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === '') setBulkDiscountPct('');
                      else {
                        const num = Number(raw);
                        setBulkDiscountPct(
                          Number.isFinite(num) ? Math.min(100, Math.max(0, num)) : ''
                        );
                      }
                    }}
                    placeholder="0"
                    className="kh-input text-base font-black tabular-nums min-h-[44px]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                    العربون / المدفوع ({currency})
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="0.01"
                    disabled={hasExistingPayments}
                    value={deposit}
                    onChange={(e) =>
                      setDeposit(e.target.value === '' ? '' : Number(e.target.value))
                    }
                    placeholder="0"
                    className="kh-input text-base font-black tabular-nums min-h-[44px] disabled:opacity-70"
                  />
                  {hasExistingPayments && (
                    <span className="text-[11px] text-[#6E6557] dark:text-[#8CA0AC] block">
                      يحتوي الطلب على دفعات مسجلة؛ أضف دفعة من نافذة التحصيل.
                    </span>
                  )}
                </div>
              </div>

              {/* Payment Method + Live Summary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                    طريقة الدفع
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {([
                      { id: 'cash', label: 'نقداً', icon: Banknote },
                      { id: 'card', label: 'بطاقة', icon: CreditCard },
                      { id: 'transfer', label: 'تحويل', icon: CreditCard },
                    ] as const).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`min-h-[42px] px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                          paymentMethod === m.id
                            ? 'bg-[#1B5363] text-white border-[#1B5363]'
                            : 'bg-[#FBF3E2] dark:bg-[#1E2B33] text-[#4A4338] dark:text-[#B8C7D0] border-[#D1BC8E] dark:border-[#345E67]'
                        }`}
                      >
                        <m.icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{m.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`${ORDER_MODAL_INSET_CLASS} px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums`}>
                  <div>
                    <span className="text-[#6E6557] dark:text-[#98ACB8] block">الإجمالي النهائي</span>
                    <strong className="text-base font-black text-[#1E2B33] dark:text-white">
                      {finalTotal} {currency}
                    </strong>
                    {discountCalc.appliedPct > 0 && (
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold ms-1.5">
                        (-{discountCalc.discountAmount})
                      </span>
                    )}
                  </div>
                  <div className="text-left">
                    <span className="text-[#6E6557] dark:text-[#98ACB8] block">المتبقي</span>
                    <strong
                      className={`text-base font-black ${
                        remainingAmount > 0
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {remainingAmount} {currency}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Ceremony Date + Safe Start */}
              <div className="pt-3 border-t border-[#D1BC8E]/55 dark:border-[#345E67] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <label className="space-y-1.5 block">
                    <span className="text-xs font-bold text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#E08A3C]" />
                      <span>تاريخ حفل التخرج</span>
                    </span>
                    <input
                      type="date"
                      min="2000-01-01"
                      max="2100-12-31"
                      value={ceremonyDate}
                      onChange={(e) => handleCeremonyDateChange(e.target.value)}
                      className="kh-input w-full px-3 py-2 text-xs font-bold min-h-[42px]"
                    />
                  </label>

                  <label className="space-y-1.5 block">
                    <span className="text-xs font-bold text-stone-700 dark:text-stone-300 block">
                      المرحلة الحالية
                    </span>
                    <Select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as OrderStatus)}
                    >
                      {STAGE_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {(ORDER_STATUS_CONFIG as Record<string, { label?: string }>)[st]?.label || st}
                        </option>
                      ))}
                    </Select>
                  </label>

                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isUrgent}
                    onClick={() => setIsUrgent((v) => !v)}
                    className={`w-full min-h-[42px] px-3 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer transition-colors ${
                      isUrgent
                        ? 'bg-rose-500/12 border-rose-500/40 text-rose-800 dark:text-rose-200'
                        : 'bg-[#FBF3E2] dark:bg-[#1E2B33] border-[#D1BC8E] dark:border-[#345E67] text-[#4A4338] dark:text-[#CBD8E0]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      طلب مستعجل VIP
                    </span>
                    <span>{isUrgent ? 'نعم' : 'لا'}</span>
                  </button>
                </div>

                {safeStartDate && (
                  <div
                    role={isPastSafeStart ? 'status' : undefined}
                    aria-live="polite"
                    className={`rounded-xl px-3.5 py-2.5 flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums ${
                      isPastSafeStart
                        ? 'bg-amber-500/14 border border-amber-500/35 text-amber-900 dark:text-amber-200'
                        : 'bg-[#1B5363]/8 dark:bg-[#9AC9D6]/12 border border-[#1B5363]/18 dark:border-[#9AC9D6]/25 text-[#1B5363] dark:text-[#9AC9D6]'
                    }`}
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>
                      آخر موعد آمن للبدء (قبل الحفل بـ 14 يوماً): <bdi dir="ltr">{safeStartDate}</bdi>
                    </span>
                    {isPastSafeStart && (
                      <span className="font-semibold">
                        — تنبيه لطيف: مضى الموعد الآمن للبدء، يُفضّل البدء سريعاً (لن يمنع ذلك الحفظ).
                      </span>
                    )}
                  </div>
                )}

                <OrderDatesFieldGroup
                  receivedDate={receivedDate}
                  deliveryDate={deliveryDate}
                  onChangeReceivedDate={setReceivedDate}
                  onChangeDeliveryDate={(next) => {
                    setDeliveryDate(next);
                    setIsDeliveryDateManuallySet(next.trim() !== '');
                  }}
                  fittingDate={fittingDate}
                  onChangeFittingDate={setFittingDate}
                  showFittingDate
                />

                {isLateDelivery && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold bg-amber-500/14 border border-amber-500/35 text-amber-900 dark:text-amber-200"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>
                      تنبيه لطيف: موعد التسليم المحدد (<bdi dir="ltr">{deliveryDate}</bdi>) بعد تاريخ الحفل (<bdi dir="ltr">{ceremonyDate}</bdi>) — لن يمنع ذلك الحفظ.
                    </span>
                  </div>
                )}

                <label className="space-y-1.5 block pt-1">
                  <span className="text-xs font-bold text-stone-700 dark:text-stone-300 block">
                    ملاحظات الطلب (اختياري)
                  </span>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="ملاحظات إضافية للورشة أو التطريز..."
                    className="kh-input w-full px-3 py-2 text-xs resize-none"
                  />
                </label>
              </div>
            </section>
          )}

          {/* STEP 5: مراجعة الطلب وتأكيده */}
          {currentStep === 5 && (
            <section className={`${ORDER_MODAL_CARD_CLASS} space-y-4`}>
              <div className="pb-3 border-b border-[#D1BC8E]/55 dark:border-[#345E67]">
                <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>الخطوة 5: مراجعة الطلب وتأكيده</span>
                </h3>
                <p className="text-xs text-stone-500 dark:text-[#A9B7C0] mt-0.5">
                  تأكد من صحة كافة بيانات ومواصفات طلب لبس التخرج قبل الاعتماد والحفظ
                </p>
              </div>

              <div className="space-y-4">
                {/* Full-Width Visual Preview Showcase on Top */}
                <div className="w-full">
                  <GraduationPreviewSVG
                    components={components}
                    design={design}
                    sashEmbroideryText={sashEmbroideryText}
                    threadColor={threadColor}
                    batchName={batchName}
                    quantity={quantity}
                    robeColor={previewRobeColor}
                    sashColor={previewSashColor}
                    onRobeColorChange={setPreviewRobeColor}
                    onSashColorChange={setPreviewSashColor}
                    members={members}
                    activeMemberIndex={effectivePreviewMemberIndex}
                    onActiveMemberIndexChange={setPreviewMemberIndex}
                    showStudioControls={false}
                    wideShowcase
                  />
                </div>

                {/* Details Breakdown Grid Underneath */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs items-start">
                  {/* 1. العميل والمقاسات */}
                  <div className={`p-3 ${ORDER_MODAL_INSET_CLASS} space-y-1`}>
                    <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#D1BC8E]/45 dark:border-[#345E67]">
                      <span className="font-black text-[#1E2B33] dark:text-white">
                        1. العميل والمقاسات
                      </span>
                      <button
                        type="button"
                        onClick={() => handleGoStep(1)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#A65C1B] dark:text-[#F0A85E] hover:underline cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        تعديل
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#5C5346] dark:text-[#A9B7C0]">العميل:</span>
                      <strong className="text-[#1E2B33] dark:text-white">{resolvedClientName || '—'}</strong>
                    </div>
                    {resolvedClientPhone && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#5C5346] dark:text-[#A9B7C0] flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          الجوال:
                        </span>
                        <span dir="ltr" className="font-mono font-bold text-[#1E2B33] dark:text-white tabular-nums">
                          {resolvedClientPhone}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2 tabular-nums">
                      <span className="text-[#5C5346] dark:text-[#A9B7C0]">الكمية واكتمال المقاسات:</span>
                      <strong className="text-[#1E2B33] dark:text-white">
                        {membersAnalysis.completedCount} من {Math.max(1, Math.round(Number(quantity) || 1))} قطعة
                      </strong>
                    </div>
                    {membersAnalysis.missingSizeCount > 0 && (
                      <div className="mt-2 p-2.5 rounded-lg bg-amber-500/10 dark:bg-amber-950/30 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-[11px] space-y-1.5">
                        <div className="flex items-center justify-between gap-2 font-bold">
                          <span className="flex items-center gap-1 text-amber-800 dark:text-amber-300">
                            <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                            يوجد {membersAnalysis.missingSizeCount} خريج بدون مقاس
                          </span>
                          <button
                            type="button"
                            onClick={() => handleGoStep(1)}
                            className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-700 text-white font-bold text-[10.5px] cursor-pointer transition-colors shadow-xs"
                          >
                            تحديد المقاسات
                          </button>
                        </div>
                        {membersAnalysis.missingSizeNamesText && (
                          <p className="text-[10.5px] text-amber-800 dark:text-amber-300/90 leading-relaxed font-medium">
                            الخريجون: {membersAnalysis.missingSizeNamesText}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 2. الموديل والتصميم */}
                  <div className={`p-3 ${ORDER_MODAL_INSET_CLASS} space-y-1`}>
                    <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#D1BC8E]/45 dark:border-[#345E67]">
                      <span className="font-black text-[#1E2B33] dark:text-white">
                        2. الموديل والتصميم والتطريز
                      </span>
                      <button
                        type="button"
                        onClick={() => handleGoStep(2)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#E08A3C] dark:text-[#F0A85E] hover:underline cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        تعديل
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {selectedKitLabels.map((lbl) => (
                        <span
                          key={lbl}
                          className="px-2 py-0.5 rounded-md bg-white/85 dark:bg-[#1E2B33] border border-[#1B5363]/20 dark:border-[#9AC9D6]/30 text-[11px] font-bold text-[#1E2B33] dark:text-white"
                        >
                          {lbl}
                        </span>
                      ))}
                    </div>
                    {(sashEmbroideryText.trim() || namedMembers.length > 0) && (
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[#5C5346] dark:text-[#A9B7C0] shrink-0">نص تطريز الوشاح:</span>
                        <strong className="text-[#1E2B33] dark:text-white text-left break-words">
                          {sashEmbroideryText.trim()
                            ? sashEmbroideryText.trim()
                            : `اسم كل خريج تلقائياً (${namedMembers.length} ${namedMembers.length === 1 ? 'خريج' : 'خريجين'})`}
                        </strong>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#5C5346] dark:text-[#A9B7C0]">لون خيط التطريز:</span>
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#1E2B33] dark:text-white">
                        <span
                          className="w-3 h-3 rounded-full border border-black/15 dark:border-white/25"
                          style={{ backgroundColor: resolvedThread.hex }}
                          aria-hidden="true"
                        />
                        {resolvedThread.label}
                      </span>
                    </div>
                    {batchName.trim() && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#5C5346] dark:text-[#A9B7C0]">الجهة / الدفعة:</span>
                        <strong className="text-[#1E2B33] dark:text-white">{batchName.trim()}</strong>
                      </div>
                    )}
                    {designSummaryItems.length > 0 && (
                      <div className="pt-1.5 mt-1 border-t border-[#D1BC8E]/35 dark:border-[#345E67] grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                        {designSummaryItems.map((item) => (
                          <div key={item.key} className="flex items-center justify-between gap-2">
                            <span className="text-[#5C5346] dark:text-[#A9B7C0]">{item.label}:</span>
                            <strong className="text-[#1E2B33] dark:text-white truncate">{item.value}</strong>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 3. القماش */}
                  <div className={`p-3 ${ORDER_MODAL_INSET_CLASS} space-y-1`}>
                    <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#D1BC8E]/45 dark:border-[#345E67]">
                      <span className="font-black text-[#1E2B33] dark:text-white">3. القماش</span>
                      <button
                        type="button"
                        onClick={() => handleGoStep(3)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#E08A3C] dark:text-[#F0A85E] hover:underline cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        تعديل
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#5C5346] dark:text-[#A9B7C0]">المصدر:</span>
                      <strong className="text-[#1E2B33] dark:text-white">
                        {fabricSource === 'inventory' ? 'من مخزون المشغل' : 'قماش من العميل'}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#5C5346] dark:text-[#A9B7C0]">التفاصيل:</span>
                      <strong className="text-[#1E2B33] dark:text-white truncate max-w-[260px]">
                        {fabricSource === 'inventory' && selectedInventoryFabric
                          ? `${selectedInventoryFabric.name}${selectedFabricColorName ? ` - ${selectedFabricColorName}` : ''}`
                          : fabricDetails.trim() || 'تفصيل لبس تخرج'}
                      </strong>
                    </div>
                    {(typeof fabricMeters === 'number' && fabricMeters > 0) && (
                      <div className="flex items-center justify-between gap-2 tabular-nums">
                        <span className="text-[#5C5346] dark:text-[#A9B7C0]">الأمتار:</span>
                        <strong className="text-[#1E2B33] dark:text-white">{fabricMeters} متر</strong>
                      </div>
                    )}
                    {fabricLocation.trim() && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#5C5346] dark:text-[#A9B7C0]">مكان الحفظ:</span>
                        <strong className="text-[#1E2B33] dark:text-white">{fabricLocation.trim()}</strong>
                      </div>
                    )}
                  </div>

                  {/* 4. السعر والمواعيد */}
                  <div className={`p-3 ${ORDER_MODAL_INSET_CLASS} space-y-1.5 tabular-nums`}>
                    <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#D1BC8E]/45 dark:border-[#345E67]">
                      <span className="font-black text-[#1E2B33] dark:text-white">
                        4. السعر والمواعيد
                      </span>
                      <button
                        type="button"
                        onClick={() => handleGoStep(4)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#E08A3C] dark:text-[#F0A85E] hover:underline cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        تعديل
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#4A4338] dark:text-[#CBD8E0]">
                      <span>الحالة: <strong className="text-[#1E2B33] dark:text-white">{currentStatusLabel}</strong></span>
                      {ceremonyDate && (
                        <span>الحفل: <strong className="text-[#1E2B33] dark:text-white"><bdi dir="ltr">{ceremonyDate}</bdi></strong></span>
                      )}
                      <span>الاستلام: <strong className="text-[#1E2B33] dark:text-white"><bdi dir="ltr">{receivedDate}</bdi></strong></span>
                      {fittingDate && (
                        <span>البروفة: <strong className="text-[#1E2B33] dark:text-white"><bdi dir="ltr">{fittingDate}</bdi></strong></span>
                      )}
                      <span>التسليم: <strong className="text-[#1E2B33] dark:text-white"><bdi dir="ltr">{deliveryDate}</bdi></strong></span>
                    </div>

                    {/* Safe Start Date prominent line */}
                    {safeStartDate && (
                      <div
                        className={`pt-1.5 mt-1 border-t border-[#D1BC8E]/35 dark:border-[#345E67] flex flex-wrap items-center justify-between gap-1.5 text-[11px] ${
                          isPastSafeStart
                            ? 'text-amber-800 dark:text-amber-300 font-bold'
                            : 'text-[#1B5363] dark:text-[#9AC9D6]'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 font-bold">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                          <span>آخر موعد آمن للبدء (قبل الحفل بـ 14 يوماً):</span>
                        </span>
                        <div className="flex items-center gap-1.5 tabular-nums">
                          <strong className="text-[#1E2B33] dark:text-white font-extrabold">
                            <bdi dir="ltr">{safeStartDate}</bdi>
                          </strong>
                          {isPastSafeStart ? (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-amber-500/20 text-amber-900 dark:text-amber-200">
                              مضى الموعد الآمن
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#1B5363]/12 dark:bg-[#9AC9D6]/20 text-[#1B5363] dark:text-[#9AC9D6]">
                              {daysUntilSafeStart !== null ? `متبقي ${daysUntilSafeStart} يوم` : 'موعد آمن'}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Financial Highlight Bar */}
                  <div className="md:col-span-2 p-3 bg-[#1B5363]/8 dark:bg-[#1E616B]/25 rounded-xl border border-[#1B5363]/25 dark:border-[#9AC9D6]/35 flex flex-wrap items-center justify-between gap-2 tabular-nums">
                    <div>
                      <span className="text-stone-600 dark:text-stone-300 block text-[11px]">
                        الإجمالي النهائي / العربون:
                      </span>
                      <strong className="text-stone-900 dark:text-white text-base">
                        {finalTotal.toLocaleString()} {currency}
                      </strong>
                      <span className="text-emerald-700 dark:text-emerald-400 text-xs font-bold ms-2">
                        (المدفوع: {numericDeposit.toLocaleString()} {currency})
                      </span>
                    </div>
                    <div className="text-left">
                      <span className="text-stone-500 dark:text-[#A9B7C0] block text-[11px]">
                        المتبقي:
                      </span>
                      <strong
                        className={`text-base ${
                          remainingAmount > 0
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {remainingAmount.toLocaleString()} {currency}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </ModalShell>
  );
};
