import React, { useState, useEffect, useMemo, useCallback, useDeferredValue, useRef } from 'react';
import {
  Shirt,
  Scissors,
  User,
  ClipboardCheck,
  ChevronRight,
  ChevronLeft,
  Check,
  AlertCircle,
  CheckCircle2,
  Clock,
  Layers,
  Ruler,
} from 'lucide-react';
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
  StatStrip,
  StatusBadge,
} from './ui/DesignSystem';
import {
  Client,
  ClientMeasurements,
  FabricColorVariant,
  InventoryFabric,
  MeasurementUnit,
  Order,
  OrderPaymentRecord,
  OrderStatus,
  PantsDesignDetails,
  PantsMeasurements,
  ShirtDesignDetails,
  ShirtMeasurements,
  TailorShop,
  ThobeLightingMode,
  User as UserType,
  YalakDesignDetails,
  YalakMeasurements,
  YalakModelOption,
} from '../types';
import {
  DEFAULT_YALAK_MEASUREMENTS,
  YALAK_MEASUREMENT_FIELDS,
  findMatchingClient,
  generateCombinedGroupId,
  generateYalakOrderNumber,
  getAllYalakModels,
} from '../data/yalakModels';
import {
  DEFAULT_SHIRT_DESIGN,
  DEFAULT_SHIRT_MEASUREMENTS,
  SHIRT_MEASUREMENT_FIELDS,
  generateShirtOrderNumber,
  normalizeShirtDesign,
} from '../data/shirtOptions';
import {
  DEFAULT_PANTS_DESIGN,
  DEFAULT_PANTS_MEASUREMENTS,
  PANTS_MEASUREMENT_FIELDS,
  generatePantsOrderNumber,
  normalizePantsDesign,
} from '../data/pantsOptions';
import {
  COLLAR_STYLES,
  CUFF_STYLES,
  POCKET_STYLES,
  PLACKET_STYLES,
  THOBE_COLORS,
} from '../data/thobeDesignOptions';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { normalizeThobeDesign } from '../utils/thobeGeometry';
import { DEFAULT_YALAK_DESIGN, normalizeYalakDesign } from '../utils/yalakGeometry';
import {
  findFabricColorMatch,
  getSelectableFabricColors,
  resolveFabricColorTrackingMode,
  validateBatchFabricAndColorStock,
} from '../utils/fabricColors';
import { InventoryFabricColorPicker } from './InventoryFabricColorPicker';
import { YalakPreviewStudio } from './YalakPreviewStudio';
import { YalakCustomizationControls } from './YalakCustomizationControls';
import { ShirtPreviewSVG } from './ShirtPreviewSVG';
import { ShirtCustomizationControls } from './ShirtCustomizationControls';
import { PantsPreviewSVG } from './PantsPreviewSVG';
import { PantsCustomizationControls } from './PantsCustomizationControls';
import { GarmentDesignSummary } from './design-options/GarmentDesignSummary';
import {
  ColorSwatchGrid,
  CustomizationSection,
} from './design-options/CustomizationStudioShell';
import { getCurrencySymbol } from '../utils/currency';
import { cmToInch, inchToCm } from '../utils/unitConverter';
import { assertProductTypeEnabledForNewOrder, isProductTypeEnabled } from '../utils/productTypes';
import {
  calculatePantsFabricMeters,
  calculateShirtFabricMeters,
  calculateThobeFabricMeters,
  calculateYalakFabricMeters,
  getProjectedInventoryBalance,
} from '../utils/fabricConsumptionCalculator';
import {
  OrderDatesFieldGroup,
  validateOrderDates,
} from './ui/OrderDatesFieldGroup';
import {
  CombinedPairMiniPreview,
  GarmentMiniGlyph,
} from './ui/GhurzahAestheticArt';

type CombinedMode =
  | 'thobe_yalak'
  | 'shirt_pants'
  | 'thobe_shirt'
  | 'thobe_pants'
  | 'yalak_shirt'
  | 'yalak_pants';

type PieceKind = 'thobe' | 'yalak' | 'shirt' | 'pants';

const COMBINED_MODES: Array<{
  id: CombinedMode;
  label: string;
  piece1: string;
  piece2: string;
  piece1Kind: PieceKind;
  piece2Kind: PieceKind;
}> = [
  { id: 'thobe_yalak', label: 'ثوب + يلق', piece1: 'الثوب', piece2: 'اليلق', piece1Kind: 'thobe', piece2Kind: 'yalak' },
  { id: 'shirt_pants', label: 'قميص + بنطال', piece1: 'القميص', piece2: 'البنطال', piece1Kind: 'shirt', piece2Kind: 'pants' },
  { id: 'thobe_shirt', label: 'ثوب + قميص', piece1: 'الثوب', piece2: 'القميص', piece1Kind: 'thobe', piece2Kind: 'shirt' },
  { id: 'thobe_pants', label: 'ثوب + بنطال', piece1: 'الثوب', piece2: 'البنطال', piece1Kind: 'thobe', piece2Kind: 'pants' },
  { id: 'yalak_shirt', label: 'يلق + قميص', piece1: 'اليلق', piece2: 'القميص', piece1Kind: 'yalak', piece2Kind: 'shirt' },
  { id: 'yalak_pants', label: 'يلق + بنطال', piece1: 'اليلق', piece2: 'البنطال', piece1Kind: 'yalak', piece2Kind: 'pants' },
];

const PIECE_STATUS_OPTIONS: Array<{ value: OrderStatus; label: string }> = [
  { value: 'received', label: ORDER_STATUS_CONFIG.received.label },
  { value: 'cutting', label: ORDER_STATUS_CONFIG.cutting.label },
  { value: 'sewing', label: ORDER_STATUS_CONFIG.sewing.label },
  { value: 'fitting', label: ORDER_STATUS_CONFIG.fitting.label },
  { value: 'ready', label: ORDER_STATUS_CONFIG.ready.label },
  { value: 'delivered', label: ORDER_STATUS_CONFIG.delivered.label },
];

interface CombinedThobeYalakModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveCombinedOrders: (
    ordersBatch: [Partial<Order>, Partial<Order>],
    clientHint: { existingClientId?: string; name: string; phone: string }
  ) => void;
  existingClients: Client[];
  inventoryFabrics: InventoryFabric[];
  shop: TailorShop;
  preselectedClient?: Client | null;
  currentUser?: UserType | null;
  initialMode?: CombinedMode;
}

