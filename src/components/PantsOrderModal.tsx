import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from './ui/ToastNotification';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  DollarSign,
  Eye,
  Flame,
  Layers,
  Phone,
  RotateCcw,
  Ruler,
  Scissors,
  SlidersHorizontal,
  User,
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
  User as UserType,
} from '../types';
import {
  DEFAULT_PANTS_DESIGN,
  DEFAULT_PANTS_MEASUREMENTS,
  PANTS_MEASUREMENT_FIELDS,
  generatePantsOrderNumber,
  normalizePantsDesign,
  isPantsOrder,
} from '../data/pantsOptions';
import { findMatchingClient } from '../data/yalakModels';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { getCurrencySymbol } from '../utils/currency';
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
import { CollapsibleOptionGroup } from './design-options/CollapsibleOptionGroup';
import { GarmentDesignSummary } from './design-options/GarmentDesignSummary';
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
  calculatePantsFabricMeters,
  getProjectedInventoryBalance,
} from '../utils/fabricConsumptionCalculator';
import {
  OrderDatesFieldGroup,
  validateOrderDates,
} from './ui/OrderDatesFieldGroup';

interface PantsOrderModalProps {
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
  initialDesign?: Partial<PantsDesignDetails> | null;
  currentUser?: UserType | null;
  orders?: Order[];
}

const PANTS_WIZARD_STEPS = [
  { step: 1, label: 'العميل والمقاسات', shortDesc: 'بيانات العميل ومقاسات البنطال' },
  { step: 2, label: 'الموديل والتصميم', shortDesc: 'القَصّة والجيوب والخصر واللون' },
  { step: 3, label: 'القماش', shortDesc: 'مصدر القماش والأمتار' },
  { step: 4, label: 'السعر والمواعيد', shortDesc: 'السعر والعربون والحالة' },
  { step: 5, label: 'المراجعة', shortDesc: 'تأكيد وحفظ الطلب' },
];

const PANTS_STATUS_OPTIONS: Array<{ value: OrderStatus; label: string }> = [
  { value: 'received', label: ORDER_STATUS_CONFIG.received.label },
  { value: 'cutting', label: ORDER_STATUS_CONFIG.cutting.label },
  { value: 'sewing', label: ORDER_STATUS_CONFIG.sewing.label },
  { value: 'fitting', label: ORDER_STATUS_CONFIG.fitting.label },
  { value: 'ready', label: ORDER_STATUS_CONFIG.ready.label },
  { value: 'delivered', label: ORDER_STATUS_CONFIG.delivered.label },
  { value: 'cancelled', label: ORDER_STATUS_CONFIG.cancelled.label },
];

