import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  CopyCheck,
  Clock,
  Layers,
  Phone,
  Plus,
  RotateCcw,
  Ruler,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  User,
  Wallet,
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
  PantsDesignDetails,
  PantsMeasurements,
  SuitJacketDesignDetails,
  SuitJacketMeasurements,
  SuitOrderDetails,
  SuitVestDesignDetails,
  SuitVestMeasurements,
  User as UserType,
} from '../types';
import {
  DEFAULT_PANTS_MEASUREMENTS,
  PANTS_MEASUREMENT_FIELDS,
  normalizePantsDesign,
} from '../data/pantsOptions';
import {
  DEFAULT_SUIT_JACKET_MEASUREMENTS,
  DEFAULT_SUIT_VEST_MEASUREMENTS,
  SUIT_JACKET_MEASUREMENT_FIELDS,
  SUIT_VEST_MEASUREMENT_FIELDS,
  computeSuitOrderPricing,
  createDefaultSuitOrderDetails,
  deriveSuitOverallStatus,
  generateSuitOrderNumber,
  normalizeSuitJacketDesign,
  normalizeSuitOrderDetails,
  normalizeSuitVestDesign,
} from '../data/suitOptions';
import { findMatchingClient } from '../data/yalakModels';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { getCurrencySymbol, formatNumber } from '../utils/currency';
import { cmToInch, inchToCm } from '../utils/unitConverter';
import {
  findFabricColorMatch,
  getSelectableFabricColors,
  resolveFabricColorTrackingMode,
  validateBatchFabricAndColorStock,
} from '../utils/fabricColors';
import { InventoryFabricColorPicker } from './InventoryFabricColorPicker';
import { PantsPreviewSVG } from './PantsPreviewSVG';
import { PantsCustomizationControls } from './PantsCustomizationControls';
import { SuitJacketPreviewSVG } from './SuitJacketPreviewSVG';
import { FabricWeaveTextureOverlay } from '../utils/fabricTextureAssets';
import { SuitVestPreviewSVG } from './SuitVestPreviewSVG';
import {
  SuitJacketCustomizationControls,
  SuitVestCustomizationControls,
} from './SuitPieceControls';
import { GarmentDesignSummary } from './design-options/GarmentDesignSummary';
import { ConfirmDialogModal } from './ui/ConfirmDialogModal';
import {
  OptionalAccessorySection,
  normalizeOrderAccessory,
} from './ui/OptionalAccessorySection';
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
  calculateSuitFabricMeters,
  getProjectedInventoryBalance,
} from '../utils/fabricConsumptionCalculator';
import {
  OrderDatesFieldGroup,
  validateOrderDates,
} from './ui/OrderDatesFieldGroup';

interface SuitOrderModalProps {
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
  initialDesign?: Partial<SuitOrderDetails> | null;
  currentUser?: UserType | null;
}

const SUIT_WIZARD_STEPS = [
  { step: 1, label: 'العميل والمقاسات', shortDesc: 'العميل وتكوين البدلة والمقاسات' },
  { step: 2, label: 'الموديل والتصميم', shortDesc: 'تصميم ومعاينة الجاكيت والبنطال والصديري' },
  { step: 3, label: 'القماش', shortDesc: 'مصدر القماش والأمتار والمخزون' },
  { step: 4, label: 'السعر والمواعيد', shortDesc: 'الأسعار والعربون وحالة التنفيذ' },
  { step: 5, label: 'المراجعة', shortDesc: 'المعاينة الشاملة واعتماد الطلب' },
];

const SUIT_STATUS_OPTIONS: Array<{ value: OrderStatus; label: string }> = [
  { value: 'received', label: ORDER_STATUS_CONFIG.received.label },
  { value: 'cutting', label: ORDER_STATUS_CONFIG.cutting.label },
  { value: 'sewing', label: ORDER_STATUS_CONFIG.sewing.label },
  { value: 'fitting', label: ORDER_STATUS_CONFIG.fitting.label },
  { value: 'ready', label: ORDER_STATUS_CONFIG.ready.label },
  { value: 'delivered', label: ORDER_STATUS_CONFIG.delivered.label },
  { value: 'cancelled', label: ORDER_STATUS_CONFIG.cancelled.label },
];