export const CombinedThobeYalakModal: React.FC<CombinedThobeYalakModalProps> = ({
  isOpen,
  onClose,
  onSaveCombinedOrders,
  existingClients,
  inventoryFabrics,
  shop,
  preselectedClient,
  currentUser,
  initialMode = 'thobe_yalak',
}) => {
  const availableCombinedModes = useMemo(
    () =>
      COMBINED_MODES.filter(
        (m) =>
          isProductTypeEnabled(shop, m.piece1Kind) &&
          isProductTypeEnabled(shop, m.piece2Kind)
      ),
    [shop]
  );

  const [combinedMode, setCombinedMode] = useState<CombinedMode>(() => {
    const allowedInitial = COMBINED_MODES.find(
      (m) =>
        m.id === initialMode &&
        isProductTypeEnabled(shop, m.piece1Kind) &&
        isProductTypeEnabled(shop, m.piece2Kind)
    );
    if (allowedInitial) return allowedInitial.id;
    const firstAllowed = COMBINED_MODES.find(
      (m) =>
        isProductTypeEnabled(shop, m.piece1Kind) &&
        isProductTypeEnabled(shop, m.piece2Kind)
    );
    return firstAllowed?.id || initialMode;
  });
  const [step, setStep] = useState(1);
  const [currencySymbol, setCurrencySymbol] = useState(getCurrencySymbol());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const draftIdsRef = useRef({
    groupId: generateCombinedGroupId(),
    ts: Date.now(),
  });

  useEffect(() => {
    if (availableCombinedModes.length === 0) return;
    if (!availableCombinedModes.some((m) => m.id === combinedMode)) {
      setCombinedMode(availableCombinedModes[0].id);
    }
  }, [availableCombinedModes, combinedMode]);

  const activeModeMeta = useMemo(
    () =>
      availableCombinedModes.find((m) => m.id === combinedMode) ||
      availableCombinedModes[0] ||
      COMBINED_MODES[0],
    [availableCombinedModes, combinedMode]
  );

  const steps = useMemo(
    () => [
      { id: 1, label: 'العميل والنوع', icon: User },
      {
        id: 2,
        label: `تفاصيل ${activeModeMeta.piece1}`,
        icon: activeModeMeta.piece1Kind === 'thobe' ? Scissors : Shirt,
      },
      {
        id: 3,
        label: `تفاصيل ${activeModeMeta.piece2}`,
        icon: activeModeMeta.piece2Kind === 'pants' ? Scissors : Shirt,
      },
      { id: 4, label: 'المراجعة والحفظ', icon: ClipboardCheck },
    ],
    [activeModeMeta]
  );

  useEffect(() => {
    const onCurr = () => setCurrencySymbol(getCurrencySymbol());
    window.addEventListener('currencyChange', onCurr);
    return () => window.removeEventListener('currencyChange', onCurr);
  }, []);

  const yalakModels: YalakModelOption[] = useMemo(
    () => getAllYalakModels(shop.id),
    [shop.id, isOpen]
  );

  // Step 1: Shared Client + Dates
  const [clientMode, setClientMode] = useState<'existing' | 'new'>(() =>
    preselectedClient ? 'existing' : 'new'
  );
  const [selectedClientId, setSelectedClientId] = useState<string>(preselectedClient?.id || '');
  const [clientSearch, setClientSearch] = useState('');
  const [clientName, setClientName] = useState(preselectedClient?.name || '');
  const [clientPhone, setClientPhone] = useState(preselectedClient?.phone || '');
  const [receivedDate, setReceivedDate] = useState(new Date().toISOString().slice(0, 10));
  const [deliveryDate, setDeliveryDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [isUrgent, setIsUrgent] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'transfer'>('cash');

  // Independent Thobe State
  const [thobeCutId, setThobeCutId] = useState('saudi_classic');
  const [collarId, setCollarId] = useState('collar_turn_down');
  const [cuffId, setCuffId] = useState('plain');
  const [pocketId, setPocketId] = useState('hidden');
  const [placketId, setPlacketId] = useState('hidden_zip');
  const [thobeColor, setThobeColor] = useState('#FFFFFF');
  const [thobeColorName, setThobeColorName] = useState('أبيض ناصع');

  const [thobeUnit, setThobeUnit] = useState<MeasurementUnit>(
    preselectedClient?.measurements?.unit || 'inch'
  );
  const [thobeLength, setThobeLength] = useState<number | ''>(
    preselectedClient?.measurements?.thobeFrontLength ??
      preselectedClient?.measurements?.totalLength ??
      ''
  );
  const [thobeShoulder, setThobeShoulder] = useState<number | ''>(
    preselectedClient?.measurements?.shoulder ?? ''
  );
  const [thobeSleeve, setThobeSleeve] = useState<number | ''>(
    preselectedClient?.measurements?.sleeveLength ?? ''
  );
  const [thobeChest, setThobeChest] = useState<number | ''>(
    preselectedClient?.measurements?.chest ?? ''
  );
  const [thobeWaist, setThobeWaist] = useState<number | ''>(
    preselectedClient?.measurements?.waist ?? ''
  );
  const [thobeNeck, setThobeNeck] = useState<number | ''>(
    preselectedClient?.measurements?.neck ?? ''
  );
  const [thobeWrist, setThobeWrist] = useState<number | ''>(
    preselectedClient?.measurements?.wrist ?? ''
  );
  const [thobeBottomWidth, setThobeBottomWidth] = useState<number | ''>(
    preselectedClient?.measurements?.thobeBottomWidth ??
      preselectedClient?.measurements?.flareWidth ??
      ''
  );
  const [thobeFabricSource, setThobeFabricSource] = useState<'inventory' | 'client_provided'>(
    inventoryFabrics.length > 0 ? 'inventory' : 'client_provided'
  );
  const [thobeFabricId, setThobeFabricId] = useState<string>(inventoryFabrics[0]?.id || '');
  const [thobeColorId, setThobeColorId] = useState<string>('');
  const [isThobeMetersManual, setIsThobeMetersManual] = useState(false);
  const [thobeMeters, setThobeMeters] = useState<number | ''>(3.5);
  const [thobeFabricDetails, setThobeFabricDetails] = useState('');
  const [thobeTotalPrice, setThobeTotalPrice] = useState<number | ''>('');
  const [thobeDeposit, setThobeDeposit] = useState<number | ''>('');
  const [thobeStatus, setThobeStatus] = useState<OrderStatus>('received');
  const [thobeNotes, setThobeNotes] = useState('');

  // Independent Yalak State
  const [yalakModelId, setYalakModelId] = useState<string>('classic_single');
  const selectedYalakModel = useMemo(
    () => yalakModels.find((m) => m.id === yalakModelId) || yalakModels[0],
    [yalakModels, yalakModelId]
  );
  const [faceOneColor, setFaceOneColor] = useState('#18181b');
  const [faceOneColorName, setFaceOneColorName] = useState('أسود فحمي');
  const [faceTwoColor, setFaceTwoColor] = useState('#c8b294');
  const [faceTwoColorName, setFaceTwoColorName] = useState('بيج رملي');
  const [yalakVisualSpec, setYalakVisualSpec] = useState<YalakDesignDetails>(() => ({
    ...DEFAULT_YALAK_DESIGN,
  }));
  const [yalakPreviewFace, setYalakPreviewFace] = useState<1 | 2>(1);
  const [yalakMeasurements, setYalakMeasurements] = useState<YalakMeasurements>(() =>
    preselectedClient?.yalakMeasurements
      ? { ...DEFAULT_YALAK_MEASUREMENTS, ...preselectedClient.yalakMeasurements }
      : { ...DEFAULT_YALAK_MEASUREMENTS }
  );
  const [yalakFabricSource, setYalakFabricSource] = useState<'inventory' | 'client_provided'>(
    inventoryFabrics.length > 0 ? 'inventory' : 'client_provided'
  );
  const [yalakFabricId, setYalakFabricId] = useState<string>(inventoryFabrics[0]?.id || '');
  const [yalakColorId, setYalakColorId] = useState<string>('');
  const [isYalakMetersManual, setIsYalakMetersManual] = useState(false);
  const [yalakMeters, setYalakMeters] = useState<number | ''>(1.5);
  const [yalakFabricDetails, setYalakFabricDetails] = useState('');
  const [yalakTotalPrice, setYalakTotalPrice] = useState<number | ''>('');
  const [yalakDeposit, setYalakDeposit] = useState<number | ''>('');
  const [yalakStatus, setYalakStatus] = useState<OrderStatus>('received');
  const [yalakNotes, setYalakNotes] = useState('');

  // Independent Shirt State
  const [shirtDesign, setShirtDesign] = useState<ShirtDesignDetails>(() => ({
    ...DEFAULT_SHIRT_DESIGN,
  }));
  const [shirtMeasurements, setShirtMeasurements] = useState<ShirtMeasurements>(() =>
    preselectedClient?.shirtMeasurements
      ? { ...DEFAULT_SHIRT_MEASUREMENTS, ...preselectedClient.shirtMeasurements }
      : { ...DEFAULT_SHIRT_MEASUREMENTS }
  );
  const [shirtFabricSource, setShirtFabricSource] = useState<'inventory' | 'client_provided'>(
    inventoryFabrics.length > 0 ? 'inventory' : 'client_provided'
  );
  const [shirtFabricId, setShirtFabricId] = useState<string>(inventoryFabrics[0]?.id || '');
  const [shirtColorId, setShirtColorId] = useState<string>('');
  const [isShirtMetersManual, setIsShirtMetersManual] = useState(false);
  const [shirtMeters, setShirtMeters] = useState<number | ''>(1.75);
  const [shirtFabricDetails, setShirtFabricDetails] = useState('');
  const [shirtTotalPrice, setShirtTotalPrice] = useState<number | ''>('');
  const [shirtDeposit, setShirtDeposit] = useState<number | ''>('');
  const [shirtStatus, setShirtStatus] = useState<OrderStatus>('received');
  const [shirtNotes, setShirtNotes] = useState('');

  // Independent Pants State
  const [pantsDesign, setPantsDesign] = useState<PantsDesignDetails>(() => ({
    ...DEFAULT_PANTS_DESIGN,
  }));
  const [pantsMeasurements, setPantsMeasurements] = useState<PantsMeasurements>(() =>
    preselectedClient?.pantsMeasurements
      ? { ...DEFAULT_PANTS_MEASUREMENTS, ...preselectedClient.pantsMeasurements }
      : { ...DEFAULT_PANTS_MEASUREMENTS }
  );
  const [pantsFabricSource, setPantsFabricSource] = useState<'inventory' | 'client_provided'>(
    inventoryFabrics.length > 0 ? 'inventory' : 'client_provided'
  );
  const [pantsFabricId, setPantsFabricId] = useState<string>(inventoryFabrics[0]?.id || '');
  const [pantsColorId, setPantsColorId] = useState<string>('');
  const [isPantsMetersManual, setIsPantsMetersManual] = useState(false);
  const [pantsMeters, setPantsMeters] = useState<number | ''>(1.45);
  const [pantsFabricDetails, setPantsFabricDetails] = useState('');
  const [pantsTotalPrice, setPantsTotalPrice] = useState<number | ''>('');
  const [pantsDeposit, setPantsDeposit] = useState<number | ''>('');
  const [pantsStatus, setPantsStatus] = useState<OrderStatus>('received');
  const [pantsNotes, setPantsNotes] = useState('');

  const selectedThobeFabric = useMemo(
    () => inventoryFabrics.find((f) => f.id === thobeFabricId) || null,
    [inventoryFabrics, thobeFabricId]
  );
  const selectedYalakFabric = useMemo(
    () => inventoryFabrics.find((f) => f.id === yalakFabricId) || null,
    [inventoryFabrics, yalakFabricId]
  );
  const selectedShirtFabric = useMemo(
    () => inventoryFabrics.find((f) => f.id === shirtFabricId) || null,
    [inventoryFabrics, shirtFabricId]
  );
  const selectedPantsFabric = useMemo(
    () => inventoryFabrics.find((f) => f.id === pantsFabricId) || null,
    [inventoryFabrics, pantsFabricId]
  );

  useEffect(() => {
    if (isOpen) {
      setIsSaving(false);
      setErrorMsg(null);
      draftIdsRef.current = {
        groupId: generateCombinedGroupId(),
        ts: Date.now(),
      };
      setIsThobeMetersManual(false);
      setIsYalakMetersManual(false);
      setIsShirtMetersManual(false);
      setIsPantsMetersManual(false);
    }
  }, [isOpen]);

  const autoThobeMeters = useMemo(
    () =>
      calculateThobeFabricMeters({
        thobeFrontLength: thobeLength,
        chest: thobeChest,
        sleeveLength: thobeSleeve,
        thobeBottomWidth: thobeBottomWidth,
        unit: thobeUnit,
        cutStyle: thobeCutId,
        fabricWidthCm:
          thobeFabricSource === 'inventory' ? selectedThobeFabric?.fabricWidthCm : undefined,
      }),
    [
      thobeLength,
      thobeChest,
      thobeSleeve,
      thobeBottomWidth,
      thobeUnit,
      thobeCutId,
      thobeFabricSource,
      selectedThobeFabric?.fabricWidthCm,
    ]
  );

  const autoYalakMeters = useMemo(
    () =>
      calculateYalakFabricMeters({
        length: yalakMeasurements.length,
        chest: yalakMeasurements.chest,
        unit: yalakMeasurements.unit,
        isReversible: Boolean(selectedYalakModel?.isReversible),
        fabricWidthCm:
          yalakFabricSource === 'inventory' ? selectedYalakFabric?.fabricWidthCm : undefined,
      }),
    [
      yalakMeasurements.length,
      yalakMeasurements.chest,
      yalakMeasurements.unit,
      selectedYalakModel?.isReversible,
      yalakFabricSource,
      selectedYalakFabric?.fabricWidthCm,
    ]
  );

  const autoShirtMeters = useMemo(
    () =>
      calculateShirtFabricMeters({
        length: shirtMeasurements.length,
        sleeveLength: shirtMeasurements.sleeveLength,
        chest: shirtMeasurements.chest,
        unit: shirtMeasurements.unit,
        fabricWidthCm:
          shirtFabricSource === 'inventory' ? selectedShirtFabric?.fabricWidthCm : undefined,
      }),
    [
      shirtMeasurements.length,
      shirtMeasurements.sleeveLength,
      shirtMeasurements.chest,
      shirtMeasurements.unit,
      shirtFabricSource,
      selectedShirtFabric?.fabricWidthCm,
    ]
  );

  const autoPantsMeters = useMemo(
    () =>
      calculatePantsFabricMeters({
        length: pantsMeasurements.length,
        waist: pantsMeasurements.waist,
        hips: pantsMeasurements.hips,
        unit: pantsMeasurements.unit,
        fabricWidthCm:
          pantsFabricSource === 'inventory' ? selectedPantsFabric?.fabricWidthCm : undefined,
      }),
    [
      pantsMeasurements.length,
      pantsMeasurements.waist,
      pantsMeasurements.hips,
      pantsMeasurements.unit,
      pantsFabricSource,
      selectedPantsFabric?.fabricWidthCm,
    ]
  );

  useEffect(() => {
    if (!isThobeMetersManual) setThobeMeters(autoThobeMeters);
  }, [autoThobeMeters, isThobeMetersManual]);

  useEffect(() => {
    if (!isYalakMetersManual) setYalakMeters(autoYalakMeters);
  }, [autoYalakMeters, isYalakMetersManual]);

  useEffect(() => {
    if (!isShirtMetersManual) setShirtMeters(autoShirtMeters);
  }, [autoShirtMeters, isShirtMetersManual]);

  useEffect(() => {
    if (!isPantsMetersManual) setPantsMeters(autoPantsMeters);
  }, [autoPantsMeters, isPantsMetersManual]);

  const thobeHasRegColors =
    thobeFabricSource === 'inventory' &&
    Boolean(selectedThobeFabric) &&
    resolveFabricColorTrackingMode(selectedThobeFabric) !== 'none';
  const yalakHasRegColors =
    yalakFabricSource === 'inventory' &&
    Boolean(selectedYalakFabric) &&
    resolveFabricColorTrackingMode(selectedYalakFabric) !== 'none';
  const shirtHasRegColors =
    shirtFabricSource === 'inventory' &&
    Boolean(selectedShirtFabric) &&
    resolveFabricColorTrackingMode(selectedShirtFabric) !== 'none';
  const pantsHasRegColors =
    pantsFabricSource === 'inventory' &&
    Boolean(selectedPantsFabric) &&
    resolveFabricColorTrackingMode(selectedPantsFabric) !== 'none';

  const handleSelectThobeInvColor = useCallback((col: FabricColorVariant) => {
    setThobeColorId(col.id);
    setThobeColor(col.colorHex || '#FFFFFF');
    setThobeColorName(col.name);
  }, []);

  const handleSelectYalakInvColor = useCallback((col: FabricColorVariant) => {
    setYalakColorId(col.id);
    setFaceOneColor(col.colorHex || '#18181b');
    setFaceOneColorName(col.name);
    setYalakPreviewFace(1);
  }, []);

  const handleSelectShirtInvColor = useCallback((col: FabricColorVariant) => {
    setShirtColorId(col.id);
    setShirtDesign((prev) =>
      normalizeShirtDesign({
        ...prev,
        fabricColor: col.colorHex || prev.fabricColor,
        fabricColorName: col.name,
      })
    );
  }, []);

  const handleSelectPantsInvColor = useCallback((col: FabricColorVariant) => {
    setPantsColorId(col.id);
    setPantsDesign((prev) =>
      normalizePantsDesign({
        ...prev,
        fabricColor: col.colorHex || prev.fabricColor,
        fabricColorName: col.name,
      })
    );
  }, []);

  useEffect(() => {
    if (thobeFabricSource !== 'inventory' || !selectedThobeFabric) return;
    if (resolveFabricColorTrackingMode(selectedThobeFabric) === 'none') {
      if (thobeColorId) setThobeColorId('');
      return;
    }
    const m = findFabricColorMatch(selectedThobeFabric, thobeColorId, thobeColorName);
    if (m && !m.isHidden) {
      if (thobeColorId !== m.id) handleSelectThobeInvColor(m);
      return;
    }
    const { colors } = getSelectableFabricColors(selectedThobeFabric);
    if (colors.length > 0) handleSelectThobeInvColor(colors[0]);
  }, [thobeFabricSource, selectedThobeFabric, thobeColorId, thobeColorName, handleSelectThobeInvColor]);

  useEffect(() => {
    if (yalakFabricSource !== 'inventory' || !selectedYalakFabric) return;
    if (resolveFabricColorTrackingMode(selectedYalakFabric) === 'none') {
      if (yalakColorId) setYalakColorId('');
      return;
    }
    const m = findFabricColorMatch(selectedYalakFabric, yalakColorId, faceOneColorName);
    if (m && !m.isHidden) {
      if (yalakColorId !== m.id) handleSelectYalakInvColor(m);
      return;
    }
    const { colors } = getSelectableFabricColors(selectedYalakFabric);
    if (colors.length > 0) handleSelectYalakInvColor(colors[0]);
  }, [yalakFabricSource, selectedYalakFabric, yalakColorId, faceOneColorName, handleSelectYalakInvColor]);

  useEffect(() => {
    if (shirtFabricSource !== 'inventory' || !selectedShirtFabric) return;
    if (resolveFabricColorTrackingMode(selectedShirtFabric) === 'none') {
      if (shirtColorId) setShirtColorId('');
      return;
    }
    const m = findFabricColorMatch(selectedShirtFabric, shirtColorId, shirtDesign.fabricColorName);
    if (m && !m.isHidden) {
      if (shirtColorId !== m.id) handleSelectShirtInvColor(m);
      return;
    }
    const { colors } = getSelectableFabricColors(selectedShirtFabric);
    if (colors.length > 0) handleSelectShirtInvColor(colors[0]);
  }, [shirtFabricSource, selectedShirtFabric, shirtColorId, shirtDesign.fabricColorName, handleSelectShirtInvColor]);

  useEffect(() => {
    if (pantsFabricSource !== 'inventory' || !selectedPantsFabric) return;
    if (resolveFabricColorTrackingMode(selectedPantsFabric) === 'none') {
      if (pantsColorId) setPantsColorId('');
      return;
    }
    const m = findFabricColorMatch(selectedPantsFabric, pantsColorId, pantsDesign.fabricColorName);
    if (m && !m.isHidden) {
      if (pantsColorId !== m.id) handleSelectPantsInvColor(m);
      return;
    }
    const { colors } = getSelectableFabricColors(selectedPantsFabric);
    if (colors.length > 0) handleSelectPantsInvColor(colors[0]);
  }, [pantsFabricSource, selectedPantsFabric, pantsColorId, pantsDesign.fabricColorName, handleSelectPantsInvColor]);

  const liveShirtDesignForPreview = useMemo(
    () => normalizeShirtDesign(shirtDesign),
    [shirtDesign]
  );

  const livePantsDesignForPreview = useMemo(
    () => normalizePantsDesign(pantsDesign),
    [pantsDesign]
  );

  const liveThobeDesignForPreview = useMemo(
    () =>
      normalizeThobeDesign({
        cutStyle: thobeCutId,
        collarStyle: collarId,
        cuffStyle: cuffId,
        pocketStyle: pocketId,
        placketStyle: placketId,
        thobeColor,
        thobeColorName,
      }),
    [thobeCutId, collarId, cuffId, pocketId, placketId, thobeColor, thobeColorName]
  );

  const liveYalakDesignForPreview = useMemo(
    () =>
      normalizeYalakDesign({
        ...yalakVisualSpec,
        modelId: selectedYalakModel?.id || 'classic_single',
        modelName: selectedYalakModel?.name || '',
        isReversible: Boolean(selectedYalakModel?.isReversible),
        faceOneColor,
        faceOneColorName,
        faceTwoColor,
        faceTwoColorName,
      }),
    [
      yalakVisualSpec,
      selectedYalakModel,
      faceOneColor,
      faceOneColorName,
      faceTwoColor,
      faceTwoColorName,
    ]
  );

  const deferredShirtPreview = useDeferredValue(liveShirtDesignForPreview);
  const deferredPantsPreview = useDeferredValue(livePantsDesignForPreview);
  const deferredThobePreview = useDeferredValue(liveThobeDesignForPreview);
  const deferredYalakPreview = useDeferredValue(liveYalakDesignForPreview);
  const deferredYalakMeasurements = useDeferredValue(yalakMeasurements);

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return existingClients.slice(0, 24);
    return existingClients
      .filter(
        (c) =>
          (c.name || '').toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q)
      )
      .slice(0, 24);
  }, [existingClients, clientSearch]);

  const autoMatchedClient = useMemo(() => {
    if (clientMode === 'existing' && selectedClientId) {
      return findMatchingClient(existingClients, shop.id, selectedClientId, clientPhone);
    }
    if (clientPhone.trim()) {
      return findMatchingClient(existingClients, shop.id, undefined, clientPhone);
    }
    return undefined;
  }, [clientMode, selectedClientId, clientPhone, existingClients, shop.id]);

  const handleYalakLightingChange = useCallback((mode: ThobeLightingMode) => {
    setYalakVisualSpec((prev) => ({ ...prev, lighting: mode }));
  }, []);

  const handleCombinedYalakControlsChange = useCallback(
    (next: YalakDesignDetails) => {
      if (next.modelId && next.modelId !== yalakModelId) {
        setYalakModelId(next.modelId);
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
      setYalakVisualSpec(next);
    },
    [yalakModelId, faceOneColor, faceOneColorName, faceTwoColor, faceTwoColorName]
  );

  if (!isOpen) return null;

  const handlePickExistingClient = (c: Client) => {
    setClientMode('existing');
    setSelectedClientId(c.id);
    setClientName(c.name);
    setClientPhone(c.phone);

    if (c.measurements) {
      setThobeUnit(c.measurements.unit || 'inch');
      setThobeLength(c.measurements.thobeFrontLength ?? c.measurements.totalLength ?? '');
      setThobeShoulder(c.measurements.shoulder ?? '');
      setThobeSleeve(c.measurements.sleeveLength ?? '');
      setThobeChest(c.measurements.chest ?? '');
      setThobeWaist(c.measurements.waist ?? '');
      setThobeNeck(c.measurements.neck ?? '');
      setThobeWrist(c.measurements.wrist ?? '');
      setThobeBottomWidth(c.measurements.thobeBottomWidth ?? c.measurements.flareWidth ?? '');
    }
    if (c.yalakMeasurements) {
      setYalakMeasurements({ ...DEFAULT_YALAK_MEASUREMENTS, ...c.yalakMeasurements });
    }
    if (c.shirtMeasurements) {
      setShirtMeasurements({ ...DEFAULT_SHIRT_MEASUREMENTS, ...c.shirtMeasurements });
    }
    if (c.pantsMeasurements) {
      setPantsMeasurements({ ...DEFAULT_PANTS_MEASUREMENTS, ...c.pantsMeasurements });
    }
  };

  const usesThobe = activeModeMeta.piece1Kind === 'thobe';
  const usesYalak = activeModeMeta.piece1Kind === 'yalak' || activeModeMeta.piece2Kind === 'yalak';
  const usesShirt = activeModeMeta.piece1Kind === 'shirt' || activeModeMeta.piece2Kind === 'shirt';
  const usesPants = activeModeMeta.piece2Kind === 'pants';

  const numThobeTotal = Math.max(0, Number(thobeTotalPrice) || 0);
  const numThobeDep = Math.max(0, Number(thobeDeposit) || 0);
  const numYalakTotal = Math.max(0, Number(yalakTotalPrice) || 0);
  const numYalakDep = Math.max(0, Number(yalakDeposit) || 0);
  const numShirtTotal = Math.max(0, Number(shirtTotalPrice) || 0);
  const numShirtDep = Math.max(0, Number(shirtDeposit) || 0);
  const numPantsTotal = Math.max(0, Number(pantsTotalPrice) || 0);
  const numPantsDep = Math.max(0, Number(pantsDeposit) || 0);

  const combinedTotal =
    (usesThobe ? numThobeTotal : 0) +
    (usesYalak ? numYalakTotal : 0) +
    (usesShirt ? numShirtTotal : 0) +
    (usesPants ? numPantsTotal : 0);
  const combinedDeposit =
    (usesThobe ? numThobeDep : 0) +
    (usesYalak ? numYalakDep : 0) +
    (usesShirt ? numShirtDep : 0) +
    (usesPants ? numPantsDep : 0);
  const combinedRemaining = Math.max(0, parseFloat((combinedTotal - combinedDeposit).toFixed(2)));

  const validatePiece = (piece: PieceKind): boolean => {
    if (piece === 'thobe') {
      if (thobeFabricSource === 'inventory' && (thobeMeters === '' || Number(thobeMeters) <= 0)) {
        setErrorMsg('يرجى إدخال عدد الأمتار المطلوبة للثوب');
        return false;
      }
      if (numThobeTotal <= 0) {
        setErrorMsg('يرجى إدخال سعر صحيح للثوب');
        return false;
      }
      if (numThobeDep > numThobeTotal) {
        setErrorMsg('عربون الثوب يتجاوز سعر الثوب');
        return false;
      }
    } else if (piece === 'yalak') {
      if (!faceOneColorName.trim()) {
        setErrorMsg('يرجى تحديد لون الوجه الأول لليلق');
        return false;
      }
      if (selectedYalakModel?.isReversible && !faceTwoColorName.trim()) {
        setErrorMsg('يرجى تحديد لون الوجه الثاني لليلق ذو الوجهين');
        return false;
      }
      if (yalakFabricSource === 'inventory' && (yalakMeters === '' || Number(yalakMeters) <= 0)) {
        setErrorMsg('يرجى إدخال عدد الأمتار المطلوبة لليلق');
        return false;
      }
      if (numYalakTotal <= 0) {
        setErrorMsg('يرجى إدخال سعر صحيح لليلق');
        return false;
      }
      if (numYalakDep > numYalakTotal) {
        setErrorMsg('عربون اليلق يتجاوز سعر اليلق');
        return false;
      }
    } else if (piece === 'shirt') {
      if (shirtFabricSource === 'inventory' && (shirtMeters === '' || Number(shirtMeters) <= 0)) {
        setErrorMsg('يرجى إدخال عدد الأمتار المطلوبة للقميص');
        return false;
      }
      if (numShirtTotal <= 0) {
        setErrorMsg('يرجى إدخال سعر صحيح للقميص');
        return false;
      }
      if (numShirtDep > numShirtTotal) {
        setErrorMsg('عربون القميص يتجاوز سعر القميص');
        return false;
      }
    } else if (piece === 'pants') {
      if (pantsFabricSource === 'inventory' && (pantsMeters === '' || Number(pantsMeters) <= 0)) {
        setErrorMsg('يرجى إدخال عدد الأمتار المطلوبة للبنطال');
        return false;
      }
      if (numPantsTotal <= 0) {
        setErrorMsg('يرجى إدخال سعر صحيح للبنطال');
        return false;
      }
      if (numPantsDep > numPantsTotal) {
        setErrorMsg('عربون البنطال يتجاوز سعر البنطال');
        return false;
      }
    }
    return true;
  };

  const validateCurrentStep = (targetStep: number): boolean => {
    setErrorMsg(null);
    if (step === 1 && targetStep > 1) {
      if (!clientName.trim() || !clientPhone.trim()) {
        setErrorMsg('يرجى إدخال اسم العميل ورقم هاتفه أولاً');
        return false;
      }
      const stepDateCheck = validateOrderDates(receivedDate, deliveryDate);
      if (!stepDateCheck.valid) {
        setErrorMsg(stepDateCheck.error || 'تاريخ التسليم لا يمكن أن يسبق تاريخ الاستلام');
        return false;
      }
    }
    if (step === 2 && targetStep > 2) {
      return validatePiece(activeModeMeta.piece1Kind);
    }
    if (step === 3 && targetStep > 3) {
      return validatePiece(activeModeMeta.piece2Kind);
    }
    return true;
  };

  const handleGoStep = (target: number) => {
    if (target > step && !validateCurrentStep(target)) return;
    setErrorMsg(null);
    setStep(target);
  };

  const handleConfirmCombinedSave = () => {
    if (isSaving) return;
    setErrorMsg(null);
    if (availableCombinedModes.length === 0) {
      setErrorMsg('لا تتوفر قطعتان مفعّلتان لتسجيل طلب مشترك لهذا المشغل.');
      return;
    }
    if (!clientName.trim() || !clientPhone.trim()) {
      setErrorMsg('بيانات العميل غير مكتملة');
      setStep(1);
      return;
    }
    const saveDateCheck = validateOrderDates(receivedDate, deliveryDate);
    if (!saveDateCheck.valid) {
      setErrorMsg(saveDateCheck.error || 'تاريخ التسليم لا يمكن أن يسبق تاريخ الاستلام');
      setStep(1);
      return;
    }

    const piece1Kind = activeModeMeta.piece1Kind;
    const piece2Kind = activeModeMeta.piece2Kind;

    try {
      assertProductTypeEnabledForNewOrder(shop, piece1Kind, null);
      assertProductTypeEnabledForNewOrder(shop, piece2Kind, null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'أحد أنواع التفصيل المختارة غير مفعّل لهذا المشغل');
      return;
    }

    if (!validatePiece(piece1Kind) || !validatePiece(piece2Kind)) return;

    const invUsageByFabric = new Map<string, { fabric: InventoryFabric; meters: number }>();
    const checkAndTrackPieceFabric = (
      label: string,
      src: 'inventory' | 'client_provided',
      fabId: string,
      meters: number
    ): InventoryFabric | undefined | null => {
      if (src !== 'inventory') return undefined;
      const fab = inventoryFabrics.find((f) => f.id === fabId);
      if (!fab) {
        setErrorMsg(`يرجى اختيار قماش ${label} من المخزون أو التحويل لقماش العميل`);
        return null;
      }
      const prev = invUsageByFabric.get(fab.id);
      invUsageByFabric.set(fab.id, {
        fabric: fab,
        meters: (prev?.meters || 0) + meters,
      });
      return fab;
    };

    const thobeReq = Math.max(0.5, Number(thobeMeters) || 3.5);
    const yalakReq = Math.max(0.25, Number(yalakMeters) || 1.5);
    const shirtReq = Math.max(0.25, Number(shirtMeters) || 1.75);
    const pantsReq = Math.max(0.25, Number(pantsMeters) || 1.45);

    const thobeInvFab = usesThobe
      ? checkAndTrackPieceFabric('الثوب', thobeFabricSource, thobeFabricId, thobeReq)
      : undefined;
    if (thobeInvFab === null) return;

    const yalakInvFab = usesYalak
      ? checkAndTrackPieceFabric('اليلق', yalakFabricSource, yalakFabricId, yalakReq)
      : undefined;
    if (yalakInvFab === null) return;

    const shirtInvFab = usesShirt
      ? checkAndTrackPieceFabric('القميص', shirtFabricSource, shirtFabricId, shirtReq)
      : undefined;
    if (shirtInvFab === null) return;

    const pantsInvFab = usesPants
      ? checkAndTrackPieceFabric('البنطال', pantsFabricSource, pantsFabricId, pantsReq)
      : undefined;
    if (pantsInvFab === null) return;

    const thobeActiveColor =
      thobeInvFab && thobeHasRegColors
        ? findFabricColorMatch(thobeInvFab, thobeColorId, thobeColorName)
        : undefined;
    const yalakActiveColor =
      yalakInvFab && yalakHasRegColors
        ? findFabricColorMatch(yalakInvFab, yalakColorId, faceOneColorName)
        : undefined;
    const shirtActiveColor =
      shirtInvFab && shirtHasRegColors
        ? findFabricColorMatch(shirtInvFab, shirtColorId, shirtDesign.fabricColorName)
        : undefined;
    const pantsActiveColor =
      pantsInvFab && pantsHasRegColors
        ? findFabricColorMatch(pantsInvFab, pantsColorId, pantsDesign.fabricColorName)
        : undefined;

    const batchStockCheck = validateBatchFabricAndColorStock(
      [
        ...(usesThobe && thobeFabricSource === 'inventory' && thobeInvFab
          ? [
              {
                status: thobeStatus,
                fabricSource: 'inventory' as const,
                inventoryFabricId: thobeInvFab.id,
                inventoryFabricColorId: thobeActiveColor?.id || thobeColorId || undefined,
                inventoryFabricColorName: thobeActiveColor?.name || thobeColorName,
                inventoryUsedQuantity: thobeReq,
                fabricMeters: thobeReq,
              },
            ]
          : []),
        ...(usesYalak && yalakFabricSource === 'inventory' && yalakInvFab
          ? [
              {
                status: yalakStatus,
                fabricSource: 'inventory' as const,
                inventoryFabricId: yalakInvFab.id,
                inventoryFabricColorId: yalakActiveColor?.id || yalakColorId || undefined,
                inventoryFabricColorName: yalakActiveColor?.name || faceOneColorName,
                inventoryUsedQuantity: yalakReq,
                fabricMeters: yalakReq,
              },
            ]
          : []),
        ...(usesShirt && shirtFabricSource === 'inventory' && shirtInvFab
          ? [
              {
                status: shirtStatus,
                fabricSource: 'inventory' as const,
                inventoryFabricId: shirtInvFab.id,
                inventoryFabricColorId: shirtActiveColor?.id || shirtColorId || undefined,
                inventoryFabricColorName: shirtActiveColor?.name || shirtDesign.fabricColorName,
                inventoryUsedQuantity: shirtReq,
                fabricMeters: shirtReq,
              },
            ]
          : []),
        ...(usesPants && pantsFabricSource === 'inventory' && pantsInvFab
          ? [
              {
                status: pantsStatus,
                fabricSource: 'inventory' as const,
                inventoryFabricId: pantsInvFab.id,
                inventoryFabricColorId: pantsActiveColor?.id || pantsColorId || undefined,
                inventoryFabricColorName: pantsActiveColor?.name || pantsDesign.fabricColorName,
                inventoryUsedQuantity: pantsReq,
                fabricMeters: pantsReq,
              },
            ]
          : []),
      ],
      [],
      inventoryFabrics
    );
    if (!batchStockCheck.valid) {
      setErrorMsg(batchStockCheck.errorMessage || 'رصيد القماش أو اللون غير كافٍ للطلب المشترك');
      return;
    }

    const matched = findMatchingClient(
      existingClients,
      shop.id,
      clientMode === 'existing' ? selectedClientId : undefined,
      clientPhone.trim()
    );

    const groupId = draftIdsRef.current.groupId;
    const ts = draftIdsRef.current.ts;

    const thobeOrderId = `ord-th-${ts}`;
    const yalakOrderId = `ord-ylk-${ts + (piece1Kind === 'yalak' ? 0 : 1)}`;
    const shirtOrderId = `ord-sh-${ts + (piece1Kind === 'shirt' ? 0 : 2)}`;
    const pantsOrderId = `ord-pn-${ts + 3}`;

    const thobeOrderNum = `TH-${Math.floor(1000 + Math.random() * 9000)}`;
    const yalakOrderNum = generateYalakOrderNumber();
    const shirtOrderNum = generateShirtOrderNumber();
    const pantsOrderNum = generatePantsOrderNumber();

    const idByKind: Record<PieceKind, { id: string; num: string; label: string }> = {
      thobe: { id: thobeOrderId, num: thobeOrderNum, label: 'الثوب' },
      yalak: { id: yalakOrderId, num: yalakOrderNum, label: 'اليلق' },
      shirt: { id: shirtOrderId, num: shirtOrderNum, label: 'القميص' },
      pants: { id: pantsOrderId, num: pantsOrderNum, label: 'البنطال' },
    };

    const p1Ref = idByKind[piece1Kind];
    const p2Ref = idByKind[piece2Kind];

    const buildThobeOrder = (partner: { id: string; num: string; label: string }): Partial<Order> => {
      const collarObj = COLLAR_STYLES.find((c) => c.id === collarId);
      const cuffObj = CUFF_STYLES.find((c) => c.id === cuffId);
      const pocketObj = POCKET_STYLES.find((c) => c.id === pocketId);
      const placketObj = PLACKET_STYLES.find((c) => c.id === placketId);

      const builtThobeMeas: ClientMeasurements = {
        unit: thobeUnit,
        category: 'thobe',
        totalLength: thobeLength === '' ? undefined : Number(thobeLength),
        thobeFrontLength: thobeLength === '' ? undefined : Number(thobeLength),
        shoulder: thobeShoulder === '' ? undefined : Number(thobeShoulder),
        sleeveLength: thobeSleeve === '' ? undefined : Number(thobeSleeve),
        chest: thobeChest === '' ? undefined : Number(thobeChest),
        waist: thobeWaist === '' ? undefined : Number(thobeWaist),
        neck: thobeNeck === '' ? undefined : Number(thobeNeck),
        wrist: thobeWrist === '' ? undefined : Number(thobeWrist),
        thobeBottomWidth: thobeBottomWidth === '' ? undefined : Number(thobeBottomWidth),
      };

      const finalThobeColorHex = thobeActiveColor?.colorHex || thobeColor;
      const finalThobeColorName = thobeActiveColor?.name || thobeColorName;

      const thobeDesign = normalizeThobeDesign(
        {
          cutStyle: thobeCutId,
          cutName: 'ثوب رجالي',
          collarStyle: collarId,
          collarName: collarObj?.name || 'قلاب سعودي تقليدي',
          cuffStyle: cuffId,
          cuffName: cuffObj?.name || 'كف عادي',
          pocketStyle: pocketId,
          pocketName: pocketObj?.name || 'جيب مخفي داخلي',
          placketStyle: placketId,
          placketName: placketObj?.name || 'سحاب مخفي فاخر',
          thobeColor: finalThobeColorHex,
          thobeColorName: finalThobeColorName,
        },
        'ثوب رجالي',
        builtThobeMeas
      );

      const thobePayments: OrderPaymentRecord[] =
        numThobeDep > 0
          ? [
              {
                id: `pay-init-${thobeOrderId}`,
                orderId: thobeOrderId,
                amount: numThobeDep,
                date: receivedDate,
                paymentMethod,
                recordedBy: currentUser?.name || shop.ownerName || 'محاسب المشغل',
                note: `عربون الثوب (طلب مشترك مع ${partner.label} #${partner.num})`,
                isInitialDeposit: true,
                createdAt: `${receivedDate} 10:00`,
              },
            ]
          : [];

      const displayThobeColor = thobeActiveColor?.name || thobeInvFab?.color;
      return {
        id: thobeOrderId,
        orderNumber: thobeOrderNum,
        workshopId: shop.id,
        workshopType: 'thobe',
        customerId: matched?.id,
        clientId: matched?.id,
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        type: 'thobe',
        category: 'thobe',
        garmentType: 'ثوب رجالي',
        thobeModel: thobeCutId,
        thobeModelName: 'ثوب رجالي',
        fabricSource: thobeFabricSource,
        inventoryFabricId: thobeInvFab?.id,
        inventoryFabricName: thobeInvFab?.name,
        inventoryFabricColorId: thobeInvFab ? thobeActiveColor?.id : undefined,
        inventoryFabricColorName: thobeInvFab ? thobeActiveColor?.name : undefined,
        inventoryFabricColorHex: thobeInvFab ? thobeActiveColor?.colorHex : undefined,
        fabricColor: finalThobeColorName,
        inventoryUsedQuantity: thobeInvFab ? thobeReq : undefined,
        fabricDetails: thobeInvFab
          ? `${thobeInvFab.name}${displayThobeColor ? ` (${displayThobeColor})` : ''}`
          : thobeFabricDetails.trim() || 'قماش من العميل',
        fabricMeters: thobeReq,
        fabricLocation: thobeInvFab?.location || undefined,
        status: thobeStatus,
        isUrgent,
        receivedDate,
        deliveryDate,
        totalPrice: numThobeTotal,
        deposit: numThobeDep,
        paidAmount: numThobeDep,
        remainingPrice: Math.max(0, parseFloat((numThobeTotal - numThobeDep).toFixed(2))),
        paymentMethod,
        payments: thobePayments,
        notes: thobeNotes.trim(),
        measurements: builtThobeMeas,
        thobeDesign,
        combinedGroupId: groupId,
        linkedOrderId: partner.id,
        linkedOrderNumber: partner.num,
      };
    };

    const buildYalakOrder = (partner: { id: string; num: string; label: string }): Partial<Order> => {
      const yalakPayments: OrderPaymentRecord[] =
        numYalakDep > 0
          ? [
              {
                id: `pay-init-${yalakOrderId}`,
                orderId: yalakOrderId,
                amount: numYalakDep,
                date: receivedDate,
                paymentMethod,
                recordedBy: currentUser?.name || shop.ownerName || 'محاسب المشغل',
                note: `عربون اليلق (طلب مشترك مع ${partner.label} #${partner.num})`,
                isInitialDeposit: true,
                createdAt: `${receivedDate} 10:00`,
              },
            ]
          : [];

      const finalYalakFaceOneColor = yalakActiveColor?.colorHex || faceOneColor;
      const finalYalakFaceOneName = yalakActiveColor?.name || faceOneColorName.trim();

      const yalakDetails: YalakDesignDetails = normalizeYalakDesign({
        ...yalakVisualSpec,
        modelId: selectedYalakModel.id,
        modelName: selectedYalakModel.name,
        isReversible: Boolean(selectedYalakModel.isReversible),
        faceOneColor: finalYalakFaceOneColor,
        faceOneColorName: finalYalakFaceOneName,
        ...(selectedYalakModel.isReversible
          ? {
              faceTwoColor,
              faceTwoColorName: faceTwoColorName.trim(),
            }
          : {}),
      });

      const displayYalakColor = yalakActiveColor?.name || yalakInvFab?.color;
      return {
        id: yalakOrderId,
        orderNumber: yalakOrderNum,
        workshopId: shop.id,
        workshopType: 'thobe',
        customerId: matched?.id,
        clientId: matched?.id,
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        type: 'yalak',
        category: 'yalak',
        garmentType: `يلق (${selectedYalakModel.name})`,
        fabricSource: yalakFabricSource,
        inventoryFabricId: yalakInvFab?.id,
        inventoryFabricName: yalakInvFab?.name,
        inventoryFabricColorId: yalakInvFab ? yalakActiveColor?.id : undefined,
        inventoryFabricColorName: yalakInvFab ? yalakActiveColor?.name : undefined,
        inventoryFabricColorHex: yalakInvFab ? yalakActiveColor?.colorHex : undefined,
        fabricColor: finalYalakFaceOneName,
        inventoryUsedQuantity: yalakInvFab ? yalakReq : undefined,
        fabricDetails: yalakInvFab
          ? `${yalakInvFab.name}${displayYalakColor ? ` (${displayYalakColor})` : ''}`
          : yalakFabricDetails.trim() || 'قماش من العميل',
        fabricMeters: yalakReq,
        fabricLocation: yalakInvFab?.location || undefined,
        status: yalakStatus,
        isUrgent,
        receivedDate,
        deliveryDate,
        totalPrice: numYalakTotal,
        deposit: numYalakDep,
        paidAmount: numYalakDep,
        remainingPrice: Math.max(0, parseFloat((numYalakTotal - numYalakDep).toFixed(2))),
        paymentMethod,
        payments: yalakPayments,
        notes: yalakNotes.trim(),
        yalakDetails,
        yalakMeasurements: { ...yalakMeasurements },
        combinedGroupId: groupId,
        linkedOrderId: partner.id,
        linkedOrderNumber: partner.num,
      };
    };

    const buildShirtOrder = (partner: { id: string; num: string; label: string }): Partial<Order> => {
      const shirtPayments: OrderPaymentRecord[] =
        numShirtDep > 0
          ? [
              {
                id: `pay-init-${shirtOrderId}`,
                orderId: shirtOrderId,
                amount: numShirtDep,
                date: receivedDate,
                paymentMethod,
                recordedBy: currentUser?.name || shop.ownerName || 'محاسب المشغل',
                note: `عربون القميص (طلب مشترك مع ${partner.label} #${partner.num})`,
                isInitialDeposit: true,
                createdAt: `${receivedDate} 10:00`,
              },
            ]
          : [];

      const normShirt = shirtActiveColor
        ? normalizeShirtDesign({
            ...shirtDesign,
            fabricColor: shirtActiveColor.colorHex || shirtDesign.fabricColor,
            fabricColorName: shirtActiveColor.name,
          })
        : normalizeShirtDesign(shirtDesign);
      const displayShirtColor = shirtActiveColor?.name || shirtInvFab?.color;
      return {
        id: shirtOrderId,
        orderNumber: shirtOrderNum,
        workshopId: shop.id,
        workshopType: 'thobe',
        customerId: matched?.id,
        clientId: matched?.id,
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        type: 'shirt',
        category: 'shirt',
        garmentType: `قميص رجالي (${normShirt.collarName})`,
        fabricSource: shirtFabricSource,
        inventoryFabricId: shirtInvFab?.id,
        inventoryFabricName: shirtInvFab?.name,
        inventoryFabricColorId: shirtInvFab ? shirtActiveColor?.id : undefined,
        inventoryFabricColorName: shirtInvFab ? shirtActiveColor?.name : undefined,
        inventoryFabricColorHex: shirtInvFab ? shirtActiveColor?.colorHex : undefined,
        inventoryUsedQuantity: shirtInvFab ? shirtReq : undefined,
        fabricDetails: shirtInvFab
          ? `${shirtInvFab.name}${displayShirtColor ? ` (${displayShirtColor})` : ''}`
          : shirtFabricDetails.trim() || `${normShirt.fabricTypeName} — ${normShirt.fabricColorName}`,
        fabricType: normShirt.fabricTypeName,
        fabricColor: normShirt.fabricColorName,
        fabricMeters: shirtReq,
        fabricLocation: shirtInvFab?.location || undefined,
        status: shirtStatus,
        isUrgent,
        receivedDate,
        deliveryDate,
        totalPrice: numShirtTotal,
        deposit: numShirtDep,
        paidAmount: numShirtDep,
        remainingPrice: Math.max(0, parseFloat((numShirtTotal - numShirtDep).toFixed(2))),
        paymentMethod,
        payments: shirtPayments,
        notes: shirtNotes.trim(),
        shirtDetails: normShirt,
        shirtMeasurements: { ...shirtMeasurements },
        combinedGroupId: groupId,
        linkedOrderId: partner.id,
        linkedOrderNumber: partner.num,
      };
    };

    const buildPantsOrder = (partner: { id: string; num: string; label: string }): Partial<Order> => {
      const pantsPayments: OrderPaymentRecord[] =
        numPantsDep > 0
          ? [
              {
                id: `pay-init-${pantsOrderId}`,
                orderId: pantsOrderId,
                amount: numPantsDep,
                date: receivedDate,
                paymentMethod,
                recordedBy: currentUser?.name || shop.ownerName || 'محاسب المشغل',
                note: `عربون البنطال (طلب مشترك مع ${partner.label} #${partner.num})`,
                isInitialDeposit: true,
                createdAt: `${receivedDate} 10:00`,
              },
            ]
          : [];

      const normPants = pantsActiveColor
        ? normalizePantsDesign({
            ...pantsDesign,
            fabricColor: pantsActiveColor.colorHex || pantsDesign.fabricColor,
            fabricColorName: pantsActiveColor.name,
          })
        : normalizePantsDesign(pantsDesign);
      const displayPantsColor = pantsActiveColor?.name || pantsInvFab?.color;
      return {
        id: pantsOrderId,
        orderNumber: pantsOrderNum,
        workshopId: shop.id,
        workshopType: 'thobe',
        customerId: matched?.id,
        clientId: matched?.id,
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        type: 'pants',
        category: 'pants',
        garmentType: `بنطال رجالي (${normPants.cutName})`,
        fabricSource: pantsFabricSource,
        inventoryFabricId: pantsInvFab?.id,
        inventoryFabricName: pantsInvFab?.name,
        inventoryFabricColorId: pantsInvFab ? pantsActiveColor?.id : undefined,
        inventoryFabricColorName: pantsInvFab ? pantsActiveColor?.name : undefined,
        inventoryFabricColorHex: pantsInvFab ? pantsActiveColor?.colorHex : undefined,
        inventoryUsedQuantity: pantsInvFab ? pantsReq : undefined,
        fabricDetails: pantsInvFab
          ? `${pantsInvFab.name}${displayPantsColor ? ` (${displayPantsColor})` : ''}`
          : pantsFabricDetails.trim() || `${normPants.fabricTypeName} — ${normPants.fabricColorName}`,
        fabricType: normPants.fabricTypeName,
        fabricColor: normPants.fabricColorName,
        fabricMeters: pantsReq,
        fabricLocation: pantsInvFab?.location || undefined,
        status: pantsStatus,
        isUrgent,
        receivedDate,
        deliveryDate,
        totalPrice: numPantsTotal,
        deposit: numPantsDep,
        paidAmount: numPantsDep,
        remainingPrice: Math.max(0, parseFloat((numPantsTotal - numPantsDep).toFixed(2))),
        paymentMethod,
        payments: pantsPayments,
        notes: pantsNotes.trim(),
        pantsDetails: normPants,
        pantsMeasurements: { ...pantsMeasurements },
        combinedGroupId: groupId,
        linkedOrderId: partner.id,
        linkedOrderNumber: partner.num,
      };
    };

    const buildByKind = (kind: PieceKind, partner: { id: string; num: string; label: string }) => {
      if (kind === 'thobe') return buildThobeOrder(partner);
      if (kind === 'yalak') return buildYalakOrder(partner);
      if (kind === 'shirt') return buildShirtOrder(partner);
      return buildPantsOrder(partner);
    };

    const order1 = buildByKind(piece1Kind, p2Ref);
    const order2 = buildByKind(piece2Kind, p1Ref);

    setIsSaving(true);
    try {
      onSaveCombinedOrders([order1, order2], {
        existingClientId: matched?.id,
        name: clientName.trim(),
        phone: clientPhone.trim(),
      });
    } finally {
      setTimeout(() => setIsSaving(false), 500);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={`طلب مشترك: تفصيل ${activeModeMeta.label} معاً`}
      subtitle="قطعتان مستقلتان بالمقاسات والقماش والأسعار وحالة التنفيذ لعميل واحد"
      icon={<Layers className="w-5 h-5" />}
      headerTone="navy"
      badge={
        isUrgent ? (
          <StatusBadge tone="rose" size="xs" icon={<Clock className="w-3 h-3" />}>
            مستعجل VIP
          </StatusBadge>
        ) : undefined
      }
      headerActions={<OrderUrgentHeaderToggle checked={isUrgent} onChange={setIsUrgent} />}
      size="full"
      mobileFullScreen
      ariaLabelledBy="combined-order-modal-title"
      bodyClassName={ORDER_MODAL_BODY_CLASS}
      footer={
        <OrderWizardFooter
          currentStep={step}
          totalSteps={steps.length}
          currentLabel={steps[step - 1]?.label}
          onBack={() => setStep((s) => Math.max(1, s - 1))}
          onNext={() => handleGoStep(step + 1)}
          onSubmit={handleConfirmCombinedSave}
          submitDisabled={isSaving}
          submitLabel={`اعتماد وحفظ الطلب المشترك (${activeModeMeta.label})`}
          submitButtonId="btn-save-combined-orders"
          nextVariant="luxury"
          submitVariant="primary"
        />
      }
    >
      {/* Pinned Stepper Bar */}
      <OrderWizardStepper
        steps={steps.map((s) => ({ step: s.id, label: s.label }))}
        currentStep={step}
        onStepClick={handleGoStep}
        tone="amber"
      />

      {/* Scrollable Body */}
      <div className={ORDER_MODAL_VIEWPORT_CLASS}>
        {errorMsg && (
          <div className="p-3.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-800 dark:text-rose-200 rounded-2xl text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* STEP 1: Combination Mode + Client + Shared Dates */}
        {step === 1 && (
          <div className={`${ORDER_MODAL_CARD_CLASS} space-y-4`}>
            {/* Combined Garment Pair Selector */}
            <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 space-y-2.5">
              <span className="text-xs font-black text-amber-950 dark:text-amber-200 block">
                اختر نوع الطلب المشترك (قطعتان لعميل واحد)
              </span>
              {availableCombinedModes.length === 0 ? (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/40 text-xs font-bold text-rose-800 dark:text-rose-200">
                  يتطلب الطلب المشترك تفعيل نوعين على الأقل من (الثوب، اليلق، القميص، البنطال) لهذا المشغل.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {availableCombinedModes.map((m) => {
                    const active = combinedMode === m.id;
                    return (
                      <OptionTile
                        key={m.id}
                        selected={active}
                        tone="amber"
                        onClick={() => setCombinedMode(m.id)}
                        className="p-3 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="inline-flex items-center -space-x-1 space-x-reverse rounded-lg bg-[#FBF3E2] dark:bg-[#132429] border border-[#DECDA6] dark:border-[#E08A3C]/30 px-1.5 py-1 text-[#1E2B33] dark:text-[#F0A85E] shrink-0">
                            <GarmentMiniGlyph kind={m.piece1Kind} size={18} />
                            <GarmentMiniGlyph kind={m.piece2Kind} size={18} />
                          </span>
                          <span className="text-xs font-black text-stone-950 dark:text-white truncate">
                            {m.label}
                          </span>
                        </div>
                        {active && <Check className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />}
                      </OptionTile>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 dark:border-[#334448] pb-3">
              <h3 className="text-sm font-black text-stone-950 dark:text-white">
                الخطوة 1: بيانات العميل وموعد التسليم
              </h3>
              <SegmentedTabs
                size="sm"
                value={clientMode}
                onChange={(mode) => {
                  setClientMode(mode);
                  if (mode === 'new') setSelectedClientId('');
                }}
                items={[
                  { id: 'existing', label: 'عميل مسجل' },
                  { id: 'new', label: 'عميل جديد' },
                ]}
              />
            </div>

            {clientMode === 'existing' && (
              <div className="space-y-2.5">
                <input
                  type="text"
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  placeholder="ابحث بالاسم أو الهاتف..."
                  className="kh-input text-xs"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto overscroll-contain">
                  {filteredClients.map((c) => (
                    <OptionTile
                      key={c.id}
                      selected={selectedClientId === c.id}
                      tone="amber"
                      onClick={() => handlePickExistingClient(c)}
                      className="p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black text-stone-900 dark:text-white truncate">
                          {c.name}
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-[#A9B7C0] tabular-nums" dir="ltr">
                          {c.phone}
                        </div>
                      </div>
                      {c.yalakMeasurements && (
                        <StatusBadge tone="sky" size="xs">
                          ثوب + يلق
                        </StatusBadge>
                      )}
                    </OptionTile>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                  اسم العميل <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="الاسم الكامل"
                  className="kh-input text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                  رقم الجوال <span className="text-rose-600">*</span>
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  placeholder="05XXXXXXXX"
                  className="kh-input text-sm font-bold text-right tabular-nums"
                />
              </div>
            </div>

            {autoMatchedClient && clientMode === 'new' && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>العميل مسجل ({autoMatchedClient.name}) — سيتم ربط الطلبين بملفه دون تكرار</span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="success"
                  onClick={() => handlePickExistingClient(autoMatchedClient)}
                >
                  استرجاع مقاساته
                </Button>
              </div>
            )}

            <div className="p-3.5 rounded-2xl bg-[#F4F7F9] dark:bg-[#141E26] border border-[#CFDCE4] dark:border-[#345E67] space-y-3">
              <OrderDatesFieldGroup
                receivedDate={receivedDate}
                deliveryDate={deliveryDate}
                onChangeReceivedDate={setReceivedDate}
                onChangeDeliveryDate={setDeliveryDate}
                quickPresetDays={[3, 7, 10]}
                compact
              />
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                  طريقة الدفع
                </label>
                <Select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as 'cash' | 'card' | 'transfer')}
                  className="kh-input text-xs font-bold"
                >
                  <option value="cash">نقداً (كاش)</option>
                  <option value="card">بطاقة / مدى</option>
                  <option value="transfer">تحويل بنكي</option>
                </Select>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs font-black text-rose-800 dark:text-rose-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isUrgent}
                onChange={(e) => setIsUrgent(e.target.checked)}
                className="w-4 h-4 accent-rose-600"
              />
              <Clock className="w-3.5 h-3.5" />
              <span>تعيين الطلب المشترك كمستعجل VIP</span>
            </label>
          </div>
        )}

        {/* STEP 2: Piece 1 (Thobe when thobe_yalak/thobe_shirt; Yalak when yalak_shirt) */}
        {step === 2 && usesThobe && (
          <div className={`${ORDER_MODAL_CARD_CLASS} space-y-4`}>
            <CombinedPairMiniPreview
              pieces={[
                {
                  kind: activeModeMeta.piece1Kind,
                  label: activeModeMeta.piece1,
                  colorHex:
                    activeModeMeta.piece1Kind === 'thobe'
                      ? thobeColor
                      : activeModeMeta.piece1Kind === 'yalak'
                        ? faceOneColor
                        : activeModeMeta.piece1Kind === 'shirt'
                          ? shirtDesign.fabricColor
                          : pantsDesign.fabricColor,
                },
                {
                  kind: activeModeMeta.piece2Kind,
                  label: activeModeMeta.piece2,
                  colorHex:
                    activeModeMeta.piece2Kind === 'yalak'
                      ? faceOneColor
                      : activeModeMeta.piece2Kind === 'shirt'
                        ? shirtDesign.fabricColor
                        : pantsDesign.fabricColor,
                },
              ]}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EDF2] dark:border-[#345E67] pb-3">
              <h3 className="text-sm font-black text-stone-950 dark:text-white flex items-center gap-2">
                <Scissors className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>الخطوة 2: تفاصيل ومقاسات وسعر وحالة الثوب (مستقلة)</span>
              </h3>
              <SegmentedTabs
                size="sm"
                value={thobeUnit}
                onChange={setThobeUnit}
                items={[
                  { id: 'inch', label: 'إنش' },
                  { id: 'cm', label: 'سم' },
                ]}
              />
            </div>

            {/* Thobe Style Selectors */}
            <CustomizationSection
              index={1}
              title="تفصيلات الثوب"
              activeValue={`${COLLAR_STYLES.find((c) => c.id === collarId)?.shortName || ''} · ${CUFF_STYLES.find((c) => c.id === cuffId)?.shortName || ''}`}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-stone-600 dark:text-[#A9B7C0] mb-1">
                    الياقة
                  </label>
                  <Select
                    value={collarId}
                    onChange={(e) => setCollarId(e.target.value)}
                    className="kh-input text-xs font-bold"
                  >
                    {COLLAR_STYLES.map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-stone-600 dark:text-[#A9B7C0] mb-1">
                    الكبك
                  </label>
                  <Select
                    value={cuffId}
                    onChange={(e) => setCuffId(e.target.value)}
                    className="kh-input text-xs font-bold"
                  >
                    {CUFF_STYLES.map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-stone-600 dark:text-[#A9B7C0] mb-1">
                    الجيب
                  </label>
                  <Select
                    value={pocketId}
                    onChange={(e) => setPocketId(e.target.value)}
                    className="kh-input text-xs font-bold"
                  >
                    {POCKET_STYLES.map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-stone-600 dark:text-[#A9B7C0] mb-1">
                    الردة / السحاب
                  </label>
                  <Select
                    value={placketId}
                    onChange={(e) => setPlacketId(e.target.value)}
                    className="kh-input text-xs font-bold"
                  >
                    {PLACKET_STYLES.map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </Select>
                </div>
              </div>
            </CustomizationSection>

            {/* Thobe Color */}
            <CustomizationSection
              index={2}
              title="لون الثوب"
              activeValue={thobeColorName}
              activeColorHex={thobeColor}
              divided
            >
              {thobeHasRegColors && selectedThobeFabric ? (
                <InventoryFabricColorPicker
                  fabric={selectedThobeFabric}
                  selectedColorId={thobeColorId}
                  selectedColorName={thobeColorName}
                  requestedMeters={Number(thobeMeters) || 0}
                  onSelectColor={handleSelectThobeInvColor}
                  title={`ألوان قماش الثوب (${selectedThobeFabric.name})`}
                  compact
                />
              ) : (
                <ColorSwatchGrid
                  presets={THOBE_COLORS.slice(0, 12).map((c) => ({
                    id: c.id,
                    hex: c.id,
                    name: c.name,
                    shortName: c.shortName || c.name,
                    border: c.border,
                  }))}
                  selectedHex={thobeColor}
                  onSelect={(hex, name) => {
                    setThobeColor(hex);
                    setThobeColorName(name);
                  }}
                  columnsClassName="grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 lg:grid-cols-6"
                />
              )}
            </CustomizationSection>

            {/* Thobe Measurements */}
            <CustomizationSection
              index={3}
              title="مقاسات الثوب"
              activeValue={thobeUnit === 'cm' ? 'سم' : 'إنش'}
              divided
            >
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { label: 'الطول الكامل', val: thobeLength, set: setThobeLength },
                  { label: 'الكتف', val: thobeShoulder, set: setThobeShoulder },
                  { label: 'طول الكم', val: thobeSleeve, set: setThobeSleeve },
                  { label: 'الصدر', val: thobeChest, set: setThobeChest },
                  { label: 'الخصر', val: thobeWaist, set: setThobeWaist },
                  { label: 'الرقبة', val: thobeNeck, set: setThobeNeck },
                  { label: 'المعصم', val: thobeWrist, set: setThobeWrist },
                  { label: 'الجلوة (الأسفل)', val: thobeBottomWidth, set: setThobeBottomWidth },
                ].map((f) => (
                  <div
                    key={f.label}
                    className={`p-2.5 ${ORDER_MODAL_INSET_CLASS}`}
                  >
                    <label className="block text-[10px] font-bold text-stone-500 dark:text-[#A9B7C0] mb-1">
                      {f.label} ({thobeUnit === 'cm' ? 'سم' : 'إنش'})
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={f.val}
                      onChange={(e) =>
                        f.set(e.target.value === '' ? '' : parseFloat(e.target.value))
                      }
                      className="kh-input !min-h-[38px] !py-1.5 text-sm font-black text-center tabular-nums"
                    />
                  </div>
                ))}
              </div>
            </CustomizationSection>

            {/* Thobe Fabric + Pricing */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-stone-100 dark:border-[#334448]">
              <div>
                <label className="block text-[11px] font-bold text-stone-600 dark:text-[#A9B7C0] mb-1">
                  مصدر قماش الثوب
                </label>
                <Select
                  value={thobeFabricSource}
                  onChange={(e) => setThobeFabricSource(e.target.value as 'inventory' | 'client_provided')}
                  className="kh-input text-xs font-bold"
                >
                  <option value="inventory">من المخزون</option>
                  <option value="client_provided">قماش العميل</option>
                </Select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-stone-600 dark:text-[#A9B7C0] mb-1">
                  {thobeFabricSource === 'inventory' ? 'قماش الثوب من المخزون' : 'وصف قماش الثوب'}
                </label>
                {thobeFabricSource === 'inventory' ? (
                  <Select
                    value={thobeFabricId}
                    onChange={(e) => setThobeFabricId(e.target.value)}
                    className="kh-input text-xs font-bold"
                  >
                    {inventoryFabrics.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} (متاح: {f.quantity} م)
                      </option>
                    ))}
                  </Select>
                ) : (
                  <input
                    type="text"
                    value={thobeFabricDetails}
                    onChange={(e) => setThobeFabricDetails(e.target.value)}
                    placeholder="مثال: قماش ثوب ياباني فاخر"
                    className="kh-input text-xs"
                  />
                )}
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <label className="block text-[11px] font-bold text-stone-600 dark:text-[#A9B7C0]">
                    الأمتار للثوب
                  </label>
                  {!isThobeMetersManual ? (
                    <span className="text-[10px] font-bold text-[#1B5363] dark:text-[#9AC9D6] tabular-nums">
                      تلقائي
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setIsThobeMetersManual(false);
                        setThobeMeters(autoThobeMeters);
                      }}
                      className="text-[10px] font-black text-[#E08A3C] hover:underline cursor-pointer tabular-nums"
                    >
                      تلقائي ({autoThobeMeters} م)
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  step="0.25"
                  min="0.5"
                  value={thobeMeters}
                  onChange={(e) => {
                    setIsThobeMetersManual(true);
                    const raw = e.target.value;
                    if (raw === '') setThobeMeters('');
                    else {
                      const parsed = parseFloat(raw);
                      if (!Number.isNaN(parsed)) setThobeMeters(Math.max(0, parsed));
                    }
                  }}
                  className="kh-input text-sm font-black text-center tabular-nums"
                />
                {thobeFabricSource === 'inventory' && selectedThobeFabric && (() => {
                  const proj = getProjectedInventoryBalance({
                    fabric: selectedThobeFabric,
                    colorId: thobeColorId,
                    colorName: thobeColorName,
                    requestedMeters: Number(thobeMeters) || 0,
                  });
                  if (!proj) return null;
                  return (
                    <p className={`text-[11px] font-bold tabular-nums ${proj.isShortage ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                      {proj.isShortage ? `عجز (${proj.effectiveAvailable} ${proj.unit})` : `المتبقي: ${proj.remainingAfterSave} ${proj.unit}`}
                    </p>
                  );
                })()}
              </div>
            </div>

            {thobeFabricSource === 'inventory' && selectedThobeFabric && (
              <InventoryFabricColorPicker
                fabric={selectedThobeFabric}
                selectedColorId={thobeColorId}
                selectedColorName={thobeColorName}
                requestedMeters={Number(thobeMeters) || 0}
                onSelectColor={handleSelectThobeInvColor}
                title="الألوان المسجلة لقماش الثوب"
                compact
              />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  سعر الثوب ({currencySymbol})
                </label>
                <input
                  type="number"
                  min="0"
                  value={thobeTotalPrice}
                  onChange={(e) =>
                    setThobeTotalPrice(e.target.value === '' ? '' : parseFloat(e.target.value))
                  }
                  className="kh-input text-sm font-black text-center tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  عربون الثوب ({currencySymbol})
                </label>
                <input
                  type="number"
                  min="0"
                  value={thobeDeposit}
                  onChange={(e) =>
                    setThobeDeposit(e.target.value === '' ? '' : parseFloat(e.target.value))
                  }
                  className="kh-input text-sm font-black text-center !text-emerald-700 dark:!text-emerald-400 tabular-nums"
                />
                {numThobeTotal > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap pt-1.5">
                    <button
                      type="button"
                      onClick={() => setThobeDeposit(0)}
                      className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-[#EDF2F6] dark:bg-[#141E26] hover:bg-[#DCE5EC] text-[11px] font-bold text-[#7A6B50] dark:text-[#A6B6C0] cursor-pointer"
                    >
                      بدون (0)
                    </button>
                    <button
                      type="button"
                      onClick={() => setThobeDeposit(parseFloat((numThobeTotal * 0.5).toFixed(2)))}
                      className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-[#EDF2F6] dark:bg-[#141E26] hover:bg-[#DCE5EC] text-[11px] font-bold text-[#1B5363] dark:text-[#9AC9D6] cursor-pointer"
                    >
                      نصف (50%)
                    </button>
                    <button
                      type="button"
                      onClick={() => setThobeDeposit(numThobeTotal)}
                      className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                    >
                      كامل المبلغ
                    </button>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  حالة تنفيذ الثوب
                </label>
                <Select
                  value={thobeStatus}
                  onChange={(e) => setThobeStatus(e.target.value as OrderStatus)}
                  className="kh-input text-xs font-bold"
                >
                  {PIECE_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  ملاحظات الثوب
                </label>
                <input
                  type="text"
                  value={thobeNotes}
                  onChange={(e) => setThobeNotes(e.target.value)}
                  placeholder="ملاحظات خاصة بالثوب"
                  className="kh-input text-xs"
                />
              </div>
            </div>
          </div>
        )}

        {/* YALAK PANEL: Shown on Step 3 for thobe_yalak, OR Step 2 for yalak_shirt / yalak_pants */}
        {((step === 3 && activeModeMeta.piece2Kind === 'yalak') ||
          (step === 2 && activeModeMeta.piece1Kind === 'yalak')) && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-0 space-y-3 studio-svg-stage">
              <YalakPreviewStudio
                yalakDesign={deferredYalakPreview}
                measurements={deferredYalakMeasurements}
                underThobeOptions={
                  combinedMode === 'thobe_yalak' ? deferredThobePreview : undefined
                }
                activeFace={yalakPreviewFace}
                onActiveFaceChange={setYalakPreviewFace}
                onLightingChange={handleYalakLightingChange}
                title={
                  combinedMode === 'thobe_yalak'
                    ? 'معاينة اليلق فوق الثوب المختار'
                    : 'معاينة اليلق المستقل'
                }
                subtitle={
                  combinedMode === 'thobe_yalak'
                    ? `الثوب تحته: ${thobeColorName} · ${COLLAR_STYLES.find((c) => c.id === collarId)?.shortName || ''}`
                    : selectedYalakModel?.name || 'سديري رجالي'
                }
              />
              <GarmentDesignSummary
                garment={{ type: 'yalak', design: deferredYalakPreview }}
                compact
              />
            </div>

            <div className={`lg:col-span-7 ${ORDER_MODAL_CARD_CLASS} space-y-4`}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EDF2] dark:border-[#345E67] pb-3">
                <h3 className="text-sm font-black text-stone-950 dark:text-white flex items-center gap-2">
                  <Shirt className="w-4 h-4 text-[#1B5363] dark:text-[#9AC9D6]" />
                  <span>الخطوة {step}: تفاصيل ومقاسات وسعر اليلق / السديري (مستقلة)</span>
                </h3>
                <SegmentedTabs
                  size="sm"
                  value={yalakMeasurements.unit}
                  onChange={(unit) => setYalakMeasurements((p) => ({ ...p, unit }))}
                  items={[
                    { id: 'cm', label: 'سم' },
                    { id: 'inch', label: 'إنش' },
                  ]}
                />
              </div>

              <YalakCustomizationControls
                value={liveYalakDesignForPreview}
                onChange={handleCombinedYalakControlsChange}
                models={yalakModels}
                showModelAndColors={true}
                compactMode={true}
                onActiveFaceHint={setYalakPreviewFace}
                inventoryColorControl={
                  yalakHasRegColors && selectedYalakFabric ? (
                    <InventoryFabricColorPicker
                      fabric={selectedYalakFabric}
                      selectedColorId={yalakColorId}
                      selectedColorName={faceOneColorName}
                      requestedMeters={Number(yalakMeters) || 0}
                      onSelectColor={handleSelectYalakInvColor}
                      title={`ألوان قماش اليلق (${selectedYalakFabric.name})`}
                      compact
                    />
                  ) : undefined
                }
              />

              {/* Yalak Measurements */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {YALAK_MEASUREMENT_FIELDS.map((field) => (
                  <div
                    key={field.key}
                    className={`p-2.5 ${ORDER_MODAL_INSET_CLASS}`}
                  >
                    <label className="block text-[10px] font-bold text-stone-500 dark:text-[#A9B7C0] mb-1">
                      {field.label} ({yalakMeasurements.unit === 'inch' ? 'إنش' : 'سم'})
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={yalakMeasurements[field.key] ?? ''}
                      onChange={(e) => {
                        const val = e.target.value === '' ? undefined : parseFloat(e.target.value);
                        setYalakMeasurements((prev) => ({ ...prev, [field.key]: val }));
                      }}
                      placeholder={
                        yalakMeasurements.unit === 'cm' ? field.placeholderCm : field.placeholderInch
                      }
                      className="kh-input !min-h-[38px] !py-1.5 text-sm font-black text-center tabular-nums"
                    />
                  </div>
                ))}
              </div>

              {/* Yalak Fabric + Pricing */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-stone-100 dark:border-[#334448]">
                <div>
                  <label className="block text-[11px] font-bold text-stone-600 dark:text-[#A9B7C0] mb-1">
                    مصدر قماش اليلق
                  </label>
                  <Select
                    value={yalakFabricSource}
                    onChange={(e) => setYalakFabricSource(e.target.value as 'inventory' | 'client_provided')}
                    className="kh-input text-xs font-bold"
                  >
                    <option value="inventory">من المخزون</option>
                    <option value="client_provided">قماش العميل</option>
                  </Select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-stone-600 dark:text-[#A9B7C0] mb-1">
                    {yalakFabricSource === 'inventory' ? 'قماش اليلق من المخزون' : 'وصف قماش اليلق'}
                  </label>
                  {yalakFabricSource === 'inventory' ? (
                    <Select
                      value={yalakFabricId}
                      onChange={(e) => setYalakFabricId(e.target.value)}
                      className="kh-input text-xs font-bold"
                    >
                      {inventoryFabrics.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name} (متاح: {f.quantity} م)
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <input
                      type="text"
                      value={yalakFabricDetails}
                      onChange={(e) => setYalakFabricDetails(e.target.value)}
                      placeholder="مثال: جوخ / صوف سديري فاخر"
                      className="kh-input text-xs"
                    />
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <label className="block text-[11px] font-bold text-stone-600 dark:text-[#A9B7C0]">
                      الأمتار لليلق
                    </label>
                    {!isYalakMetersManual ? (
                      <span className="text-[10px] font-bold text-[#1B5363] dark:text-[#9AC9D6] tabular-nums">
                        تلقائي
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setIsYalakMetersManual(false);
                          setYalakMeters(autoYalakMeters);
                        }}
                        className="text-[10px] font-black text-[#E08A3C] hover:underline cursor-pointer tabular-nums"
                      >
                        تلقائي ({autoYalakMeters} م)
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    step="0.25"
                    min="0.25"
                    value={yalakMeters}
                    onChange={(e) => {
                      setIsYalakMetersManual(true);
                      const raw = e.target.value;
                      if (raw === '') setYalakMeters('');
                      else {
                        const parsed = parseFloat(raw);
                        if (!Number.isNaN(parsed)) setYalakMeters(Math.max(0, parsed));
                      }
                    }}
                    className="kh-input text-sm font-black text-center tabular-nums"
                  />
                  {yalakFabricSource === 'inventory' && selectedYalakFabric && (() => {
                    const proj = getProjectedInventoryBalance({
                      fabric: selectedYalakFabric,
                      colorId: yalakColorId,
                      colorName: faceOneColorName,
                      requestedMeters: Number(yalakMeters) || 0,
                    });
                    if (!proj) return null;
                    return (
                      <p className={`text-[11px] font-bold tabular-nums ${proj.isShortage ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                        {proj.isShortage ? `عجز (${proj.effectiveAvailable} ${proj.unit})` : `المتبقي: ${proj.remainingAfterSave} ${proj.unit}`}
                      </p>
                    );
                  })()}
                </div>
              </div>

              {yalakFabricSource === 'inventory' && selectedYalakFabric && (
                <InventoryFabricColorPicker
                  fabric={selectedYalakFabric}
                  selectedColorId={yalakColorId}
                  selectedColorName={faceOneColorName}
                  requestedMeters={Number(yalakMeters) || 0}
                  onSelectColor={handleSelectYalakInvColor}
                  title="الألوان المسجلة لقماش اليلق"
                  compact
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    سعر اليلق ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={yalakTotalPrice}
                    onChange={(e) =>
                      setYalakTotalPrice(e.target.value === '' ? '' : parseFloat(e.target.value))
                    }
                    className="kh-input text-sm font-black text-center tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    عربون اليلق ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={yalakDeposit}
                    onChange={(e) =>
                      setYalakDeposit(e.target.value === '' ? '' : parseFloat(e.target.value))
                    }
                    className="kh-input text-sm font-black text-center !text-emerald-700 dark:!text-emerald-400 tabular-nums"
                  />
                  {numYalakTotal > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-1.5">
                      <button
                        type="button"
                        onClick={() => setYalakDeposit(0)}
                        className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-[#EDF2F6] dark:bg-[#141E26] hover:bg-[#DCE5EC] text-[11px] font-bold text-[#7A6B50] dark:text-[#A6B6C0] cursor-pointer"
                      >
                        بدون (0)
                      </button>
                      <button
                        type="button"
                        onClick={() => setYalakDeposit(parseFloat((numYalakTotal * 0.5).toFixed(2)))}
                        className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-[#EDF2F6] dark:bg-[#141E26] hover:bg-[#DCE5EC] text-[11px] font-bold text-[#1B5363] dark:text-[#9AC9D6] cursor-pointer"
                      >
                        نصف (50%)
                      </button>
                      <button
                        type="button"
                        onClick={() => setYalakDeposit(numYalakTotal)}
                        className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                      >
                        كامل المبلغ
                      </button>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    حالة تنفيذ اليلق
                  </label>
                  <Select
                    value={yalakStatus}
                    onChange={(e) => setYalakStatus(e.target.value as OrderStatus)}
                    className="kh-input text-xs font-bold"
                  >
                    {PIECE_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    ملاحظات اليلق
                  </label>
                  <input
                    type="text"
                    value={yalakNotes}
                    onChange={(e) => setYalakNotes(e.target.value)}
                    placeholder="ملاحظات خاصة باليلق"
                    className="kh-input text-xs"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SHIRT PANEL: Shown on Step 2 for shirt_pants, OR Step 3 for thobe_shirt / yalak_shirt */}
        {((step === 2 && activeModeMeta.piece1Kind === 'shirt') ||
          (step === 3 && activeModeMeta.piece2Kind === 'shirt')) && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className={`lg:col-span-5 lg:sticky lg:top-0 ${ORDER_MODAL_CARD_CLASS} space-y-3`}>
              <div className="flex items-center justify-between gap-2 border-b border-[#E6EDF2] dark:border-[#345E67] pb-2.5">
                <div>
                  <h3 className="text-sm font-black text-stone-950 dark:text-white">
                    معاينة القميص الأمامية
                  </h3>
                  <p className="text-[11px] text-stone-500 dark:text-[#A9B7C0]">
                    {liveShirtDesignForPreview.collarName} · {liveShirtDesignForPreview.fabricColorName}
                  </p>
                </div>
                <span
                  className="w-6 h-6 rounded-lg border border-black/15 shrink-0"
                  style={{ backgroundColor: liveShirtDesignForPreview.fabricColor }}
                />
              </div>

              <div className="studio-svg-stage rounded-2xl bg-[#FBF3E2]/75 dark:bg-[#0B1C19] border border-[#DECDA6] dark:border-[#1E3B35] p-2.5 sm:p-3 flex items-center justify-center min-h-[230px] sm:min-h-[320px]">
                <ShirtPreviewSVG design={deferredShirtPreview} showStudioControls />
              </div>

              <GarmentDesignSummary
                garment={{ type: 'shirt', design: deferredShirtPreview }}
                compact
              />
            </div>

            <div className={`lg:col-span-7 ${ORDER_MODAL_CARD_CLASS} space-y-4`}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EDF2] dark:border-[#345E67] pb-3">
                <h3 className="text-sm font-black text-stone-950 dark:text-white flex items-center gap-2">
                  <Shirt className="w-4 h-4 text-[#1B5363] dark:text-[#9AC9D6]" />
                  <span>الخطوة {step}: تفاصيل ومقاسات وسعر القميص (مستقلة)</span>
                </h3>
                <SegmentedTabs
                  size="sm"
                  value={shirtMeasurements.unit}
                  onChange={(unit) => setShirtMeasurements((p) => ({ ...p, unit }))}
                  items={[
                    { id: 'cm', label: 'سم' },
                    { id: 'inch', label: 'إنش' },
                  ]}
                />
              </div>

              <ShirtCustomizationControls
                value={liveShirtDesignForPreview}
                onChange={setShirtDesign}
                compactMode={true}
                inventoryColorControl={
                  shirtHasRegColors && selectedShirtFabric ? (
                    <InventoryFabricColorPicker
                      fabric={selectedShirtFabric}
                      selectedColorId={shirtColorId}
                      selectedColorName={liveShirtDesignForPreview.fabricColorName}
                      requestedMeters={Number(shirtMeters) || 0}
                      onSelectColor={handleSelectShirtInvColor}
                      title={`ألوان قماش القميص (${selectedShirtFabric.name})`}
                      compact
                    />
                  ) : undefined
                }
              />

              {/* Shirt 6 Measurements */}
              <div className="pt-2 border-t border-stone-100 dark:border-[#334448] space-y-2.5">
                <span className="text-xs font-black text-stone-900 dark:text-white flex items-center gap-1.5">
                  <Ruler className="w-3.5 h-3.5 text-[#E08A3C] dark:text-[#E08A3C]" />
                  <span>مقاسات القميص ({shirtMeasurements.unit === 'cm' ? 'سم' : 'إنش'})</span>
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {SHIRT_MEASUREMENT_FIELDS.map((field) => (
                    <div
                      key={field.key}
                      className={`p-2.5 ${ORDER_MODAL_INSET_CLASS}`}
                    >
                      <label className="block text-[10px] font-bold text-stone-500 dark:text-[#A9B7C0] mb-1">
                        {field.label}
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={shirtMeasurements[field.key] ?? ''}
                        onChange={(e) => {
                          const val = e.target.value === '' ? undefined : parseFloat(e.target.value);
                          setShirtMeasurements((prev) => ({ ...prev, [field.key]: val }));
                        }}
                        placeholder={
                          shirtMeasurements.unit === 'cm' ? field.placeholderCm : field.placeholderInch
                        }
                        className="kh-input !min-h-[38px] !py-1.5 text-sm font-black text-center tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Shirt Fabric + Pricing */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-stone-100 dark:border-[#334448]">
                <div>
                  <label className="block text-[11px] font-bold text-stone-600 dark:text-[#A9B7C0] mb-1">
                    مصدر قماش القميص
                  </label>
                  <Select
                    value={shirtFabricSource}
                    onChange={(e) => setShirtFabricSource(e.target.value as 'inventory' | 'client_provided')}
                    className="kh-input text-xs font-bold"
                  >
                    <option value="inventory">من المخزون</option>
                    <option value="client_provided">قماش العميل</option>
                  </Select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-stone-600 dark:text-[#A9B7C0] mb-1">
                    {shirtFabricSource === 'inventory' ? 'قماش القميص من المخزون' : 'وصف قماش القميص'}
                  </label>
                  {shirtFabricSource === 'inventory' ? (
                    <Select
                      value={shirtFabricId}
                      onChange={(e) => setShirtFabricId(e.target.value)}
                      className="kh-input text-xs font-bold"
                    >
                      {inventoryFabrics.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name} (متاح: {f.quantity} م)
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <input
                      type="text"
                      value={shirtFabricDetails}
                      onChange={(e) => setShirtFabricDetails(e.target.value)}
                      placeholder="مثال: قطن مصري فاخر للقمصان"
                      className="kh-input text-xs"
                    />
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <label className="block text-[11px] font-bold text-stone-600 dark:text-[#A9B7C0]">
                      الأمتار للقميص
                    </label>
                    {!isShirtMetersManual ? (
                      <span className="text-[10px] font-bold text-[#1B5363] dark:text-[#9AC9D6] tabular-nums">
                        تلقائي
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setIsShirtMetersManual(false);
                          setShirtMeters(autoShirtMeters);
                        }}
                        className="text-[10px] font-black text-[#E08A3C] hover:underline cursor-pointer tabular-nums"
                      >
                        تلقائي ({autoShirtMeters} م)
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    step="0.25"
                    min="0.25"
                    value={shirtMeters}
                    onChange={(e) => {
                      setIsShirtMetersManual(true);
                      const raw = e.target.value;
                      if (raw === '') setShirtMeters('');
                      else {
                        const parsed = parseFloat(raw);
                        if (!Number.isNaN(parsed)) setShirtMeters(Math.max(0, parsed));
                      }
                    }}
                    className="kh-input text-sm font-black text-center tabular-nums"
                  />
                  {shirtFabricSource === 'inventory' && selectedShirtFabric && (() => {
                    const proj = getProjectedInventoryBalance({
                      fabric: selectedShirtFabric,
                      colorId: shirtColorId,
                      colorName: liveShirtDesignForPreview.fabricColorName,
                      requestedMeters: Number(shirtMeters) || 0,
                    });
                    if (!proj) return null;
                    return (
                      <p className={`text-[11px] font-bold tabular-nums ${proj.isShortage ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                        {proj.isShortage ? `عجز (${proj.effectiveAvailable} ${proj.unit})` : `المتبقي: ${proj.remainingAfterSave} ${proj.unit}`}
                      </p>
                    );
                  })()}
                </div>
              </div>

              {shirtFabricSource === 'inventory' && selectedShirtFabric && (
                <InventoryFabricColorPicker
                  fabric={selectedShirtFabric}
                  selectedColorId={shirtColorId}
                  selectedColorName={liveShirtDesignForPreview.fabricColorName}
                  requestedMeters={Number(shirtMeters) || 0}
                  onSelectColor={handleSelectShirtInvColor}
                  title="الألوان المسجلة لقماش القميص"
                  compact
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    سعر القميص ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={shirtTotalPrice}
                    onChange={(e) =>
                      setShirtTotalPrice(e.target.value === '' ? '' : parseFloat(e.target.value))
                    }
                    className="kh-input text-sm font-black text-center tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    عربون القميص ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={shirtDeposit}
                    onChange={(e) =>
                      setShirtDeposit(e.target.value === '' ? '' : parseFloat(e.target.value))
                    }
                    className="kh-input text-sm font-black text-center !text-emerald-700 dark:!text-emerald-400 tabular-nums"
                  />
                  {numShirtTotal > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-1.5">
                      <button
                        type="button"
                        onClick={() => setShirtDeposit(0)}
                        className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-[#EDF2F6] dark:bg-[#141E26] hover:bg-[#DCE5EC] text-[11px] font-bold text-[#7A6B50] dark:text-[#A6B6C0] cursor-pointer"
                      >
                        بدون (0)
                      </button>
                      <button
                        type="button"
                        onClick={() => setShirtDeposit(parseFloat((numShirtTotal * 0.5).toFixed(2)))}
                        className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-[#EDF2F6] dark:bg-[#141E26] hover:bg-[#DCE5EC] text-[11px] font-bold text-[#1B5363] dark:text-[#9AC9D6] cursor-pointer"
                      >
                        نصف (50%)
                      </button>
                      <button
                        type="button"
                        onClick={() => setShirtDeposit(numShirtTotal)}
                        className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                      >
                        كامل المبلغ
                      </button>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    حالة تنفيذ القميص
                  </label>
                  <Select
                    value={shirtStatus}
                    onChange={(e) => setShirtStatus(e.target.value as OrderStatus)}
                    className="kh-input text-xs font-bold"
                  >
                    {PIECE_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    ملاحظات القميص
                  </label>
                  <input
                    type="text"
                    value={shirtNotes}
                    onChange={(e) => setShirtNotes(e.target.value)}
                    placeholder="ملاحظات خاصة بالقميص"
                    className="kh-input text-xs"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3 PANTS PANEL: Shown when piece2Kind is pants (shirt_pants / thobe_pants / yalak_pants) */}
        {step === 3 && usesPants && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className={`lg:col-span-5 lg:sticky lg:top-0 ${ORDER_MODAL_CARD_CLASS} space-y-3`}>
              <div className="flex items-center justify-between gap-2 border-b border-[#E6EDF2] dark:border-[#345E67] pb-2.5">
                <div>
                  <h3 className="text-sm font-black text-stone-950 dark:text-white">
                    معاينة البنطال الأمامية
                  </h3>
                  <p className="text-[11px] text-stone-500 dark:text-[#A9B7C0]">
                    {livePantsDesignForPreview.cutName} · {livePantsDesignForPreview.fabricColorName}
                  </p>
                </div>
                <span
                  className="w-6 h-6 rounded-lg border border-black/15 shrink-0"
                  style={{ backgroundColor: livePantsDesignForPreview.fabricColor }}
                />
              </div>

              <div className="studio-svg-stage atelier-swatch-stage rounded-2xl bg-[radial-gradient(ellipse_at_top,_#F9F3E6_0%,_#EFE5D1_65%,_#E4D7BF_100%)] dark:bg-[radial-gradient(ellipse_at_top,_#182A35_0%,_#0E1A22_75%,_#091117_100%)] border border-[#D1BC8E] dark:border-[#345E67] p-3.5 flex items-center justify-center">
                <PantsPreviewSVG
                  design={deferredPantsPreview}
                  measurements={pantsMeasurements}
                  showStudioControls
                />
              </div>

              <GarmentDesignSummary
                garment={{ type: 'pants', design: deferredPantsPreview }}
                compact
              />
            </div>

            <div className={`lg:col-span-7 ${ORDER_MODAL_CARD_CLASS} space-y-4`}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EDF2] dark:border-[#345E67] pb-3">
                <h3 className="text-sm font-black text-stone-950 dark:text-white flex items-center gap-2">
                  <Scissors className="w-4 h-4 text-[#E08A3C] dark:text-[#E08A3C]" />
                  <span>الخطوة 3: تفاصيل ومقاسات وسعر البنطال (مستقلة)</span>
                </h3>
                <SegmentedTabs
                  size="sm"
                  value={pantsMeasurements.unit}
                  onChange={(newUnit) => {
                    if (newUnit === pantsMeasurements.unit) return;
                    const convert = newUnit === 'cm' ? inchToCm : cmToInch;
                    const nextMeas: PantsMeasurements = { ...pantsMeasurements, unit: newUnit };
                    PANTS_MEASUREMENT_FIELDS.forEach((f) => {
                      const val = pantsMeasurements[f.key];
                      if (typeof val === 'number' && !isNaN(val)) {
                        nextMeas[f.key] = convert(val);
                      }
                    });
                    setPantsMeasurements(nextMeas);
                  }}
                  items={[
                    { id: 'cm', label: 'سم' },
                    { id: 'inch', label: 'إنش' },
                  ]}
                />
              </div>

              <PantsCustomizationControls
                value={livePantsDesignForPreview}
                onChange={setPantsDesign}
                compactMode={true}
                inventoryColorControl={
                  pantsHasRegColors && selectedPantsFabric ? (
                    <InventoryFabricColorPicker
                      fabric={selectedPantsFabric}
                      selectedColorId={pantsColorId}
                      selectedColorName={livePantsDesignForPreview.fabricColorName}
                      requestedMeters={Number(pantsMeters) || 0}
                      onSelectColor={handleSelectPantsInvColor}
                      title={`ألوان قماش البنطال (${selectedPantsFabric.name})`}
                      compact
                    />
                  ) : undefined
                }
              />

              {/* Pants 6 Measurements */}
              <div className="pt-2 border-t border-stone-100 dark:border-[#334448] space-y-2.5">
                <span className="text-xs font-black text-stone-900 dark:text-white flex items-center gap-1.5">
                  <Ruler className="w-3.5 h-3.5 text-[#E08A3C] dark:text-[#E08A3C]" />
                  <span>مقاسات البنطال ({pantsMeasurements.unit === 'cm' ? 'سم' : 'إنش'})</span>
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {PANTS_MEASUREMENT_FIELDS.map((field) => (
                    <div
                      key={field.key}
                      className={`p-2.5 ${ORDER_MODAL_INSET_CLASS}`}
                    >
                      <label className="block text-[10px] font-bold text-stone-500 dark:text-[#A9B7C0] mb-1">
                        {field.label}
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={pantsMeasurements[field.key] ?? ''}
                        onChange={(e) => {
                          const val = e.target.value === '' ? undefined : parseFloat(e.target.value);
                          setPantsMeasurements((prev) => ({ ...prev, [field.key]: val }));
                        }}
                        placeholder={
                          pantsMeasurements.unit === 'cm' ? field.placeholderCm : field.placeholderInch
                        }
                        className="kh-input !min-h-[38px] !py-1.5 text-sm font-black text-center tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Pants Fabric + Pricing */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-stone-100 dark:border-[#334448]">
                <div>
                  <label className="block text-[11px] font-bold text-stone-600 dark:text-[#A9B7C0] mb-1">
                    مصدر قماش البنطال
                  </label>
                  <Select
                    value={pantsFabricSource}
                    onChange={(e) => setPantsFabricSource(e.target.value as 'inventory' | 'client_provided')}
                    className="kh-input text-xs font-bold"
                  >
                    <option value="inventory">من المخزون</option>
                    <option value="client_provided">قماش العميل</option>
                  </Select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-stone-600 dark:text-[#A9B7C0] mb-1">
                    {pantsFabricSource === 'inventory' ? 'قماش البنطال من المخزون' : 'وصف قماش البنطال'}
                  </label>
                  {pantsFabricSource === 'inventory' ? (
                    <Select
                      value={pantsFabricId}
                      onChange={(e) => setPantsFabricId(e.target.value)}
                      className="kh-input text-xs font-bold"
                    >
                      {inventoryFabrics.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name} (متاح: {f.quantity} م)
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <input
                      type="text"
                      value={pantsFabricDetails}
                      onChange={(e) => setPantsFabricDetails(e.target.value)}
                      placeholder="مثال: صوف رسمي فاخر للبناطيل"
                      className="kh-input text-xs"
                    />
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <label className="block text-[11px] font-bold text-stone-600 dark:text-[#A9B7C0]">
                      الأمتار للبنطال
                    </label>
                    {!isPantsMetersManual ? (
                      <span className="text-[10px] font-bold text-[#1B5363] dark:text-[#9AC9D6] tabular-nums">
                        تلقائي
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setIsPantsMetersManual(false);
                          setPantsMeters(autoPantsMeters);
                        }}
                        className="text-[10px] font-black text-[#E08A3C] hover:underline cursor-pointer tabular-nums"
                      >
                        تلقائي ({autoPantsMeters} م)
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    step="0.25"
                    min="0.25"
                    value={pantsMeters}
                    onChange={(e) => {
                      setIsPantsMetersManual(true);
                      const raw = e.target.value;
                      if (raw === '') setPantsMeters('');
                      else {
                        const parsed = parseFloat(raw);
                        if (!Number.isNaN(parsed)) setPantsMeters(Math.max(0, parsed));
                      }
                    }}
                    className="kh-input text-sm font-black text-center tabular-nums"
                  />
                  {pantsFabricSource === 'inventory' && selectedPantsFabric && (() => {
                    const proj = getProjectedInventoryBalance({
                      fabric: selectedPantsFabric,
                      colorId: pantsColorId,
                      colorName: livePantsDesignForPreview.fabricColorName,
                      requestedMeters: Number(pantsMeters) || 0,
                    });
                    if (!proj) return null;
                    return (
                      <p className={`text-[11px] font-bold tabular-nums ${proj.isShortage ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                        {proj.isShortage ? `عجز (${proj.effectiveAvailable} ${proj.unit})` : `المتبقي: ${proj.remainingAfterSave} ${proj.unit}`}
                      </p>
                    );
                  })()}
                </div>
              </div>

              {pantsFabricSource === 'inventory' && selectedPantsFabric && (
                <InventoryFabricColorPicker
                  fabric={selectedPantsFabric}
                  selectedColorId={pantsColorId}
                  selectedColorName={livePantsDesignForPreview.fabricColorName}
                  requestedMeters={Number(pantsMeters) || 0}
                  onSelectColor={handleSelectPantsInvColor}
                  title="الألوان المسجلة لقماش البنطال"
                  compact
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    سعر البنطال ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={pantsTotalPrice}
                    onChange={(e) =>
                      setPantsTotalPrice(e.target.value === '' ? '' : parseFloat(e.target.value))
                    }
                    className="kh-input text-sm font-black text-center tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    عربون البنطال ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={pantsDeposit}
                    onChange={(e) =>
                      setPantsDeposit(e.target.value === '' ? '' : parseFloat(e.target.value))
                    }
                    className="kh-input text-sm font-black text-center !text-emerald-700 dark:!text-emerald-400 tabular-nums"
                  />
                  {numPantsTotal > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-1.5">
                      <button
                        type="button"
                        onClick={() => setPantsDeposit(0)}
                        className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-[#EDF2F6] dark:bg-[#141E26] hover:bg-[#DCE5EC] text-[11px] font-bold text-[#7A6B50] dark:text-[#A6B6C0] cursor-pointer"
                      >
                        بدون (0)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPantsDeposit(parseFloat((numPantsTotal * 0.5).toFixed(2)))}
                        className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-[#EDF2F6] dark:bg-[#141E26] hover:bg-[#DCE5EC] text-[11px] font-bold text-[#1B5363] dark:text-[#9AC9D6] cursor-pointer"
                      >
                        نصف (50%)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPantsDeposit(numPantsTotal)}
                        className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                      >
                        كامل المبلغ
                      </button>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    حالة تنفيذ البنطال
                  </label>
                  <Select
                    value={pantsStatus}
                    onChange={(e) => setPantsStatus(e.target.value as OrderStatus)}
                    className="kh-input text-xs font-bold"
                  >
                    {PIECE_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    ملاحظات البنطال
                  </label>
                  <input
                    type="text"
                    value={pantsNotes}
                    onChange={(e) => setPantsNotes(e.target.value)}
                    placeholder="ملاحظات خاصة بالبنطال"
                    className="kh-input text-xs"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: Side-by-Side Review */}
        {step === 4 && (
          <div className="space-y-4">
            <div className={`${ORDER_MODAL_CARD_CLASS} !p-4 flex flex-wrap items-center justify-between gap-3`}>
              <div>
                <span className="text-[11px] font-bold text-stone-500 dark:text-[#A9B7C0] block">
                  ملخص الطلب المشترك ({activeModeMeta.label}) للعميل
                </span>
                <strong className="text-base font-black text-stone-950 dark:text-white">
                  {clientName} ({clientPhone})
                </strong>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600 dark:text-stone-300 tabular-nums">
                <span>
                  تاريخ الاستلام: <strong className="text-stone-900 dark:text-white">{receivedDate}</strong>
                </span>
                <span className="text-stone-300 dark:text-[#3E5358]" aria-hidden="true">·</span>
                <span>
                  تاريخ التسليم: <strong className="text-amber-700 dark:text-amber-400">{deliveryDate}</strong>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Thobe Summary Card */}
              {usesThobe && (
                <div className={`${ORDER_MODAL_CARD_CLASS} !p-4 !border-amber-200 dark:!border-amber-500/30 space-y-2.5 text-xs`}>
                  <div className="flex items-center justify-between border-b border-[#E6EDF2] dark:border-[#345E67] pb-2">
                    <span className="font-black text-sm text-stone-950 dark:text-white flex items-center gap-1.5">
                      <Scissors className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      <span>قطعة الثوب المستقلة</span>
                    </span>
                    <span className="font-black text-amber-800 dark:text-amber-300 tabular-nums">
                      {numThobeTotal.toLocaleString()} {currencySymbol}
                    </span>
                  </div>
                  <div className="space-y-1 text-stone-600 dark:text-stone-300">
                    <div>
                      الحالة: <strong>{ORDER_STATUS_CONFIG[thobeStatus]?.label}</strong>
                    </div>
                    <div>
                      الياقة والكبك: {COLLAR_STYLES.find((c) => c.id === collarId)?.name} · {CUFF_STYLES.find((c) => c.id === cuffId)?.name}
                    </div>
                    <div className="tabular-nums">
                      الطول: {thobeLength || '—'} · الكتف: {thobeShoulder || '—'} · الصدر: {thobeChest || '—'} ({thobeUnit === 'cm' ? 'سم' : 'إنش'})
                    </div>
                    <div className="pt-1 font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      العربون: {numThobeDep} {currencySymbol} · المتبقي: {Math.max(0, numThobeTotal - numThobeDep)} {currencySymbol}
                    </div>
                  </div>
                </div>
              )}

              {/* Yalak Summary Card */}
              {usesYalak && (
                <div className={`${ORDER_MODAL_CARD_CLASS} !p-4 !border-[#1B5363]/25 dark:!border-[#9AC9D6]/30 space-y-2.5 text-xs`}>
                  <div className="flex items-center justify-between border-b border-[#DACDB5] dark:border-[#345E67] pb-2">
                    <span className="font-black text-sm text-stone-950 dark:text-white flex items-center gap-1.5">
                      <Shirt className="w-4 h-4 text-[#1B5363] dark:text-[#9AC9D6]" />
                      <span>قطعة اليلق (السديري) المستقلة</span>
                    </span>
                    <span className="font-black text-[#1B5363] dark:text-[#9AC9D6] tabular-nums">
                      {numYalakTotal.toLocaleString()} {currencySymbol}
                    </span>
                  </div>
                  <div className="flex flex-col xs:flex-row items-center xs:items-start gap-3">
                    <div className="w-24 shrink-0">
                      <YalakPreviewStudio
                        compact
                        showControls={false}
                        showSummary={false}
                        yalakDesign={liveYalakDesignForPreview}
                        measurements={yalakMeasurements}
                        underThobeOptions={usesThobe ? liveThobeDesignForPreview : undefined}
                      />
                    </div>
                    <div className="space-y-1 text-stone-600 dark:text-stone-300 flex-1 min-w-0">
                      <div>
                        الموديل: <strong className="text-stone-900 dark:text-white">{selectedYalakModel?.name}</strong> · الحالة: <strong>{ORDER_STATUS_CONFIG[yalakStatus]?.label}</strong>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span>الوجه 1: <strong>{faceOneColorName}</strong></span>
                        {selectedYalakModel?.isReversible && (
                          <span>· الوجه 2: <strong>{faceTwoColorName}</strong></span>
                        )}
                      </div>
                      <div>
                        {liveYalakDesignForPreview.fabricTypeName} · {liveYalakDesignForPreview.collarName} · {liveYalakDesignForPreview.frontOpeningName}
                      </div>
                      <div className="tabular-nums">
                        طول اليلق: {yalakMeasurements.length || '—'} · الصدر: {yalakMeasurements.chest || '—'} · الكتف: {yalakMeasurements.shoulder || '—'} ({yalakMeasurements.unit === 'cm' ? 'سم' : 'إنش'})
                      </div>
                      <div className="pt-1 font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        العربون: {numYalakDep} {currencySymbol} · المتبقي: {Math.max(0, numYalakTotal - numYalakDep)} {currencySymbol}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Shirt Summary Card */}
              {usesShirt && (
                <div className={`${ORDER_MODAL_CARD_CLASS} !p-4 !border-emerald-200 dark:!border-emerald-500/30 space-y-2.5 text-xs`}>
                  <div className="flex items-center justify-between border-b border-[#E6EDF2] dark:border-[#345E67] pb-2">
                    <span className="font-black text-sm text-stone-950 dark:text-white flex items-center gap-1.5">
                      <Shirt className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>قطعة القميص المستقلة</span>
                    </span>
                    <span className="font-black text-emerald-800 dark:text-emerald-300 tabular-nums">
                      {numShirtTotal.toLocaleString()} {currencySymbol}
                    </span>
                  </div>
                  <div className="flex flex-col xs:flex-row items-center xs:items-start gap-3">
                    <div className="w-24 h-28 shrink-0 rounded-xl bg-[#EDF2F6] dark:bg-[#141E26] p-1.5 flex items-center justify-center">
                      <ShirtPreviewSVG design={liveShirtDesignForPreview} compact />
                    </div>
                    <div className="space-y-1 text-stone-600 dark:text-stone-300 flex-1 min-w-0">
                      <div>
                        الياقة: <strong className="text-stone-900 dark:text-white">{liveShirtDesignForPreview.collarName}</strong> · الردة: <strong>{liveShirtDesignForPreview.placketName}</strong> · الحالة: <strong>{ORDER_STATUS_CONFIG[shirtStatus]?.label}</strong>
                      </div>
                      <div>
                        الأساور: {liveShirtDesignForPreview.cuffName} ({liveShirtDesignForPreview.cuffClosureName})
                        {liveShirtDesignForPreview.cuffClosure === 'cufflink'
                          ? ` · ${liveShirtDesignForPreview.cufflinkName}${liveShirtDesignForPreview.cufflinkNote ? ` (${liveShirtDesignForPreview.cufflinkNote})` : ''}`
                          : ''} · الجيب: {liveShirtDesignForPreview.pocketName}
                      </div>
                      <div>
                        القماش واللون: {liveShirtDesignForPreview.fabricTypeName} ({liveShirtDesignForPreview.fabricColorName})
                      </div>
                      <div className="tabular-nums">
                        الرقبة: {shirtMeasurements.neck || '—'} · الصدر: {shirtMeasurements.chest || '—'} · الكم: {shirtMeasurements.sleeveLength || '—'} · الطول: {shirtMeasurements.length || '—'} ({shirtMeasurements.unit === 'cm' ? 'سم' : 'إنش'})
                      </div>
                      <div className="pt-1 font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        العربون: {numShirtDep} {currencySymbol} · المتبقي: {Math.max(0, numShirtTotal - numShirtDep)} {currencySymbol}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Pants Summary Card */}
              {usesPants && (
                <div className={`${ORDER_MODAL_CARD_CLASS} !p-4 !border-amber-300/80 dark:!border-amber-500/35 space-y-2.5 text-xs`}>
                  <div className="flex items-center justify-between border-b border-[#E6EDF2] dark:border-[#345E67] pb-2">
                    <span className="font-black text-sm text-stone-950 dark:text-white flex items-center gap-1.5">
                      <Scissors className="w-4 h-4 text-[#E08A3C] dark:text-[#E08A3C]" />
                      <span>قطعة البنطال المستقلة</span>
                    </span>
                    <span className="font-black text-amber-800 dark:text-amber-300 tabular-nums">
                      {numPantsTotal.toLocaleString()} {currencySymbol}
                    </span>
                  </div>
                  <div className="flex flex-col xs:flex-row items-center xs:items-start gap-3">
                    <div className="w-24 h-28 shrink-0 rounded-xl bg-[#EDF2F6] dark:bg-[#141E26] p-1.5 flex items-center justify-center">
                      <PantsPreviewSVG design={livePantsDesignForPreview} compact />
                    </div>
                    <div className="space-y-1 text-stone-600 dark:text-stone-300 flex-1 min-w-0">
                      <div>
                        القَصّة: <strong className="text-stone-900 dark:text-white">{livePantsDesignForPreview.cutName}</strong> · فتحة الرجل: <strong>{livePantsDesignForPreview.hemName}</strong> · الحالة: <strong>{ORDER_STATUS_CONFIG[pantsStatus]?.label}</strong>
                      </div>
                      <div>
                        الخصر: {livePantsDesignForPreview.waistName} · الإغلاق: {livePantsDesignForPreview.closureName} · الجيوب: {livePantsDesignForPreview.pocketName}
                      </div>
                      <div>
                        القماش واللون: {livePantsDesignForPreview.fabricTypeName} ({livePantsDesignForPreview.fabricColorName})
                      </div>
                      <div className="tabular-nums">
                        الخصر: {pantsMeasurements.waist || '—'} · الأرداف: {pantsMeasurements.hips || '—'} · الفخذ: {pantsMeasurements.thigh || '—'} · الطول: {pantsMeasurements.length || '—'} ({pantsMeasurements.unit === 'cm' ? 'سم' : 'إنش'})
                      </div>
                      <div className="pt-1 font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        العربون: {numPantsDep} {currencySymbol} · المتبقي: {Math.max(0, numPantsTotal - numPantsDep)} {currencySymbol}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Combined Total Footer Box */}
            <StatStrip
              columnsClassName="grid-cols-1 xs:grid-cols-3"
              items={[
                {
                  label: 'إجمالي الطلبين',
                  value: `${combinedTotal.toLocaleString()} ${currencySymbol}`,
                  tone: 'default',
                },
                {
                  label: 'إجمالي العربون',
                  value: `${combinedDeposit.toLocaleString()} ${currencySymbol}`,
                  tone: 'emerald',
                },
                {
                  label: 'إجمالي المتبقي',
                  value: `${combinedRemaining.toLocaleString()} ${currencySymbol}`,
                  tone: combinedRemaining > 0 ? 'amber' : 'emerald',
                },
              ]}
            />
          </div>
        )}
      </div>
    </ModalShell>
  );
};
