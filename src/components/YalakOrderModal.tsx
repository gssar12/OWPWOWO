import React, { useState, useEffect, useMemo, useCallback, useRef, useDeferredValue } from 'react';
import {
  User,
  Phone,
  Ruler,
  Palette,
  Layers,
  DollarSign,
  Plus,
  Check,
  AlertCircle,
  Shirt,
  Flame,
  Sparkles,
  CheckCircle2,
  ClipboardCheck,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  Client,
  FabricColorVariant,
  InventoryFabric,
  MeasurementUnit,
  Order,
  OrderPaymentRecord,
  OrderStatus,
  ThobeLightingMode,
  YalakDesignDetails,
  YalakMeasurements,
  YalakModelOption,
  User as UserType,
} from '../types';
import {
  DEFAULT_YALAK_MEASUREMENTS,
  YALAK_MEASUREMENT_FIELDS,
  findMatchingClient,
  generateYalakOrderNumber,
  getAllYalakModels,
  saveCustomYalakModel,
} from '../data/yalakModels';
import { normalizeYalakDesign } from '../utils/yalakGeometry';
import {
  findFabricColorMatch,
  getSelectableFabricColors,
  resolveFabricColorTrackingMode,
  validateBatchFabricAndColorStock,
} from '../utils/fabricColors';
import { InventoryFabricColorPicker } from './InventoryFabricColorPicker';
import { YalakPreviewStudio } from './YalakPreviewStudio';
import { YalakCustomizationControls } from './YalakCustomizationControls';
import { GarmentDesignSummary } from './design-options/GarmentDesignSummary';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { getCurrencySymbol } from '../utils/currency';
import { cmToInch, inchToCm } from '../utils/unitConverter';
import { normalizePhoneDigits } from '../utils/phoneUtils';
import { normalizeArabicText } from '../utils/searchUtils';
import { ConfirmDialogModal } from './ui/ConfirmDialogModal';
import {
  Button,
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
  calculateYalakFabricMeters,
  getProjectedInventoryBalance,
} from '../utils/fabricConsumptionCalculator';
import {
  OrderDatesFieldGroup,
  validateOrderDates,
} from './ui/OrderDatesFieldGroup';

interface YalakOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveOrder: (
    orderData: Partial<Order>,
    clientHint?: { existingClientId?: string; name: string; phone: string }
  ) => void;
  existingClients: Client[];
  inventoryFabrics: InventoryFabric[];
  workshopId: string;
  editingOrder?: Order | null;
  repeatOrder?: Order | null;
  preselectedClient?: Client | null;
  initialDesign?: Partial<YalakDesignDetails> | null;
  currentUser?: UserType | null;
}

const YALAK_WIZARD_STEPS = [
  { step: 1, label: 'العميل والمقاسات', shortDesc: 'الاسم والهاتف وأبعاد اليلق' },
  { step: 2, label: 'الموديل والتصميم', shortDesc: 'الموديل والألوان والمعاينة' },
  { step: 3, label: 'القماش', shortDesc: 'المصدر والأمتار' },
  { step: 4, label: 'السعر والمواعيد', shortDesc: 'الحسابات والتسليم' },
  { step: 5, label: 'المراجعة', shortDesc: 'تأكيد وحفظ الطلب' },
];

const YALAK_STATUS_OPTIONS: Array<{ value: OrderStatus; label: string }> = [
  { value: 'received', label: ORDER_STATUS_CONFIG.received.label },
  { value: 'cutting', label: ORDER_STATUS_CONFIG.cutting.label },
  { value: 'sewing', label: ORDER_STATUS_CONFIG.sewing.label },
  { value: 'fitting', label: ORDER_STATUS_CONFIG.fitting.label },
  { value: 'ready', label: ORDER_STATUS_CONFIG.ready.label },
  { value: 'delivered', label: ORDER_STATUS_CONFIG.delivered.label },
  { value: 'cancelled', label: ORDER_STATUS_CONFIG.cancelled.label },
];