export const PantsOrderModal: React.FC<PantsOrderModalProps> = ({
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
  orders,
}) => {
  const sourceOrder = editingOrder || repeatOrder || null;
  const isEditing = Boolean(editingOrder);
  const isRepeating = Boolean(repeatOrder && !editingOrder);



  const [currentStep, setCurrentStep] = useState(1);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [currencySymbol, setCurrencySymbol] = useState(getCurrencySymbol());
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showDesktopSpecs, setShowDesktopSpecs] = useState(false);

  const activeStepBtnRef = useRef<HTMLButtonElement>(null);
  const draftOrderIdRef = useRef<string>(editingOrder?.id || `ord-pn-${Date.now()}`);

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

  const lastClientPantsOrder = useMemo(() => {
    if (!selectedClientId && !clientPhone.trim()) return null;
    const client = existingClients.find(c => c.id === selectedClientId || (clientPhone && c.phone === clientPhone));
    const targetId = client?.id || selectedClientId;
    const targetPhone = client?.phone || clientPhone;
    const clientOrders = (orders || []).filter(o => 
      (o.clientId === targetId || o.customerId === targetId || (targetPhone && o.clientPhone === targetPhone)) &&
      (isPantsOrder(o) || o.garmentType?.includes('بنطال') || o.pantsMeasurements)
    );
    if (clientOrders.length === 0) return null;
    return clientOrders.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())[0];
  }, [orders, existingClients, selectedClientId, clientPhone]);

  const handleApplyLastClientOrderSpecs = () => {
    if (!lastClientPantsOrder) return;
    if (lastClientPantsOrder.pantsMeasurements) {
      setMeasurements({ ...DEFAULT_PANTS_MEASUREMENTS, ...lastClientPantsOrder.pantsMeasurements });
    }
    if (lastClientPantsOrder.pantsDetails) {
      setPantsDesign(normalizePantsDesign(lastClientPantsOrder.pantsDetails));
    }
    if (lastClientPantsOrder.totalPrice) {
      setTotalPrice(lastClientPantsOrder.totalPrice);
    }
    toast.success('تم استنساخ مواصفات ومقاسات آخر طلب بنجاح', `الطلب #${lastClientPantsOrder.orderNumber}`);
  };

  const autoPhoneMatch = useMemo(() => {
    if (clientMode !== 'new' || !clientPhone.trim()) return undefined;
    return findMatchingClient(existingClients, workshopId, undefined, clientPhone);
  }, [clientMode, clientPhone, existingClients, workshopId]);

  // Measurements
  const [measurements, setMeasurements] = useState<PantsMeasurements>(() => {
    const src = sourceOrder?.pantsMeasurements || initialMatchedClient?.pantsMeasurements;
    if (src) return { ...DEFAULT_PANTS_MEASUREMENTS, ...src };
    if (initialMatchedClient?.measurements) {
      return {
        ...DEFAULT_PANTS_MEASUREMENTS,
        unit: initialMatchedClient.measurements.unit || 'cm',
        waist: initialMatchedClient.measurements.pantsWaist ?? initialMatchedClient.measurements.waist,
        hips: initialMatchedClient.measurements.hips,
        thigh: initialMatchedClient.measurements.thighCircumference,
        length: initialMatchedClient.measurements.pantsLength,
        hemWidth: initialMatchedClient.measurements.pantsHemWidth,
      };
    }
    return { ...DEFAULT_PANTS_MEASUREMENTS };
  });

  // Pants Design
  const [pantsDesign, setPantsDesign] = useState<PantsDesignDetails>(() =>
    normalizePantsDesign(sourceOrder?.pantsDetails || initialDesign || DEFAULT_PANTS_DESIGN)
  );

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
      sourceOrder?.pantsDetails?.fabricColorName ||
      ''
  );
  const [isMetersManual, setIsMetersManual] = useState<boolean>(Boolean(sourceOrder));
  const [fabricMeters, setFabricMeters] = useState<number | ''>(
    sourceOrder?.inventoryUsedQuantity || sourceOrder?.fabricMeters || 1.45
  );
  const [fabricDetails, setFabricDetails] = useState<string>(
    sourceOrder?.fabricDetails || ''
  );
  const [fabricLocation, setFabricLocation] = useState<string>(sourceOrder?.fabricLocation || '');

  // Pricing, Status, Dates
  const [totalPrice, setTotalPrice] = useState<number | ''>(sourceOrder?.totalPrice ?? '');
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

  useEffect(() => {
    if (isOpen) {
      setCurrentStep(1);
      setFormError(null);
      setShowExitConfirm(false);
      setIsSaving(false);
      draftOrderIdRef.current = editingOrder?.id || `ord-pn-${Date.now()}`;
      setIsMetersManual(Boolean(sourceOrder));
    }
  }, [isOpen, editingOrder?.id, sourceOrder]);

  useEffect(() => {
    activeStepBtnRef.current?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [currentStep]);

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

  const autoPantsMeters = useMemo(
    () =>
      calculatePantsFabricMeters({
        length: measurements.length,
        waist: measurements.waist,
        hips: measurements.hips,
        unit: measurements.unit,
        fabricWidthCm:
          fabricSource === 'inventory' ? selectedInventoryFabric?.fabricWidthCm : undefined,
      }),
    [
      measurements.length,
      measurements.waist,
      measurements.hips,
      measurements.unit,
      fabricSource,
      selectedInventoryFabric?.fabricWidthCm,
    ]
  );

  useEffect(() => {
    if (!isMetersManual && !isEditing) {
      setFabricMeters(autoPantsMeters);
    }
  }, [autoPantsMeters, isMetersManual, isEditing]);

  const hasRegisteredInventoryColors =
    fabricSource === 'inventory' &&
    Boolean(selectedInventoryFabric) &&
    resolveFabricColorTrackingMode(selectedInventoryFabric) !== 'none';

  const handleSelectInventoryFabricColor = (col: FabricColorVariant) => {
    setSelectedFabricColorId(col.id);
    setSelectedFabricColorName(col.name);
    setPantsDesign((prev) =>
      normalizePantsDesign({
        ...prev,
        fabricColor: col.colorHex || prev.fabricColor,
        fabricColorName: col.name,
      })
    );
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

  const normalizedDesign = useMemo(() => normalizePantsDesign(pantsDesign), [pantsDesign]);
  const deferredDesign = useDeferredValue(normalizedDesign);

  const handleSelectExistingClient = (client: Client) => {
    setClientMode('existing');
    setSelectedClientId(client.id);
    setClientName(client.name);
    setClientPhone(client.phone);
    if (client.pantsMeasurements) {
      setMeasurements({ ...DEFAULT_PANTS_MEASUREMENTS, ...client.pantsMeasurements });
    } else if (client.measurements) {
      setMeasurements({
        unit: client.measurements.unit || 'cm',
        waist: client.measurements.pantsWaist ?? client.measurements.waist,
        hips: client.measurements.hips,
        thigh: client.measurements.thighCircumference,
        knee: undefined,
        length: client.measurements.pantsLength,
        hemWidth: client.measurements.pantsHemWidth,
        notes: '',
      });
    }
  };

  const handleUnitChange = (newUnit: MeasurementUnit) => {
    if (newUnit === measurements.unit) return;
    const convert = newUnit === 'cm' ? inchToCm : cmToInch;
    const updated: PantsMeasurements = { ...measurements, unit: newUnit };
    PANTS_MEASUREMENT_FIELDS.forEach((f) => {
      const val = measurements[f.key];
      if (typeof val === 'number' && !isNaN(val)) {
        updated[f.key] = convert(val);
      }
    });
    setMeasurements(updated);
  };

  const recordedCount = useMemo(
    () =>
      PANTS_MEASUREMENT_FIELDS.filter((f) => {
        const v = measurements[f.key];
        return typeof v === 'number' && !isNaN(v) && v > 0;
      }).length,
    [measurements]
  );

  const numTotalPrice = Math.max(0, Number(totalPrice) || 0);
  const numDeposit = Math.max(0, Number(deposit) || 0);
  const numRemaining = Math.max(0, parseFloat((numTotalPrice - numDeposit).toFixed(2)));

  if (!isOpen) return null;

  const validateStep = (targetStep: number): boolean => {
    setFormError(null);
    if (currentStep === 1 && targetStep > 1) {
      if (!clientName.trim()) {
        setFormError('يرجى إدخال اسم العميل');
        return false;
      }
      if (!clientPhone.trim()) {
        setFormError('يرجى إدخال رقم هاتف العميل');
        return false;
      }
    }
    if (currentStep === 3 && targetStep > 3) {
      if (fabricSource === 'inventory') {
        if (!selectedInventoryFabric) {
          setFormError('يرجى اختيار قماش من المخزون أو التحويل إلى قماش العميل');
          return false;
        }
        const parsedMeters = Number(fabricMeters);
        if (fabricMeters === '' || !Number.isFinite(parsedMeters) || parsedMeters <= 0) {
          setFormError('يرجى إدخال كمية القماش المطلوبة بالمتر');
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
                activeColor?.name || selectedFabricColorName || normalizedDesign.fabricColorName,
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
        setFormError('يرجى إدخال سعر تفصيل البنطال');
        return false;
      }
      if (numDeposit > numTotalPrice) {
        setFormError('مبلغ العربون لا يمكن أن يتجاوز إجمالي سعر البنطال');
        return false;
      }
      const stepDateCheck = validateOrderDates(receivedDate, deliveryDate);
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
      return;
    }
    if (fabricSource === 'inventory') {
      if (!selectedInventoryFabric || fabricMeters === '' || Number(fabricMeters) <= 0) {
        setFormError('يرجى تحديد القماش وإدخال كمية القماش المطلوبة بالمتر');
        setCurrentStep(3);
        return;
      }
      const reqMeters = Math.max(0.25, Number(fabricMeters));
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
              activeColor?.name || selectedFabricColorName || normalizedDesign.fabricColorName,
            inventoryUsedQuantity: reqMeters,
            fabricMeters: reqMeters,
          },
        ],
        editingOrder ? [editingOrder] : [],
        inventoryFabrics
      );
      if (!check.valid) {
        setFormError(check.errorMessage || 'الكمية المطلوبة تتجاوز المتاح في المخزون');
        setCurrentStep(3);
        return;
      }
    }
    if (numTotalPrice <= 0) {
      setFormError('يرجى تحديد سعر صحيح للبنطال');
      setCurrentStep(4);
      return;
    }
    if (numDeposit > numTotalPrice) {
      setFormError('العربون يتجاوز إجمالي السعر');
      setCurrentStep(4);
      return;
    }
    const saveDateCheck = validateOrderDates(receivedDate, deliveryDate);
    if (!saveDateCheck.valid) {
      setFormError(saveDateCheck.error || 'تاريخ التسليم لا يمكن أن يسبق تاريخ الاستلام');
      setCurrentStep(4);
      return;
    }

    const matchedClient = findMatchingClient(
      existingClients,
      workshopId,
      clientMode === 'existing' ? selectedClientId : undefined,
      clientPhone.trim()
    );

    const targetOrderId = editingOrder?.id || draftOrderIdRef.current;
    const targetOrderNumber = editingOrder?.orderNumber || generatePantsOrderNumber();
    const cleanMeters = Math.max(0.25, Number(fabricMeters) || autoPantsMeters || 1.45);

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
          note: 'عربون تفصيل بنطال رجالي',
          isInitialDeposit: true,
          createdAt: `${receivedDate} 10:00`,
        },
      ];
    }

    const totalPaid =
      payments.length > 0
        ? parseFloat(payments.reduce((s, p) => s + p.amount, 0).toFixed(2))
        : numDeposit;

    const activeInventoryColor =
      fabricSource === 'inventory' && selectedInventoryFabric && hasRegisteredInventoryColors
        ? findFabricColorMatch(selectedInventoryFabric, selectedFabricColorId, selectedFabricColorName)
        : undefined;

    const finalDesign = activeInventoryColor
      ? normalizePantsDesign({
          ...normalizedDesign,
          fabricColor: activeInventoryColor.colorHex || normalizedDesign.fabricColor,
          fabricColorName: activeInventoryColor.name,
        })
      : normalizedDesign;

    const displayInvColor = activeInventoryColor?.name || selectedInventoryFabric?.color;
    const resolvedFabricDetails =
      fabricSource === 'inventory' && selectedInventoryFabric
        ? `${selectedInventoryFabric.name}${displayInvColor ? ` (${displayInvColor})` : ''}`
        : fabricDetails.trim() || `${finalDesign.fabricTypeName} — ${finalDesign.fabricColorName}`;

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
      type: 'pants',
      category: 'pants',
      garmentType: `بنطال رجالي (${finalDesign.cutName})`,
      fabricSource,
      inventoryFabricId: fabricSource === 'inventory' ? selectedInventoryFabric?.id : undefined,
      inventoryFabricName: fabricSource === 'inventory' ? selectedInventoryFabric?.name : undefined,
      inventoryFabricColorId: fabricSource === 'inventory' ? activeInventoryColor?.id : undefined,
      inventoryFabricColorName: fabricSource === 'inventory' ? activeInventoryColor?.name : undefined,
      inventoryFabricColorHex: fabricSource === 'inventory' ? activeInventoryColor?.colorHex : undefined,
      inventoryUsedQuantity: fabricSource === 'inventory' ? cleanMeters : undefined,
      fabricDetails: resolvedFabricDetails,
      fabricType: finalDesign.fabricTypeName,
      fabricColor: finalDesign.fabricColorName,
      fabricMeters: cleanMeters,
      fabricLocation:
        fabricSource === 'inventory'
          ? selectedInventoryFabric?.location || fabricLocation.trim()
          : fabricLocation.trim(),
      status,
      isUrgent,
      receivedDate,
      deliveryDate,
      totalPrice: numTotalPrice,
      deposit: totalPaid,
      paidAmount: totalPaid,
      remainingPrice: Math.max(0, parseFloat((numTotalPrice - totalPaid).toFixed(2))),
      paymentMethod,
      payments,
      notes: orderNotes.trim(),
      pantsDetails: finalDesign,
      pantsMeasurements: { ...measurements },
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

  return (
    <>
      <ModalShell
        isOpen={isOpen}
        onClose={() => setShowExitConfirm(true)}
        title={
          isEditing
            ? `تعديل طلب البنطال #${editingOrder?.orderNumber}`
            : isRepeating
            ? 'إعادة تفصيل بنطال بنفس المواصفات'
            : 'طلب تفصيل بنطال رجالي جديد'
        }
        subtitle="خطوات مرتبة لتسجيل العميل والمقاسات أولاً ثم الموديل والقماش والسعر"
        icon={<Scissors className="w-5 h-5 text-[#F0B173]" />}
        headerTone="navy"
        badge={
          isUrgent ? (
            <StatusBadge tone="rose" size="xs" icon={<Flame className="w-3 h-3" />}>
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
            totalSteps={PANTS_WIZARD_STEPS.length}
            currentLabel={PANTS_WIZARD_STEPS[currentStep - 1]?.label}
            onBack={() => setCurrentStep((s) => Math.max(1, s - 1))}
            onNext={() => handleGoStep(currentStep + 1)}
            onSubmit={handleSubmit}
            submitDisabled={isSaving}
            submitLabel={isEditing ? 'حفظ تعديلات البنطال' : 'اعتماد وحفظ طلب البنطال'}
            submitButtonId="btn-save-pants-order"
            nextVariant="luxury"
            submitVariant="primary"
          />
        }
      >
        {/* Pinned Stepper */}
        <OrderWizardStepper
          steps={PANTS_WIZARD_STEPS}
          currentStep={currentStep}
          onStepClick={handleGoStep}
          tone="amber"
          activeStepBtnRef={activeStepBtnRef}
        />

        {/* Body */}
        <div className={ORDER_MODAL_VIEWPORT_CLASS}>
          {isRepeating && repeatOrder && (
            <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-500/35 bg-amber-50/75 dark:bg-amber-950/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <RotateCcw className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-black text-amber-950 dark:text-amber-200">
                    إعادة تفصيل بنطال من الطلب #{repeatOrder.orderNumber}
                  </p>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300/90 mt-0.5 truncate">
                    {normalizedDesign.cutName} · {normalizedDesign.hemName} · {normalizedDesign.fabricColorName}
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
            <div className="p-3.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-800 dark:text-rose-200 rounded-2xl text-xs font-bold flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
              <button
                type="button"
                onClick={() => setFormError(null)}
                className="p-1 min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 flex items-center justify-center text-rose-600 dark:text-rose-400 hover:text-rose-900 dark:hover:text-white cursor-pointer shrink-0"
                aria-label="إغلاق التنبيه"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* STEP 1: Client & Pants Measurements */}
          {currentStep === 1 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start animate-in fade-in duration-150">
              <section className={`lg:col-span-5 ${ORDER_MODAL_CARD_CLASS} space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E6EDF2] dark:border-[#243842] pb-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                      <User className="w-4 h-4 text-[#154A52] dark:text-[#78D3DC]" />
                      <span>الخطوة 1: بيانات العميل</span>
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-[#93A1AA] mt-0.5">
                      اختر عميلاً مسجلاً لاستيراد مقاسات البنطال السابقة، أو أدخل بيانات عميل جديد
                    </p>
                  </div>
                  <SegmentedTabs
                    size="sm"
                    value={clientMode}
                    onChange={(mode) => {
                      setClientMode(mode);
                      if (mode === 'new') setSelectedClientId('');
                    }}
                    items={[
                      { id: 'existing', label: `عميل مسجل (${existingClients.length})` },
                      { id: 'new', label: 'عميل جديد +' },
                    ]}
                  />
                </div>

                {lastClientPantsOrder && !isEditing && (
                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="luxury"
                      onClick={handleApplyLastClientOrderSpecs}
                      className="gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>⚡ استنساخ آخر طلب بنطال (#{lastClientPantsOrder.orderNumber})</span>
                    </Button>
                  </div>
                )}

                {clientMode === 'existing' && (
                  <div className={`${ORDER_MODAL_INSET_CLASS} p-4 rounded-2xl space-y-3`}>
                    <input
                      type="text"
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      placeholder="ابحث بالاسم أو رقم الجوال..."
                      className="kh-input text-xs font-bold"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto overscroll-contain">
                      {filteredClients.map((c) => (
                        <OptionTile
                          key={c.id}
                          selected={selectedClientId === c.id}
                          tone="amber"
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
                          {c.pantsMeasurements && (
                            <StatusBadge tone="amber" size="xs">مقاس بنطال</StatusBadge>
                          )}
                        </OptionTile>
                      ))}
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
                      placeholder="الاسم الكامل"
                      className="kh-input font-bold"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                      رقم الجوال <span className="text-rose-600">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="tel"
                        inputMode="tel"
                        dir="ltr"
                        value={clientPhone}
                        onChange={(e) => setClientPhone(e.target.value)}
                        placeholder="05XXXXXXXX"
                        className="kh-input font-bold text-right pr-9 tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                {autoPhoneMatch && (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>تم العثور على ملف العميل ({autoPhoneMatch.name})</span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="success"
                      onClick={() => handleSelectExistingClient(autoPhoneMatch)}
                    >
                      ربط الملف واسترجاع المقاس
                    </Button>
                  </div>
                )}
              </section>

              {/* Pants 6 Measurements Card */}
              <section className={`lg:col-span-7 ${ORDER_MODAL_CARD_CLASS} space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E6EDF2] dark:border-[#243842] pb-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                      <Ruler className="w-4 h-4 text-[#CC7233] dark:text-[#E5944D]" />
                      <span>مقاسات البنطال الرجالي</span>
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-[#93A1AA] mt-0.5 tabular-nums">
                      تم إدخال {recordedCount} من {PANTS_MEASUREMENT_FIELDS.length} مقاسات — التحويل بين السم والإنش يتم تلقائياً
                    </p>
                  </div>
                  <SegmentedTabs
                    size="sm"
                    value={measurements.unit}
                    onChange={handleUnitChange}
                    items={[
                      { id: 'cm', label: 'سم' },
                      { id: 'inch', label: 'إنش' },
                    ]}
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-3.5">
                  {PANTS_MEASUREMENT_FIELDS.map((field) => (
                    <div key={field.key} className="space-y-1.5">
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                        {field.label}
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={measurements[field.key] ?? ''}
                          onChange={(e) => {
                            const v = e.target.value === '' ? undefined : parseFloat(e.target.value);
                            setMeasurements((prev) => ({ ...prev, [field.key]: v }));
                          }}
                          placeholder={measurements.unit === 'cm' ? field.placeholderCm : field.placeholderInch}
                          className="kh-input pl-11 font-black tabular-nums"
                        />
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-stone-500 dark:text-[#93A1AA] font-bold pointer-events-none">
                          {measurements.unit === 'cm' ? 'سم' : 'إنش'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                    ملاحظات المقاس والقصّة الخاصة بالبنطال
                  </label>
                  <input
                    type="text"
                    value={measurements.notes || ''}
                    onChange={(e) => setMeasurements((prev) => ({ ...prev, notes: e.target.value }))}
                    placeholder="مثال: خصر مريح نصف سم، طول مناسب لحذاء رسمي بدون تكدس"
                    className="kh-input text-xs"
                  />
                </div>
              </section>
            </div>
          )}

          {/* STEP 2: Model, Design & Independent Front SVG Preview */}
          {currentStep === 2 && (
            <div className="animate-in fade-in duration-150">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
                {/* Live Front SVG Preview on Desktop & Mobile */}
                <div className={`lg:col-span-5 lg:sticky lg:top-0 ${ORDER_MODAL_CARD_CLASS} space-y-3`}>
                  <div className="flex items-center justify-between gap-2 border-b border-[#E6EDF2] dark:border-[#243842] pb-2 shrink-0">
                    <div className="min-w-0">
                      <h4 className="text-xs font-black text-stone-950 dark:text-white">
                        معاينة البنطال التفاعلية
                      </h4>
                      <p className="text-[11px] text-stone-500 dark:text-[#93A1AA] truncate">
                        تحديث فوري للقَصّة والجيوب والخصر ونوع القماش واللون
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowDesktopSpecs((v) => !v)}
                        aria-pressed={showDesktopSpecs}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                          showDesktopSpecs
                            ? 'bg-[#154A52] text-white border-[#154A52] dark:bg-[#1E5C66] dark:border-[#52BFC9]/40'
                            : 'bg-[#F9F3E6] dark:bg-[#14222A] text-stone-700 dark:text-stone-200 border-[#C9B99B] dark:border-[#304750] hover:border-[#CC7233]'
                        }`}
                      >
                        {showDesktopSpecs ? (
                          <>
                            <Eye className="w-3.5 h-3.5 shrink-0" />
                            <span>عرض المعاينة</span>
                          </>
                        ) : (
                          <>
                            <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                            <span>المواصفات</span>
                          </>
                        )}
                      </button>
                      <span
                        className="w-6 h-6 rounded-lg border border-black/15 shrink-0"
                        style={{ backgroundColor: normalizedDesign.fabricColor }}
                        title={normalizedDesign.fabricColorName}
                      />
                    </div>
                  </div>

                  {!showDesktopSpecs ? (
                    <div className="studio-svg-stage atelier-swatch-stage rounded-2xl bg-[radial-gradient(ellipse_at_top,_#F9F3E6_0%,_#EFE5D1_65%,_#E4D7BF_100%)] dark:bg-[radial-gradient(ellipse_at_top,_#182A35_0%,_#0E1A22_75%,_#091117_100%)] border border-[#C9B99B] dark:border-[#304750] p-3.5 sm:p-4 flex items-center justify-center min-h-[260px] sm:min-h-[360px]">
                      <PantsPreviewSVG
                        design={deferredDesign}
                        measurements={measurements}
                        showStudioControls
                        fitStage
                      />
                    </div>
                  ) : (
                    <div className="p-3 rounded-2xl border border-[#C9B99B] dark:border-[#304750] bg-white/70 dark:bg-[#111C24]">
                      <GarmentDesignSummary
                        garment={{ type: 'pants', design: deferredDesign }}
                        compact
                      />
                    </div>
                  )}
                </div>

                {/* Design Controls */}
                <div className="lg:col-span-7 space-y-4">
                  <div className={ORDER_MODAL_CARD_CLASS}>
                    <PantsCustomizationControls
                      value={normalizedDesign}
                      onChange={setPantsDesign}
                      inventoryColorControl={
                        hasRegisteredInventoryColors && selectedInventoryFabric ? (
                          <InventoryFabricColorPicker
                            fabric={selectedInventoryFabric}
                            selectedColorId={selectedFabricColorId}
                            selectedColorName={selectedFabricColorName || normalizedDesign.fabricColorName}
                            requestedMeters={Number(fabricMeters) || 0}
                            onSelectColor={handleSelectInventoryFabricColor}
                            title={`ألوان القماش (${selectedInventoryFabric.name})`}
                            compact
                          />
                        ) : undefined
                      }
                    />
                  </div>

                  <CollapsibleOptionGroup
                    title="مقاسات البنطال السريعة"
                    icon={<Ruler className="w-4 h-4" />}
                    selectedSummary={`الخصر: ${measurements.waist ?? '—'} · الفخذ: ${measurements.thigh ?? '—'} · الركبة: ${measurements.knee ?? '—'} · الأسفل: ${measurements.hemWidth ?? '—'} · الطول: ${measurements.length ?? '—'} (${measurements.unit === 'cm' ? 'سم' : 'إنش'})`}
                    defaultOpen={false}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                      <span className="text-[11px] font-bold text-stone-500 dark:text-[#93A1AA]">
                        يمكنك تعديل المقاسات مباشرة ومتابعة المعاينة في نفس الوقت
                      </span>
                      <SegmentedTabs
                        size="sm"
                        value={measurements.unit}
                        onChange={handleUnitChange}
                        items={[
                          { id: 'cm', label: 'سم' },
                          { id: 'inch', label: 'إنش' },
                        ]}
                      />
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {PANTS_MEASUREMENT_FIELDS.map((field) => (
                        <div key={field.key} className="space-y-1">
                          <label className="block text-[11px] font-bold text-stone-700 dark:text-stone-300">
                            {field.label} ({measurements.unit === 'cm' ? 'سم' : 'إنش'})
                          </label>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            value={measurements[field.key] ?? ''}
                            onChange={(e) => {
                              const v = e.target.value === '' ? undefined : parseFloat(e.target.value);
                              setMeasurements((prev) => ({ ...prev, [field.key]: v }));
                            }}
                            placeholder={measurements.unit === 'cm' ? field.placeholderCm : field.placeholderInch}
                            className="kh-input !min-h-[36px] text-sm font-black text-center tabular-nums"
                          />
                        </div>
                      ))}
                    </div>
                  </CollapsibleOptionGroup>

                  <div className="lg:hidden">
                    <GarmentDesignSummary
                      garment={{ type: 'pants', design: deferredDesign }}
                      compact
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Fabric Source & Meters */}
          {currentStep === 3 && (
            <div className={`${ORDER_MODAL_CARD_CLASS} space-y-4 animate-in fade-in duration-150`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E6EDF2] dark:border-[#243842] pb-3">
                <div>
                  <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#154A52] dark:text-[#78D3DC]" />
                    <span>الخطوة 3: القماش والمصدر</span>
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-[#93A1AA] mt-0.5">
                    اختر القماش من مخزون المشغل لخصم الأمتار تلقائياً، أو أدخل تفاصيل قماش العميل
                  </p>
                </div>
                <SegmentedTabs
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
                inventoryFabrics.length === 0 ? (
                  <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs font-bold text-amber-900 dark:text-amber-200">
                    لا توجد أقمشة مسجلة في المخزون حالياً — يمكنك التحويل إلى "قماش من العميل".
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto overscroll-contain">
                      {inventoryFabrics.map((fab) => {
                        const active = selectedFabricId === fab.id;
                        return (
                          <OptionTile
                            key={fab.id}
                            selected={active}
                            tone="amber"
                            onClick={() => setSelectedFabricId(fab.id)}
                            className="p-3 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-black text-stone-900 dark:text-white truncate">
                                {fab.name}
                              </div>
                              <div className="text-[11px] text-stone-500 dark:text-[#93A1AA]">
                                {fab.color || 'متنوع'} · متاح{' '}
                                <strong className="tabular-nums text-emerald-700 dark:text-emerald-400">
                                  {fab.quantity} م
                                </strong>
                              </div>
                            </div>
                            {active && <Check className="w-4 h-4 text-[#CC7233] dark:text-[#E5944D] shrink-0" />}
                          </OptionTile>
                        );
                      })}
                    </div>

                    {selectedInventoryFabric && (
                      <InventoryFabricColorPicker
                        fabric={selectedInventoryFabric}
                        selectedColorId={selectedFabricColorId}
                        selectedColorName={selectedFabricColorName || normalizedDesign.fabricColorName}
                        requestedMeters={Number(fabricMeters) || 0}
                        onSelectColor={handleSelectInventoryFabricColor}
                        title="الألوان المسجلة لهذا القماش في المخزون"
                      />
                    )}
                  </div>
                )
              ) : (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                    وصف قماش العميل
                  </label>
                  <input
                    type="text"
                    value={fabricDetails}
                    onChange={(e) => setFabricDetails(e.target.value)}
                    placeholder="مثال: صوف إيطالي كحلي أو جابردين قطني بيج"
                    className="kh-input font-bold"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                      كمية القماش المطلوبة (متر)
                    </label>
                    {!isMetersManual && !isEditing ? (
                      <span className="text-[11px] font-bold text-[#154A52] dark:text-[#78D3DC] tabular-nums">
                        تلقائي ({autoPantsMeters} م)
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setIsMetersManual(false);
                          setFabricMeters(autoPantsMeters);
                        }}
                        className="text-[11px] font-black text-[#CC7233] hover:underline cursor-pointer tabular-nums"
                      >
                        حساب تلقائي ({autoPantsMeters} م)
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
                    className="kh-input text-sm font-black text-center tabular-nums"
                  />
                  {fabricSource === 'inventory' && selectedInventoryFabric && (() => {
                    const proj = getProjectedInventoryBalance({
                      fabric: selectedInventoryFabric,
                      colorId: selectedFabricColorId,
                      colorName: selectedFabricColorName || normalizedDesign.fabricColorName,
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
                    موقع حفظ القماش / الرف
                  </label>
                  <input
                    type="text"
                    value={fabricLocation}
                    onChange={(e) => setFabricLocation(e.target.value)}
                    placeholder="مثال: رف البناطيل P-3"
                    className="kh-input font-bold"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Pricing, Payment Method, Dates & Status */}
          {currentStep === 4 && (
            <div className={`${ORDER_MODAL_CARD_CLASS} space-y-4 animate-in fade-in duration-150`}>
              <div className="pb-3 border-b border-[#E6EDF2] dark:border-[#243842]">
                <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-[#CC7233] dark:text-[#E5944D]" />
                  <span>الخطوة 4: السعر، الدفع، والمواعيد</span>
                </h3>
                <p className="text-xs text-stone-500 dark:text-[#93A1AA] mt-0.5">
                  حدد إجمالي السعر والعربون وطريقة الدفع ومواعيد التسليم وحالة التنفيذ
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                    إجمالي سعر البنطال <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      step="1"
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
                    {isEditing ? 'المدفوع الحالي' : 'العربون / المدفوع مقدماً'}
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={deposit}
                      disabled={isEditing && (editingOrder?.payments?.length || 0) > 0}
                      onChange={(e) =>
                        setDeposit(e.target.value === '' ? '' : parseFloat(e.target.value))
                      }
                      className="kh-input pl-11 text-base font-black !text-emerald-700 dark:!text-emerald-400 tabular-nums disabled:opacity-65"
                    />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-stone-500 dark:text-[#93A1AA] font-bold">
                      {currencySymbol}
                    </span>
                  </div>
                  {!(isEditing && (editingOrder?.payments?.length || 0) > 0) && numTotalPrice > 0 && (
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
                        onClick={() => setDeposit(parseFloat((numTotalPrice * 0.5).toFixed(2)))}
                        className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-[#EDF2F6] dark:bg-[#0C161D] hover:bg-[#DCE5EC] text-[11px] font-bold text-[#154A52] dark:text-[#78D3DC] cursor-pointer"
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
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                    المبلغ المتبقي
                  </label>
                  <div className="min-h-[44px] px-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/35 rounded-xl flex items-center justify-between text-base font-black text-amber-900 dark:text-amber-300 tabular-nums">
                    <span>{numRemaining.toLocaleString()}</span>
                    <span className="text-xs font-bold text-amber-700 dark:text-amber-400">{currencySymbol}</span>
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
                      tone="amber"
                      onClick={() => setPaymentMethod(m.id as 'cash' | 'card' | 'transfer')}
                      className="p-3 !text-center text-xs font-bold"
                    >
                      {m.label}
                    </OptionTile>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E6EDF2] dark:border-[#243842] space-y-4">
                <OrderDatesFieldGroup
                  receivedDate={receivedDate}
                  deliveryDate={deliveryDate}
                  onChangeReceivedDate={setReceivedDate}
                  onChangeDeliveryDate={setDeliveryDate}
                  quickPresetDays={[3, 5, 7]}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                      حالة التنفيذ
                    </label>
                    <Select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as OrderStatus)}
                      className="kh-input text-xs font-bold"
                    >
                      {PANTS_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                    ملاحظات عامة للطلب أو الفاتورة
                  </label>
                  <textarea
                    rows={2}
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="أي توجيهات إضافية للخياطة أو التغليف..."
                    className="kh-input !min-h-[72px] text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: Full Review */}
          {currentStep === 5 && (
            <div className={`${ORDER_MODAL_CARD_CLASS} space-y-4 animate-in fade-in duration-150`}>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E6EDF2] dark:border-[#243842]">
                <div>
                  <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                    <ClipboardCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>الخطوة 5: مراجعة الطلب وتأكيده</span>
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-[#93A1AA] mt-0.5">
                    تأكد من صحة المقاسات والتصميم والحسابات قبل الاعتماد النهائي
                  </p>
                </div>
                <StatusBadge tone="amber" size="xs">
                  {ORDER_STATUS_CONFIG[status]?.label || status}
                </StatusBadge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className={`${ORDER_MODAL_INSET_CLASS} rounded-2xl p-3 flex flex-col items-center justify-center text-center overflow-hidden`}>
                  <div className="w-full max-w-[190px] flex items-center justify-center mb-2">
                    <PantsPreviewSVG design={normalizedDesign} measurements={measurements} />
                  </div>
                  <h4 className="font-extrabold text-sm text-stone-900 dark:text-white">بنطال رجالي مفصّل</h4>
                  <p className="text-xs text-stone-500 dark:text-[#93A1AA] mt-0.5">
                    {normalizedDesign.cutName} · {normalizedDesign.hemName}
                  </p>
                </div>

                <div className="md:col-span-2 space-y-3 text-xs">
                  <GarmentDesignSummary
                    garment={{ type: 'pants', design: normalizedDesign }}
                    compact
                  />

                  <div className={`p-3 ${ORDER_MODAL_INSET_CLASS} space-y-1`}>
                    <div className="flex items-center justify-between">
                      <span className="text-stone-500 dark:text-[#93A1AA] font-bold">العميل:</span>
                      <strong className="text-stone-900 dark:text-white text-sm">{clientName}</strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-stone-500 dark:text-[#93A1AA] font-bold">الجوال:</span>
                      <span dir="ltr" className="font-semibold text-stone-900 dark:text-white tabular-nums">{clientPhone}</span>
                    </div>
                  </div>

                  <div className={`p-3 ${ORDER_MODAL_INSET_CLASS} grid grid-cols-2 sm:grid-cols-3 gap-2 text-stone-700 dark:text-stone-300 tabular-nums`}>
                    {PANTS_MEASUREMENT_FIELDS.map((f) => (
                      <div key={f.key}>
                        {f.label}:{' '}
                        <strong className="text-stone-900 dark:text-white">
                          {measurements[f.key] ?? '—'} {measurements.unit === 'cm' ? 'سم' : 'إنش'}
                        </strong>
                      </div>
                    ))}
                  </div>

                  <div className={`p-3 ${ORDER_MODAL_INSET_CLASS} space-y-1 text-stone-700 dark:text-stone-300`}>
                    <div>
                      القماش:{' '}
                      <strong className="text-stone-900 dark:text-white">
                        {fabricSource === 'inventory'
                          ? `${selectedInventoryFabric?.name || 'قماش مخزون'}`
                          : fabricDetails || `${normalizedDesign.fabricTypeName} (${normalizedDesign.fabricColorName})`}{' '}
                        ({fabricMeters || autoPantsMeters} متر)
                      </strong>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 tabular-nums">
                      <span>تاريخ الاستلام: <strong className="text-stone-900 dark:text-white">{receivedDate}</strong></span>
                      <span className="text-[#D4DEE5] dark:text-[#3E5358]" aria-hidden="true">·</span>
                      <span>تاريخ التسليم: <strong className="text-[#154A52] dark:text-[#E5944D]">{deliveryDate}</strong></span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-500/35 flex flex-wrap items-center justify-between gap-2 tabular-nums">
                    <div>
                      <span className="text-stone-600 dark:text-stone-300 block text-[11px]">الإجمالي / العربون:</span>
                      <strong className="text-stone-900 dark:text-white text-base">
                        {numTotalPrice.toLocaleString()} {currencySymbol}
                      </strong>
                      <span className="text-emerald-700 dark:text-emerald-400 text-xs font-bold mr-2">
                        (عربون: {numDeposit.toLocaleString()} {currencySymbol})
                      </span>
                    </div>
                    <div className="text-left">
                      <span className="text-stone-500 dark:text-[#93A1AA] block text-[11px]">المتبقي:</span>
                      <strong className="text-amber-900 dark:text-amber-300 text-base">
                        {numRemaining.toLocaleString()} {currencySymbol}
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
        title="إلغاء وتجاهل التعديلات؟"
        description="هل تريد إغلاق نافذة طلب البنطال بدون حفظ البيانات الحالية؟"
        confirmLabel="نعم، إغلاق"
        cancelLabel="متابعة التعديل"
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