export const SuitOrderModal: React.FC<SuitOrderModalProps> = ({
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
  const isEditing = Boolean(editingOrder);
  const isRepeating = Boolean(repeatOrder && !editingOrder);

  const [currentStep, setCurrentStep] = useState(1);
  const [activeMeasPiece, setActiveMeasPiece] = useState<'jacket' | 'pants' | 'vest'>('jacket');
  const [activeDesignPiece, setActiveDesignPiece] = useState<'jacket' | 'pants' | 'vest'>('jacket');
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [currencySymbol, setCurrencySymbol] = useState(getCurrencySymbol());
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const activeStepBtnRef = useRef<HTMLButtonElement>(null);
  const draftOrderIdRef = useRef<string>(editingOrder?.id || `ord-su-${Date.now()}`);

  useEffect(() => {
    const onCurr = () => setCurrencySymbol(getCurrencySymbol());
    window.addEventListener('currencyChange', onCurr);
    return () => window.removeEventListener('currencyChange', onCurr);
  }, []);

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

  const autoPhoneMatch = useMemo(() => {
    if (clientMode !== 'new' || !clientPhone.trim()) return undefined;
    return findMatchingClient(existingClients, workshopId, undefined, clientPhone);
  }, [clientMode, clientPhone, existingClients, workshopId]);

  // Core composite Suit state
  const [suitDetails, setSuitDetails] = useState<SuitOrderDetails>(() => {
    if (sourceOrder?.suitDetails) {
      const normalized = normalizeSuitOrderDetails(
        sourceOrder.suitDetails,
        isEditing ? sourceOrder.status : 'received'
      );
      if (isRepeating) {
        return {
          ...normalized,
          jacket: { ...normalized.jacket, status: 'received' },
          pants: { ...normalized.pants, status: 'received' },
          vest: normalized.vest ? { ...normalized.vest, status: 'received' } : undefined,
        };
      }
      return normalized;
    }

    if (initialDesign) {
      const normalized = normalizeSuitOrderDetails(initialDesign, 'received');
      return {
        ...normalized,
        jacket: { ...normalized.jacket, price: 0 },
        pants: { ...normalized.pants, price: 0 },
        vest: normalized.vest ? { ...normalized.vest, price: 0 } : undefined,
      };
    }

    const base = createDefaultSuitOrderDetails({
      hasVest: false,
      jacketMeasurements: initialMatchedClient?.suitJacketMeasurements || {
        unit: initialMatchedClient?.measurements?.unit || 'cm',
        chest: initialMatchedClient?.measurements?.chest,
        shoulder: initialMatchedClient?.measurements?.shoulder,
        waist: initialMatchedClient?.measurements?.waist,
        sleeveLength: initialMatchedClient?.measurements?.sleeveLength,
        length: initialMatchedClient?.measurements?.jacketLength,
      },
      pantsMeasurements: initialMatchedClient?.pantsMeasurements || {
        unit: initialMatchedClient?.measurements?.unit || 'cm',
        waist:
          initialMatchedClient?.measurements?.pantsWaist ??
          initialMatchedClient?.measurements?.waist,
        hips: initialMatchedClient?.measurements?.hips,
        thigh: initialMatchedClient?.measurements?.thighCircumference,
        length: initialMatchedClient?.measurements?.pantsLength,
        hemWidth: initialMatchedClient?.measurements?.pantsHemWidth,
      },
      vestMeasurements: initialMatchedClient?.suitVestMeasurements || {
        unit: initialMatchedClient?.measurements?.unit || 'cm',
        chest: initialMatchedClient?.measurements?.chest,
        shoulder: initialMatchedClient?.measurements?.shoulder,
        waist: initialMatchedClient?.measurements?.waist,
      },
      defaultStatus: 'received',
    });

    return {
      ...base,
      jacket: { ...base.jacket, price: 0 },
      pants: { ...base.pants, price: 0 },
      vest: base.vest ? { ...base.vest, price: 0 } : undefined,
    };
  });

  // Order-level Fabric / Inventory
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
      sourceOrder?.suitDetails?.jacket?.design?.fabricColorName ||
      ''
  );
  const [isMetersManual, setIsMetersManual] = useState<boolean>(Boolean(sourceOrder));
  const [fabricMeters, setFabricMeters] = useState<number | ''>(
    sourceOrder?.inventoryUsedQuantity ||
      sourceOrder?.fabricMeters ||
      ((sourceOrder?.suitDetails?.hasVest ?? initialDesign?.hasVest) ? 4.1 : 3.35)
  );
  const [clearedPriceFields, setClearedPriceFields] = useState<{
    jacket?: boolean;
    pants?: boolean;
    vest?: boolean;
  }>(() => (sourceOrder ? {} : { jacket: true, pants: true, vest: true }));
  const [fabricDetails, setFabricDetails] = useState<string>(
    sourceOrder?.fabricDetails || ''
  );
  const [fabricLocation, setFabricLocation] = useState<string>(sourceOrder?.fabricLocation || '');

  // Order-level Payments & Dates
  const pricingSummary = useMemo(() => computeSuitOrderPricing(suitDetails), [suitDetails]);
  const [deposit, setDeposit] = useState<number | ''>(() => {
    if (isEditing && editingOrder) {
      if (Array.isArray(editingOrder.payments) && editingOrder.payments.length > 0) {
        return parseFloat(
          editingOrder.payments.reduce((s, p) => s + (Number(p.amount) || 0), 0).toFixed(2)
        );
      }
      return editingOrder.deposit ?? '';
    }
    return '';
  });
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'transfer'>(
    (sourceOrder?.paymentMethod as 'cash' | 'card' | 'transfer') || 'cash'
  );
  const [receivedDate, setReceivedDate] = useState<string>(
    isEditing
      ? editingOrder?.receivedDate || new Date().toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10)
  );
  const [fittingDate, setFittingDate] = useState<string>(
    isEditing ? editingOrder?.fittingDate || '' : ''
  );
  const [deliveryDate, setDeliveryDate] = useState<string>(
    isEditing
      ? editingOrder?.deliveryDate || new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10)
      : new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10)
  );
  const [status, setStatus] = useState<OrderStatus>(
    isEditing ? editingOrder?.status || 'received' : 'received'
  );
  const [isUrgent, setIsUrgent] = useState<boolean>(
    isEditing ? Boolean(editingOrder?.isUrgent) : false
  );
  const [orderNotes, setOrderNotes] = useState<string>(sourceOrder?.notes || '');

  useEffect(() => {
    if (isOpen) {
      setCurrentStep(1);
      setFormError(null);
      setShowExitConfirm(false);
      setIsSaving(false);
      draftOrderIdRef.current = editingOrder?.id || `ord-su-${Date.now()}`;
      setIsMetersManual(Boolean(sourceOrder));
      setClearedPriceFields(sourceOrder ? {} : { jacket: true, pants: true, vest: true });
    }
  }, [isOpen, sourceOrder, editingOrder?.id]);

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return existingClients.slice(0, 30);
    return existingClients
      .filter(
        (c) =>
          (c.name || '').toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [existingClients, clientSearch]);

  const selectedInventoryFabric = useMemo(
    () => inventoryFabrics.find((f) => f.id === selectedFabricId) || null,
    [inventoryFabrics, selectedFabricId]
  );

  const autoSuitMeters = useMemo(
    () =>
      calculateSuitFabricMeters({
        jacketLength: suitDetails.jacket.measurements.length,
        sleeveLength: suitDetails.jacket.measurements.sleeveLength,
        chest: suitDetails.jacket.measurements.chest,
        pantsLength: suitDetails.pants.measurements.length,
        hasVest: suitDetails.hasVest,
        unit: suitDetails.jacket.measurements.unit,
        fabricWidthCm:
          fabricSource === 'inventory' ? selectedInventoryFabric?.fabricWidthCm : undefined,
      }),
    [
      suitDetails.jacket.measurements.length,
      suitDetails.jacket.measurements.sleeveLength,
      suitDetails.jacket.measurements.chest,
      suitDetails.jacket.measurements.unit,
      suitDetails.pants.measurements.length,
      suitDetails.hasVest,
      fabricSource,
      selectedInventoryFabric?.fabricWidthCm,
    ]
  );

  useEffect(() => {
    if (!isMetersManual && !isEditing) {
      setFabricMeters(autoSuitMeters);
    }
  }, [autoSuitMeters, isMetersManual, isEditing]);

  const hasRegisteredInventoryColors =
    fabricSource === 'inventory' &&
    Boolean(selectedInventoryFabric) &&
    resolveFabricColorTrackingMode(selectedInventoryFabric) !== 'none';

  const handleSelectInventoryFabricColor = (col: FabricColorVariant) => {
    setSelectedFabricColorId(col.id);
    setSelectedFabricColorName(col.name);
    const colHex = col.colorHex || '#1e293b';
    setSuitDetails((prev) => ({
      ...prev,
      jacket: {
        ...prev.jacket,
        design: normalizeSuitJacketDesign({
          ...prev.jacket.design,
          fabricColor: colHex,
          fabricColorName: col.name,
        }),
      },
      pants: {
        ...prev.pants,
        design: normalizePantsDesign({
          ...prev.pants.design,
          fabricColor: colHex,
          fabricColorName: col.name,
        }),
      },
      vest: prev.vest
        ? {
            ...prev.vest,
            design: normalizeSuitVestDesign({
              ...prev.vest.design,
              fabricColor: colHex,
              fabricColorName: col.name,
            }),
          }
        : undefined,
    }));
  };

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
        handleSelectInventoryFabricColor(existingMatch);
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
  ]);

  // Client selection handler loading Jacket, Pants, and Vest saved measurements cleanly
  const handleSelectExistingClient = (client: Client) => {
    setClientMode('existing');
    setSelectedClientId(client.id);
    setClientName(client.name);
    setClientPhone(client.phone);
    setSuitDetails((prev) => ({
      ...prev,
      jacket: {
        ...prev.jacket,
        measurements: client.suitJacketMeasurements
          ? { ...DEFAULT_SUIT_JACKET_MEASUREMENTS, ...client.suitJacketMeasurements }
          : client.measurements
          ? {
              ...DEFAULT_SUIT_JACKET_MEASUREMENTS,
              unit: client.measurements.unit || 'cm',
              chest: client.measurements.chest,
              shoulder: client.measurements.shoulder,
              waist: client.measurements.waist,
              sleeveLength: client.measurements.sleeveLength,
              length: client.measurements.jacketLength,
            }
          : prev.jacket.measurements,
      },
      pants: {
        ...prev.pants,
        measurements: client.pantsMeasurements
          ? { ...DEFAULT_PANTS_MEASUREMENTS, ...client.pantsMeasurements }
          : client.measurements
          ? {
              ...DEFAULT_PANTS_MEASUREMENTS,
              unit: client.measurements.unit || 'cm',
              waist: client.measurements.pantsWaist ?? client.measurements.waist,
              hips: client.measurements.hips,
              thigh: client.measurements.thighCircumference,
              length: client.measurements.pantsLength,
              hemWidth: client.measurements.pantsHemWidth,
            }
          : prev.pants.measurements,
      },
      vest: prev.vest
        ? {
            ...prev.vest,
            measurements: client.suitVestMeasurements
              ? { ...DEFAULT_SUIT_VEST_MEASUREMENTS, ...client.suitVestMeasurements }
              : prev.vest.measurements,
          }
        : undefined,
    }));
  };

  // Toggle Vest cleanly (updates suggested meters unless user already edited custom)
  const handleToggleVest = (enabled: boolean) => {
    setSuitDetails((prev) => {
      const jacketDesign = normalizeSuitJacketDesign(prev.jacket.design);
      const rawDefaultVest = createDefaultSuitOrderDetails({ hasVest: true }).vest!;
      const existingVest = prev.vest || { ...rawDefaultVest, price: sourceOrder ? rawDefaultVest.price : 0 };
      return {
        ...prev,
        hasVest: enabled,
        vest: enabled
          ? {
              ...existingVest,
              design: normalizeSuitVestDesign({
                ...existingVest.design,
                fabricType: existingVest.design.fabricType || jacketDesign.fabricType,
                fabricTypeName: existingVest.design.fabricTypeName || jacketDesign.fabricTypeName,
                fabricColor: existingVest.design.fabricColor || jacketDesign.fabricColor,
                fabricColorName: existingVest.design.fabricColorName || jacketDesign.fabricColorName,
              }),
            }
          : prev.vest,
      };
    });
    if (enabled && !sourceOrder && !suitDetails.vest) {
      setClearedPriceFields((p) => ({ ...p, vest: true }));
    }
  };

  // Piece measurement unit switchers
  const handleSwitchJacketUnit = (newUnit: MeasurementUnit) => {
    const jm = suitDetails.jacket.measurements;
    if (newUnit === jm.unit) return;
    const next: SuitJacketMeasurements = { ...jm, unit: newUnit };
    for (const f of SUIT_JACKET_MEASUREMENT_FIELDS) {
      const val = jm[f.key];
      if (typeof val === 'number' && !Number.isNaN(val)) {
        next[f.key] = newUnit === 'inch' ? cmToInch(val) : inchToCm(val);
      }
    }
    setSuitDetails((prev) => ({
      ...prev,
      jacket: { ...prev.jacket, measurements: next },
    }));
  };

  const handleSwitchPantsUnit = (newUnit: MeasurementUnit) => {
    const pm = suitDetails.pants.measurements;
    if (newUnit === pm.unit) return;
    const next: PantsMeasurements = { ...pm, unit: newUnit };
    for (const f of PANTS_MEASUREMENT_FIELDS) {
      const val = pm[f.key];
      if (typeof val === 'number' && !Number.isNaN(val)) {
        next[f.key] = newUnit === 'inch' ? cmToInch(val) : inchToCm(val);
      }
    }
    setSuitDetails((prev) => ({
      ...prev,
      pants: { ...prev.pants, measurements: next },
    }));
  };

  const handleSwitchVestUnit = (newUnit: MeasurementUnit) => {
    const vm = suitDetails.vest?.measurements;
    if (!vm || newUnit === vm.unit) return;
    const next: SuitVestMeasurements = { ...vm, unit: newUnit };
    for (const f of SUIT_VEST_MEASUREMENT_FIELDS) {
      const val = vm[f.key];
      if (typeof val === 'number' && !Number.isNaN(val)) {
        next[f.key] = newUnit === 'inch' ? cmToInch(val) : inchToCm(val);
      }
    }
    setSuitDetails((prev) => ({
      ...prev,
      vest: prev.vest ? { ...prev.vest, measurements: next } : undefined,
    }));
  };

  const handleSyncPantsToJacketCloth = () => {
    const jd = normalizeSuitJacketDesign(suitDetails.jacket.design);
    const matchingFabricType =
      jd.fabricType === 'wool_suiting'
        ? 'wool_suiting'
        : jd.fabricType === 'linen_blend'
        ? 'linen_summer'
        : jd.fabricType === 'tropical_wool'
        ? 'tropical_light'
        : suitDetails.pants.design.fabricType;
    setSuitDetails((prev) => ({
      ...prev,
      pants: {
        ...prev.pants,
        design: normalizePantsDesign({
          ...prev.pants.design,
          fabricType: matchingFabricType,
          fabricColor: jd.fabricColor,
          fabricColorName: jd.fabricColorName,
        }),
        fabricDetails: `${jd.fabricTypeName} — ${jd.fabricColorName}`,
      },
    }));
  };

  const handleSyncVestToJacketCloth = () => {
    const jd = normalizeSuitJacketDesign(suitDetails.jacket.design);
    setSuitDetails((prev) => ({
      ...prev,
      vest: prev.vest
        ? {
            ...prev.vest,
            design: normalizeSuitVestDesign({
              ...prev.vest.design,
              fabricType: jd.fabricType,
              fabricTypeName: jd.fabricTypeName,
              fabricColor: jd.fabricColor,
              fabricColorName: jd.fabricColorName,
            }),
            fabricDetails: `${jd.fabricTypeName} — ${jd.fabricColorName}`,
          }
        : undefined,
    }));
  };

  const handleUpdatePieceStatus = (piece: 'jacket' | 'pants' | 'vest', nextPieceStatus: OrderStatus) => {
    setSuitDetails((prev) => {
      const next: SuitOrderDetails = {
        ...prev,
        jacket: piece === 'jacket' ? { ...prev.jacket, status: nextPieceStatus } : prev.jacket,
        pants: piece === 'pants' ? { ...prev.pants, status: nextPieceStatus } : prev.pants,
        vest:
          prev.vest && piece === 'vest'
            ? { ...prev.vest, status: nextPieceStatus }
            : prev.vest,
      };
      setStatus(deriveSuitOverallStatus(next));
      return next;
    });
  };

  useEffect(() => {
    if (!suitDetails.hasVest) {
      if (activeMeasPiece === 'vest') setActiveMeasPiece('jacket');
      if (activeDesignPiece === 'vest') setActiveDesignPiece('jacket');
    }
  }, [suitDetails.hasVest, activeMeasPiece, activeDesignPiece]);

  const numTotalPrice = pricingSummary.effectiveTotal;
  const numDeposit = typeof deposit === 'number' && !Number.isNaN(deposit) ? Math.max(0, deposit) : 0;
  const remainingPreview = Math.max(0, parseFloat((numTotalPrice - numDeposit).toFixed(2)));

  const validateStep = (targetStep: number): boolean => {
    setFormError(null);
    if (currentStep === 1 && targetStep > 1) {
      if (!clientName.trim()) {
        setFormError('يرجى إدخال اسم العميل أو اختيار عميل مسجل');
        return false;
      }
      if (!clientPhone.trim()) {
        setFormError('يرجى إدخال رقم جوال العميل');
        return false;
      }
    }
    if (currentStep === 3 && targetStep > 3) {
      if (fabricSource === 'inventory' && selectedInventoryFabric) {
        const parsedMeters = typeof fabricMeters === 'number' ? fabricMeters : Number(fabricMeters);
        if (fabricMeters === '' || !Number.isFinite(parsedMeters) || parsedMeters <= 0) {
          setFormError('يرجى إدخال عدد الأمتار المطلوبة للبدلة من المخزون');
          return false;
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
              inventoryFabricColorName:
                activeColor?.name ||
                selectedFabricColorName ||
                suitDetails.jacket.design.fabricColorName,
              inventoryUsedQuantity: parsedMeters,
              fabricMeters: parsedMeters,
            },
          ],
          editingOrder ? [editingOrder] : [],
          inventoryFabrics
        );
        if (!check.valid) {
          setFormError(check.errorMessage || 'الكمية المطلوبة تتجاوز المتاح في المخزون');
          return false;
        }
      }
    }
    if (currentStep === 4 && targetStep > 4) {
      if (numTotalPrice <= 0) {
        setFormError('يرجى إدخال سعر البدلة أو أسعار القطع');
        return false;
      }
      if (numDeposit > numTotalPrice) {
        setFormError('مبلغ العربون لا يمكن أن يتجاوز إجمالي سعر البدلة');
        return false;
      }
      const stepDateCheck = validateOrderDates(receivedDate, deliveryDate, fittingDate);
      if (!stepDateCheck.valid) {
        setFormError(stepDateCheck.error || 'تاريخ التسليم لا يمكن أن يسبق تاريخ الاستلام');
        return false;
      }
    }
    return true;
  };

  const handleGoStep = (target: number) => {
    if (target > currentStep && !validateStep(target)) return;
    setFormError(null);
    setCurrentStep(target);
  };

  const handleSubmit = () => {
    if (isSaving) return;
    setFormError(null);
    if (!clientName.trim() || !clientPhone.trim()) {
      setFormError('بيانات العميل غير مكتملة');
      setCurrentStep(1);
      return;
    }
    if (numTotalPrice <= 0) {
      setFormError('يرجى تحديد سعر صحيح للبدلة');
      setCurrentStep(4);
      return;
    }
    if (numDeposit > numTotalPrice) {
      setFormError('العربون يتجاوز إجمالي السعر');
      setCurrentStep(4);
      return;
    }
    const saveDateCheck = validateOrderDates(receivedDate, deliveryDate, fittingDate);
    if (!saveDateCheck.valid) {
      setFormError(saveDateCheck.error || 'تاريخ التسليم لا يمكن أن يسبق تاريخ الاستلام');
      setCurrentStep(4);
      return;
    }
    if (fabricSource === 'inventory' && selectedInventoryFabric) {
      const parsedMeters = typeof fabricMeters === 'number' ? fabricMeters : Number(fabricMeters);
      if (fabricMeters === '' || !Number.isFinite(parsedMeters) || parsedMeters <= 0) {
        setFormError('يرجى إدخال عدد الأمتار المطلوبة للبدلة من المخزون');
        setCurrentStep(3);
        return;
      }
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
            inventoryFabricColorName:
              activeColor?.name ||
              selectedFabricColorName ||
              suitDetails.jacket.design.fabricColorName,
            inventoryUsedQuantity: parsedMeters,
            fabricMeters: parsedMeters,
          },
        ],
        editingOrder ? [editingOrder] : [],
        inventoryFabrics
      );
      if (!stockCheck.valid) {
        setFormError(stockCheck.errorMessage || 'الكمية المطلوبة تتجاوز المتاح في المخزون');
        setCurrentStep(3);
        return;
      }
    }

    const matchedClient = findMatchingClient(
      existingClients,
      workshopId,
      clientMode === 'existing' ? selectedClientId : undefined,
      clientPhone.trim()
    );

    const targetOrderId = editingOrder?.id || draftOrderIdRef.current;
    const targetOrderNumber = editingOrder?.orderNumber || generateSuitOrderNumber();
    const cleanMeters = Math.max(
      0.5,
      Number(fabricMeters) || autoSuitMeters || (suitDetails.hasVest ? 4.1 : 3.35)
    );

    const activeInventoryColor =
      fabricSource === 'inventory' && selectedInventoryFabric && hasRegisteredInventoryColors
        ? findFabricColorMatch(selectedInventoryFabric, selectedFabricColorId, selectedFabricColorName)
        : undefined;

    const jacketNormRaw = normalizeSuitJacketDesign(suitDetails.jacket.design);
    const pantsNormRaw = normalizePantsDesign(suitDetails.pants.design);
    const vestNormRaw = suitDetails.hasVest && suitDetails.vest
      ? normalizeSuitVestDesign(suitDetails.vest.design)
      : undefined;

    const jacketNorm = activeInventoryColor
      ? normalizeSuitJacketDesign({
          ...jacketNormRaw,
          fabricColor: activeInventoryColor.colorHex || jacketNormRaw.fabricColor,
          fabricColorName: activeInventoryColor.name,
        })
      : jacketNormRaw;
    const pantsNorm = activeInventoryColor
      ? normalizePantsDesign({
          ...pantsNormRaw,
          fabricColor: activeInventoryColor.colorHex || pantsNormRaw.fabricColor,
          fabricColorName: activeInventoryColor.name,
        })
      : pantsNormRaw;
    const vestNorm = vestNormRaw
      ? activeInventoryColor
        ? normalizeSuitVestDesign({
            ...vestNormRaw,
            fabricColor: activeInventoryColor.colorHex || vestNormRaw.fabricColor,
            fabricColorName: activeInventoryColor.name,
          })
        : vestNormRaw
      : undefined;

    const displayInvColor = activeInventoryColor?.name || selectedInventoryFabric?.color;
    const resolvedFabricDetails =
      fabricSource === 'inventory' && selectedInventoryFabric
        ? `${selectedInventoryFabric.name}${displayInvColor ? ` (${displayInvColor})` : ''}`
        : fabricDetails.trim() || `${jacketNorm.fabricTypeName} — ${jacketNorm.fabricColorName}`;

    const finalSuitDetails = normalizeSuitOrderDetails(
      {
        ...suitDetails,
        jacket: {
          ...suitDetails.jacket,
          design: jacketNorm,
          fabricSource,
          inventoryFabricId: fabricSource === 'inventory' ? selectedInventoryFabric?.id : undefined,
          inventoryFabricName: fabricSource === 'inventory' ? selectedInventoryFabric?.name : undefined,
          inventoryFabricColorId: fabricSource === 'inventory' ? activeInventoryColor?.id : undefined,
          inventoryFabricColorName: fabricSource === 'inventory' ? activeInventoryColor?.name : undefined,
          inventoryFabricColorHex: fabricSource === 'inventory' ? activeInventoryColor?.colorHex : undefined,
          fabricDetails: `${jacketNorm.fabricTypeName} — ${jacketNorm.fabricColorName}`,
        },
        pants: {
          ...suitDetails.pants,
          design: pantsNorm,
          fabricSource,
          inventoryFabricId: fabricSource === 'inventory' ? selectedInventoryFabric?.id : undefined,
          inventoryFabricName: fabricSource === 'inventory' ? selectedInventoryFabric?.name : undefined,
          inventoryFabricColorId: fabricSource === 'inventory' ? activeInventoryColor?.id : undefined,
          inventoryFabricColorName: fabricSource === 'inventory' ? activeInventoryColor?.name : undefined,
          inventoryFabricColorHex: fabricSource === 'inventory' ? activeInventoryColor?.colorHex : undefined,
          fabricDetails: `${pantsNorm.fabricTypeName} — ${pantsNorm.fabricColorName}`,
        },
        vest: suitDetails.hasVest && suitDetails.vest
          ? {
              ...suitDetails.vest,
              design: vestNorm!,
              fabricSource,
              inventoryFabricId: fabricSource === 'inventory' ? selectedInventoryFabric?.id : undefined,
              inventoryFabricName: fabricSource === 'inventory' ? selectedInventoryFabric?.name : undefined,
              inventoryFabricColorId: fabricSource === 'inventory' ? activeInventoryColor?.id : undefined,
              inventoryFabricColorName: fabricSource === 'inventory' ? activeInventoryColor?.name : undefined,
              inventoryFabricColorHex: fabricSource === 'inventory' ? activeInventoryColor?.colorHex : undefined,
              fabricDetails: `${vestNorm!.fabricTypeName} — ${vestNorm!.fabricColorName}`,
            }
          : undefined,
        accessory: normalizeOrderAccessory(suitDetails.accessory),
      },
      status
    );

    const finalPricing = computeSuitOrderPricing(finalSuitDetails);
    const finalTotalPrice = finalPricing.effectiveTotal;

    let payments: OrderPaymentRecord[] = [];
    if (isEditing && Array.isArray(editingOrder?.payments) && editingOrder.payments.length > 0) {
      payments = editingOrder.payments;
    } else if (numDeposit > 0) {
      payments = [
        {
          id: `pay-init-${targetOrderId}`,
          orderId: targetOrderId,
          amount: numDeposit,
          date: receivedDate,
          paymentMethod,
          recordedBy: currentUser?.name || 'محاسب المشغل',
          note: finalSuitDetails.hasVest
            ? 'عربون تفصيل بدلة رجالية (3 قطع)'
            : 'عربون تفصيل بدلة رجالية (قطعتين)',
          isInitialDeposit: true,
          createdAt: `${receivedDate} 10:00`,
        },
      ];
    }

    const totalPaid =
      payments.length > 0
        ? parseFloat(payments.reduce((s, p) => s + p.amount, 0).toFixed(2))
        : numDeposit;

    const orderPayload: Partial<Order> = {
      ...(editingOrder || {}),
      id: targetOrderId,
      orderNumber: targetOrderNumber,
      workshopId,
      workshopType: 'thobe',
      customerId: matchedClient?.id,
      clientId: matchedClient?.id,
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      type: 'suit',
      category: 'suit',
      garmentType: finalSuitDetails.hasVest
        ? 'بدلة رجالية (3 قطع: جاكيت + بنطال + صديري)'
        : 'بدلة رجالية (قطعتين: جاكيت + بنطال)',
      fabricSource,
      inventoryFabricId: fabricSource === 'inventory' ? selectedInventoryFabric?.id : undefined,
      inventoryFabricName: fabricSource === 'inventory' ? selectedInventoryFabric?.name : undefined,
      inventoryFabricColorId: fabricSource === 'inventory' ? activeInventoryColor?.id : undefined,
      inventoryFabricColorName: fabricSource === 'inventory' ? activeInventoryColor?.name : undefined,
      inventoryFabricColorHex: fabricSource === 'inventory' ? activeInventoryColor?.colorHex : undefined,
      inventoryUsedQuantity: fabricSource === 'inventory' ? cleanMeters : undefined,
      fabricDetails: resolvedFabricDetails,
      fabricType: jacketNorm.fabricTypeName,
      fabricColor: jacketNorm.fabricColorName,
      fabricMeters: cleanMeters,
      fabricLocation:
        fabricSource === 'inventory'
          ? selectedInventoryFabric?.location || fabricLocation.trim()
          : fabricLocation.trim(),
      status,
      isUrgent,
      receivedDate,
      fittingDate: fittingDate || undefined,
      deliveryDate,
      totalPrice: finalTotalPrice,
      deposit: totalPaid,
      paidAmount: totalPaid,
      remainingPrice: Math.max(0, parseFloat((finalTotalPrice - totalPaid).toFixed(2))),
      paymentMethod,
      payments,
      notes: orderNotes.trim(),
      suitDetails: finalSuitDetails,
      // Explicitly omit top-level pantsDetails so isPantsOrder remains strict, while pantsMeasurements stays synced inside suitDetails.pants
      pantsDetails: undefined,
      pantsMeasurements: undefined,
    };

    setIsSaving(true);
    try {
      onSaveOrder(orderPayload, {
        existingClientId: matchedClient?.id,
        name: clientName.trim(),
        phone: clientPhone.trim(),
      });
    } finally {
      setTimeout(() => setIsSaving(false), 500);
    }
  };

  const jacketDesignNorm = useMemo(
    () => normalizeSuitJacketDesign(suitDetails.jacket.design),
    [suitDetails.jacket.design]
  );
  const pantsDesignNorm = useMemo(
    () => normalizePantsDesign(suitDetails.pants.design),
    [suitDetails.pants.design]
  );
  const vestDesignNorm = useMemo(
    () => normalizeSuitVestDesign(suitDetails.vest?.design),
    [suitDetails.vest?.design]
  );
  const deferredJacketDesign = useDeferredValue(jacketDesignNorm);
  const deferredPantsDesign = useDeferredValue(pantsDesignNorm);
  const deferredVestDesign = useDeferredValue(vestDesignNorm);

  return (
    <>
      <ModalShell
        isOpen={isOpen}
        onClose={() => setShowExitConfirm(true)}
        title={
          isEditing
            ? `تعديل طلب البدلة #${editingOrder?.orderNumber}`
            : isRepeating
            ? 'إعادة تفصيل بدلة بنفس المواصفات'
            : 'طلب تفصيل بدلة رجالية جديد'
        }
        subtitle="خطوات مرتبة لتسجيل العميل والمقاسات أولاً ثم الموديل والقماش والسعر"
        icon={<Scissors className="w-5 h-5 text-[#F0A85E]" />}
        headerTone="navy"
        badge={
          isUrgent ? (
            <StatusBadge tone="rose" size="xs" icon={<Clock className="w-3 h-3" />}>
              مستعجل VIP
            </StatusBadge>
          ) : undefined
        }
        size="full"
        mobileFullScreen
        headerActions={<OrderUrgentHeaderToggle checked={isUrgent} onChange={setIsUrgent} />}
        bodyClassName={ORDER_MODAL_BODY_CLASS}
        footer={
          <OrderWizardFooter
            currentStep={currentStep}
            totalSteps={SUIT_WIZARD_STEPS.length}
            currentLabel={SUIT_WIZARD_STEPS[currentStep - 1]?.label}
            onBack={() => setCurrentStep((s) => Math.max(1, s - 1))}
            onNext={() => handleGoStep(currentStep + 1)}
            onSubmit={handleSubmit}
            submitDisabled={isSaving}
            submitLabel={isEditing ? 'حفظ تعديلات البدلة' : 'اعتماد وحفظ طلب البدلة'}
            nextButtonId="btn-suit-next-step"
            submitButtonId="btn-save-suit-order"
            nextVariant="luxury"
            submitVariant="primary"
          />
        }
      >
        {/* Top Stepper Bar */}
        <OrderWizardStepper
          steps={SUIT_WIZARD_STEPS}
          currentStep={currentStep}
          onStepClick={handleGoStep}
          tone="amber"
          activeStepBtnRef={activeStepBtnRef}
        />

        {/* Scrollable Body */}
        <div className={ORDER_MODAL_VIEWPORT_CLASS}>
          {isRepeating && repeatOrder && (
            <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-500/35 bg-amber-50/75 dark:bg-amber-950/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <RotateCcw className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-black text-amber-950 dark:text-amber-200">
                    إعادة تفصيل بدلة من الطلب #{repeatOrder.orderNumber}
                  </p>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300/90 mt-0.5 truncate">
                    {suitDetails.hasVest ? 'بدلة 3 قطع' : 'بدلة قطعتين'} · {jacketDesignNorm.collarName} · {jacketDesignNorm.fabricColorName}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button variant="outline" size="sm" onClick={() => setCurrentStep(4)}>
                  السعر والمواعيد
                </Button>
                <Button variant="luxury" size="sm" onClick={() => setCurrentStep(5)}>
                  المراجعة والحفظ فوراً
                </Button>
              </div>
            </div>
          )}

          {formError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/40 text-rose-800 dark:text-rose-200 text-xs font-bold flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
              <button
                type="button"
                onClick={() => setFormError(null)}
                className="p-1 text-rose-600 dark:text-rose-400 hover:text-rose-900 dark:hover:text-white cursor-pointer"
                aria-label="إغلاق التنبيه"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* ================= STEP 1: CLIENT, SUIT COMPOSITION & MEASUREMENTS ================= */}
          {currentStep === 1 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start animate-in fade-in duration-150">
              {/* Card 1: Client + Composition */}
              <section className={`lg:col-span-5 ${ORDER_MODAL_CARD_CLASS} space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-[#E6EDF2] dark:border-[#345E67]">
                  <div className="min-w-0">
                    <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                      <User className="w-4 h-4 text-[#E08A3C] dark:text-[#E08A3C]" />
                      <span>الخطوة 1: بيانات العميل وتكوين البدلة</span>
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-[#A9B7C0] mt-0.5">
                      اختر عميلاً مسجلاً لاستيراد مقاسات الجاكيت والبنطال تلقائياً، أو أدخل بيانات عميل جديد
                    </p>
                  </div>
                  <SegmentedTabs
                    size="sm"
                    value={clientMode}
                    onChange={(v) => setClientMode(v as 'existing' | 'new')}
                    items={[
                      { id: 'existing', label: `عميل مسجل (${existingClients.length})` },
                      { id: 'new', label: 'عميل جديد +' },
                    ]}
                  />
                </div>

                {clientMode === 'existing' && (
                  <div className={`${ORDER_MODAL_INSET_CLASS} p-4 rounded-2xl space-y-3`}>
                    <input
                      type="text"
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      placeholder="ابحث بالاسم أو رقم الجوال..."
                      className="kh-input text-xs font-bold"
                    />
                    <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {filteredClients.map((c) => {
                        const active = selectedClientId === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleSelectExistingClient(c)}
                            className={`text-right p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                              active
                                ? 'bg-amber-50/90 dark:bg-[#E08A3C]/20 border-[#E08A3C] dark:border-[#E08A3C]'
                                : 'bg-white dark:bg-[#141E26] border-[#D1BC8E] dark:border-[#345E67] hover:border-[#E08A3C]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-black text-stone-900 dark:text-white truncate">
                                {c.name}
                              </div>
                              <div className="text-[11px] text-stone-500 dark:text-[#A9B7C0] font-mono tabular-nums">
                                {c.phone}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {c.suitJacketMeasurements && (
                                <StatusBadge tone="sky" size="xs">جاكيت</StatusBadge>
                              )}
                              {c.pantsMeasurements && (
                                <StatusBadge tone="emerald" size="xs">بنطال</StatusBadge>
                              )}
                              {active && <CheckCircle2 className="w-4 h-4 text-[#E08A3C] dark:text-[#E08A3C]" />}
                            </div>
                          </button>
                        );
                      })}
                      {filteredClients.length === 0 && (
                        <div className="sm:col-span-2 text-center py-3 text-xs text-stone-500 dark:text-[#A9B7C0]">
                          لا توجد نتائج مطابقة — يمكنك التحويل إلى «عميل جديد»
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                      اسم العميل *
                    </label>
                    <input
                      id="suit-client-name"
                      type="text"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="الاسم الثلاثي للعميل"
                      className="kh-input font-bold"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                      رقم الجوال *
                    </label>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="suit-client-phone"
                        type="tel"
                        dir="ltr"
                        value={clientPhone}
                        onChange={(e) => setClientPhone(e.target.value)}
                        placeholder="05XXXXXXXX"
                        className="kh-input pr-9 font-bold text-right tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                {autoPhoneMatch && (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-500/35 text-xs flex flex-wrap items-center justify-between gap-2">
                    <span className="text-emerald-900 dark:text-emerald-200 font-bold">
                      يوجد عميل مسجل بهذا الرقم: «{autoPhoneMatch.name}» — هل تريد استيراد مقاساته؟
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleSelectExistingClient(autoPhoneMatch)}
                    >
                      استيراد بياناته
                    </Button>
                  </div>
                )}

                {/* Compact Suit Composition Row */}
                <div className="pt-3 border-t border-[#E6EDF2] dark:border-[#345E67] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Layers className="w-4 h-4 text-[#1E2B33] dark:text-[#A9B7C0] shrink-0" />
                    <span className="font-black text-stone-900 dark:text-white">مكوّنات البدلة:</span>
                    <StatusBadge tone="sky" size="xs">جاكيت رسمي</StatusBadge>
                    <StatusBadge tone="sky" size="xs">بنطال رجالي</StatusBadge>
                    {suitDetails.hasVest && <StatusBadge tone="amber" size="xs">+ صديري داخلي</StatusBadge>}
                  </div>
                  <button
                    id="toggle-suit-vest"
                    type="button"
                    onClick={() => handleToggleVest(!suitDetails.hasVest)}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      suitDetails.hasVest
                        ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-400/60 text-amber-800 dark:text-amber-300'
                        : 'bg-[#EDF2F6] dark:bg-[#141E26] border-[#CFDCE4] dark:border-[#345E67] text-stone-700 dark:text-[#F2F4F5] hover:border-[#E08A3C]'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{suitDetails.hasVest ? 'إزالة الصديري (قطعتين)' : 'إضافة صديري (طقم 3 قطع)'}</span>
                  </button>
                </div>
              </section>

              {/* Card 2: Suit Piece Measurements */}
              <section className={`lg:col-span-7 ${ORDER_MODAL_CARD_CLASS} space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-[#E6EDF2] dark:border-[#345E67]">
                  <div className="min-w-0">
                    <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                      <Ruler className="w-4 h-4 text-[#E08A3C] dark:text-[#E08A3C]" />
                      <span>مقاسات قطع البدلة</span>
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-[#A9B7C0] mt-0.5">
                      تنقّل بين مقاسات الجاكيت والبنطال{suitDetails.hasVest ? ' والصديري' : ''} بسهولة
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <SegmentedTabs<'jacket' | 'pants' | 'vest'>
                      size="sm"
                      value={activeMeasPiece}
                      onChange={setActiveMeasPiece}
                      items={[
                        { id: 'jacket', label: 'الجاكيت' },
                        { id: 'pants', label: 'البنطال' },
                        ...(suitDetails.hasVest ? [{ id: 'vest' as const, label: 'الصديري' }] : []),
                      ]}
                    />
                    <SegmentedTabs
                      size="sm"
                      value={
                        activeMeasPiece === 'jacket'
                          ? suitDetails.jacket.measurements.unit
                          : activeMeasPiece === 'pants'
                          ? suitDetails.pants.measurements.unit
                          : suitDetails.vest?.measurements.unit || 'cm'
                      }
                      onChange={(u) => {
                        const nextUnit = u as MeasurementUnit;
                        if (activeMeasPiece === 'jacket') handleSwitchJacketUnit(nextUnit);
                        else if (activeMeasPiece === 'pants') handleSwitchPantsUnit(nextUnit);
                        else handleSwitchVestUnit(nextUnit);
                      }}
                      items={[
                        { id: 'cm', label: 'سم' },
                        { id: 'inch', label: 'إنش' },
                      ]}
                    />
                  </div>
                </div>

                {activeMeasPiece === 'jacket' && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-3.5">
                    {SUIT_JACKET_MEASUREMENT_FIELDS.map((field) => (
                      <div key={field.key} className="space-y-1.5">
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                          {field.label}
                        </label>
                        <div className="relative">
                          <input
                            id={`suit-jacket-meas-${field.key}`}
                            type="number"
                            step="0.25"
                            value={suitDetails.jacket.measurements[field.key] ?? ''}
                            onChange={(e) => {
                              const val = e.target.value === '' ? undefined : parseFloat(e.target.value);
                              setSuitDetails((prev) => ({
                                ...prev,
                                jacket: {
                                  ...prev.jacket,
                                  measurements: { ...prev.jacket.measurements, [field.key]: val },
                                },
                              }));
                            }}
                            placeholder={
                              suitDetails.jacket.measurements.unit === 'cm'
                                ? field.placeholderCm
                                : field.placeholderInch
                            }
                            className="kh-input pl-11 font-black tabular-nums"
                          />
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-stone-500 dark:text-[#A9B7C0] font-bold pointer-events-none">
                            {suitDetails.jacket.measurements.unit === 'cm' ? 'سم' : 'إنش'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {activeMeasPiece === 'pants' && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                    {PANTS_MEASUREMENT_FIELDS.map((field) => (
                      <div key={field.key} className="space-y-1.5">
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                          {field.label}
                        </label>
                        <div className="relative">
                          <input
                            id={`suit-pants-meas-${field.key}`}
                            type="number"
                            step="0.25"
                            value={suitDetails.pants.measurements[field.key] ?? ''}
                            onChange={(e) => {
                              const val = e.target.value === '' ? undefined : parseFloat(e.target.value);
                              setSuitDetails((prev) => ({
                                ...prev,
                                pants: {
                                  ...prev.pants,
                                  measurements: { ...prev.pants.measurements, [field.key]: val },
                                },
                              }));
                            }}
                            placeholder={
                              suitDetails.pants.measurements.unit === 'cm'
                                ? field.placeholderCm
                                : field.placeholderInch
                            }
                            className="kh-input pl-11 font-black tabular-nums"
                          />
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-stone-500 dark:text-[#A9B7C0] font-bold pointer-events-none">
                            {suitDetails.pants.measurements.unit === 'cm' ? 'سم' : 'إنش'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {activeMeasPiece === 'vest' && suitDetails.hasVest && suitDetails.vest && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                    {SUIT_VEST_MEASUREMENT_FIELDS.map((field) => (
                      <div key={field.key} className="space-y-1.5">
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                          {field.label}
                        </label>
                        <div className="relative">
                          <input
                            id={`suit-vest-meas-${field.key}`}
                            type="number"
                            step="0.25"
                            value={suitDetails.vest?.measurements[field.key] ?? ''}
                            onChange={(e) => {
                              const val = e.target.value === '' ? undefined : parseFloat(e.target.value);
                              setSuitDetails((prev) => ({
                                ...prev,
                                vest: prev.vest
                                  ? {
                                      ...prev.vest,
                                      measurements: { ...prev.vest.measurements, [field.key]: val },
                                    }
                                  : undefined,
                              }));
                            }}
                            placeholder={
                              suitDetails.vest?.measurements.unit === 'cm'
                                ? field.placeholderCm
                                : field.placeholderInch
                            }
                            className="kh-input pl-11 font-black tabular-nums"
                          />
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-stone-500 dark:text-[#A9B7C0] font-bold pointer-events-none">
                            {suitDetails.vest?.measurements.unit === 'cm' ? 'سم' : 'إنش'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ================= STEP 2: MODEL & DESIGN (JACKET / PANTS / VEST) ================= */}
          {currentStep === 2 && (
            <div className="space-y-3 animate-in fade-in duration-150">
              {/* Compact Step 2 Piece Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                <SegmentedTabs<'jacket' | 'pants' | 'vest'>
                  size="sm"
                  value={activeDesignPiece}
                  onChange={setActiveDesignPiece}
                  items={[
                    { id: 'jacket', label: 'الجاكيت' },
                    { id: 'pants', label: 'البنطال' },
                    ...(suitDetails.hasVest ? [{ id: 'vest' as const, label: 'الصديري' }] : []),
                  ]}
                />
                <Button
                  type="button"
                  id="btn-step4-toggle-vest"
                  variant="outline"
                  size="sm"
                  onClick={() => handleToggleVest(!suitDetails.hasVest)}
                >
                  {suitDetails.hasVest ? 'إزالة الصديري' : '+ إضافة صديري'}
                </Button>
              </div>

              {/* Active Piece 12-Col Split: Sticky Preview + Controls */}
              {activeDesignPiece === 'jacket' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
                  <div className={`lg:col-span-5 lg:sticky lg:top-0 ${ORDER_MODAL_CARD_CLASS} space-y-3`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-stone-900 dark:text-white">
                        معاينة الجاكيت الأمامية
                      </span>
                      <StatusBadge tone="sky" size="xs">
                        {jacketDesignNorm.collarName}
                      </StatusBadge>
                    </div>
                    <div className="studio-svg-stage rounded-2xl bg-[radial-gradient(ellipse_at_top,_#FAF5EA_0%,_#F1E7D4_65%,_#E6D9C0_100%)] dark:bg-[radial-gradient(ellipse_at_top,_#162630_0%,_#0D1820_75%,_#091117_100%)] border border-[#DFD2BA] dark:border-[#345E67] p-3.5 sm:p-4 flex items-center justify-center min-h-[240px] sm:min-h-[340px]">
                      <SuitJacketPreviewSVG design={deferredJacketDesign} showStudioControls />
                    </div>
                    {/* 24px Textured Suiting Fabric Strip linking selected color & weave */}
                    <div
                      className="relative h-6 w-full rounded-lg overflow-hidden border border-[#D1BC8E] dark:border-[#E08A3C]/45 flex items-center justify-between px-2.5 shadow-inner"
                      style={{ backgroundColor: deferredJacketDesign.fabricColor }}
                    >
                      <FabricWeaveTextureOverlay kind="wool" opacity={0.38} />
                      <span className="relative z-10 text-[10px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)] truncate">
                        {deferredJacketDesign.fabricColorName}
                      </span>
                      <span className="relative z-10 text-[9.5px] font-bold text-[#F6E2B3] drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)] truncate">
                        {deferredJacketDesign.fabricTypeName}
                      </span>
                    </div>
                    <GarmentDesignSummary
                      title="مواصفات الجاكيت"
                      garment={{ type: 'suit-jacket', design: deferredJacketDesign }}
                      compact
                    />
                  </div>

                  <div className={`lg:col-span-7 ${ORDER_MODAL_CARD_CLASS}`}>
                    <SuitJacketCustomizationControls
                      value={jacketDesignNorm}
                      onChange={(nextDesign: SuitJacketDesignDetails) =>
                        setSuitDetails((prev) => ({
                          ...prev,
                          jacket: { ...prev.jacket, design: nextDesign },
                        }))
                      }
                      inventoryColorControl={
                        hasRegisteredInventoryColors && selectedInventoryFabric ? (
                          <InventoryFabricColorPicker
                            fabric={selectedInventoryFabric}
                            selectedColorId={selectedFabricColorId}
                            selectedColorName={selectedFabricColorName || jacketDesignNorm.fabricColorName}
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
              )}

              {activeDesignPiece === 'pants' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className={`lg:col-span-5 lg:sticky lg:top-1 ${ORDER_MODAL_CARD_CLASS} space-y-3`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-stone-900 dark:text-white">
                        معاينة البنطال بجانب الجاكيت
                      </span>
                      <StatusBadge tone="amber" size="xs">
                        {pantsDesignNorm.cutName}
                      </StatusBadge>
                    </div>
                    <div className="studio-svg-stage rounded-2xl bg-[radial-gradient(ellipse_at_top,_#F8FAFC_0%,_#E6ECF2_65%,_#DCE4EC_100%)] dark:bg-[radial-gradient(ellipse_at_top,_#162630_0%,_#0D1820_75%,_#091117_100%)] border border-[#CFDCE4] dark:border-[#345E67] p-3 grid grid-cols-2 gap-2 items-center justify-items-center min-h-[210px] sm:min-h-[290px]">
                      <div className="flex flex-col items-center gap-1 w-full">
                        <SuitJacketPreviewSVG design={deferredJacketDesign} compact className="w-full max-w-[140px]" />
                        <span className="text-[10px] font-bold text-stone-500 dark:text-[#A9B7C0]">الجاكيت</span>
                      </div>
                      <div className="flex flex-col items-center gap-1 w-full">
                        <PantsPreviewSVG design={deferredPantsDesign} compact className="w-full max-w-[140px]" />
                        <span className="text-[10px] font-bold text-stone-500 dark:text-[#A9B7C0]">البنطال</span>
                      </div>
                    </div>
                    <GarmentDesignSummary
                      title="مواصفات البنطال"
                      garment={{ type: 'pants', design: deferredPantsDesign }}
                      compact
                    />
                  </div>

                  <div className={`lg:col-span-7 ${ORDER_MODAL_CARD_CLASS} space-y-4`}>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E6EDF2] dark:border-[#345E67]">
                      <span className="text-xs font-black text-stone-900 dark:text-white">تخصيص البنطال</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleSyncPantsToJacketCloth}
                        leftIcon={<CopyCheck className="w-3.5 h-3.5 text-[#1E2B33] dark:text-[#A9B7C0]" />}
                      >
                        مطابقة قماش ولون الجاكيت
                      </Button>
                    </div>
                    <PantsCustomizationControls
                      value={pantsDesignNorm}
                      onChange={(nextDesign: PantsDesignDetails) =>
                        setSuitDetails((prev) => ({
                          ...prev,
                          pants: { ...prev.pants, design: nextDesign },
                        }))
                      }
                      inventoryColorControl={
                        hasRegisteredInventoryColors && selectedInventoryFabric ? (
                          <InventoryFabricColorPicker
                            fabric={selectedInventoryFabric}
                            selectedColorId={selectedFabricColorId}
                            selectedColorName={selectedFabricColorName || pantsDesignNorm.fabricColorName}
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
              )}

              {activeDesignPiece === 'vest' && suitDetails.hasVest && suitDetails.vest && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className={`lg:col-span-5 lg:sticky lg:top-1 ${ORDER_MODAL_CARD_CLASS} space-y-3`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-stone-900 dark:text-white">
                        معاينة الصديري مع البدلة
                      </span>
                      <StatusBadge tone="amber" size="xs">
                        {vestDesignNorm.collarName}
                      </StatusBadge>
                    </div>
                    <div className="studio-svg-stage rounded-2xl bg-[radial-gradient(ellipse_at_top,_#F8FAFC_0%,_#E6ECF2_65%,_#DCE4EC_100%)] dark:bg-[radial-gradient(ellipse_at_top,_#162630_0%,_#0D1820_75%,_#091117_100%)] border border-[#CFDCE4] dark:border-[#345E67] p-3.5 sm:p-4 flex items-center justify-center">
                      <SuitVestPreviewSVG design={deferredVestDesign} showStudioControls />
                    </div>
                    <GarmentDesignSummary
                      title="مواصفات الصديري"
                      garment={{ type: 'suit-vest', design: deferredVestDesign }}
                      compact
                    />
                  </div>

                  <div className={`lg:col-span-7 ${ORDER_MODAL_CARD_CLASS} space-y-4`}>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E6EDF2] dark:border-[#345E67]">
                      <span className="text-xs font-black text-stone-900 dark:text-white">تخصيص الصديري</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleSyncVestToJacketCloth}
                        leftIcon={<CopyCheck className="w-3.5 h-3.5 text-[#1E2B33] dark:text-[#A9B7C0]" />}
                      >
                        مطابقة قماش الجاكيت
                      </Button>
                    </div>
                    <SuitVestCustomizationControls
                      value={vestDesignNorm}
                      onChange={(nextDesign: SuitVestDesignDetails) =>
                        setSuitDetails((prev) => ({
                          ...prev,
                          vest: prev.vest ? { ...prev.vest, design: nextDesign } : undefined,
                        }))
                      }
                      inventoryColorControl={
                        hasRegisteredInventoryColors && selectedInventoryFabric ? (
                          <InventoryFabricColorPicker
                            fabric={selectedInventoryFabric}
                            selectedColorId={selectedFabricColorId}
                            selectedColorName={selectedFabricColorName || vestDesignNorm.fabricColorName}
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
              )}
            </div>
          )}

          {/* ================= STEP 3: FABRIC & INVENTORY SOURCE ================= */}
          {currentStep === 3 && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className={`${ORDER_MODAL_CARD_CLASS} space-y-4`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6EDF2] dark:border-[#345E67]">
                  <div>
                    <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                      <Layers className="w-4 h-4 text-[#1E2B33] dark:text-[#A9B7C0]" />
                      <span>الخطوة 3: القماش والمصدر</span>
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-[#A9B7C0] mt-0.5">
                      اختر القماش من مخزون المشغل لخصم الأمتار تلقائياً، أو أدخل تفاصيل قماش العميل
                    </p>
                  </div>
                  <SegmentedTabs
                    size="sm"
                    value={fabricSource}
                    onChange={(v) => setFabricSource(v as 'inventory' | 'client_provided')}
                    items={[
                      { id: 'inventory', label: 'من مخزون المشغل' },
                      { id: 'client_provided', label: 'قماش من العميل' },
                    ]}
                  />
                </div>

                {fabricSource === 'inventory' && inventoryFabrics.length > 0 ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="sm:col-span-2 space-y-1">
                        <label className="font-bold text-stone-700 dark:text-[#A9B7C0] block">
                          اختر القماش من المخزون
                        </label>
                        <Select
                          value={selectedFabricId}
                          onChange={(e) => setSelectedFabricId(e.target.value)}
                          className="kh-input font-bold"
                        >
                          {inventoryFabrics.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name} {f.color ? `(${f.color})` : ''} — المتاح: {f.quantity} م
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <label className="font-bold text-stone-700 dark:text-[#A9B7C0] block">
                            الأمتار المطلوبة للبدلة
                          </label>
                          {!isMetersManual && !isEditing ? (
                            <span className="text-[11px] font-bold text-[#1E2B33] dark:text-[#A9B7C0] tabular-nums">
                              تلقائي ({autoSuitMeters} م)
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setIsMetersManual(false);
                                setFabricMeters(autoSuitMeters);
                              }}
                              className="text-[11px] font-black text-[#E08A3C] hover:underline cursor-pointer tabular-nums"
                            >
                              حساب تلقائي ({autoSuitMeters} م)
                            </button>
                          )}
                        </div>
                        <input
                          type="number"
                          step="0.25"
                          min="0.5"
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
                          className="kh-input font-black tabular-nums text-center"
                        />
                        {selectedInventoryFabric && (() => {
                          const proj = getProjectedInventoryBalance({
                            fabric: selectedInventoryFabric,
                            colorId: selectedFabricColorId,
                            colorName: selectedFabricColorName || jacketDesignNorm.fabricColorName,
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
                    </div>

                    {selectedInventoryFabric && (
                      <InventoryFabricColorPicker
                        fabric={selectedInventoryFabric}
                        selectedColorId={selectedFabricColorId}
                        selectedColorName={selectedFabricColorName || jacketDesignNorm.fabricColorName}
                        requestedMeters={Number(fabricMeters) || 0}
                        onSelectColor={handleSelectInventoryFabricColor}
                        title="الألوان المسجلة لهذا القماش في المخزون"
                      />
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="sm:col-span-2 space-y-1">
                      <label className="font-bold text-stone-700 dark:text-[#A9B7C0] block">
                        وصف القماش الذي أحضره العميل
                      </label>
                      <input
                        type="text"
                        value={fabricDetails}
                        onChange={(e) => setFabricDetails(e.target.value)}
                        placeholder="مثال: صوف إيطالي كحلي مقلم"
                        className="kh-input"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-stone-700 dark:text-[#A9B7C0] block">
                        الأمتار / الرف
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          step="0.1"
                          value={fabricMeters}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw === '') {
                              setFabricMeters('');
                            } else {
                              const parsed = parseFloat(raw);
                              if (!Number.isNaN(parsed)) setFabricMeters(Math.max(0, parsed));
                            }
                          }}
                          className="kh-input text-center font-bold tabular-nums"
                          title="الأمتار"
                        />
                        <input
                          type="text"
                          value={fabricLocation}
                          onChange={(e) => setFabricLocation(e.target.value)}
                          placeholder="رقم الرف"
                          className="kh-input"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= STEP 4: PIECE PRICING, PACKAGE PRICE & STATUS ================= */}
          {currentStep === 4 && (
            <div className="space-y-4 animate-in fade-in duration-150">
              {/* Piece-by-piece Pricing & Independent Execution Status */}
              <div className={`${ORDER_MODAL_CARD_CLASS} space-y-4`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6EDF2] dark:border-[#345E67]">
                  <div>
                    <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-[#E08A3C] dark:text-[#F0A85E]" />
                      <span>الخطوة 4: السعر، الدفع، والمواعيد</span>
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-[#A9B7C0] mt-0.5">
                      حدد سعر وحالة تنفيذ كل قطعة على حدة، أو فعّل سعر باقة موحّد للبدلة
                    </p>
                  </div>

                  <SegmentedTabs
                    size="sm"
                    value={suitDetails.pricingMode}
                    onChange={(mode) =>
                      setSuitDetails((prev) => ({
                        ...prev,
                        pricingMode: mode as 'components' | 'package',
                        packagePrice:
                          mode === 'package' && !prev.packagePrice
                            ? computeSuitOrderPricing(prev).componentsSubtotal || undefined
                            : prev.packagePrice,
                      }))
                    }
                    items={[
                      { id: 'components', label: 'احتساب مجموع القطع' },
                      { id: 'package', label: 'سعر باقة للبدلة' },
                    ]}
                  />
                </div>

                {/* Per-Piece Rows */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  {/* Jacket Piece */}
                  <div className={`p-3.5 rounded-2xl ${ORDER_MODAL_INSET_CLASS} space-y-2.5`}>
                    <div className="flex items-center justify-between">
                      <span className="font-black text-stone-900 dark:text-white">1. الجاكيت</span>
                      <StatusBadge tone="sky" size="xs">{jacketDesignNorm.collarName}</StatusBadge>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-stone-500 dark:text-[#A9B7C0] block">
                        سعر الجاكيت ({currencySymbol})
                      </label>
                      <input
                        id="suit-price-jacket"
                        type="number"
                        min="0"
                        value={clearedPriceFields.jacket ? '' : suitDetails.jacket.price}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') {
                            setClearedPriceFields((p) => ({ ...p, jacket: true }));
                            setSuitDetails((prev) => ({
                              ...prev,
                              jacket: { ...prev.jacket, price: 0 },
                            }));
                          } else {
                            const parsed = parseFloat(raw);
                            if (!Number.isNaN(parsed)) {
                              setClearedPriceFields((p) => ({ ...p, jacket: false }));
                              setSuitDetails((prev) => ({
                                ...prev,
                                jacket: { ...prev.jacket, price: Math.max(0, parsed) },
                              }));
                            }
                          }
                        }}
                        className="kh-input font-black tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-stone-500 dark:text-[#A9B7C0] block">
                        حالة تنفيذ الجاكيت
                      </label>
                      <Select
                        id="suit-status-jacket"
                        value={suitDetails.jacket.status}
                        onChange={(e) => handleUpdatePieceStatus('jacket', e.target.value as OrderStatus)}
                        className="kh-input font-bold"
                      >
                        {SUIT_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>

                  {/* Pants Piece */}
                  <div className={`p-3.5 rounded-2xl ${ORDER_MODAL_INSET_CLASS} space-y-2.5`}>
                    <div className="flex items-center justify-between">
                      <span className="font-black text-stone-900 dark:text-white">2. البنطال</span>
                      <StatusBadge tone="amber" size="xs">{pantsDesignNorm.cutName}</StatusBadge>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-stone-500 dark:text-[#A9B7C0] block">
                        سعر البنطال ({currencySymbol})
                      </label>
                      <input
                        id="suit-price-pants"
                        type="number"
                        min="0"
                        value={clearedPriceFields.pants ? '' : suitDetails.pants.price}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') {
                            setClearedPriceFields((p) => ({ ...p, pants: true }));
                            setSuitDetails((prev) => ({
                              ...prev,
                              pants: { ...prev.pants, price: 0 },
                            }));
                          } else {
                            const parsed = parseFloat(raw);
                            if (!Number.isNaN(parsed)) {
                              setClearedPriceFields((p) => ({ ...p, pants: false }));
                              setSuitDetails((prev) => ({
                                ...prev,
                                pants: { ...prev.pants, price: Math.max(0, parsed) },
                              }));
                            }
                          }
                        }}
                        className="kh-input font-black tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-stone-500 dark:text-[#A9B7C0] block">
                        حالة تنفيذ البنطال
                      </label>
                      <Select
                        id="suit-status-pants"
                        value={suitDetails.pants.status}
                        onChange={(e) => handleUpdatePieceStatus('pants', e.target.value as OrderStatus)}
                        className="kh-input font-bold"
                      >
                        {SUIT_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>

                  {/* Optional Vest Piece */}
                  {suitDetails.hasVest && suitDetails.vest ? (
                    <div className="p-3.5 rounded-2xl bg-[#EDF2F6]/70 dark:bg-[#141E26] border border-amber-300/70 dark:border-amber-500/40 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-stone-900 dark:text-white">3. الصديري</span>
                        <StatusBadge tone="amber" size="xs">{vestDesignNorm.collarName}</StatusBadge>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-stone-500 dark:text-[#A9B7C0] block">
                          سعر الصديري ({currencySymbol})
                        </label>
                        <input
                          id="suit-price-vest"
                          type="number"
                          min="0"
                          value={clearedPriceFields.vest ? '' : suitDetails.vest.price}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw === '') {
                              setClearedPriceFields((p) => ({ ...p, vest: true }));
                              setSuitDetails((prev) => ({
                                ...prev,
                                vest: prev.vest ? { ...prev.vest, price: 0 } : undefined,
                              }));
                            } else {
                              const parsed = parseFloat(raw);
                              if (!Number.isNaN(parsed)) {
                                setClearedPriceFields((p) => ({ ...p, vest: false }));
                                setSuitDetails((prev) => ({
                                  ...prev,
                                  vest: prev.vest ? { ...prev.vest, price: Math.max(0, parsed) } : undefined,
                                }));
                              }
                            }
                          }}
                          className="kh-input font-black tabular-nums"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-stone-500 dark:text-[#A9B7C0] block">
                          حالة تنفيذ الصديري
                        </label>
                        <Select
                          id="suit-status-vest"
                          value={suitDetails.vest.status}
                          onChange={(e) => handleUpdatePieceStatus('vest', e.target.value as OrderStatus)}
                          className="kh-input font-bold"
                        >
                          {SUIT_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-2xl border border-dashed border-[#CFDCE4] dark:border-[#345E67] flex flex-col items-center justify-center text-center gap-2">
                      <span className="text-[11px] font-bold text-stone-500 dark:text-[#A9B7C0]">
                        الصديري غير مضاف في هذا الطلب (بدلة من قطعتين)
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleToggleVest(true)}
                      >
                        إضافة الصديري الآن
                      </Button>
                    </div>
                  )}
                </div>

                {/* Package Price Override (Zero Double-Counting) */}
                {suitDetails.pricingMode === 'package' && (
                  <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-300 dark:border-amber-500/40 flex flex-wrap items-center justify-between gap-4 text-xs">
                    <div>
                      <strong className="text-amber-950 dark:text-amber-200 block">
                        سعر الباقة الموحّد للبدلة ({currencySymbol})
                      </strong>
                      <span className="text-[11px] text-amber-800 dark:text-amber-300">
                        يعتمد هذا المبلغ كإجمالي نهائي للبدلة بدلاً من جمع أسعار القطع (مجموع القطع المنفردة:{' '}
                        {formatNumber(pricingSummary.componentsSubtotal)} {currencySymbol})
                      </span>
                    </div>
                    <input
                      id="suit-package-price"
                      type="number"
                      min="1"
                      value={suitDetails.packagePrice ?? ''}
                      onChange={(e) => {
                        const val = e.target.value === '' ? undefined : parseFloat(e.target.value);
                        setSuitDetails((prev) => ({ ...prev, packagePrice: val }));
                      }}
                      className="kh-input w-full sm:w-40 font-black text-base text-center tabular-nums"
                    />
                  </div>
                )}

                <OptionalAccessorySection
                  value={suitDetails.accessory}
                  onChange={(nextAccessory) =>
                    setSuitDetails((prev) => ({ ...prev, accessory: nextAccessory }))
                  }
                  currencySymbol={currencySymbol}
                  idPrefix="suit-accessory"
                />
              </div>

              {/* Order-level Deposit, Remaining, Payment Method & Dates */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className={`lg:col-span-6 ${ORDER_MODAL_CARD_CLASS} space-y-4 text-xs`}>
                  <h4 className="text-sm font-black text-stone-900 dark:text-white">
                    الحساب والمقبوضات على مستوى الطلب
                  </h4>

                  <div className="grid grid-cols-1 xs:grid-cols-3 gap-2 sm:gap-2.5">
                    <div className={`p-3 ${ORDER_MODAL_INSET_CLASS}`}>
                      <span className="text-[10px] text-stone-500 dark:text-[#A9B7C0] block">إجمالي البدلة</span>
                      <strong className="text-sm font-black text-stone-900 dark:text-white tabular-nums">
                        {formatNumber(numTotalPrice)} {currencySymbol}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-500/35">
                      <span className="text-[10px] text-emerald-700 dark:text-emerald-300 block">
                        العربون / المدفوع
                      </span>
                      <strong className="text-sm font-black text-emerald-800 dark:text-emerald-300 tabular-nums">
                        {formatNumber(numDeposit)} {currencySymbol}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-500/35">
                      <span className="text-[10px] text-amber-800 dark:text-amber-300 block">المتبقي</span>
                      <strong className="text-sm font-black text-amber-900 dark:text-amber-300 tabular-nums">
                        {formatNumber(remainingPreview)} {currencySymbol}
                      </strong>
                    </div>
                  </div>

                  {isEditing && Array.isArray(editingOrder?.payments) && editingOrder.payments.length > 0 ? (
                    <div className="p-3 rounded-xl bg-[#1E2B33]/8 dark:bg-[#1E2B33]/35 border border-[#1E2B33]/25 dark:border-[#345E67]/35 text-[11px] font-bold text-[#1E2B33] dark:text-[#F2F4F5]">
                      تم حفظ سجل الدفعات ({editingOrder.payments.length} دفعة بإجمالي {formatNumber(numDeposit)} {currencySymbol}). لإضافة دفعة جديدة استخدم سجل الدفعات في شاشة تفاصيل الطلب.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="font-bold text-stone-700 dark:text-[#A9B7C0] block">
                          العربون المدفوع ({currencySymbol})
                        </label>
                        <input
                          id="suit-deposit-input"
                          type="number"
                          min="0"
                          value={deposit}
                          onChange={(e) =>
                            setDeposit(e.target.value === '' ? '' : parseFloat(e.target.value))
                          }
                          className="kh-input font-black tabular-nums"
                        />
                        {numTotalPrice > 0 && (
                          <div className="flex items-center gap-1.5 flex-wrap pt-1">
                            <button
                              type="button"
                              onClick={() => setDeposit(0)}
                              className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-[#F0E2C6] dark:bg-[#141E26] hover:bg-[#E5D4B0] text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0] cursor-pointer"
                            >
                              بدون (0)
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeposit(parseFloat((numTotalPrice * 0.5).toFixed(2)))}
                              className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-[#F0E2C6] dark:bg-[#141E26] hover:bg-[#E5D4B0] text-[11px] font-bold text-[#1E2B33] dark:text-[#A9B7C0] cursor-pointer"
                            >
                              نصف (50%)
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeposit(numTotalPrice)}
                              className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                            >
                              كامل المبلغ
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold text-stone-700 dark:text-[#A9B7C0] block">
                          طريقة الدفع
                        </label>
                        <Select
                          value={paymentMethod}
                          onChange={(e) =>
                            setPaymentMethod(e.target.value as 'cash' | 'card' | 'transfer')
                          }
                          className="kh-input font-bold"
                        >
                          <option value="cash">نقداً (كاش)</option>
                          <option value="card">بطاقة / مدى</option>
                          <option value="transfer">تحويل بنكي</option>
                        </Select>
                      </div>
                    </div>
                  )}
                </div>

                <div className={`lg:col-span-6 ${ORDER_MODAL_CARD_CLASS} space-y-3 text-xs`}>
                  <OrderDatesFieldGroup
                    receivedDate={receivedDate}
                    deliveryDate={deliveryDate}
                    onChangeReceivedDate={setReceivedDate}
                    onChangeDeliveryDate={setDeliveryDate}
                    fittingDate={fittingDate}
                    onChangeFittingDate={setFittingDate}
                    showFittingDate
                    quickPresetDays={[7, 10, 14]}
                    compact
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-bold text-stone-600 dark:text-[#A9B7C0] block">
                        الحالة الإجمالية للطلب
                      </label>
                      <Select
                        value={status}
                        onChange={(e) => setStatus(e.target.value as OrderStatus)}
                        className="kh-input font-bold"
                      >
                        {SUIT_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-stone-600 dark:text-[#A9B7C0] block">
                        ملاحظات عامة للطلب
                      </label>
                      <input
                        type="text"
                        value={orderNotes}
                        onChange={(e) => setOrderNotes(e.target.value)}
                        placeholder="ملاحظات البروفة أو التغليف..."
                        className="kh-input"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= STEP 5: REVIEW & CONFIRM ================= */}
          {currentStep === 5 && (
            <div className="space-y-4 animate-in fade-in duration-150">
              {/* Side-by-side Live SVG Previews */}
              <div className={`${ORDER_MODAL_CARD_CLASS} space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E6EDF2] dark:border-[#345E67]">
                  <div>
                    <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                      <ClipboardCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>الخطوة 5: مراجعة الطلب وتأكيده</span>
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-[#A9B7C0] mt-0.5">
                      تأكد من صحة المقاسات وتصميم القطع والحسابات قبل الاعتماد النهائي
                    </p>
                  </div>
                  <StatusBadge tone="sky" size="xs">
                    {suitDetails.hasVest ? 'بدلة 3 قطع (جاكيت + بنطال + صديري)' : 'بدلة قطعتين (جاكيت + بنطال)'}
                  </StatusBadge>
                </div>

                <div
                  className={`grid gap-4 items-stretch ${
                    suitDetails.hasVest ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'
                  }`}
                >
                  {/* Jacket Preview Card */}
                  <div className={`rounded-2xl ${ORDER_MODAL_INSET_CLASS} p-4 flex flex-col items-center gap-2`}>
                    <SuitJacketPreviewSVG design={jacketDesignNorm} className="w-full max-w-[175px]" />
                    <div className="text-center text-xs space-y-0.5">
                      <strong className="text-stone-900 dark:text-white block">الجاكيت</strong>
                      <span className="text-[11px] text-stone-500 dark:text-[#A9B7C0] block">
                        {jacketDesignNorm.collarName} · {jacketDesignNorm.frontOpeningName} · {jacketDesignNorm.buttonName}
                      </span>
                      <span className="text-[11px] text-stone-500 dark:text-[#A9B7C0] block">
                        {jacketDesignNorm.sleeveName} · {jacketDesignNorm.pocketName}
                      </span>
                      <span className="inline-flex items-center justify-center gap-1.5 text-[11px] font-bold text-stone-700 dark:text-[#A9B7C0] pt-0.5">
                        <span
                          className="w-2.5 h-2.5 rounded-sm border border-black/20 shrink-0"
                          style={{ backgroundColor: jacketDesignNorm.fabricColor }}
                        />
                        <span>{jacketDesignNorm.fabricTypeName} ({jacketDesignNorm.fabricColorName})</span>
                      </span>
                    </div>
                  </div>

                  {/* Pants Preview Card (Reused PantsPreviewSVG) */}
                  <div className={`rounded-2xl ${ORDER_MODAL_INSET_CLASS} p-4 flex flex-col items-center gap-2`}>
                    <PantsPreviewSVG
                      design={pantsDesignNorm}
                      measurements={suitDetails.pants.measurements}
                      className="w-full max-w-[175px]"
                    />
                    <div className="text-center text-xs space-y-0.5">
                      <strong className="text-stone-900 dark:text-white block">البنطال</strong>
                      <span className="text-[11px] text-stone-500 dark:text-[#A9B7C0] block">
                        {pantsDesignNorm.cutName} · {pantsDesignNorm.riseName} · {pantsDesignNorm.pleatName}
                      </span>
                      <span className="text-[11px] text-stone-500 dark:text-[#A9B7C0] block">
                        {pantsDesignNorm.hemName} · {pantsDesignNorm.pocketName} · {pantsDesignNorm.creaseName} · {pantsDesignNorm.closureName}
                      </span>
                      <span className="inline-flex items-center justify-center gap-1.5 text-[11px] font-bold text-stone-700 dark:text-[#A9B7C0] pt-0.5">
                        <span
                          className="w-2.5 h-2.5 rounded-sm border border-black/20 shrink-0"
                          style={{ backgroundColor: pantsDesignNorm.fabricColor }}
                        />
                        <span>{pantsDesignNorm.fabricTypeName} ({pantsDesignNorm.fabricColorName})</span>
                      </span>
                    </div>
                  </div>

                  {/* Optional Vest Preview Card */}
                  {suitDetails.hasVest && suitDetails.vest && (
                    <div className="rounded-2xl bg-[#EDF2F6]/70 dark:bg-[#141E26] border border-amber-300/70 dark:border-amber-500/40 p-4 flex flex-col items-center gap-2">
                      <SuitVestPreviewSVG design={vestDesignNorm} className="w-full max-w-[165px]" />
                      <div className="text-center text-xs space-y-0.5">
                        <strong className="text-stone-900 dark:text-white block">الصديري</strong>
                        <span className="text-[11px] text-stone-500 dark:text-[#A9B7C0] block">
                          {vestDesignNorm.collarName} · {vestDesignNorm.buttonName} · {vestDesignNorm.pocketName}
                        </span>
                        <span className="inline-flex items-center justify-center gap-1.5 text-[11px] font-bold text-stone-700 dark:text-[#A9B7C0] pt-0.5">
                          <span
                            className="w-2.5 h-2.5 rounded-sm border border-black/20 shrink-0"
                            style={{ backgroundColor: vestDesignNorm.fabricColor }}
                          />
                          <span>{vestDesignNorm.fabricTypeName} ({vestDesignNorm.fabricColorName})</span>
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Financial & Piece Summary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className={`${ORDER_MODAL_CARD_CLASS} !p-4 space-y-2.5`}>
                  <h4 className="font-black text-stone-900 dark:text-white">تفصيل القطع والمقاسات</h4>
                  <div className="space-y-2">
                    <div className={`p-2.5 ${ORDER_MODAL_INSET_CLASS}`}>
                      <div className="flex justify-between font-bold text-stone-900 dark:text-white">
                        <span>الجاكيت ({ORDER_STATUS_CONFIG[suitDetails.jacket.status]?.label})</span>
                        <span>{formatNumber(pricingSummary.jacketPrice)} {currencySymbol}</span>
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-[#A9B7C0] mt-1">
                        الصدر: {suitDetails.jacket.measurements.chest ?? '—'} · الكتف:{' '}
                        {suitDetails.jacket.measurements.shoulder ?? '—'} · الخصر:{' '}
                        {suitDetails.jacket.measurements.waist ?? '—'} · الكم:{' '}
                        {suitDetails.jacket.measurements.sleeveLength ?? '—'} · الطول:{' '}
                        {suitDetails.jacket.measurements.length ?? '—'} ({suitDetails.jacket.measurements.unit === 'inch' ? 'إنش' : 'سم'})
                      </div>
                    </div>

                    <div className={`p-2.5 ${ORDER_MODAL_INSET_CLASS}`}>
                      <div className="flex justify-between font-bold text-stone-900 dark:text-white">
                        <span>البنطال ({ORDER_STATUS_CONFIG[suitDetails.pants.status]?.label})</span>
                        <span>{formatNumber(pricingSummary.pantsPrice)} {currencySymbol}</span>
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-[#A9B7C0] mt-1">
                        الخصر: {suitDetails.pants.measurements.waist ?? '—'} · الأرداف:{' '}
                        {suitDetails.pants.measurements.hips ?? '—'} · الفخذ:{' '}
                        {suitDetails.pants.measurements.thigh ?? '—'} · الركبة:{' '}
                        {suitDetails.pants.measurements.knee ?? '—'} · الطول:{' '}
                        {suitDetails.pants.measurements.length ?? '—'} · فتحة الرجل:{' '}
                        {suitDetails.pants.measurements.hemWidth ?? '—'} ({suitDetails.pants.measurements.unit === 'inch' ? 'إنش' : 'سم'})
                      </div>
                    </div>

                    {suitDetails.hasVest && suitDetails.vest && (
                      <div className="p-2.5 rounded-xl bg-[#EDF2F6]/70 dark:bg-[#141E26] border border-amber-200/80 dark:border-amber-500/35">
                        <div className="flex justify-between font-bold text-stone-900 dark:text-white">
                          <span>الصديري ({ORDER_STATUS_CONFIG[suitDetails.vest.status]?.label})</span>
                          <span>{formatNumber(pricingSummary.vestPrice)} {currencySymbol}</span>
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-[#A9B7C0] mt-1">
                          الصدر: {suitDetails.vest.measurements.chest ?? '—'} · الكتف:{' '}
                          {suitDetails.vest.measurements.shoulder ?? '—'} · الخصر:{' '}
                          {suitDetails.vest.measurements.waist ?? '—'} · الطول:{' '}
                          {suitDetails.vest.measurements.length ?? '—'} ({suitDetails.vest.measurements.unit === 'inch' ? 'إنش' : 'سم'})
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className={`${ORDER_MODAL_CARD_CLASS} !p-4 space-y-2.5`}>
                  <h4 className="font-black text-stone-900 dark:text-white">الملخص المالي والتسليم</h4>
                  <div className="space-y-1.5 text-stone-700 dark:text-[#F2F4F5]">
                    <div className="flex flex-wrap justify-between gap-1">
                      <span>العميل:</span>
                      <strong className="text-stone-900 dark:text-white break-words">{clientName} ({clientPhone})</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>طريقة الاحتساب:</span>
                      <strong>
                        {pricingSummary.isPackagePricing
                          ? 'سعر باقة موحّد للبدلة'
                          : 'مجموع أسعار القطع المستقلة'}
                      </strong>
                    </div>
                    {pricingSummary.isPackagePricing && (
                      <div className="flex justify-between text-[11px] text-stone-500 dark:text-[#A9B7C0]">
                        <span>مجموع القطع قبل الباقة:</span>
                        <span>{formatNumber(pricingSummary.componentsSubtotal)} {currencySymbol}</span>
                      </div>
                    )}
                    <div className="flex justify-between pt-2 border-t border-[#CFDCE4] dark:border-[#345E67] text-sm">
                      <span className="font-black text-stone-900 dark:text-white">الإجمالي المعتمد:</span>
                      <strong className="font-black text-stone-900 dark:text-white tabular-nums">
                        {formatNumber(numTotalPrice)} {currencySymbol}
                      </strong>
                    </div>
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                      <span>العربون / المدفوع:</span>
                      <strong className="tabular-nums">{formatNumber(numDeposit)} {currencySymbol}</strong>
                    </div>
                    <div className="flex justify-between text-amber-800 dark:text-amber-300">
                      <span>المتبقي عند التسليم:</span>
                      <strong className="tabular-nums">{formatNumber(remainingPreview)} {currencySymbol}</strong>
                    </div>
                    <div className="space-y-1 pt-2 border-t border-[#CFDCE4] dark:border-[#345E67] tabular-nums">
                      <div className="flex justify-between">
                        <span>تاريخ الاستلام:</span>
                        <strong className="font-mono">{receivedDate}</strong>
                      </div>
                      {fittingDate && (
                        <div className="flex justify-between text-amber-700 dark:text-amber-400">
                          <span>موعد البروفة:</span>
                          <strong className="font-mono">{fittingDate}</strong>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span>تاريخ التسليم:</span>
                        <strong className="font-mono">{deliveryDate}</strong>
                      </div>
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
        title="إغلاق نافذة البدلة"
        description="هل تريد الخروج من نافذة تفصيل البدلة؟ لن يتم حفظ التعديلات غير المعتمدة."
        confirmLabel="نعم، خروج"
        cancelLabel="متابعة التفصيل"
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