export const YalakOrderModal: React.FC<YalakOrderModalProps> = ({
  isOpen,
  onClose,
  onSaveOrder,
  existingClients,
  inventoryFabrics,
  workshopId,
  editingOrder,
  repeatOrder,
  preselectedClient,
  initialDesign,
  currentUser,
}) => {
  const sourceOrder = editingOrder || repeatOrder || null;
  const seedDesign = useMemo(
    () => normalizeYalakDesign(sourceOrder?.yalakDetails || initialDesign),
    [sourceOrder, initialDesign]
  );
  const isEditing = Boolean(editingOrder);
  const isRepeating = Boolean(repeatOrder && !editingOrder);
  const hasExistingRecordedPayments = Boolean(
    isEditing && editingOrder?.payments && editingOrder.payments.length > 0
  );

  const [currentStep, setCurrentStep] = useState(1);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [currencySymbol, setCurrencySymbol] = useState(getCurrencySymbol());

  const stepperScrollRef = useRef<HTMLDivElement>(null);
  const activeStepBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onCurr = () => setCurrencySymbol(getCurrencySymbol());
    window.addEventListener('currencyChange', onCurr);
    return () => window.removeEventListener('currencyChange', onCurr);
  }, []);

  // Extensible Yalak Models
  const [models, setModels] = useState<YalakModelOption[]>(() => getAllYalakModels(workshopId));
  const [showAddModelForm, setShowAddModelForm] = useState(false);
  const [customModelName, setCustomModelName] = useState('');
  const [customModelDesc, setCustomModelDesc] = useState('');
  const [customModelReversible, setCustomModelReversible] = useState(false);

  // Client Selection (Reusing existing clients without duplication)
  const initialMatchedClient = useMemo(() => {
    if (sourceOrder) {
      return (
        findMatchingClient(
          existingClients,
          workshopId,
          sourceOrder.clientId || sourceOrder.customerId,
          sourceOrder.clientPhone
        ) || null
      );
    }
    return preselectedClient || null;
  }, [sourceOrder, preselectedClient, existingClients, workshopId]);

  const [clientMode, setClientMode] = useState<'existing' | 'new'>(() =>
    initialMatchedClient ? 'existing' : 'new'
  );
  const [selectedClientId, setSelectedClientId] = useState<string>(initialMatchedClient?.id || '');
  const [clientSearch, setClientSearch] = useState('');
  const [clientName, setClientName] = useState<string>(
    sourceOrder?.clientName || initialMatchedClient?.name || ''
  );
  const [clientPhone, setClientPhone] = useState<string>(
    sourceOrder?.clientPhone || initialMatchedClient?.phone || ''
  );

  // Auto-detect phone match while in 'new' mode
  const autoPhoneMatch = useMemo(() => {
    if (clientMode !== 'new' || !clientPhone.trim()) return undefined;
    return findMatchingClient(existingClients, workshopId, undefined, clientPhone);
  }, [clientMode, clientPhone, existingClients, workshopId]);

  // Model & Colors
  const [selectedModelId, setSelectedModelId] = useState<string>(
    seedDesign.modelId || 'classic_single'
  );
  const selectedModel = useMemo(
    () => models.find((m) => m.id === selectedModelId) || models[0],
    [models, selectedModelId]
  );

  const [faceOneColor, setFaceOneColor] = useState<string>(
    seedDesign.faceOneColor || '#18181b'
  );
  const [faceOneColorName, setFaceOneColorName] = useState<string>(
    seedDesign.faceOneColorName || 'أسود فحمي'
  );
  const [faceTwoColor, setFaceTwoColor] = useState<string>(
    seedDesign.faceTwoColor || '#c8b294'
  );
  const [faceTwoColorName, setFaceTwoColorName] = useState<string>(
    seedDesign.faceTwoColorName || 'بيج رملي'
  );
  const [visualCustomDetails, setVisualCustomDetails] = useState<YalakDesignDetails>(() =>
    normalizeYalakDesign(seedDesign)
  );
  const [previewActiveFace, setPreviewActiveFace] = useState<1 | 2>(1);
  const [additionalDesignNotes, setAdditionalDesignNotes] = useState<string>(
    seedDesign.additionalNotes || ''
  );

  // Yalak Measurements
  const [measurements, setMeasurements] = useState<YalakMeasurements>(() => {
    const srcM = sourceOrder?.yalakMeasurements || initialMatchedClient?.yalakMeasurements;
    return srcM ? { ...DEFAULT_YALAK_MEASUREMENTS, ...srcM } : { ...DEFAULT_YALAK_MEASUREMENTS };
  });

  // Fabric
  const [fabricSource, setFabricSource] = useState<'inventory' | 'client_provided'>(
    sourceOrder?.fabricSource || (inventoryFabrics.length > 0 ? 'inventory' : 'client_provided')
  );
  const [selectedFabricId, setSelectedFabricId] = useState<string>(() => {
    if (
      sourceOrder?.inventoryFabricId &&
      inventoryFabrics.some((f) => f.id === sourceOrder.inventoryFabricId)
    ) {
      return sourceOrder.inventoryFabricId;
    }
    return inventoryFabrics[0]?.id || '';
  });
  const [selectedFabricColorId, setSelectedFabricColorId] = useState<string>(
    () => sourceOrder?.inventoryFabricColorId || ''
  );
  const [selectedFabricColorName, setSelectedFabricColorName] = useState<string>(
    () =>
      sourceOrder?.inventoryFabricColorName ||
      sourceOrder?.fabricColor ||
      seedDesign.faceOneColorName ||
      ''
  );
  const [selectedFabricColorHex, setSelectedFabricColorHex] = useState<string>(
    () => sourceOrder?.inventoryFabricColorHex || seedDesign.faceOneColor || ''
  );
  const [isMetersManual, setIsMetersManual] = useState<boolean>(Boolean(sourceOrder));
  const [fabricMeters, setFabricMeters] = useState<number | ''>(
    sourceOrder?.inventoryUsedQuantity || sourceOrder?.fabricMeters || 1.5
  );
  const [fabricDetails, setFabricDetails] = useState<string>(
    sourceOrder?.fabricDetails || ''
  );
  const [fabricLocation, setFabricLocation] = useState<string>(
    sourceOrder?.fabricLocation || ''
  );

  // Pricing, Status & Dates
  const [totalPrice, setTotalPrice] = useState<number | ''>(sourceOrder?.totalPrice ?? '');
  const [deposit, setDeposit] = useState<number | ''>(() => {
    if (!isEditing || !editingOrder) return '';
    if (Array.isArray(editingOrder.payments) && editingOrder.payments.length > 0) {
      return parseFloat(
        editingOrder.payments.reduce((s, p) => s + (Number(p.amount) || 0), 0).toFixed(2)
      );
    }
    return editingOrder.deposit ?? '';
  });
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'transfer'>(
    (sourceOrder?.paymentMethod as any) || 'cash'
  );
  const [receivedDate, setReceivedDate] = useState<string>(
    isEditing
      ? editingOrder?.receivedDate || new Date().toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10)
  );
  const [deliveryDate, setDeliveryDate] = useState<string>(
    isEditing
      ? editingOrder?.deliveryDate || new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)
      : new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)
  );
  const [status, setStatus] = useState<OrderStatus>(
    isEditing ? editingOrder?.status || 'received' : 'received'
  );
  const [isUrgent, setIsUrgent] = useState<boolean>(
    isEditing ? Boolean(editingOrder?.isUrgent) : false
  );
  const [orderNotes, setOrderNotes] = useState<string>(sourceOrder?.notes || '');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const draftOrderIdRef = useRef<string>(editingOrder?.id || `ord-ylk-${Date.now()}`);

  // Sync models & reset step when opened
  useEffect(() => {
    if (isOpen) {
      setModels(getAllYalakModels(workshopId));
      setFormError(null);
      setIsSaving(false);
      setCurrentStep(1);
      draftOrderIdRef.current = editingOrder?.id || `ord-ylk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    }
  }, [isOpen, workshopId, editingOrder?.id]);

  // Smooth scroll active step into view in stepper bar
  useEffect(() => {
    if (activeStepBtnRef.current && stepperScrollRef.current) {
      activeStepBtnRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',
      });
    }
  }, [currentStep]);

  const filteredClients = useMemo(() => {
    const q = normalizeArabicText(clientSearch.trim());
    const qDigits = normalizePhoneDigits(clientSearch).replace(/\D/g, '');
    if (!q && !qDigits) return existingClients.slice(0, 30);
    return existingClients
      .filter((c) => {
        const nameMatch = q ? normalizeArabicText(c.name || '').includes(q) : false;
        const phoneDigits = normalizePhoneDigits(c.phone || '').replace(/\D/g, '');
        const phoneMatch = qDigits ? phoneDigits.includes(qDigits) : false;
        return nameMatch || phoneMatch;
      })
      .slice(0, 30);
  }, [existingClients, clientSearch]);

  const liveYalakDesign = useMemo(
    () =>
      normalizeYalakDesign({
        ...visualCustomDetails,
        modelId: selectedModel?.id || 'classic_single',
        modelName: selectedModel?.name || '',
        isReversible: Boolean(selectedModel?.isReversible),
        faceOneColor,
        faceOneColorName,
        faceTwoColor,
        faceTwoColorName,
        additionalNotes: additionalDesignNotes.trim() || undefined,
      }),
    [
      visualCustomDetails,
      selectedModel,
      faceOneColor,
      faceOneColorName,
      faceTwoColor,
      faceTwoColorName,
      additionalDesignNotes,
    ]
  );

  const deferredYalakDesign = useDeferredValue(liveYalakDesign);
  const deferredYalakMeasurements = useDeferredValue(measurements);

  const handleLightingChange = useCallback((mode: ThobeLightingMode) => {
    setVisualCustomDetails((prev) => ({ ...prev, lighting: mode }));
  }, []);

  const handleYalakControlsChange = useCallback(
    (next: YalakDesignDetails) => {
      if (next.modelId && next.modelId !== selectedModelId) {
        setSelectedModelId(next.modelId);
      }
      if (next.faceOneColor !== faceOneColor) {
        setFaceOneColor(next.faceOneColor);
      }
      if (next.faceOneColorName !== faceOneColorName) {
        setFaceOneColorName(next.faceOneColorName);
      }
      if (next.faceTwoColor && next.faceTwoColor !== faceTwoColor) {
        setFaceTwoColor(next.faceTwoColor);
      }
      if (next.faceTwoColorName !== undefined && next.faceTwoColorName !== faceTwoColorName) {
        setFaceTwoColorName(next.faceTwoColorName);
      }
      setVisualCustomDetails(next);
    },
    [selectedModelId, faceOneColor, faceOneColorName, faceTwoColor, faceTwoColorName]
  );

  const hasUserStartedData = useMemo(() => {
    if (currentStep > 1) return true;
    if (clientName.trim() !== '') return true;
    if (clientPhone.trim() !== '') return true;
    if (selectedClientId !== '') return true;
    if (orderNotes.trim() !== '') return true;
    if (isEditing || isRepeating) return true;
    return false;
  }, [currentStep, clientName, clientPhone, selectedClientId, orderNotes, isEditing, isRepeating]);

  const selectedInventoryFabric = inventoryFabrics.find((f) => f.id === selectedFabricId);
  const hasRegisteredInventoryColors =
    fabricSource === 'inventory' &&
    Boolean(selectedInventoryFabric) &&
    resolveFabricColorTrackingMode(selectedInventoryFabric) !== 'none';

  const handleSelectInventoryFabricColor = useCallback((col: FabricColorVariant) => {
    setSelectedFabricColorId(col.id);
    setSelectedFabricColorName(col.name);
    setSelectedFabricColorHex(col.colorHex || '#18181b');
    setFaceOneColor(col.colorHex || '#18181b');
    setFaceOneColorName(col.name);
    setPreviewActiveFace(1);
  }, []);

  useEffect(() => {
    if (fabricSource !== 'inventory' || !selectedInventoryFabric) return;
    if (resolveFabricColorTrackingMode(selectedInventoryFabric) === 'none') {
      if (selectedFabricColorId) setSelectedFabricColorId('');
      return;
    }
    const existingMatch = findFabricColorMatch(
      selectedInventoryFabric,
      selectedFabricColorId,
      selectedFabricColorName
    );
    if (existingMatch && (!existingMatch.isHidden || editingOrder?.inventoryFabricColorId === existingMatch.id)) {
      if (selectedFabricColorId !== existingMatch.id) {
        setSelectedFabricColorId(existingMatch.id);
        setSelectedFabricColorName(existingMatch.name);
        setSelectedFabricColorHex(existingMatch.colorHex || '#18181b');
        setFaceOneColor(existingMatch.colorHex || '#18181b');
        setFaceOneColorName(existingMatch.name);
      }
      return;
    }
    const { colors } = getSelectableFabricColors(
      selectedInventoryFabric,
      editingOrder?.inventoryFabricColorId,
      editingOrder?.inventoryFabricColorName || editingOrder?.fabricColor
    );
    if (colors.length > 0) {
      handleSelectInventoryFabricColor(colors[0]);
    }
  }, [
    fabricSource,
    selectedInventoryFabric,
    selectedFabricColorId,
    selectedFabricColorName,
    editingOrder,
    handleSelectInventoryFabricColor,
  ]);

  const autoYalakMeters = useMemo(
    () =>
      calculateYalakFabricMeters({
        length: measurements.length,
        chest: measurements.chest,
        unit: measurements.unit,
        isReversible: Boolean(selectedModel?.isReversible),
        fabricWidthCm:
          fabricSource === 'inventory' ? selectedInventoryFabric?.fabricWidthCm : undefined,
      }),
    [
      measurements.length,
      measurements.chest,
      measurements.unit,
      selectedModel?.isReversible,
      fabricSource,
      selectedInventoryFabric?.fabricWidthCm,
    ]
  );

  useEffect(() => {
    if (!isOpen || isMetersManual || isEditing) return;
    if (Number(fabricMeters) !== autoYalakMeters) {
      setFabricMeters(autoYalakMeters);
    }
  }, [isOpen, isMetersManual, isEditing, autoYalakMeters, fabricMeters]);

  if (!isOpen) return null;

  const numericTotal = Math.max(0, Number(totalPrice) || 0);
  const numericDeposit = Math.max(0, Number(deposit) || 0);
  const remainingAmount = Math.max(0, parseFloat((numericTotal - numericDeposit).toFixed(2)));
  const unitLabel = measurements.unit === 'inch' ? 'إنش' : 'سم';

  const handleAttemptClose = () => {
    if (hasUserStartedData) {
      setShowExitConfirm(true);
    } else {
      onClose();
    }
  };

  const handleSelectExistingClient = (client: Client) => {
    setClientMode('existing');
    setSelectedClientId(client.id);
    setClientName(client.name);
    setClientPhone(client.phone);
    if (client.yalakMeasurements) {
      setMeasurements({ ...DEFAULT_YALAK_MEASUREMENTS, ...client.yalakMeasurements });
    }
  };

  const handleToggleUnit = (nextUnit: MeasurementUnit) => {
    if (nextUnit === measurements.unit) return;
    const conv = nextUnit === 'cm' ? inchToCm : cmToInch;
    const updated: YalakMeasurements = { ...measurements, unit: nextUnit };
    YALAK_MEASUREMENT_FIELDS.forEach((f) => {
      const val = measurements[f.key];
      if (typeof val === 'number' && !Number.isNaN(val)) {
        updated[f.key] = conv(val);
      }
    });
    setMeasurements(updated);
  };

  const handleMeasurementInput = (
    key: keyof Omit<YalakMeasurements, 'unit' | 'notes'>,
    rawVal: string
  ) => {
    const num = rawVal === '' ? undefined : parseFloat(rawVal);
    setMeasurements((prev) => ({
      ...prev,
      [key]: num !== undefined && Number.isNaN(num) ? undefined : num,
    }));
  };

  const handleAddCustomModel = () => {
    if (!customModelName.trim()) {
      setFormError('يرجى إدخال اسم موديل اليلق الجديد');
      return;
    }
    const created = saveCustomYalakModel(
      {
        name: customModelName.trim(),
        description: customModelDesc.trim() || 'موديل يلق مخصص للمشغل',
        isReversible: customModelReversible,
      },
      workshopId
    );
    const updatedList = getAllYalakModels(workshopId);
    setModels(updatedList);
    setSelectedModelId(created.id);
    setCustomModelName('');
    setCustomModelDesc('');
    setCustomModelReversible(false);
    setShowAddModelForm(false);
    setFormError(null);
  };

  const handleNext = () => {
    setFormError(null);
    if (currentStep === 1) {
      if (!clientName.trim()) {
        setFormError('يرجى تحديد أو إدخال اسم العميل للمتابعة');
        return;
      }
      if (!clientPhone.trim()) {
        setFormError('يرجى إدخال رقم هاتف العميل للمتابعة');
        return;
      }
    }
    if (currentStep === 2) {
      if (!selectedModel) {
        setFormError('يرجى اختيار موديل اليلق');
        return;
      }
      if (!faceOneColorName.trim()) {
        setFormError('يرجى تحديد اسم لون الوجه الأول');
        return;
      }
      if (selectedModel.isReversible && !faceTwoColorName.trim()) {
        setFormError('يرجى تحديد لون الوجه الثاني لموديل السديري ذو الوجهين');
        return;
      }
    }
    if (currentStep === 3 && fabricSource === 'inventory') {
      if (!selectedInventoryFabric) {
        setFormError('يرجى اختيار قماش من المخزون أو التحويل إلى قماش العميل');
        return;
      }
      const parsedMeters = Number(fabricMeters);
      if (fabricMeters === '' || !Number.isFinite(parsedMeters) || parsedMeters <= 0) {
        setFormError('يرجى إدخال عدد الأمتار المستهلكة لليلق');
        return;
      }
      const activeColor = hasRegisteredInventoryColors
        ? findFabricColorMatch(selectedInventoryFabric, selectedFabricColorId, selectedFabricColorName)
        : undefined;
      const check = validateBatchFabricAndColorStock(
        [
          {
            id: editingOrder?.id,
            status,
            fabricSource: 'inventory',
            inventoryFabricId: selectedInventoryFabric.id,
            inventoryFabricColorId: activeColor?.id || selectedFabricColorId || undefined,
            inventoryFabricColorName: activeColor?.name || selectedFabricColorName || faceOneColorName,
            inventoryUsedQuantity: Math.max(0.25, parsedMeters),
            fabricMeters: Math.max(0.25, parsedMeters),
          },
        ],
        editingOrder ? [editingOrder] : [],
        inventoryFabrics
      );
      if (!check.valid) {
        setFormError(check.errorMessage || 'الكمية المطلوبة غير متوفرة في المخزون');
        return;
      }
    }
    if (currentStep === 4) {
      if (numericTotal <= 0) {
        setFormError('يرجى إدخال سعر صحيح أكبر من الصفر');
        return;
      }
      if (numericDeposit > numericTotal) {
        setFormError('لا يمكن أن يتجاوز العربون / المدفوع إجمالي السعر');
        return;
      }
      const stepDateCheck = validateOrderDates(receivedDate, deliveryDate);
      if (!stepDateCheck.valid) {
        setFormError(stepDateCheck.error || 'تاريخ التسليم لا يمكن أن يسبق تاريخ الاستلام');
        return;
      }
    }
    setCurrentStep((prev) => Math.min(YALAK_WIZARD_STEPS.length, prev + 1));
  };

  const handleBack = () => {
    setFormError(null);
    setCurrentStep((prev) => Math.max(1, prev - 1));
  };

  const handleSave = () => {
    if (isSaving) return;
    setFormError(null);

    if (!clientName.trim()) {
      setFormError('يرجى إدخال اسم العميل');
      setCurrentStep(1);
      return;
    }
    if (!clientPhone.trim()) {
      setFormError('يرجى إدخال رقم هاتف العميل');
      setCurrentStep(1);
      return;
    }
    if (!selectedModel) {
      setFormError('يرجى اختيار موديل اليلق');
      setCurrentStep(2);
      return;
    }
    if (!faceOneColorName.trim()) {
      setFormError('يرجى تحديد اسم لون الوجه الأول');
      setCurrentStep(2);
      return;
    }
    if (selectedModel.isReversible && !faceTwoColorName.trim()) {
      setFormError('يرجى تحديد لون الوجه الثاني لموديل السديري ذو الوجهين');
      setCurrentStep(2);
      return;
    }

    // Inventory validation
    const parsedMeters = Number(fabricMeters);
    if (fabricSource === 'inventory') {
      if (!selectedInventoryFabric) {
        setFormError('يرجى اختيار قماش من المخزون أو التحويل إلى قماش العميل');
        setCurrentStep(3);
        return;
      }
      if (fabricMeters === '' || !Number.isFinite(parsedMeters) || parsedMeters <= 0) {
        setFormError('يرجى إدخال عدد الأمتار المستهلكة لليلق');
        setCurrentStep(3);
        return;
      }
      const reqMeters = Math.max(0.25, parsedMeters);
      const activeColor = hasRegisteredInventoryColors
        ? findFabricColorMatch(selectedInventoryFabric, selectedFabricColorId, selectedFabricColorName)
        : undefined;
      const stockCheck = validateBatchFabricAndColorStock(
        [
          {
            id: editingOrder?.id,
            status,
            fabricSource: 'inventory',
            inventoryFabricId: selectedInventoryFabric.id,
            inventoryFabricColorId: activeColor?.id || selectedFabricColorId || undefined,
            inventoryFabricColorName: activeColor?.name || selectedFabricColorName || faceOneColorName,
            inventoryUsedQuantity: reqMeters,
            fabricMeters: reqMeters,
          },
        ],
        editingOrder ? [editingOrder] : [],
        inventoryFabrics
      );
      if (!stockCheck.valid) {
        setFormError(stockCheck.errorMessage || 'الكمية المطلوبة غير متوفرة في المخزون');
        setCurrentStep(3);
        return;
      }
    }

    if (numericTotal <= 0) {
      setFormError('يرجى إدخال سعر صحيح أكبر من الصفر');
      setCurrentStep(4);
      return;
    }
    if (numericDeposit > numericTotal) {
      setFormError('لا يمكن أن يتجاوز العربون / المدفوع إجمالي السعر');
      setCurrentStep(4);
      return;
    }
    const saveDateCheck = validateOrderDates(receivedDate, deliveryDate);
    if (!saveDateCheck.valid) {
      setFormError(saveDateCheck.error || 'تاريخ التسليم لا يمكن أن يسبق تاريخ الاستلام');
      setCurrentStep(4);
      return;
    }

    const matched = findMatchingClient(
      existingClients,
      workshopId,
      clientMode === 'existing' ? selectedClientId : undefined,
      clientPhone.trim()
    );

    const activeInventoryColor =
      fabricSource === 'inventory' && selectedInventoryFabric && hasRegisteredInventoryColors
        ? findFabricColorMatch(selectedInventoryFabric, selectedFabricColorId, selectedFabricColorName)
        : undefined;

    const finalFaceOneColorName = activeInventoryColor?.name || faceOneColorName.trim();
    const finalFaceOneColorHex = activeInventoryColor?.colorHex || faceOneColor || '#18181b';

    const yalakDetails: YalakDesignDetails = normalizeYalakDesign({
      ...visualCustomDetails,
      modelId: selectedModel.id,
      modelName: selectedModel.name,
      isReversible: Boolean(selectedModel.isReversible),
      faceOneColor: finalFaceOneColorHex,
      faceOneColorName: finalFaceOneColorName,
      ...(selectedModel.isReversible
        ? {
            faceTwoColor: faceTwoColor || '#c8b294',
            faceTwoColorName: faceTwoColorName.trim(),
          }
        : {}),
      additionalNotes: additionalDesignNotes.trim() || undefined,
    });

    const displayInvColor = activeInventoryColor?.name || selectedInventoryFabric?.color;
    const resolvedFabricDetails =
      fabricSource === 'inventory' && selectedInventoryFabric
        ? `${selectedInventoryFabric.name}${displayInvColor ? ` (${displayInvColor})` : ''}`
        : fabricDetails.trim() || 'قماش من العميل';

    const resolvedLocation =
      fabricSource === 'inventory' && selectedInventoryFabric
        ? selectedInventoryFabric.location || fabricLocation.trim()
        : fabricLocation.trim();

    const targetId = isEditing && editingOrder ? editingOrder.id : draftOrderIdRef.current;
    const targetOrderNumber =
      isEditing && editingOrder ? editingOrder.orderNumber : generateYalakOrderNumber();

    let nextPayments: OrderPaymentRecord[] | undefined = isEditing
      ? editingOrder?.payments
      : undefined;

    if (!isEditing && numericDeposit > 0) {
      nextPayments = [
        {
          id: `pay-init-${targetId}`,
          orderId: targetId,
          amount: numericDeposit,
          date: receivedDate,
          paymentMethod,
          recordedBy: currentUser?.name || 'محاسب المشغل',
          note: 'عربون تفصيل يلق (سديري)',
          isInitialDeposit: true,
          createdAt: `${receivedDate} 10:00`,
        },
      ];
    } else if (isEditing && editingOrder) {
      const existingPayments = Array.isArray(editingOrder.payments) ? editingOrder.payments : [];
      if (existingPayments.length > 0) {
        nextPayments = existingPayments;
      } else if (numericDeposit > 0) {
        nextPayments = [
          {
            id: `pay-init-${targetId}`,
            orderId: targetId,
            amount: numericDeposit,
            date: receivedDate,
            paymentMethod,
            recordedBy: currentUser?.name || 'محاسب المشغل',
            note: 'عربون تفصيل يلق (سديري)',
            isInitialDeposit: true,
            createdAt: `${receivedDate} 10:00`,
          },
        ];
      }
    }

    const effectivePaid = nextPayments
      ? parseFloat(nextPayments.reduce((s, p) => s + p.amount, 0).toFixed(2))
      : numericDeposit;

    const orderPayload: Partial<Order> = {
      ...(isEditing && editingOrder ? editingOrder : {}),
      id: targetId,
      orderNumber: targetOrderNumber,
      workshopId,
      workshopType: 'thobe',
      customerId: matched?.id || (clientMode === 'existing' ? selectedClientId : undefined),
      clientId: matched?.id || (clientMode === 'existing' ? selectedClientId : undefined),
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      type: 'yalak',
      category: 'yalak',
      garmentType: `يلق (${selectedModel.name})`,
      fabricSource,
      inventoryFabricId: fabricSource === 'inventory' ? selectedInventoryFabric?.id : undefined,
      inventoryFabricName: fabricSource === 'inventory' ? selectedInventoryFabric?.name : undefined,
      inventoryFabricColorId:
        fabricSource === 'inventory' ? activeInventoryColor?.id : undefined,
      inventoryFabricColorName:
        fabricSource === 'inventory' ? activeInventoryColor?.name : undefined,
      inventoryFabricColorHex:
        fabricSource === 'inventory' ? activeInventoryColor?.colorHex : undefined,
      fabricColor:
        fabricSource === 'inventory'
          ? activeInventoryColor?.name || finalFaceOneColorName
          : finalFaceOneColorName,
      inventoryUsedQuantity:
        fabricSource === 'inventory' ? Math.max(0.25, Number(fabricMeters) || 1.5) : undefined,
      fabricDetails: resolvedFabricDetails,
      fabricMeters: Math.max(0.25, Number(fabricMeters) || 1.5),
      fabricLocation: resolvedLocation || undefined,
      status,
      isUrgent,
      receivedDate,
      deliveryDate,
      totalPrice: numericTotal,
      deposit: effectivePaid,
      paidAmount: effectivePaid,
      remainingPrice: Math.max(0, parseFloat((numericTotal - effectivePaid).toFixed(2))),
      paymentMethod,
      payments: nextPayments,
      notes: orderNotes.trim(),
      yalakDetails,
      yalakMeasurements: {
        ...measurements,
        notes: measurements.notes?.trim() || undefined,
      },
    };

    setIsSaving(true);
    try {
      onSaveOrder(orderPayload, {
        existingClientId: matched?.id,
        name: clientName.trim(),
        phone: normalizePhoneDigits(clientPhone).trim(),
      });
    } finally {
      window.setTimeout(() => setIsSaving(false), 500);
    }
  };

  return (
    <>
      <ModalShell
        isOpen={isOpen}
        onClose={handleAttemptClose}
        size="full"
        mobileFullScreen
        closeOnBackdropClick={false}
        headerTone="navy"
        ariaLabelledBy="yalak-modal-title"
        icon={<Shirt className="w-5 h-5 text-[#F0B173]" />}
        title={
          isEditing
            ? `تعديل طلب يلق #${editingOrder?.orderNumber}`
            : isRepeating
            ? `إعادة تفصيل يلق (بمواصفات #${repeatOrder?.orderNumber})`
            : 'طلب تفصيل يلق (سديري) جديد'
        }
        badge={
          isUrgent ? (
            <StatusBadge tone="rose" size="xs" icon={<Flame className="w-3 h-3" />}>
              مستعجل VIP
            </StatusBadge>
          ) : undefined
        }
        subtitle="خطوات مرتبة لتسجيل العميل والمقاسات أولاً ثم الموديل والقماش والسعر"
        headerActions={<OrderUrgentHeaderToggle checked={isUrgent} onChange={setIsUrgent} />}
        bodyClassName={ORDER_MODAL_BODY_CLASS}
        footer={
          <OrderWizardFooter
            currentStep={currentStep}
            totalSteps={YALAK_WIZARD_STEPS.length}
            currentLabel={YALAK_WIZARD_STEPS[currentStep - 1]?.label}
            onBack={handleBack}
            onNext={handleNext}
            onSubmit={handleSave}
            submitLabel={isEditing ? 'حفظ تعديلات اليلق' : 'حفظ وتأكيد الطلب'}
            submitButtonId="btn-save-yalak-order"
            nextVariant="luxury"
            submitVariant="primary"
            isSubmitting={isSaving}
          />
        }
      >
        {/* Horizontal Progress Stepper */}
        <OrderWizardStepper
          steps={YALAK_WIZARD_STEPS}
          currentStep={currentStep}
          onStepClick={(step) => {
            setFormError(null);
            setCurrentStep(step);
          }}
          tone="amber"
          scrollRef={stepperScrollRef}
          activeStepBtnRef={activeStepBtnRef}
        />

        {/* Scrollable Step Content */}
        <div className={ORDER_MODAL_VIEWPORT_CLASS}>
          {isRepeating && repeatOrder && (
            <div className="p-3.5 rounded-2xl border border-[#154A52]/25 dark:border-[#52BFC9]/35 bg-[#154A52]/8 dark:bg-[#1E616B]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#154A52] text-[#F0B173] flex items-center justify-center shrink-0 mt-0.5">
                  <RotateCcw className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-black text-[#171C20] dark:text-white">
                    إعادة تفصيل سريعة من الطلب #{repeatOrder.orderNumber}
                  </p>
                  <p className="text-[11px] text-[#154A52] dark:text-[#78D3DC] mt-0.5 truncate">
                    {selectedModel?.name} · {faceOneColorName} · {fabricDetails}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button variant="outline" size="sm" onClick={() => setCurrentStep(4)}>
                  السعر والمواعيد
                </Button>
                <Button variant="sky" size="sm" onClick={() => setCurrentStep(5)}>
                  المراجعة والحفظ فوراً
                </Button>
              </div>
            </div>
          )}

          {formError && (
            <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-500/40 rounded-2xl text-rose-800 dark:text-rose-200 text-xs font-bold flex items-center justify-between gap-2 shadow-2xs animate-in fade-in duration-150">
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

          {/* STEP 1: الاسم والمقاسات */}
          {currentStep === 1 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start animate-in fade-in duration-150">
              {/* Client Details */}
              <section className={`lg:col-span-5 ${ORDER_MODAL_CARD_CLASS} space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-[#E6EDF2] dark:border-[#243842]">
                  <div className="min-w-0">
                    <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                      <User className="w-4 h-4 text-[#154A52] dark:text-[#78D3DC]" />
                      <span>الخطوة 1: بيانات العميل ومقاسات اليلق</span>
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-[#93A1AA] mt-0.5">
                      حدد العميل وأدخل مقاسات اليلق الأساسية أولاً ثم انتقل لاختيار الموديل والألوان
                    </p>
                  </div>

                  {!isEditing && (
                    <SegmentedTabs<'existing' | 'new'>
                      size="sm"
                      value={clientMode}
                      onChange={(val) => {
                        if (val === 'new') {
                          setClientMode('new');
                          setSelectedClientId('');
                        } else {
                          setClientMode('existing');
                        }
                      }}
                      items={[
                        { id: 'existing', label: 'عميل مسجل', count: existingClients.length },
                        { id: 'new', label: 'عميل جديد +' },
                      ]}
                    />
                  )}
                </div>

                {clientMode === 'existing' && !isEditing && (
                  <div className={`${ORDER_MODAL_INSET_CLASS} p-4 rounded-2xl space-y-3`}>
                    <input
                      type="text"
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      placeholder="ابحث باسم العميل أو رقم الجوال لجلب مقاساته..."
                      className="kh-input text-xs sm:text-sm"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto overscroll-contain pr-0.5">
                      {filteredClients.map((c) => {
                        const active = selectedClientId === c.id;
                        return (
                          <OptionTile
                            key={c.id}
                            selected={active}
                            tone="sky"
                            onClick={() => handleSelectExistingClient(c)}
                            className="p-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-black text-stone-900 dark:text-white truncate">
                                {c.name}
                              </div>
                              <div className="text-[11px] text-stone-500 dark:text-[#93A1AA] tabular-nums" dir="ltr">
                                {c.phone}
                              </div>
                            </div>
                            {c.yalakMeasurements && (
                              <StatusBadge tone="emerald" size="xs">
                                مقاس محفوظ
                              </StatusBadge>
                            )}
                          </OptionTile>
                        );
                      })}
                      {filteredClients.length === 0 && (
                        <div className="sm:col-span-2 lg:col-span-3 text-center py-4 text-xs text-stone-500 dark:text-[#93A1AA]">
                          لا يوجد عملاء مطابقون — يمكنك التحويل إلى "عميل جديد +"
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                      اسم العميل <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="مثال: عبد الله بن فهد المنصور"
                      className="kh-input font-bold"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-xs font-bold text-stone-700 dark:text-stone-300">
                      <Phone className="w-3.5 h-3.5 text-stone-400 dark:text-[#93A1AA] shrink-0" />
                      <span>
                        رقم الجوال <span className="text-rose-600">*</span>
                      </span>
                    </label>
                    <input
                      type="tel"
                      inputMode="tel"
                      dir="ltr"
                      value={clientPhone}
                      onChange={(e) => setClientPhone(normalizePhoneDigits(e.target.value))}
                      placeholder="05XXXXXXXX"
                      className="kh-input font-bold text-right tabular-nums"
                    />
                  </div>
                </div>

                {autoPhoneMatch && (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>
                        هذا الرقم مسجل مسبقاً للعميل ({autoPhoneMatch.name}) — سيتم ربط الطلب بنفس العميل دون تكرار
                      </span>
                    </div>
                    {autoPhoneMatch.yalakMeasurements && (
                      <Button
                        variant="success"
                        size="sm"
                        onClick={() => handleSelectExistingClient(autoPhoneMatch)}
                      >
                        تحميل مقاساته المحفوظة
                      </Button>
                    )}
                  </div>
                )}
              </section>

              {/* Yalak Measurements Right in Step 1 */}
              <section className={`lg:col-span-7 ${ORDER_MODAL_CARD_CLASS} space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-[#E6EDF2] dark:border-[#243842]">
                  <div className="min-w-0">
                    <h4 className="text-sm sm:text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                      <Ruler className="w-4 h-4 text-[#154A52] dark:text-[#78D3DC]" />
                      <span>مقاسات اليلق ({unitLabel})</span>
                    </h4>
                    <p className="text-xs text-stone-500 dark:text-[#93A1AA] mt-0.5">
                      القياسات المعتمدة للسديري الرجالي وتنعكس مباشرة في المعاينة
                    </p>
                  </div>

                  <SegmentedTabs<MeasurementUnit>
                    size="sm"
                    value={measurements.unit}
                    onChange={handleToggleUnit}
                    items={[
                      { id: 'cm', label: 'سم' },
                      { id: 'inch', label: 'إنش' },
                    ]}
                  />
                </div>

                {(() => {
                  const primaryKeys = new Set(['length', 'chest', 'waist', 'shoulder']);
                  const primaryFields = YALAK_MEASUREMENT_FIELDS.filter((f) => primaryKeys.has(f.key));
                  const detailFields = YALAK_MEASUREMENT_FIELDS.filter((f) => !primaryKeys.has(f.key));
                  const filledCount = YALAK_MEASUREMENT_FIELDS.filter((f) => {
                    const val = measurements[f.key];
                    return val !== undefined && val !== null && Number(val) > 0;
                  }).length;

                  const renderField = (field: (typeof YALAK_MEASUREMENT_FIELDS)[number]) => (
                    <div key={field.key} className="space-y-1.5">
                      <label className="block text-xs font-bold text-[#3D352A] dark:text-[#D5C9B4]">
                        {field.label}
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={measurements[field.key] ?? ''}
                          onChange={(e) => handleMeasurementInput(field.key, e.target.value)}
                          placeholder={
                            measurements.unit === 'cm' ? field.placeholderCm : field.placeholderInch
                          }
                          className="kh-input pl-11 font-black tabular-nums"
                        />
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#7A6F5E] dark:text-[#96ABA8] font-bold pointer-events-none">
                          {unitLabel}
                        </span>
                      </div>
                    </div>
                  );

                  return (
                    <div className="space-y-4">
                      <div className="rounded-2xl bg-[#FBF6EB]/70 dark:bg-[#101F21] border border-[#E2D4BA] dark:border-[#263E40] p-3.5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-black text-[#143C42] dark:text-[#98C8C4]">
                            الأبعاد الأساسية
                          </span>
                          <span className="text-[10.5px] font-bold tabular-nums px-2 py-0.5 rounded-md bg-[#EAE0CE]/80 dark:bg-[#1A3033] text-[#7C5623] dark:text-[#DFC48C]">
                            {filledCount} / {YALAK_MEASUREMENT_FIELDS.length} مقاس
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {primaryFields.map(renderField)}
                        </div>
                      </div>

                      <div className="rounded-2xl bg-[#F6EFE2]/55 dark:bg-[#0D1A1C] border border-[#E6DAC4] dark:border-[#23393B] p-3.5 space-y-3">
                        <span className="block text-[11px] font-black text-[#6A6050] dark:text-[#B1BFBC]">
                          تفاصيل القصة والرقبة
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {detailFields.map(renderField)}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                    ملاحظات مقاسات اليلق والبروفة
                  </label>
                  <input
                    type="text"
                    value={measurements.notes || ''}
                    onChange={(e) => setMeasurements((prev) => ({ ...prev, notes: e.target.value }))}
                    placeholder="مثال: توسيع حردة الإبط ليلبس فوق الثوب الشتوي بسهولة..."
                    className="kh-input text-xs sm:text-sm"
                  />
                </div>
              </section>
            </div>
          )}

          {/* STEP 2: الموديل والتصميم (مع المعاينة الحية التفاعلية) */}
          {currentStep === 2 && (
            <div className="animate-in fade-in duration-150">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
                {/* Column 1: Live Interactive Sudairi Preview */}
                <div className="lg:col-span-5 lg:sticky lg:top-0 space-y-3 studio-svg-stage">
                  <YalakPreviewStudio
                    yalakDesign={deferredYalakDesign}
                    measurements={deferredYalakMeasurements}
                    activeFace={previewActiveFace}
                    onActiveFaceChange={setPreviewActiveFace}
                    onLightingChange={handleLightingChange}
                    title="معاينة اليلق الحية"
                    subtitle="تحديث مباشر للون والخامة والأزرار والمقاسات"
                  />
                  <GarmentDesignSummary
                    garment={{ type: 'yalak', design: deferredYalakDesign }}
                    compact
                  />
                </div>

                {/* Column 2: Model, Face Colors & Tailoring Details */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <h3 className="text-sm font-extrabold text-stone-900 dark:text-white flex items-center gap-1.5">
                      <Palette className="w-4 h-4 text-[#154A52] dark:text-[#78D3DC]" />
                      <span>موديل وتفاصيل اليلق</span>
                    </h3>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowAddModelForm((v) => !v)}
                      leftIcon={<Plus className="w-3.5 h-3.5" />}
                    >
                      إضافة موديل جديد
                    </Button>
                  </div>
                  {showAddModelForm && (
                    <div className="p-3.5 rounded-2xl bg-[#154A52]/8 dark:bg-[#1E616B]/25 border border-[#154A52]/25 dark:border-[#52BFC9]/35 space-y-3">
                      <div className="text-xs font-black text-[#154A52] dark:text-[#78D3DC]">
                        تسجيل موديل يلق إضافي للمشغل
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={customModelName}
                          onChange={(e) => setCustomModelName(e.target.value)}
                          placeholder="اسم الموديل (مثال: سديري ياقة مرتفعة)"
                          className="kh-input text-xs"
                        />
                        <input
                          type="text"
                          value={customModelDesc}
                          onChange={(e) => setCustomModelDesc(e.target.value)}
                          placeholder="وصف مختصر للموديل (اختياري)"
                          className="kh-input text-xs"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <label className="flex items-center gap-2 min-h-[40px] sm:min-h-0 text-xs font-bold text-stone-800 dark:text-stone-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={customModelReversible}
                            onChange={(e) => setCustomModelReversible(e.target.checked)}
                            className="w-4 h-4 rounded accent-sky-600"
                          />
                          <span>موديل بوجهين (يتطلب تحديد لون الوجه الثاني)</span>
                        </label>
                        <div className="flex items-center gap-2">
                          <Button variant="ghost" size="sm" onClick={() => setShowAddModelForm(false)}>
                            إلغاء
                          </Button>
                          <Button variant="sky" size="sm" onClick={handleAddCustomModel}>
                            حفظ الموديل
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className={ORDER_MODAL_CARD_CLASS}>
                    <YalakCustomizationControls
                      value={liveYalakDesign}
                      onChange={handleYalakControlsChange}
                      models={models}
                      showModelAndColors={true}
                      compactMode={true}
                      onActiveFaceHint={setPreviewActiveFace}
                      showNotes={true}
                      notesValue={additionalDesignNotes}
                      onNotesChange={setAdditionalDesignNotes}
                      inventoryColorControl={
                        hasRegisteredInventoryColors && selectedInventoryFabric ? (
                          <InventoryFabricColorPicker
                            fabric={selectedInventoryFabric}
                            selectedColorId={selectedFabricColorId}
                            selectedColorName={selectedFabricColorName || faceOneColorName}
                            requestedMeters={Number(fabricMeters) || 0}
                            onSelectColor={handleSelectInventoryFabricColor}
                            title={`ألوان القماش (${selectedInventoryFabric.name})`}
                            compact
                          />
                        ) : undefined
                      }
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: القماش */}
          {currentStep === 3 && (
            <div className={`${ORDER_MODAL_CARD_CLASS} space-y-4 animate-in fade-in duration-150`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6EDF2] dark:border-[#243842]">
                <div>
                  <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#154A52] dark:text-[#78D3DC]" />
                    <span>الخطوة 3: القماش والمصدر</span>
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-[#93A1AA] mt-0.5">
                    تحديد مصدر القماش وخصم أمتاره من مخزون المشغل تلقائياً
                  </p>
                </div>

                <SegmentedTabs<'inventory' | 'client_provided'>
                  size="sm"
                  value={fabricSource}
                  onChange={setFabricSource}
                  items={[
                    { id: 'inventory', label: 'من مخزون المشغل' },
                    { id: 'client_provided', label: 'قماش العميل' },
                  ]}
                />
              </div>

              {fabricSource === 'inventory' ? (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                      اختيار القماش من مخزون المشغل
                    </label>
                    <Select
                      value={selectedFabricId}
                      onChange={(e) => {
                        setSelectedFabricId(e.target.value);
                        const fab = inventoryFabrics.find((f) => f.id === e.target.value);
                        if (fab?.location) setFabricLocation(fab.location);
                      }}
                      className="kh-input font-bold"
                    >
                      {inventoryFabrics.length === 0 && (
                        <option value="">لا توجد أقمشة مسجلة في المخزون</option>
                      )}
                      {inventoryFabrics.map((fab) => (
                        <option key={fab.id} value={fab.id}>
                          {fab.name} {fab.color ? `(${fab.color})` : ''} — المتوفر: {fab.quantity} م{' '}
                          {fab.location ? `· رف: ${fab.location}` : ''}
                        </option>
                      ))}
                    </Select>
                  </div>

                  {selectedInventoryFabric && (
                    <div className="p-3.5 bg-[#154A52]/8 dark:bg-[#1E616B]/25 border border-[#154A52]/25 dark:border-[#52BFC9]/35 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs text-[#171C20] dark:text-[#D0DBE2]">
                      <div className="min-w-0 flex-1">
                        <span className="font-black block text-sm break-words">
                          القماش المحدد: {selectedInventoryFabric.name}
                        </span>
                        <span className="text-[#154A52] dark:text-[#78D3DC] text-xs">
                          اللون: {(hasRegisteredInventoryColors && selectedFabricColorName) || selectedInventoryFabric.color || '—'} · المكان:{' '}
                          {selectedInventoryFabric.location || 'المستودع الرئيسي'}
                        </span>
                      </div>
                      <div className="text-left font-black text-sm text-stone-900 dark:text-white shrink-0 tabular-nums">
                        {selectedInventoryFabric.quantity} {selectedInventoryFabric.unit || 'متر'} متوفرة
                      </div>
                    </div>
                  )}

                  {selectedInventoryFabric && (
                    <InventoryFabricColorPicker
                      fabric={selectedInventoryFabric}
                      selectedColorId={selectedFabricColorId}
                      selectedColorName={selectedFabricColorName || faceOneColorName}
                      requestedMeters={Number(fabricMeters) || 0}
                      onSelectColor={handleSelectInventoryFabricColor}
                      title="الألوان المسجلة لهذا القماش في المخزون"
                    />
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                          عدد الأمتار المستهلكة لليلق
                        </label>
                        {!isMetersManual && !isEditing ? (
                          <span className="text-[11px] font-bold text-[#154A52] dark:text-[#78D3DC] tabular-nums">
                            تلقائي ({autoYalakMeters} م)
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setIsMetersManual(false);
                              setFabricMeters(autoYalakMeters);
                            }}
                            className="text-[11px] font-black text-[#CC7233] hover:underline cursor-pointer tabular-nums"
                          >
                            حساب تلقائي ({autoYalakMeters} م)
                          </button>
                        )}
                      </div>
                      <input
                        type="number"
                        step="0.25"
                        min="0.25"
                        value={fabricMeters}
                        onChange={(e) => {
                          setIsMetersManual(true);
                          const raw = e.target.value;
                          if (raw === '') {
                            setFabricMeters('');
                          } else {
                            const parsed = parseFloat(raw);
                            if (!Number.isNaN(parsed)) setFabricMeters(Math.max(0, parsed));
                          }
                        }}
                        className="kh-input font-bold tabular-nums"
                      />
                      {selectedInventoryFabric && (() => {
                        const proj = getProjectedInventoryBalance({
                          fabric: selectedInventoryFabric,
                          colorId: selectedFabricColorId,
                          colorName: selectedFabricColorName || faceOneColorName,
                          requestedMeters: Number(fabricMeters) || 0,
                          existingOrder: editingOrder,
                        });
                        if (!proj) return null;
                        return (
                          <p
                            className={`text-xs font-bold tabular-nums ${
                              proj.isShortage
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {proj.isShortage
                              ? `عجز بالمخزون: المتاح ${proj.effectiveAvailable} ${proj.unit}`
                              : `المتبقي بالمخزون بعد الحفظ: ${proj.remainingAfterSave} ${proj.unit}`}
                          </p>
                        );
                      })()}
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                        مكان القماش بالمشغل
                      </label>
                      <input
                        type="text"
                        value={fabricLocation}
                        onChange={(e) => setFabricLocation(e.target.value)}
                        placeholder="مثال: رف ب-3 - طاولة القص"
                        className="kh-input font-bold"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                      وصف ونوع قماش العميل
                    </label>
                    <input
                      type="text"
                      value={fabricDetails}
                      onChange={(e) => setFabricDetails(e.target.value)}
                      placeholder="مثال: جوخ كشميري / صوف ياباني"
                      className="kh-input font-bold"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                          أمتار قطعة العميل
                        </label>
                        {!isMetersManual && !isEditing ? (
                          <span className="text-[11px] font-bold text-[#154A52] dark:text-[#78D3DC] tabular-nums">
                            تلقائي ({autoYalakMeters} م)
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setIsMetersManual(false);
                              setFabricMeters(autoYalakMeters);
                            }}
                            className="text-[11px] font-black text-[#CC7233] hover:underline cursor-pointer tabular-nums"
                          >
                            حساب تلقائي ({autoYalakMeters} م)
                          </button>
                        )}
                      </div>
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        value={fabricMeters}
                        onChange={(e) => {
                          setIsMetersManual(true);
                          const raw = e.target.value;
                          if (raw === '') {
                            setFabricMeters('');
                          } else {
                            const parsed = parseFloat(raw);
                            if (!Number.isNaN(parsed)) setFabricMeters(Math.max(0, parsed));
                          }
                        }}
                        className="kh-input font-bold tabular-nums"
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
                        placeholder="مثال: علاقة رقم 12"
                        className="kh-input font-bold"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: السعر والدفع والمواعيد */}
          {currentStep === 4 && (
            <div className={`${ORDER_MODAL_CARD_CLASS} space-y-4 animate-in fade-in duration-150`}>
              <div className="pb-3 border-b border-[#E6EDF2] dark:border-[#243842]">
                <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-[#154A52] dark:text-[#78D3DC]" />
                  <span>الخطوة 4: السعر، الدفع، والمواعيد</span>
                </h3>
                <p className="text-xs text-stone-500 dark:text-[#93A1AA] mt-0.5">
                  إدارة المبالغ المالية والعربون ومواعيد الاستلام والتسليم وحالة التنفيذ
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                    إجمالي السعر <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.5"
                      value={totalPrice}
                      onChange={(e) =>
                        setTotalPrice(e.target.value === '' ? '' : parseFloat(e.target.value))
                      }
                      className="kh-input pl-11 text-base font-black tabular-nums"
                    />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-stone-500 dark:text-[#93A1AA] font-bold">
                      {currencySymbol}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                    العربون / المدفوع مقدماً
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.5"
                      value={deposit}
                      disabled={hasExistingRecordedPayments}
                      readOnly={hasExistingRecordedPayments}
                      onChange={(e) => {
                        if (hasExistingRecordedPayments) return;
                        setDeposit(e.target.value === '' ? '' : Math.max(0, parseFloat(e.target.value) || 0));
                      }}
                      className={`kh-input pl-11 text-base font-black text-emerald-700 dark:text-emerald-400 tabular-nums ${
                        hasExistingRecordedPayments ? 'opacity-70 cursor-not-allowed' : ''
                      }`}
                    />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-stone-500 dark:text-[#93A1AA] font-bold">
                      {currencySymbol}
                    </span>
                  </div>
                  {!hasExistingRecordedPayments && numericTotal > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-1">
                      <button
                        type="button"
                        onClick={() => setDeposit(0)}
                        className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-[#EDF2F6] dark:bg-[#0C161D] hover:bg-[#DCE5EC] text-[11px] font-bold text-[#525E68] dark:text-[#A6B6C0] cursor-pointer"
                      >
                        بدون (0)
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeposit(parseFloat((numericTotal * 0.5).toFixed(2)))}
                        className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-[#EDF2F6] dark:bg-[#0C161D] hover:bg-[#DCE5EC] text-[11px] font-bold text-[#154A52] dark:text-[#78D3DC] cursor-pointer"
                      >
                        نصف (50%)
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeposit(numericTotal)}
                        className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                      >
                        كامل المبلغ
                      </button>
                    </div>
                  )}
                  {hasExistingRecordedPayments && (
                    <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                      مقفل لأن لهذا الطلب دفعات مسجلة؛ لتعديل الدفعات استخدم سجل التحصيل وسندات القبض.
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                    المبلغ المتبقي
                  </label>
                  <div className="min-h-[44px] px-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/35 rounded-xl flex items-center justify-between text-base font-black text-amber-900 dark:text-amber-300 tabular-nums">
                    <span>{remainingAmount.toLocaleString()}</span>
                    <span className="text-xs font-bold text-amber-700 dark:text-amber-400">
                      {currencySymbol}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                  طريقة سداد الدفعة المقدمة
                </label>
                <div className="grid grid-cols-1 xs:grid-cols-3 gap-2.5">
                  {[
                    { id: 'cash', label: 'نقداً (كاش)' },
                    { id: 'card', label: 'بطاقة / مدى' },
                    { id: 'transfer', label: 'تحويل بنكي' },
                  ].map((m) => (
                    <OptionTile
                      key={m.id}
                      selected={paymentMethod === m.id}
                      tone="sky"
                      onClick={() => setPaymentMethod(m.id as any)}
                      className="p-3 !text-center text-xs font-bold"
                    >
                      {m.label}
                    </OptionTile>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-[#E6EDF2] dark:border-[#243842] space-y-3.5">
                <OrderDatesFieldGroup
                  receivedDate={receivedDate}
                  deliveryDate={deliveryDate}
                  onChangeReceivedDate={setReceivedDate}
                  onChangeDeliveryDate={setDeliveryDate}
                  quickPresetDays={[3, 5, 10]}
                />

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                    حالة الطلب
                  </label>
                  <Select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as OrderStatus)}
                    className="kh-input text-xs font-bold"
                  >
                    {YALAK_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                  ملاحظات وتعليمات الخياط أو العميل
                </label>
                <textarea
                  rows={2}
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="ملاحظات للخياط أو العميل..."
                  className="kh-input !min-h-[72px] text-xs sm:text-sm resize-none"
                />
              </div>
            </div>
          )}

          {/* STEP 5: مراجعة الطلب وتأكيده */}
          {currentStep === 5 && (
            <div className={`${ORDER_MODAL_CARD_CLASS} space-y-4 animate-in fade-in duration-150`}>
              <div className="pb-3 border-b border-[#E6EDF2] dark:border-[#243842]">
                <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>الخطوة 5: مراجعة الطلب وتأكيده</span>
                </h3>
                <p className="text-xs text-stone-500 dark:text-[#93A1AA] mt-0.5">
                  تأكد من صحة كافة بيانات ومواصفات طلب اليلق قبل الاعتماد والحفظ
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Visual Final Preview Card */}
                <div className="bg-[#FBF6EB] dark:bg-[#112022] border border-[#DFD2BA] dark:border-[#2C4547] rounded-2xl p-3.5 flex flex-col items-center justify-start text-center overflow-hidden shadow-[0_6px_22px_rgba(20,60,66,0.06)]">
                  <div className="w-full h-56 sm:h-64 flex items-center justify-center mb-3">
                    <YalakPreviewStudio
                      compact
                      initialLayerMode="yalak_only"
                      showControls={false}
                      showSummary={false}
                      yalakDesign={liveYalakDesign}
                      measurements={measurements}
                      activeFace={previewActiveFace}
                      className="w-full h-full"
                    />
                  </div>
                  <h4 className="font-extrabold text-sm sm:text-base text-[#122628] dark:text-[#FBF6EB]">
                    {selectedModel?.name}
                  </h4>
                  <p className="text-xs text-[#6A6050] dark:text-[#B1BFBC] mt-0.5">
                    {liveYalakDesign.collarName} · {liveYalakDesign.frontOpeningName}
                    {liveYalakDesign.frontOpeningStyle !== 'open_drape' ? ` · ${liveYalakDesign.buttonTypeName}` : ''}
                  </p>
                  <p className="text-[11px] text-[#7A6F5E] dark:text-[#96ABA8] mt-0.5">
                    {liveYalakDesign.pocketName} · {liveYalakDesign.edgeTrimName} · {liveYalakDesign.fabricTypeName}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FDFBF6] dark:bg-[#17292B] border border-[#DFD2BA] dark:border-[#2F494B] text-xs font-bold text-[#122628] dark:text-[#E5DBCA]">
                      <span
                        className="w-3 h-3 rounded-full border border-black/15"
                        style={{ backgroundColor: faceOneColor }}
                      />
                      <span>{faceOneColorName}</span>
                    </div>
                    {selectedModel?.isReversible && (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FDFBF6] dark:bg-[#17292B] border border-[#C8A96E]/60 dark:border-[#C8A96E]/45 text-xs font-bold text-[#7C5623] dark:text-[#DFC48C]">
                        <span
                          className="w-3 h-3 rounded-full border border-black/15"
                          style={{ backgroundColor: faceTwoColor }}
                        />
                        <span>{faceTwoColorName}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Details Breakdown */}
                <div className="md:col-span-2 space-y-3 text-xs">
                  <GarmentDesignSummary
                    title="مواصفات تصميم اليلق المعتمدة"
                    garment={{ type: 'yalak', design: liveYalakDesign }}
                    compact
                  />

                  <div className={`p-3 ${ORDER_MODAL_INSET_CLASS} space-y-1`}>
                    <div className="flex items-center justify-between">
                      <span className="text-stone-500 dark:text-[#93A1AA] font-bold">العميل:</span>
                      <strong className="text-stone-900 dark:text-white text-sm">{clientName}</strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-stone-500 dark:text-[#93A1AA] font-bold">الجوال:</span>
                      <span dir="ltr" className="font-semibold text-stone-900 dark:text-white tabular-nums">
                        {clientPhone}
                      </span>
                    </div>
                  </div>

                  <div className={`p-3 ${ORDER_MODAL_INSET_CLASS} grid grid-cols-2 sm:grid-cols-4 gap-2 text-stone-700 dark:text-stone-300 tabular-nums`}>
                    {YALAK_MEASUREMENT_FIELDS.map((field) => (
                      <div key={field.key}>
                        {field.label}:{' '}
                        <strong className="text-stone-900 dark:text-white">
                          {measurements[field.key] ?? '—'} {unitLabel}
                        </strong>
                      </div>
                    ))}
                  </div>

                  <div className={`p-3 ${ORDER_MODAL_INSET_CLASS} space-y-1 text-stone-700 dark:text-stone-300`}>
                    <div>
                      القماش:{' '}
                      <strong className="text-stone-900 dark:text-white">
                        {fabricSource === 'inventory'
                          ? selectedInventoryFabric?.name || 'غير محدد'
                          : fabricDetails}{' '}
                        ({fabricMeters === '' ? 1.5 : fabricMeters} متر)
                      </strong>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>
                        المصدر:{' '}
                        <strong className="text-stone-900 dark:text-white">
                          {fabricSource === 'inventory' ? 'مخزون المشغل' : 'قماش العميل'}
                        </strong>
                      </span>
                      <span className="text-[#D4DEE5] dark:text-[#3E5358]" aria-hidden="true">·</span>
                      <span>
                        تاريخ الاستلام: <strong className="text-stone-900 dark:text-white tabular-nums">{receivedDate}</strong>
                      </span>
                      <span className="text-[#D4DEE5] dark:text-[#3E5358]" aria-hidden="true">·</span>
                      <span>
                        تاريخ التسليم: <strong className="text-stone-900 dark:text-white tabular-nums">{deliveryDate}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-[#154A52]/8 dark:bg-[#1E616B]/25 rounded-xl border border-[#154A52]/25 dark:border-[#52BFC9]/35 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-stone-600 dark:text-stone-300 block text-[11px]">
                        الإجمالي / العربون:
                      </span>
                      <strong className="text-stone-900 dark:text-white text-base tabular-nums">
                        {numericTotal.toLocaleString()} {currencySymbol}
                      </strong>
                      <span className="text-emerald-700 dark:text-emerald-400 text-xs font-bold mr-2 tabular-nums">
                        (عربون: {numericDeposit.toLocaleString()} {currencySymbol})
                      </span>
                    </div>
                    <div className="text-left">
                      <span className="text-stone-500 dark:text-[#93A1AA] block text-[11px]">
                        المتبقي:
                      </span>
                      <strong className="text-[#154A52] dark:text-[#78D3DC] text-base tabular-nums">
                        {remainingAmount.toLocaleString()} {currencySymbol}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </ModalShell>

      <ConfirmDialogModal
        isOpen={showExitConfirm}
        title="هل تريد الخروج من إنشاء طلب اليلق؟"
        description="قد تفقد البيانات التي أدخلتها إذا أغلقت النافذة الآن."
        confirmLabel="الخروج"
        cancelLabel="متابعة إنشاء الطلب"
        variant="warning"
        onConfirm={() => {
          setShowExitConfirm(false);
          onClose();
        }}
        onCancel={() => setShowExitConfirm(false)}
      />
    </>
  );
};
