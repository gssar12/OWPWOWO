import React, { useState, useEffect, useMemo, useRef, useDeferredValue } from 'react';
import {
  X,
  ChevronRight,
  ChevronLeft,
  Check,
  User,
  Ruler,
  Layers,
  Scissors,
  ClipboardCheck,
  AlertCircle,
  Plus,
  Trash2,
  Tag,
  Clock,
  Phone,
  MapPin,
  RotateCcw,
  Search,
  Copy,
  Printer,
  Zap,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Banknote,
  CreditCard,
  Edit3,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Order,
  Client,
  TailorShop,
  InventoryFabric,
  ThobeDesignOptions,
  ClientMeasurements,
  CustomMeasurementField,
  OrderStatus,
  OrderPaymentRecord,
  ThobeLightingMode,
  OrderAccessoryItem,
} from '../types';
import {
  COLLAR_STYLES,
  THOBE_SLEEVE_STYLES,
  CUFF_STYLES,
  POCKET_STYLES,
  PLACKET_STYLES,
  FABRIC_TEXTURES,
  THOBE_COLORS,
  THOBE_POPULAR_COLORS,
  THOBE_COLOR_CATEGORIES,
  THOBE_LIGHTING_MODES,
  ThobeColorCategoryGroup,
  filterThobeOptions,
} from '../data/thobeDesignOptions';
import { DesignOptionCard } from './design-options/DesignOptionCard';
import {
  ColorSwatchGrid,
  CustomizationSection,
  CustomizerCategoryBar,
} from './design-options/CustomizationStudioShell';
import { getCurrencySymbol } from '../utils/currency';
import { cmToInch, inchToCm } from '../utils/unitConverter';
import { normalizePhoneDigits } from '../utils/phoneUtils';
import { normalizeThobeDesign, applyThobeOptionChange } from '../utils/thobeGeometry';
import {
  findFabricColorMatch,
  getSelectableFabricColors,
  resolveFabricColorTrackingMode,
  validateBatchFabricAndColorStock,
} from '../utils/fabricColors';
import { InventoryFabricColorPicker } from './InventoryFabricColorPicker';
import { ConfirmDialogModal } from './ui/ConfirmDialogModal';
import { AtelierColorPicker } from './ui/AtelierColorPicker';
import { ThobeMeasurementGuideSVG } from './ui/GhurzahAestheticArt';
import { FabricWeaveTextureOverlay, resolveFabricWeaveKind } from '../utils/fabricTextureAssets';
import {
  OptionalAccessorySection,
  normalizeOrderAccessory,
} from './ui/OptionalAccessorySection';
import {
  FAMILY_GROUPS_CHANGE_EVENT,
  FamilyOrderGroup,
  getFamilyGroups,
} from '../utils/familyGroupStorage';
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
import { lazyWithRetry } from '../utils/lazyWithRetry';
import {
  reportSmartUiError,
  clearSmartUiError,
  reportSmartUiScreen,
} from '../utils/smartUiContext';
import {
  calculateThobeFabricMeters,
  getProjectedInventoryBalance,
} from '../utils/fabricConsumptionCalculator';
import {
  OrderDatesFieldGroup,
  validateOrderDates,
} from './ui/OrderDatesFieldGroup';

const formatFabricUnitAr = (unit?: string): string => {
  if (!unit) return 'متر';
  if (unit === 'meter') return 'متر';
  if (unit === 'yard') return 'ياردة';
  if (unit === 'roll') return 'لفة';
  if (unit === 'piece') return 'قطعة';
  return unit;
};

export interface ThobeAssistantPrefill {
  clientId?: string;
  clientName?: string;
  clientPhone?: string;
  fabricId?: string;
  fabricName?: string;
  thobeColor?: string;
  thobeColorName?: string;
  collarStyle?: string;
  cuffStyle?: string;
  pocketStyle?: string;
  placketStyle?: string;
  fabricMeters?: number;
  price?: number;
  deposit?: number;
  deliveryDate?: string;
  isUrgent?: boolean;
  notes?: string;
}

const LazySimple2DPreview = lazyWithRetry(() =>
  import('./Simple2DPreview').then((m) => ({ default: m.Simple2DPreview }))
);

type ThobeEntryMode = 'express' | 'wizard';

const MODE_STORAGE_KEY = 'ghorzah_thobe_order_mode_v2';
const DRAFT_STORAGE_PREFIX = 'ghorzah_thobe_draft_v1_';

interface ThobePieceDraft {
  uid: string;
  draftOrderId?: string;
  cutStyle: string;
  garmentType: string;
  thobeDesign: ThobeDesignOptions;
  fabricSource: 'inventory' | 'client_provided';
  selectedFabricId: string;
  selectedColorId?: string;
  selectedColorName?: string;
  selectedColorHex?: string;
  fabricMeters: number | '';
  isMetersManual?: boolean;
  fabricDetails: string;
  fabricLocation: string;
  price: number | '';
  notes: string;
}

interface ThobeOrderDraftSnapshot {
  savedAt: number;
  entryMode: ThobeEntryMode;
  isNewClient: boolean;
  selectedClientId: string;
  newClientName: string;
  newClientPhone: string;
  newClientCity: string;
  newClientNotes: string;
  isUrgent: boolean;
  unit: 'cm' | 'inch';
  thobeFrontLength: number | '';
  thobeBackLength: number | '';
  shoulder: number | '';
  sleeveLength: number | '';
  chest: number | '';
  waist: number | '';
  neck: number | '';
  wrist: number | '';
  thobeBottomWidth: number | '';
  specialMeasurementNotes: string;
  customFields: CustomMeasurementField[];
  pieces: ThobePieceDraft[];
  deposit: number | '';
  paymentMethod: 'card' | 'cash' | 'transfer';
  receivedDate: string;
  fittingDate: string;
  deliveryDate: string;
}

function pickDefaultFabricColorForOrder(
  fabric?: InventoryFabric | null,
  preferredId?: string,
  preferredName?: string
) {
  if (!fabric) return undefined;
  const { mode, colors, hasAnyRegisteredColors } = getSelectableFabricColors(
    fabric,
    preferredId,
    preferredName
  );
  if (!hasAnyRegisteredColors || mode === 'none') return undefined;
  const matched = findFabricColorMatch(fabric, preferredId, preferredName);
  if (matched && (!matched.isHidden || matched.id === preferredId)) return matched;
  if (mode === 'per_color') {
    return colors.find((c) => (c.quantity ?? 0) > 0) || colors[0];
  }
  return colors[0];
}

interface ThobeOrderWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveOrder: (orderData: Partial<Order>) => void;
  onSaveOrderBatch?: (
    orderBatch: Partial<Order>[],
    clientHint?: { existingClientId?: string; name: string; phone: string },
    options?: { printAfterSave?: boolean }
  ) => void;
  clients: Client[];
  orders?: Order[];
  orderToEdit?: Order | null;
  templateOrder?: Order | null;
  preselectedClient?: Client | null;
  initialDesign?: Partial<ThobeDesignOptions> | null;
  assistantPrefill?: ThobeAssistantPrefill | null;
  shop: TailorShop;
  fabrics: InventoryFabric[];
}

const WIZARD_STEPS = [
  { step: 1, label: 'العميل والمقاسات', shortDesc: 'بيانات العميل ومقاسات الثوب' },
  { step: 2, label: 'الموديل والتصميم', shortDesc: 'الياقة والكبك والتطريز والمعاينة' },
  { step: 3, label: 'القماش', shortDesc: 'المصدر والأمتار والمخزون' },
  { step: 4, label: 'السعر والمواعيد', shortDesc: 'الحسابات والتسليم والملاحظات' },
  { step: 5, label: 'المراجعة', shortDesc: 'تأكيد وحفظ الطلب' },
];

function normalizeSearchDigits(value: string): string {
  return String(value || '')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\s\-()+]/g, '')
    .toLowerCase();
}

function allocateDepositAcrossPieces(pieceTotals: number[], totalDeposit: number): number[] {
  const cleanTotals = pieceTotals.map((t) => Math.max(0, parseFloat((Number(t) || 0).toFixed(2))));
  const sumTotals = parseFloat(cleanTotals.reduce((a, b) => a + b, 0).toFixed(2));
  const clampedDeposit = Math.min(sumTotals, Math.max(0, parseFloat((Number(totalDeposit) || 0).toFixed(2))));

  if (cleanTotals.length === 0) return [];
  if (clampedDeposit <= 0 || sumTotals <= 0) return cleanTotals.map(() => 0);
  if (clampedDeposit >= sumTotals) return [...cleanTotals];

  const allocated = cleanTotals.map((t) => parseFloat(((t / sumTotals) * clampedDeposit).toFixed(2)));
  let allocatedSum = parseFloat(allocated.reduce((a, b) => a + b, 0).toFixed(2));
  let diff = parseFloat((clampedDeposit - allocatedSum).toFixed(2));

  if (diff !== 0) {
    for (let i = 0; i < allocated.length && Math.abs(diff) > 0.001; i++) {
      const room = diff > 0 ? parseFloat((cleanTotals[i] - allocated[i]).toFixed(2)) : allocated[i];
      if (room <= 0) continue;
      const step = diff > 0 ? Math.min(diff, room) : -Math.min(Math.abs(diff), room);
      allocated[i] = parseFloat((allocated[i] + step).toFixed(2));
      diff = parseFloat((diff - step).toFixed(2));
    }
  }

  return allocated;
}

function readPreferredEntryMode(): ThobeEntryMode {
  try {
    const saved = localStorage.getItem(MODE_STORAGE_KEY);
    return saved === 'express' ? 'express' : 'wizard';
  } catch {
    return 'wizard';
  }
}

export const ThobeOrderWizardModal: React.FC<ThobeOrderWizardModalProps> = ({
  isOpen,
  onClose,
  onSaveOrder,
  onSaveOrderBatch,
  clients,
  orders = [],
  orderToEdit,
  templateOrder,
  preselectedClient,
  initialDesign,
  assistantPrefill,
  shop,
  fabrics,
}) => {
  const sourceOrder = orderToEdit || templateOrder || null;
  const isRepeatMode = Boolean(templateOrder && !orderToEdit);
  const isEditingExisting = Boolean(orderToEdit);
  const matchedClient = sourceOrder
    ? clients.find((c) => c.id === (sourceOrder.clientId || sourceOrder.customerId)) || null
    : preselectedClient || null;

  const [entryMode, setEntryMode] = useState<ThobeEntryMode>(() =>
    orderToEdit ? 'express' : readPreferredEntryMode()
  );
  const [currentStep, setCurrentStep] = useState(1);
  const [currencySymbol, setCurrencySymbol] = useState(getCurrencySymbol());
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showExtraMeasurements, setShowExtraMeasurements] = useState(false);
  const [showSecondaryMeasurements, setShowSecondaryMeasurements] = useState(false);
  const [showExpressClientEdit, setShowExpressClientEdit] = useState(false);
  const [showExpressCityInput, setShowExpressCityInput] = useState(false);
  const [showExtraDates, setShowExtraDates] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<ThobeOrderDraftSnapshot | null>(null);

  const stepperScrollRef = useRef<HTMLDivElement>(null);
  const activeStepBtnRef = useRef<HTMLButtonElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  const canUseDraft = !orderToEdit && !templateOrder && !preselectedClient && !assistantPrefill;
  const draftStorageKey = `${DRAFT_STORAGE_PREFIX}${shop.id}`;

  useEffect(() => {
    const handleCurr = () => setCurrencySymbol(getCurrencySymbol());
    window.addEventListener('currencyChange', handleCurr);
    return () => window.removeEventListener('currencyChange', handleCurr);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setIsSaving(false);
      setValidationError(null);
      setShowExpressClientEdit(false);
      setShowExpressCityInput(false);
      clearSmartUiError('thobe_order_wizard');
      if (canUseDraft) {
        try {
          const raw = localStorage.getItem(draftStorageKey);
          if (raw) {
            const parsed = JSON.parse(raw) as ThobeOrderDraftSnapshot;
            const isRecent = parsed && typeof parsed.savedAt === 'number' && Date.now() - parsed.savedAt < 86400000;
            const hasContent = Boolean(
              parsed?.newClientName?.trim() ||
              parsed?.newClientPhone?.trim() ||
              parsed?.pieces?.some((p) => p.price !== '' && Number(p.price) > 0)
            );
            if (isRecent && hasContent) {
              setPendingDraft(parsed);
            } else {
              localStorage.removeItem(draftStorageKey);
              setPendingDraft(null);
            }
          } else {
            setPendingDraft(null);
          }
        } catch {
          setPendingDraft(null);
        }
      } else {
        setPendingDraft(null);
      }
    }
  }, [isOpen, canUseDraft, draftStorageKey]);

  const handleChangeEntryMode = (nextMode: ThobeEntryMode) => {
    setEntryMode(nextMode);
    setValidationError(null);
    try {
      localStorage.setItem(MODE_STORAGE_KEY, nextMode);
    } catch {
      // Ignore storage error
    }
  };

  // Customer State + Searchable Combobox
  const [isNewClient, setIsNewClient] = useState(!preselectedClient && !sourceOrder ? false : !matchedClient);
  const [selectedClientId, setSelectedClientId] = useState(
    matchedClient?.id || sourceOrder?.clientId || preselectedClient?.id || ''
  );
  const [clientQuery, setClientQuery] = useState('');
  const [isClientDropdownOpen, setIsClientDropdownOpen] = useState(false);
  const clientSearchRef = useRef<HTMLDivElement>(null);

  const [newClientName, setNewClientName] = useState(sourceOrder?.clientName || preselectedClient?.name || '');
  const [newClientPhone, setNewClientPhone] = useState(sourceOrder?.clientPhone || preselectedClient?.phone || '');
  const [newClientCity, setNewClientCity] = useState(matchedClient?.city || preselectedClient?.city || '');
  const [newClientNotes, setNewClientNotes] = useState(matchedClient?.notes || preselectedClient?.notes || '');

  const [isUrgent, setIsUrgent] = useState(orderToEdit ? Boolean(orderToEdit.isUrgent) : false);
  const [familyGroups, setFamilyGroups] = useState<FamilyOrderGroup[]>(() =>
    getFamilyGroups(shop.id)
  );
  const [selectedFamilyGroupId, setSelectedFamilyGroupId] = useState<string>(() => {
    if (orderToEdit?.familyGroupId) return orderToEdit.familyGroupId;
    if (orderToEdit?.id) {
      const found = getFamilyGroups(shop.id).find((g) => g.orderIds.includes(orderToEdit.id));
      if (found) return found.id;
    }
    return '';
  });

  useEffect(() => {
    const syncGroups = () => setFamilyGroups(getFamilyGroups(shop.id));
    syncGroups();
    window.addEventListener(FAMILY_GROUPS_CHANGE_EVENT, syncGroups);
    return () => window.removeEventListener(FAMILY_GROUPS_CHANGE_EVENT, syncGroups);
  }, [shop.id]);

  // Measurements State (shared for all thobe pieces in the order)
  const initialM = sourceOrder?.measurements || preselectedClient?.measurements;
  const hasInitialMeasurements = Boolean(
    initialM &&
      (typeof initialM.thobeFrontLength === 'number' ||
        typeof initialM.totalLength === 'number' ||
        typeof initialM.thobeBackLength === 'number' ||
        typeof initialM.shoulder === 'number' ||
        typeof initialM.sleeveLength === 'number' ||
        typeof initialM.chest === 'number' ||
        typeof initialM.waist === 'number' ||
        typeof initialM.neck === 'number' ||
        typeof initialM.wrist === 'number' ||
        typeof initialM.thobeBottomWidth === 'number' ||
        typeof initialM.flareWidth === 'number')
  );
  const [measurementSource, setMeasurementSource] = useState<'client' | 'order' | 'default' | 'cleared'>(() =>
    sourceOrder?.measurements ? 'order' : hasInitialMeasurements ? 'client' : 'cleared'
  );
  const [unit, setUnit] = useState<'cm' | 'inch'>(initialM?.unit || 'inch');
  const [thobeFrontLength, setThobeFrontLength] = useState<number | ''>(
    initialM?.thobeFrontLength ?? initialM?.totalLength ?? ''
  );
  const [thobeBackLength, setThobeBackLength] = useState<number | ''>(initialM?.thobeBackLength ?? '');
  const [shoulder, setShoulder] = useState<number | ''>(initialM?.shoulder ?? '');
  const [sleeveLength, setSleeveLength] = useState<number | ''>(initialM?.sleeveLength ?? '');
  const [chest, setChest] = useState<number | ''>(initialM?.chest ?? '');
  const [waist, setWaist] = useState<number | ''>(initialM?.waist ?? '');
  const [neck, setNeck] = useState<number | ''>(initialM?.neck ?? '');
  const [wrist, setWrist] = useState<number | ''>(initialM?.wrist ?? '');
  const [thobeBottomWidth, setThobeBottomWidth] = useState<number | ''>(
    initialM?.thobeBottomWidth ?? initialM?.flareWidth ?? ''
  );
  const [specialMeasurementNotes, setSpecialMeasurementNotes] = useState(initialM?.specialNotes || '');
  const [customFields, setCustomFields] = useState<CustomMeasurementField[]>(initialM?.customFields || []);

  const handleUnitToggle = (nextUnit: 'cm' | 'inch') => {
    if (nextUnit === unit) return;
    const conv = nextUnit === 'cm' ? inchToCm : cmToInch;
    const convVal = (val: number | ''): number | '' =>
      typeof val === 'number' && !Number.isNaN(val) ? conv(val) : '';
    setThobeFrontLength((prev) => convVal(prev));
    setThobeBackLength((prev) => convVal(prev));
    setShoulder((prev) => convVal(prev));
    setSleeveLength((prev) => convVal(prev));
    setChest((prev) => convVal(prev));
    setWaist((prev) => convVal(prev));
    setNeck((prev) => convVal(prev));
    setWrist((prev) => convVal(prev));
    setThobeBottomWidth((prev) => convVal(prev));
    setCustomFields((prev) =>
      prev.map((f) => ({
        ...f,
        unit: nextUnit,
        value: typeof f.value === 'number' && !Number.isNaN(f.value) ? conv(f.value) : f.value,
      }))
    );
    setUnit(nextUnit);
  };

  const handleClearMeasurements = () => {
    setThobeFrontLength('');
    setThobeBackLength('');
    setShoulder('');
    setSleeveLength('');
    setChest('');
    setWaist('');
    setNeck('');
    setWrist('');
    setThobeBottomWidth('');
    setMeasurementSource('cleared');
  };

  const handleRestoreDefaultMeasurements = () => {
    const conv = unit === 'cm' ? inchToCm : (v: number) => v;
    setThobeFrontLength(conv(58));
    setThobeBackLength(conv(58.5));
    setShoulder(conv(18));
    setSleeveLength(conv(24.5));
    setChest(conv(23));
    setWaist(conv(21.5));
    setNeck(conv(16));
    setWrist(conv(9));
    setThobeBottomWidth(conv(31));
    setMeasurementSource('default');
  };

  // Multi-piece Thobe Drafts (Piece 0 is synced seamlessly with the 8-step Wizard!)
  const resolvedSeedDesign = sourceOrder?.thobeDesign || initialDesign || undefined;
  const hasTemplateFabricInStock = Boolean(
    sourceOrder?.fabricSource === 'inventory' &&
      sourceOrder?.inventoryFabricId &&
      fabrics.some((f) => f.id === sourceOrder.inventoryFabricId)
  );

  const [pieces, setPieces] = useState<ThobePieceDraft[]>(() => {
    const initialCutStyle = resolvedSeedDesign?.cutStyle || 'saudi_classic';
    const initialGarmentType = sourceOrder?.garmentType || 'ثوب رجالي';
    const initialFabricId =
      sourceOrder?.inventoryFabricId && fabrics.some((f) => f.id === sourceOrder.inventoryFabricId)
        ? sourceOrder.inventoryFabricId
        : fabrics[0]?.id || '';
    const initialSource: 'inventory' | 'client_provided' =
      sourceOrder?.fabricSource || (fabrics.length > 0 ? 'inventory' : 'client_provided');

    const initialFabObj = initialSource === 'inventory'
      ? fabrics.find((f) => f.id === initialFabricId)
      : undefined;
    const defaultCol = pickDefaultFabricColorForOrder(
      initialFabObj,
      sourceOrder?.inventoryFabricColorId,
      sourceOrder?.inventoryFabricColorName ||
        sourceOrder?.fabricColor ||
        resolvedSeedDesign?.thobeColorName
    );

    const baseDesign = normalizeThobeDesign(
      resolvedSeedDesign,
      initialGarmentType,
      sourceOrder?.measurements
    );
    const syncedDesign =
      defaultCol && initialSource === 'inventory'
        ? applyThobeOptionChange(baseDesign, {
            thobeColor: defaultCol.colorHex || baseDesign.thobeColor,
            thobeColorName: defaultCol.name,
          })
        : baseDesign;

    const initialAutoMeters = calculateThobeFabricMeters({
      thobeFrontLength: initialM?.thobeFrontLength ?? initialM?.totalLength ?? '',
      chest: initialM?.chest ?? '',
      sleeveLength: initialM?.sleeveLength ?? '',
      thobeBottomWidth: initialM?.thobeBottomWidth ?? initialM?.flareWidth ?? '',
      unit: initialM?.unit || 'inch',
      ageCategory: baseDesign.ageCategory === 'kids' || initialCutStyle.startsWith('kids') ? 'kids' : 'adult',
      cutStyle: initialCutStyle,
      fabricWidthCm: initialFabObj?.fabricWidthCm,
    });
    const hasManualSeedMeters = Boolean(
      orderToEdit || templateOrder || (typeof assistantPrefill?.fabricMeters === 'number' && assistantPrefill.fabricMeters > 0)
    );

    return [
      {
        uid: 'piece-0',
        draftOrderId: orderToEdit?.id || `ord-th-${Date.now()}-0`,
        cutStyle: initialCutStyle,
        garmentType: initialGarmentType,
        thobeDesign: syncedDesign,
        fabricSource: initialSource,
        selectedFabricId: initialFabricId,
        selectedColorId: defaultCol?.id,
        selectedColorName: defaultCol?.name,
        selectedColorHex: defaultCol?.colorHex,
        fabricMeters:
          hasManualSeedMeters
            ? (sourceOrder?.inventoryUsedQuantity || sourceOrder?.fabricMeters || assistantPrefill?.fabricMeters || initialAutoMeters)
            : initialAutoMeters,
        isMetersManual: hasManualSeedMeters,
        fabricDetails: sourceOrder?.fabricDetails || '',
        fabricLocation: sourceOrder?.fabricLocation || '',
        price: sourceOrder?.totalPrice ?? '',
        notes: sourceOrder?.notes || '',
      },
    ];
  });

  const pieceAutoCalcDepsKey = useMemo(
    () =>
      pieces
        .map(
          (p) =>
            `${p.uid}:${p.fabricSource}:${p.selectedFabricId}:${p.cutStyle}:${p.thobeDesign.ageCategory || ''}:${p.isMetersManual ? 1 : 0}`
        )
        .join('|'),
    [pieces]
  );

  useEffect(() => {
    if (!isOpen) return;
    setPieces((prev) => {
      let changed = false;
      const next = prev.map((piece) => {
        if (piece.isMetersManual) return piece;
        const fabObj =
          piece.fabricSource === 'inventory'
            ? fabrics.find((f) => f.id === piece.selectedFabricId)
            : undefined;
        const ageCat: 'adult' | 'kids' =
          piece.thobeDesign.ageCategory === 'kids' || piece.cutStyle.startsWith('kids')
            ? 'kids'
            : 'adult';
        const calcMeters = calculateThobeFabricMeters({
          thobeFrontLength,
          chest,
          sleeveLength,
          thobeBottomWidth,
          unit,
          ageCategory: ageCat,
          cutStyle: piece.cutStyle,
          fabricWidthCm: fabObj?.fabricWidthCm,
        });
        if (Number(piece.fabricMeters) !== calcMeters) {
          changed = true;
          return { ...piece, fabricMeters: calcMeters };
        }
        return piece;
      });
      return changed ? next : prev;
    });
  }, [
    isOpen,
    thobeFrontLength,
    chest,
    sleeveLength,
    thobeBottomWidth,
    unit,
    fabrics,
    pieceAutoCalcDepsKey,
  ]);

  const primaryPiece = pieces[0];
  const updatePiece = (uid: string, updater: (prev: ThobePieceDraft) => ThobePieceDraft) => {
    setPieces((prev) => prev.map((p) => (p.uid === uid ? updater(p) : p)));
  };

  const handlePieceFabricSelection = (uid: string, nextFabricId: string) => {
    const nextFab = fabrics.find((f) => f.id === nextFabricId);
    updatePiece(uid, (p) => {
      const nextColor = pickDefaultFabricColorForOrder(
        nextFab,
        undefined,
        p.selectedColorName || p.thobeDesign.thobeColorName
      );
      if (nextColor) {
        return {
          ...p,
          selectedFabricId: nextFabricId,
          selectedColorId: nextColor.id,
          selectedColorName: nextColor.name,
          selectedColorHex: nextColor.colorHex,
          thobeDesign: applyThobeOptionChange(p.thobeDesign, {
            thobeColor: nextColor.colorHex || p.thobeDesign.thobeColor || '#FFFFFF',
            thobeColorName: nextColor.name,
          }),
        };
      }
      return {
        ...p,
        selectedFabricId: nextFabricId,
        selectedColorId: undefined,
        selectedColorName: undefined,
        selectedColorHex: undefined,
      };
    });
  };

  const handlePieceInventoryColorSelection = (
    uid: string,
    color: { id: string; name: string; colorHex?: string }
  ) => {
    updatePiece(uid, (p) => ({
      ...p,
      selectedColorId: color.id,
      selectedColorName: color.name,
      selectedColorHex: color.colorHex,
      thobeDesign: applyThobeOptionChange(p.thobeDesign, {
        thobeColor: color.colorHex || p.thobeDesign.thobeColor || '#FFFFFF',
        thobeColorName: color.name,
      }),
    }));
  };

  const updatePrimaryPieceDesign = (patch: Partial<ThobeDesignOptions>) => {
    setPieces((prev) =>
      prev.map((p, idx) => {
        if (idx !== 0) return p;
        const nextDesign = applyThobeOptionChange(p.thobeDesign, patch);
        return {
          ...p,
          thobeDesign: nextDesign,
          cutStyle: patch.cutStyle ? nextDesign.cutStyle || p.cutStyle : p.cutStyle,
          garmentType: patch.cutStyle && nextDesign.cutName ? nextDesign.cutName : p.garmentType,
        };
      })
    );
  };

  // Wizard convenience aliases pointing directly to primaryPiece (Piece #0)
  const garmentType = primaryPiece.garmentType;
  const cutStyle = primaryPiece.cutStyle;
  const fabricSource = primaryPiece.fabricSource;
  const setFabricSource = (val: 'inventory' | 'client_provided') =>
    updatePiece(primaryPiece.uid, (p) => {
      if (val === 'inventory') {
        const fabObj = fabrics.find((f) => f.id === p.selectedFabricId) || fabrics[0];
        const col = pickDefaultFabricColorForOrder(
          fabObj,
          p.selectedColorId,
          p.selectedColorName || p.thobeDesign.thobeColorName
        );
        return {
          ...p,
          fabricSource: val,
          selectedFabricId: fabObj?.id || p.selectedFabricId,
          selectedColorId: col?.id,
          selectedColorName: col?.name,
          selectedColorHex: col?.colorHex,
          thobeDesign: col
            ? applyThobeOptionChange(p.thobeDesign, {
                thobeColor: col.colorHex || p.thobeDesign.thobeColor || '#FFFFFF',
                thobeColorName: col.name,
              })
            : p.thobeDesign,
        };
      }
      return {
        ...p,
        fabricSource: val,
        selectedColorId: undefined,
        selectedColorName: undefined,
        selectedColorHex: undefined,
      };
    });
  const selectedFabricId = primaryPiece.selectedFabricId;
  const setSelectedFabricId = (val: string) => handlePieceFabricSelection(primaryPiece.uid, val);
  const fabricMeters = primaryPiece.fabricMeters;
  const setFabricMeters = (val: number | '', manual = true) =>
    updatePiece(primaryPiece.uid, (p) => ({
      ...p,
      fabricMeters: val,
      isMetersManual: manual,
    }));
  const fabricDetails = primaryPiece.fabricDetails;
  const setFabricDetails = (val: string) =>
    updatePiece(primaryPiece.uid, (p) => ({ ...p, fabricDetails: val }));
  const fabricLocation = primaryPiece.fabricLocation;
  const setFabricLocation = (val: string) =>
    updatePiece(primaryPiece.uid, (p) => ({ ...p, fabricLocation: val }));
  const orderNotes = primaryPiece.notes;
  const setOrderNotes = (val: string) =>
    updatePiece(primaryPiece.uid, (p) => ({ ...p, notes: val }));

  const thobeDesign = primaryPiece.thobeDesign;
  const collarStyle = thobeDesign.collarStyle || 'collar_turn_down';
  const sleeveStyle = thobeDesign.sleeveStyle || 'classic_straight';
  const cuffStyle = thobeDesign.cuffStyle || 'plain';
  const pocketStyle = thobeDesign.pocketStyle || 'hidden';
  const placketStyle = thobeDesign.placketStyle || 'hidden_zip';
  const thobeColor = thobeDesign.thobeColor || '#FFFFFF';
  const fabricTexture = thobeDesign.fabricTexture || 'semi_crisp';
  const lighting = (thobeDesign.lighting as ThobeLightingMode) || 'natural';
  const buttonType = (thobeDesign.buttonType as any) || 'pearl';
  const hasEmbroidery = Boolean(thobeDesign.hasEmbroidery);
  const embroideryInitial = thobeDesign.embroideryInitial || '';
  const embroideryPlacement = (thobeDesign.embroideryPlacement as any) || 'pocket';
  const embroideryThreadColor = thobeDesign.embroideryThreadColor || '#B45309';
  const backPleatStyle = (thobeDesign.backPleatStyle as any) || 'straight_plain';

  const setCollarStyle = (id: string) => updatePrimaryPieceDesign({ collarStyle: id });
  const setSleeveStyle = (id: string) => updatePrimaryPieceDesign({ sleeveStyle: id });
  const setCuffStyle = (id: string) => updatePrimaryPieceDesign({ cuffStyle: id });
  const setPocketStyle = (id: string) => updatePrimaryPieceDesign({ pocketStyle: id });
  const setPlacketStyle = (id: string) => updatePrimaryPieceDesign({ placketStyle: id });
  const setThobeColor = (color: string) => updatePrimaryPieceDesign({ thobeColor: color });
  const setFabricTexture = (tex: string) => updatePrimaryPieceDesign({ fabricTexture: tex });
  const setLighting = (mode: ThobeLightingMode) => updatePrimaryPieceDesign({ lighting: mode });
  const setButtonType = (btn: any) => updatePrimaryPieceDesign({ buttonType: btn });
  const setHasEmbroidery = (has: boolean) => updatePrimaryPieceDesign({ hasEmbroidery: has });
  const setEmbroideryInitial = (init: string) => updatePrimaryPieceDesign({ embroideryInitial: init });
  const setEmbroideryPlacement = (plc: any) => updatePrimaryPieceDesign({ embroideryPlacement: plc });
  const setEmbroideryThreadColor = (col: string) =>
    updatePrimaryPieceDesign({ embroideryThreadColor: col });
  const setBackPleatStyle = (pleat: any) => updatePrimaryPieceDesign({ backPleatStyle: pleat });

  const [showExtendedDesignOptions, setShowExtendedDesignOptions] = useState(false);
  const [wizardColorCategory, setWizardColorCategory] = useState<'popular' | ThobeColorCategoryGroup['id']>('popular');
  const [wizardDesignTab, setWizardDesignTab] = useState<'collar_placket' | 'sleeves_pocket' | 'details' | 'fabric_color'>('collar_placket');
  const [wizardShowAllDesign, setWizardShowAllDesign] = useState(false);
  const [expandedExpressPieceUids, setExpandedExpressPieceUids] = useState<Record<string, boolean>>({});

  // Optional Tie / Accessory State (merged from former standalone neckties section)
  const [orderAccessory, setOrderAccessory] = useState<OrderAccessoryItem | undefined>(
    () => sourceOrder?.accessory
  );
  const accessoryPrice = Math.max(0, Number(orderAccessory?.price) || 0);

  // Pricing & Dates State
  const combinedTotalPrice = useMemo(
    () =>
      parseFloat(
        (
          pieces.reduce((sum, p) => sum + Math.max(0, Number(p.price) || 0), 0) + accessoryPrice
        ).toFixed(2)
      ),
    [pieces, accessoryPrice]
  );
  const hasExistingRecordedPayments = Boolean(
    orderToEdit?.payments && orderToEdit.payments.length > 0
  );
  const [deposit, setDeposit] = useState<number | ''>(() => {
    if (!orderToEdit) return '';
    if (Array.isArray(orderToEdit.payments) && orderToEdit.payments.length > 0) {
      return parseFloat(
        orderToEdit.payments.reduce((s, p) => s + (Number(p.amount) || 0), 0).toFixed(2)
      );
    }
    return orderToEdit.deposit ?? '';
  });
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'cash' | 'transfer'>(
    (sourceOrder?.paymentMethod as any) || 'card'
  );
  const [receivedDate, setReceivedDate] = useState(
    orderToEdit?.receivedDate || new Date().toISOString().slice(0, 10)
  );
  const [fittingDate, setFittingDate] = useState(
    orderToEdit?.fittingDate || new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10)
  );
  const [deliveryDate, setDeliveryDate] = useState(
    orderToEdit?.deliveryDate || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );

  // Close searchable dropdown when clicking outside
  useEffect(() => {
    if (!isClientDropdownOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (clientSearchRef.current && !clientSearchRef.current.contains(e.target as Node)) {
        setIsClientDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [isClientDropdownOpen]);

  // Reset viewport vertical scroll to top when switching steps (horizontal stepper scrolling is self-contained inside OrderWizardStepper)
  useEffect(() => {
    if (entryMode === 'wizard' && viewportRef.current) {
      viewportRef.current.scrollTop = 0;
    }
  }, [currentStep, entryMode]);

  const filteredClients = useMemo(() => {
    const q = clientQuery.trim().toLowerCase();
    const qDigits = normalizeSearchDigits(clientQuery);
    if (!q) return clients.slice(0, 12);
    return clients
      .filter((c) => {
        const nameMatch = c.name.toLowerCase().includes(q);
        const cityMatch = (c.city || '').toLowerCase().includes(q);
        const phoneMatch = qDigits.length > 0 && normalizeSearchDigits(c.phone).includes(qDigits);
        return nameMatch || cityMatch || phoneMatch;
      })
      .slice(0, 12);
  }, [clients, clientQuery]);

  const lastClientThobeOrder = useMemo(() => {
    if (!selectedClientId || orders.length === 0) return null;
    return (
      orders.find(
        (o) =>
          (o.clientId === selectedClientId || o.customerId === selectedClientId) &&
          (!o.type || o.type === 'thobe') &&
          o.category !== 'yalak' &&
          o.category !== 'shirt' &&
          o.category !== 'pants' &&
          o.category !== 'suit'
      ) || null
    );
  }, [selectedClientId, orders]);

  const handleSelectClient = (clientId: string) => {
    setSelectedClientId(clientId);
    setIsClientDropdownOpen(false);
    if (!clientId) return;
    const found = clients.find((c) => c.id === clientId);
    if (found) {
      setIsNewClient(false);
      setClientQuery('');
      setNewClientName(found.name);
      setNewClientPhone(found.phone);
      if (found.city) setNewClientCity(found.city);
      if (found.notes) setNewClientNotes(found.notes);
      if (found.measurements) {
        const m = found.measurements;
        if (m.unit) setUnit(m.unit);
        if (typeof m.thobeFrontLength === 'number') setThobeFrontLength(m.thobeFrontLength);
        if (typeof m.thobeBackLength === 'number') setThobeBackLength(m.thobeBackLength);
        if (typeof m.shoulder === 'number') setShoulder(m.shoulder);
        if (typeof m.sleeveLength === 'number') setSleeveLength(m.sleeveLength);
        if (typeof m.chest === 'number') setChest(m.chest);
        if (typeof m.waist === 'number') setWaist(m.waist);
        if (typeof m.neck === 'number') setNeck(m.neck);
        if (typeof m.wrist === 'number') setWrist(m.wrist);
        if (typeof m.thobeBottomWidth === 'number') setThobeBottomWidth(m.thobeBottomWidth);
        if (m.specialNotes) setSpecialMeasurementNotes(m.specialNotes);
        setMeasurementSource('client');
      }
    }
  };

  const handleApplyLastClientOrderSpecs = () => {
    if (!lastClientThobeOrder) return;
    const refDesign = normalizeThobeDesign(
      lastClientThobeOrder.thobeDesign,
      lastClientThobeOrder.garmentType,
      lastClientThobeOrder.measurements
    );
    const matchingFabricId =
      lastClientThobeOrder.inventoryFabricId &&
      fabrics.some((f) => f.id === lastClientThobeOrder.inventoryFabricId)
        ? lastClientThobeOrder.inventoryFabricId
        : fabrics[0]?.id || '';

    const matchedFabObj =
      lastClientThobeOrder.fabricSource === 'inventory' && matchingFabricId
        ? fabrics.find((f) => f.id === matchingFabricId)
        : undefined;
    const matchedCol = pickDefaultFabricColorForOrder(
      matchedFabObj,
      lastClientThobeOrder.inventoryFabricColorId,
      lastClientThobeOrder.inventoryFabricColorName ||
        lastClientThobeOrder.fabricColor ||
        refDesign.thobeColorName
    );

    setPieces((prev) =>
      prev.map((p, idx) =>
        idx === 0
          ? {
              ...p,
              cutStyle: refDesign.cutStyle || p.cutStyle,
              garmentType: lastClientThobeOrder.garmentType || refDesign.cutName || p.garmentType,
              thobeDesign: matchedCol
                ? applyThobeOptionChange(refDesign, {
                    thobeColor: matchedCol.colorHex || refDesign.thobeColor,
                    thobeColorName: matchedCol.name,
                  })
                : refDesign,
              fabricSource:
                lastClientThobeOrder.fabricSource === 'inventory' && matchingFabricId
                  ? 'inventory'
                  : lastClientThobeOrder.fabricSource === 'client_provided'
                    ? 'client_provided'
                    : p.fabricSource,
              selectedFabricId: matchingFabricId || p.selectedFabricId,
              selectedColorId: matchedCol?.id,
              selectedColorName: matchedCol?.name,
              selectedColorHex: matchedCol?.colorHex,
              fabricMeters: lastClientThobeOrder.fabricMeters || p.fabricMeters,
              fabricDetails: lastClientThobeOrder.fabricDetails || p.fabricDetails,
              price: lastClientThobeOrder.totalPrice || p.price,
            }
          : p
      )
    );
    if (lastClientThobeOrder.measurements) {
      const m = lastClientThobeOrder.measurements;
      if (m.unit) setUnit(m.unit);
      if (typeof m.thobeFrontLength === 'number') setThobeFrontLength(m.thobeFrontLength);
      if (typeof m.thobeBackLength === 'number') setThobeBackLength(m.thobeBackLength);
      if (typeof m.shoulder === 'number') setShoulder(m.shoulder);
      if (typeof m.sleeveLength === 'number') setSleeveLength(m.sleeveLength);
      if (typeof m.chest === 'number') setChest(m.chest);
      if (typeof m.waist === 'number') setWaist(m.waist);
      if (typeof m.neck === 'number') setNeck(m.neck);
      if (typeof m.wrist === 'number') setWrist(m.wrist);
      if (typeof m.thobeBottomWidth === 'number') setThobeBottomWidth(m.thobeBottomWidth);
      setMeasurementSource('order');
    }
  };

  const handleAddPiece = (cloneFromUid?: string) => {
    const source = cloneFromUid
      ? pieces.find((p) => p.uid === cloneFromUid) || pieces[pieces.length - 1]
      : pieces[pieces.length - 1];
    const nextUid = `piece-${Date.now()}-${pieces.length}`;
    const nextDraftOrderId = `ord-th-${Date.now()}-${pieces.length}-${Math.random().toString(36).slice(2, 6)}`;
    setPieces((prev) => [
      ...prev,
      {
        ...source,
        uid: nextUid,
        draftOrderId: nextDraftOrderId,
        thobeDesign: { ...source.thobeDesign },
        notes: '',
      },
    ]);
  };

  const handleRemovePiece = (uid: string) => {
    if (pieces.length <= 1) return;
    setPieces((prev) => prev.filter((p) => p.uid !== uid));
  };

  // Pre-check aggregate inventory & per-color demand across all pieces
  const inventoryShortageWarning = useMemo(() => {
    const checkItems = pieces.map((p, idx) => ({
      id: idx === 0 ? orderToEdit?.id : undefined,
      status: (orderToEdit?.status as OrderStatus) || 'received',
      fabricSource: p.fabricSource,
      inventoryFabricId: p.selectedFabricId,
      inventoryFabricColorId: p.selectedColorId,
      inventoryFabricColorName: p.selectedColorName || p.thobeDesign.thobeColorName,
      fabricColor: p.selectedColorName || p.thobeDesign.thobeColorName,
      inventoryUsedQuantity: Number(p.fabricMeters) || 3.5,
      fabricMeters: Number(p.fabricMeters) || 3.5,
      fallbackMeters: 3.5,
    }));
    const existingList = orderToEdit ? [orderToEdit] : [];
    const res = validateBatchFabricAndColorStock(checkItems, existingList, fabrics);
    return res.valid ? null : res.errorMessage || res.errorTitle || 'رصيد المخزون غير كافٍ';
  }, [pieces, fabrics, orderToEdit]);

  // Check if user has started entering data
  const hasUserStartedData = useMemo(() => {
    if (currentStep > 1) return true;
    if (pieces.length > 1) return true;
    if (newClientName.trim() !== '') return true;
    if (newClientPhone.trim() !== '') return true;
    if (selectedClientId !== '') return true;
    if (orderNotes.trim() !== '') return true;
    if (customFields.length > 0) return true;
    if (specialMeasurementNotes.trim() !== '') return true;
    if (orderToEdit || templateOrder) return true;
    return false;
  }, [
    currentStep,
    pieces.length,
    newClientName,
    newClientPhone,
    selectedClientId,
    orderNotes,
    customFields.length,
    specialMeasurementNotes,
    orderToEdit,
    templateOrder,
  ]);

  const handleAttemptClose = () => {
    if (hasUserStartedData) {
      setShowExitConfirm(true);
    } else {
      onClose();
    }
  };

  const currentFabricObj = useMemo(() => {
    return fabrics.find((f) => f.id === selectedFabricId) || fabrics[0];
  }, [fabrics, selectedFabricId]);

  const thobeDesignObject = thobeDesign;

  const liveMeasurements: Partial<ClientMeasurements> = useMemo(
    () => ({
      unit,
      thobeFrontLength: typeof thobeFrontLength === 'number' ? thobeFrontLength : undefined,
      thobeBackLength: typeof thobeBackLength === 'number' ? thobeBackLength : undefined,
      totalLength: typeof thobeFrontLength === 'number' ? thobeFrontLength : undefined,
      shoulder: typeof shoulder === 'number' ? shoulder : undefined,
      sleeveLength: typeof sleeveLength === 'number' ? sleeveLength : undefined,
      chest: typeof chest === 'number' ? chest : undefined,
      waist: typeof waist === 'number' ? waist : undefined,
      neck: typeof neck === 'number' ? neck : undefined,
      wrist: typeof wrist === 'number' ? wrist : undefined,
      thobeBottomWidth: typeof thobeBottomWidth === 'number' ? thobeBottomWidth : undefined,
    }),
    [
      unit,
      thobeFrontLength,
      thobeBackLength,
      shoulder,
      sleeveLength,
      chest,
      waist,
      neck,
      wrist,
      thobeBottomWidth,
    ]
  );

  const deferredThobeDesign = useDeferredValue(thobeDesignObject);
  const deferredLiveMeasurements = useDeferredValue(liveMeasurements);

  // Auto-save draft for fresh new orders so accidental closes or refreshes never lose work
  useEffect(() => {
    if (!isOpen || !canUseDraft || pendingDraft || !hasUserStartedData || isSaving) return;
    const timer = window.setTimeout(() => {
      try {
        const snapshot: ThobeOrderDraftSnapshot = {
          savedAt: Date.now(),
          entryMode,
          isNewClient,
          selectedClientId,
          newClientName,
          newClientPhone,
          newClientCity,
          newClientNotes,
          isUrgent,
          unit,
          thobeFrontLength,
          thobeBackLength,
          shoulder,
          sleeveLength,
          chest,
          waist,
          neck,
          wrist,
          thobeBottomWidth,
          specialMeasurementNotes,
          customFields,
          pieces,
          deposit,
          paymentMethod,
          receivedDate,
          fittingDate,
          deliveryDate,
        };
        localStorage.setItem(draftStorageKey, JSON.stringify(snapshot));
      } catch {
        // Ignore quota errors
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [
    isOpen,
    canUseDraft,
    pendingDraft,
    hasUserStartedData,
    isSaving,
    draftStorageKey,
    entryMode,
    isNewClient,
    selectedClientId,
    newClientName,
    newClientPhone,
    newClientCity,
    newClientNotes,
    isUrgent,
    unit,
    thobeFrontLength,
    thobeBackLength,
    shoulder,
    sleeveLength,
    chest,
    waist,
    neck,
    wrist,
    thobeBottomWidth,
    specialMeasurementNotes,
    customFields,
    pieces,
    deposit,
    paymentMethod,
    receivedDate,
    fittingDate,
    deliveryDate,
  ]);

  const handleRestoreDraft = () => {
    if (!pendingDraft) return;
    setEntryMode(pendingDraft.entryMode);
    setIsNewClient(pendingDraft.isNewClient);
    setSelectedClientId(pendingDraft.selectedClientId);
    setNewClientName(pendingDraft.newClientName);
    setNewClientPhone(pendingDraft.newClientPhone);
    setNewClientCity(pendingDraft.newClientCity);
    setNewClientNotes(pendingDraft.newClientNotes);
    setIsUrgent(pendingDraft.isUrgent);
    setUnit(pendingDraft.unit);
    setThobeFrontLength(pendingDraft.thobeFrontLength);
    setThobeBackLength(pendingDraft.thobeBackLength);
    setShoulder(pendingDraft.shoulder);
    setSleeveLength(pendingDraft.sleeveLength);
    setChest(pendingDraft.chest);
    setWaist(pendingDraft.waist);
    setNeck(pendingDraft.neck);
    setWrist(pendingDraft.wrist);
    setThobeBottomWidth(pendingDraft.thobeBottomWidth);
    setSpecialMeasurementNotes(pendingDraft.specialMeasurementNotes);
    setCustomFields(pendingDraft.customFields || []);
    if (Array.isArray(pendingDraft.pieces) && pendingDraft.pieces.length > 0) {
      setPieces(pendingDraft.pieces);
    }
    setDeposit(pendingDraft.deposit);
    setPaymentMethod(pendingDraft.paymentMethod);
    setReceivedDate(pendingDraft.receivedDate);
    setFittingDate(pendingDraft.fittingDate);
    setDeliveryDate(pendingDraft.deliveryDate);
    setPendingDraft(null);
  };

  const handleDiscardDraft = () => {
    try {
      localStorage.removeItem(draftStorageKey);
    } catch {
      // Ignore storage error
    }
    setPendingDraft(null);
  };

  // Report live screen/step context to Smart Assistant
  useEffect(() => {
    if (!isOpen) return;
    reportSmartUiScreen('thobe_order_wizard', {
      mode: entryMode,
      stepNumber: entryMode === 'wizard' ? currentStep : undefined,
      label:
        entryMode === 'express'
          ? 'إنشاء طلب ثوب (الوضع السريع)'
          : `إنشاء طلب ثوب (${WIZARD_STEPS[currentStep - 1]?.label || `خطوة ${currentStep}`})`,
    });
  }, [isOpen, entryMode, currentStep]);

  // Apply assistantPrefill when provided by consent-gated PREPARE_ORDER_DRAFT
  const lastAppliedPrefillRef = useRef<ThobeAssistantPrefill | null>(null);
  useEffect(() => {
    if (!isOpen || !assistantPrefill || lastAppliedPrefillRef.current === assistantPrefill) {
      return;
    }
    lastAppliedPrefillRef.current = assistantPrefill;

    // 1. Resolve Client match (existing or prefilled new client)
    const phoneDigits = assistantPrefill.clientPhone
      ? normalizeSearchDigits(assistantPrefill.clientPhone)
      : '';
    const matched =
      (assistantPrefill.clientId && clients.find((c) => c.id === assistantPrefill.clientId)) ||
      (phoneDigits &&
        clients.find((c) => normalizeSearchDigits(c.phone) === phoneDigits)) ||
      (assistantPrefill.clientName &&
        clients.find(
          (c) =>
            c.name.trim().toLowerCase() === assistantPrefill.clientName!.trim().toLowerCase()
        )) ||
      null;

    if (matched) {
      setIsNewClient(false);
      setSelectedClientId(matched.id);
      setNewClientName(matched.name);
      setNewClientPhone(matched.phone || '');
      if (matched.city) setNewClientCity(matched.city);
      if (matched.notes) setNewClientNotes(matched.notes);
      if (matched.measurements) {
        const m = matched.measurements;
        if (m.unit) setUnit(m.unit);
        if (typeof m.thobeFrontLength === 'number') setThobeFrontLength(m.thobeFrontLength);
        if (typeof m.thobeBackLength === 'number') setThobeBackLength(m.thobeBackLength);
        if (typeof m.shoulder === 'number') setShoulder(m.shoulder);
        if (typeof m.sleeveLength === 'number') setSleeveLength(m.sleeveLength);
        if (typeof m.chest === 'number') setChest(m.chest);
        if (typeof m.waist === 'number') setWaist(m.waist);
        if (typeof m.neck === 'number') setNeck(m.neck);
        if (typeof m.wrist === 'number') setWrist(m.wrist);
        if (typeof m.thobeBottomWidth === 'number') setThobeBottomWidth(m.thobeBottomWidth);
        setMeasurementSource('client');
      }
    } else if (assistantPrefill.clientName || assistantPrefill.clientPhone) {
      setIsNewClient(true);
      setSelectedClientId('');
      if (assistantPrefill.clientName) setNewClientName(assistantPrefill.clientName);
      if (assistantPrefill.clientPhone) {
        setNewClientPhone(normalizePhoneDigits(assistantPrefill.clientPhone));
      }
    }

    // 2. Resolve Fabric, Design, Price
    const fabQuery = (assistantPrefill.fabricName || '').trim().toLowerCase();
    const matchedFab =
      (assistantPrefill.fabricId && fabrics.find((f) => f.id === assistantPrefill.fabricId)) ||
      (fabQuery && fabrics.find((f) => f.name.toLowerCase().includes(fabQuery))) ||
      null;

    setPieces((prev) =>
      prev.map((piece, idx) => {
        if (idx !== 0) return piece;
        const designPatch: Partial<ThobeDesignOptions> = {};
        if (assistantPrefill.collarStyle) designPatch.collarStyle = assistantPrefill.collarStyle;
        if (assistantPrefill.cuffStyle) designPatch.cuffStyle = assistantPrefill.cuffStyle;
        if (assistantPrefill.pocketStyle) designPatch.pocketStyle = assistantPrefill.pocketStyle;
        if (assistantPrefill.placketStyle) designPatch.placketStyle = assistantPrefill.placketStyle;
        if (assistantPrefill.thobeColor) designPatch.thobeColor = assistantPrefill.thobeColor;
        if (assistantPrefill.thobeColorName) {
          designPatch.thobeColorName = assistantPrefill.thobeColorName;
        }
        const nextDesign =
          Object.keys(designPatch).length > 0
            ? applyThobeOptionChange(piece.thobeDesign, designPatch)
            : piece.thobeDesign;

        const nextCol = matchedFab
          ? pickDefaultFabricColorForOrder(
              matchedFab,
              undefined,
              assistantPrefill.thobeColorName || nextDesign.thobeColorName
            )
          : undefined;

        return {
          ...piece,
          thobeDesign: nextCol
            ? applyThobeOptionChange(nextDesign, {
                thobeColor: nextCol.colorHex || nextDesign.thobeColor,
                thobeColorName: nextCol.name,
              })
            : nextDesign,
          fabricSource: matchedFab
            ? 'inventory'
            : assistantPrefill.fabricName
              ? 'client_provided'
              : piece.fabricSource,
          selectedFabricId: matchedFab ? matchedFab.id : piece.selectedFabricId,
          selectedColorId: nextCol?.id ?? piece.selectedColorId,
          selectedColorName: nextCol?.name ?? piece.selectedColorName,
          selectedColorHex: nextCol?.colorHex ?? piece.selectedColorHex,
          fabricDetails:
            !matchedFab && assistantPrefill.fabricName
              ? assistantPrefill.fabricName
              : piece.fabricDetails,
          fabricMeters:
            typeof assistantPrefill.fabricMeters === 'number' && assistantPrefill.fabricMeters > 0
              ? assistantPrefill.fabricMeters
              : piece.fabricMeters,
          price:
            typeof assistantPrefill.price === 'number' && assistantPrefill.price > 0
              ? assistantPrefill.price
              : piece.price,
          notes: assistantPrefill.notes || piece.notes,
        };
      })
    );

    if (typeof assistantPrefill.deposit === 'number' && assistantPrefill.deposit >= 0) {
      setDeposit(assistantPrefill.deposit);
    }
    if (assistantPrefill.deliveryDate) {
      setDeliveryDate(assistantPrefill.deliveryDate);
    }
    if (typeof assistantPrefill.isUrgent === 'boolean') {
      setIsUrgent(assistantPrefill.isUrgent);
    }
  }, [isOpen, assistantPrefill, clients, fabrics]);

  const showValidationError = (msg: string, targetStep?: number) => {
    setValidationError(msg);
    reportSmartUiError('thobe_order_wizard', msg);
    if (entryMode === 'wizard' && targetStep) {
      setCurrentStep(targetStep);
    }
    viewportRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!isOpen) return null;

  const handleNext = () => {
    setValidationError(null);
    if (currentStep === 1 && !newClientName.trim()) {
      showValidationError('يرجى تحديد أو إدخال اسم العميل للمتابعة');
      return;
    }
    if (currentStep === 3 && pieces.some((p) => p.fabricSource === 'inventory' && (p.fabricMeters === '' || Number(p.fabricMeters) <= 0))) {
      showValidationError('يرجى إدخال عدد الأمتار المستهلكة لقطع القماش من المخزون');
      return;
    }
    if (currentStep === 4) {
      if (pieces.some((p) => p.price === '' || Number(p.price) <= 0)) {
        showValidationError(pieces.length > 1 ? 'يرجى إدخال السعر لجميع القطع في الطلب' : 'يرجى إدخال إجمالي سعر الطلب');
        return;
      }
      if ((Number(deposit) || 0) > combinedTotalPrice) {
        showValidationError('لا يمكن أن يتجاوز العربون إجمالي السعر');
        return;
      }
      const dCheck = validateOrderDates(receivedDate, deliveryDate, fittingDate);
      if (!dCheck.valid) {
        showValidationError(dCheck.error || 'تاريخ التسليم لا يمكن أن يسبق تاريخ الاستلام');
        return;
      }
    }
    setCurrentStep((prev) => Math.min(WIZARD_STEPS.length, prev + 1));
  };

  const handleBack = () => {
    setValidationError(null);
    setCurrentStep((prev) => Math.max(1, prev - 1));
  };

  const handleAddCustomField = () => {
    const newField: CustomMeasurementField = {
      id: `field-${Date.now()}`,
      name: '',
      value: '',
      unit,
    };
    setCustomFields([...customFields, newField]);
  };

  const handleRemoveCustomField = (id: string) => {
    setCustomFields(customFields.filter((f) => f.id !== id));
  };

  const handleUpdateCustomField = (id: string, updates: Partial<CustomMeasurementField>) => {
    setCustomFields(customFields.map((f) => (f.id === id ? { ...f, ...updates } : f)));
  };

  const handleSave = (printAfterSave = false) => {
    if (isSaving) return;
    setValidationError(null);

    if (!newClientName.trim()) {
      showValidationError('يرجى تحديد عميل أو إدخال اسم العميل قبل الحفظ', 1);
      return;
    }
    if (pieces.some((p) => p.fabricSource === 'inventory' && (p.fabricMeters === '' || Number(p.fabricMeters) <= 0))) {
      showValidationError('يرجى إدخال عدد الأمتار المستهلكة لقطع القماش من المخزون', 3);
      return;
    }
    if (pieces.some((p) => p.price === '' || Number(p.price) <= 0)) {
      showValidationError(
        pieces.length > 1
          ? 'يرجى إدخال السعر لجميع القطع في الطلب'
          : 'يرجى إدخال إجمالي سعر الطلب',
        4
      );
      return;
    }
    if ((Number(deposit) || 0) > combinedTotalPrice) {
      showValidationError('لا يمكن أن يتجاوز العربون إجمالي السعر', 4);
      return;
    }
    const saveDateCheck = validateOrderDates(receivedDate, deliveryDate, fittingDate);
    if (!saveDateCheck.valid) {
      showValidationError(saveDateCheck.error || 'تاريخ التسليم لا يمكن أن يسبق تاريخ الاستلام', 4);
      return;
    }
    if (inventoryShortageWarning) {
      showValidationError(inventoryShortageWarning, 3);
      return;
    }

    const nonEmptyCustomFields = customFields
      .map((f) => ({ ...f, name: f.name.trim() }))
      .filter((f) => f.name !== '' || f.value !== '');

    const compiledMeasurements: ClientMeasurements = {
      unit,
      category: 'thobe',
      totalLength: typeof thobeFrontLength === 'number' ? thobeFrontLength : undefined,
      thobeFrontLength: typeof thobeFrontLength === 'number' ? thobeFrontLength : undefined,
      thobeBackLength: typeof thobeBackLength === 'number' ? thobeBackLength : undefined,
      shoulder: typeof shoulder === 'number' ? shoulder : undefined,
      sleeveLength: typeof sleeveLength === 'number' ? sleeveLength : undefined,
      chest: typeof chest === 'number' ? chest : undefined,
      waist: typeof waist === 'number' ? waist : undefined,
      neck: typeof neck === 'number' ? neck : undefined,
      wrist: typeof wrist === 'number' ? wrist : undefined,
      thobeBottomWidth: typeof thobeBottomWidth === 'number' ? thobeBottomWidth : undefined,
      collarType: thobeDesignObject.collarName,
      cuffType: thobeDesignObject.cuffName,
      pocketType: thobeDesignObject.pocketName,
      specialNotes: specialMeasurementNotes,
      customFields: nonEmptyCustomFields.length > 0 ? nonEmptyCustomFields : undefined,
    };

    const finalCustomerId = isNewClient || !selectedClientId ? `cli-${Date.now()}` : selectedClientId;
    const pieceTotals = pieces.map((p, idx) =>
      Math.max(
        0,
        parseFloat(
          ((Number(p.price) || 0) + (idx === 0 ? accessoryPrice : 0)).toFixed(2)
        )
      )
    );
    const existingPaymentsSum = hasExistingRecordedPayments
      ? parseFloat(
          (orderToEdit?.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0).toFixed(2)
        )
      : Number(deposit) || 0;
    const allocatedDeposits = allocateDepositAcrossPieces(pieceTotals, existingPaymentsSum);
    const sharedGroupId = pieces.length > 1 ? `grp-th-${Date.now()}` : undefined;

    const batchPayloads: Partial<Order>[] = pieces.map((piece, idx) => {
      const pieceTotal = pieceTotals[idx];
      const pieceDeposit =
        idx === 0 && hasExistingRecordedPayments ? existingPaymentsSum : allocatedDeposits[idx] || 0;
      const pieceRemaining = Math.max(0, parseFloat((pieceTotal - pieceDeposit).toFixed(2)));
      const pieceFabric =
        piece.fabricSource === 'inventory'
          ? fabrics.find((f) => f.id === piece.selectedFabricId) || fabrics[0]
          : undefined;

      const resolvedInvColor =
        piece.fabricSource === 'inventory' && pieceFabric
          ? findFabricColorMatch(
              pieceFabric,
              piece.selectedColorId,
              piece.selectedColorName || piece.thobeDesign.thobeColorName
            )
          : undefined;

      const finalPieceDesign: ThobeDesignOptions =
        piece.fabricSource === 'inventory' && resolvedInvColor
          ? {
              ...piece.thobeDesign,
              thobeColor: resolvedInvColor.colorHex || piece.thobeDesign.thobeColor,
              thobeColorName: resolvedInvColor.name,
            }
          : piece.thobeDesign;

      const pieceMeasurements: ClientMeasurements = {
        ...compiledMeasurements,
        collarType: finalPieceDesign.collarName,
        cuffType: finalPieceDesign.cuffName,
        pocketType: finalPieceDesign.pocketName,
      };

      const initialPayments: OrderPaymentRecord[] =
        pieceDeposit > 0
          ? [
              {
                id: `pay-th-${Date.now()}-${idx}`,
                orderId: orderToEdit?.id || `ord-th-${Date.now()}-${idx}`,
                amount: pieceDeposit,
                date: receivedDate,
                paymentMethod,
                recordedBy: 'استقبال المشغل',
                note:
                  pieces.length > 1
                    ? `عربون افتتاحي (قطعة ${idx + 1} من ${pieces.length})`
                    : 'العربون الافتتاحي للطلب',
                createdAt: `${receivedDate} 10:00`,
              },
            ]
          : [];

      const existingPayments =
        idx === 0 && orderToEdit?.payments && orderToEdit.payments.length > 0
          ? orderToEdit.payments
          : initialPayments;

      const stableId =
        idx === 0
          ? orderToEdit?.id || piece.draftOrderId
          : piece.draftOrderId;

      return {
        id: stableId,
        orderNumber: idx === 0 ? orderToEdit?.orderNumber : undefined,
        workshopId: shop.id,
        workshopType: 'thobe',
        clientId: finalCustomerId,
        customerId: finalCustomerId,
        clientName: newClientName.trim(),
        clientPhone: newClientPhone.trim(),
        type: 'thobe',
        garmentType: piece.garmentType || 'ثوب رجالي',
        category: 'thobe',
        thobeModel: piece.cutStyle || 'saudi_classic',
        thobeModelName: piece.garmentType || 'ثوب رجالي',
        status: (orderToEdit?.status as OrderStatus) || 'received',
        isUrgent,
        familyGroupId: selectedFamilyGroupId,
        familyGroupName:
          selectedFamilyGroupId
            ? familyGroups.find((g) => g.id === selectedFamilyGroupId)?.name || undefined
            : undefined,
        receivedDate,
        fittingDate,
        deliveryDate,
        totalPrice: pieceTotal,
        deposit: pieceDeposit,
        remainingPrice: pieceRemaining,
        paymentMethod,
        payments: existingPayments,
        fabricSource: piece.fabricSource,
        inventoryFabricId: piece.fabricSource === 'inventory' ? pieceFabric?.id : undefined,
        inventoryFabricName: piece.fabricSource === 'inventory' ? pieceFabric?.name : undefined,
        inventoryFabricColorId:
          piece.fabricSource === 'inventory' ? resolvedInvColor?.id : undefined,
        inventoryFabricColorName:
          piece.fabricSource === 'inventory' ? resolvedInvColor?.name : undefined,
        inventoryFabricColorHex:
          piece.fabricSource === 'inventory' ? resolvedInvColor?.colorHex : undefined,
        inventoryUsedQuantity:
          piece.fabricSource === 'inventory'
            ? Math.max(0.25, Number(piece.fabricMeters) || 3.5)
            : undefined,
        fabricColor:
          piece.fabricSource === 'inventory'
            ? resolvedInvColor?.name || pieceFabric?.color || finalPieceDesign.thobeColorName
            : finalPieceDesign.thobeColorName,
        fabricMeters: Math.max(0.25, Number(piece.fabricMeters) || 3.5),
        fabricDetails:
          piece.fabricSource === 'inventory'
            ? pieceFabric
              ? `${pieceFabric.name}${resolvedInvColor ? ` (${resolvedInvColor.name})` : ''}`
              : piece.fabricDetails
            : piece.fabricDetails || 'قماش من العميل',
        fabricLocation: piece.fabricLocation,
        notes: piece.notes,
        measurements: pieceMeasurements,
        thobeDesign: finalPieceDesign,
        ...(idx === 0 && normalizeOrderAccessory(orderAccessory)
          ? { accessory: normalizeOrderAccessory(orderAccessory) }
          : {}),
        ...(sharedGroupId ? { combinedGroupId: sharedGroupId } : {}),
      };
    });

    setIsSaving(true);
    try {
      if (canUseDraft) {
        try {
          localStorage.removeItem(draftStorageKey);
        } catch {
          // Ignore storage error
        }
      }
      if (onSaveOrderBatch) {
        onSaveOrderBatch(
          batchPayloads,
          {
            existingClientId: isNewClient ? undefined : selectedClientId || undefined,
            name: newClientName.trim(),
            phone: normalizePhoneDigits(newClientPhone).trim(),
          },
          { printAfterSave }
        );
      } else {
        onSaveOrder(batchPayloads[0]);
        onClose();
      }
    } finally {
      window.setTimeout(() => setIsSaving(false), 500);
    }
  };

  const remainingTotal = Math.max(
    0,
    parseFloat((combinedTotalPrice - (Number(deposit) || 0)).toFixed(2))
  );

  return (
    <>
      <ModalShell
        isOpen={isOpen}
        onClose={handleAttemptClose}
        size="full"
        mobileFullScreen
        closeOnBackdropClick={false}
        headerTone="navy"
        icon={<Scissors className="w-5 h-5 text-amber-400" />}
        title={
          orderToEdit
            ? `تعديل طلب ثوب #${orderToEdit.orderNumber}`
            : isRepeatMode && templateOrder
              ? `إعادة تفصيل بمواصفات #${templateOrder.orderNumber}`
              : 'إنشاء طلب ثوب رجالي'
        }
        badge={
          isUrgent ? (
            <StatusBadge tone="rose" size="xs" icon={<Clock className="w-3 h-3" />}>
              مستعجل VIP
            </StatusBadge>
          ) : undefined
        }
        subtitle={`${shop.name?.trim().startsWith('مشغل') ? shop.name.trim() : `مشغل ${shop.name}`} · ${shop.city || 'الرياض'}`}
        headerActions={
          <>
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-white/10 border border-white/15 shrink-0">
              <button
                type="button"
                id="btn-thobe-mode-wizard"
                onClick={() => handleChangeEntryMode('wizard')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap min-h-[32px] ${
                  entryMode === 'wizard'
                    ? 'bg-[#806237] text-white shadow-2xs'
                    : 'text-[#D0DBE2] hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">التفصيل (5 خطوات)</span>
                <span className="sm:hidden">التفصيل (5)</span>
              </button>
              <button
                type="button"
                id="btn-thobe-mode-express"
                onClick={() => handleChangeEntryMode('express')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap min-h-[32px] ${
                  entryMode === 'express'
                    ? 'bg-[#806237] text-white shadow-2xs'
                    : 'text-[#D0DBE2] hover:text-white'
                }`}
              >
                <Zap className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">الوضع السريع</span>
                <span className="sm:hidden">سريع</span>
              </button>
            </div>

            {familyGroups.length > 0 && (
              <div className="inline-flex items-center gap-1 px-2 py-1 min-h-[36px] rounded-xl border border-white/20 bg-white/10 text-[#F0A85E] shrink-0">
                <Users className="w-3.5 h-3.5 shrink-0" />
                <select
                  aria-label="ربط بمجموعة عائلية"
                  value={selectedFamilyGroupId}
                  onChange={(e) => setSelectedFamilyGroupId(e.target.value)}
                  className="bg-transparent text-[11px] sm:text-xs font-black text-white focus:outline-none cursor-pointer max-w-[120px] sm:max-w-[160px]"
                >
                  <option value="" className="bg-[#244951] text-white">
                    بدون مجموعة عائلية
                  </option>
                  {familyGroups.map((g) => (
                    <option key={g.id} value={g.id} className="bg-[#244951] text-white">
                      مجموعة: {g.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <OrderUrgentHeaderToggle checked={isUrgent} onChange={setIsUrgent} />
          </>
        }
        bodyClassName={ORDER_MODAL_BODY_CLASS}
        footer={
          entryMode === 'express' ? (
            <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center justify-between sm:justify-start gap-3 text-sm tabular-nums">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#7A6B50] dark:text-[#A6B6C0] font-bold">
                    {pieces.length > 1 ? `${pieces.length} قطع · ` : ''}الإجمالي:
                  </span>
                  <strong className="text-base sm:text-lg font-black text-[#1E2B33] dark:text-white">
                    {combinedTotalPrice} {currencySymbol}
                  </strong>
                </div>
                <span className="text-[#CFDCE4] dark:text-[#345E67]" aria-hidden="true">·</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-[#7A6B50] dark:text-[#A6B6C0] font-bold">المتبقي:</span>
                  <strong className={`text-base font-black ${remainingTotal > 0 ? 'text-[#B55E24] dark:text-[#F0A85E]' : 'text-[#264B53] dark:text-[#A9B7C0]'}`}>
                    {remainingTotal} {currencySymbol}
                  </strong>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto sm:mr-auto">
                <Button
                  variant="outline"
                  size="lg"
                  onClick={handleAttemptClose}
                  className="min-h-[48px] px-4 shrink-0"
                >
                  إلغاء
                </Button>
                {onSaveOrderBatch && (
                  <Button
                    variant="luxury"
                    size="lg"
                    loading={isSaving}
                    onClick={() => handleSave(true)}
                    leftIcon={<Printer className="w-4 h-4" />}
                    title="حفظ وطباعة السند"
                    className="min-h-[48px] px-3.5 sm:px-4 shrink-0"
                  >
                    <span className="hidden sm:inline">حفظ وطباعة السند</span>
                    <span className="sm:hidden">طباعة</span>
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="lg"
                  id="btn-express-save-thobe"
                  loading={isSaving}
                  onClick={() => handleSave(false)}
                  leftIcon={<Check className="w-4 h-4 text-emerald-400 stroke-[2.5]" />}
                  className="min-h-[48px] flex-1 sm:flex-initial sm:px-7 font-black"
                >
                  {isEditingExisting
                    ? 'حفظ التعديلات'
                    : pieces.length > 1
                      ? `حفظ (${pieces.length} أثواب)`
                      : 'حفظ الطلب'}
                </Button>
              </div>
            </div>
          ) : (
            <OrderWizardFooter
              currentStep={currentStep}
              totalSteps={WIZARD_STEPS.length}
              currentLabel={WIZARD_STEPS[currentStep - 1]?.label}
              onBack={handleBack}
              onNext={handleNext}
              onSubmit={() => handleSave(false)}
              submitLabel="حفظ وتأكيد الطلب"
              submitButtonId="btn-save-thobe-order"
              nextVariant="luxury"
              submitVariant="primary"
              isSubmitting={isSaving}
              extraFinalActions={
                onSaveOrderBatch ? (
                  <Button
                    variant="outline"
                    size="md"
                    loading={isSaving}
                    onClick={() => handleSave(true)}
                    leftIcon={<Printer className="w-4 h-4" />}
                    className="hidden sm:inline-flex"
                  >
                    حفظ وطباعة السند
                  </Button>
                ) : undefined
              }
            />
          )
        }
      >
        {/* Horizontal Stepper only in Wizard Mode */}
        {entryMode === 'wizard' && (
          <OrderWizardStepper
            steps={WIZARD_STEPS}
            currentStep={currentStep}
            onStepClick={setCurrentStep}
            tone="amber"
            scrollRef={stepperScrollRef}
            activeStepBtnRef={activeStepBtnRef}
          />
        )}

        {/* Main Scrollable Viewport */}
        <div ref={viewportRef} className={ORDER_MODAL_VIEWPORT_CLASS}>
          {pendingDraft && (
            <div className="p-3.5 rounded-xl border border-[#1E2B33]/30 dark:border-[#345E67]/35 bg-[#1E2B33]/8 dark:bg-[#264B53]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start gap-2.5 min-w-0">
                <RotateCcw className="w-4 h-4 text-[#1E2B33] dark:text-[#A9B7C0] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-black text-[#1E2B33] dark:text-white">
                    توجد مسودة طلب غير محفوظة{pendingDraft.newClientName ? ` للعميل «${pendingDraft.newClientName}»` : ''}
                  </p>
                  <p className="text-[11px] text-[#7A6B50] dark:text-[#A6B6C0]">
                    هل تريد استكمال إدخال البيانات السابقة أو البدء بطلب جديد؟
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button variant="outline" size="sm" onClick={handleDiscardDraft}>
                  تجاهل
                </Button>
                <Button variant="primary" size="sm" onClick={handleRestoreDraft}>
                  استعادة المسودة
                </Button>
              </div>
            </div>
          )}

          {isRepeatMode && templateOrder && (
            <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-500/35 bg-amber-50/75 dark:bg-amber-950/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <RotateCcw className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-black text-amber-950 dark:text-amber-200">
                    إعادة تفصيل سريعة من الطلب #{templateOrder.orderNumber}
                  </p>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300/90 mt-0.5 truncate">
                    {garmentType} · {thobeDesignObject.collarName} · {thobeDesignObject.thobeColorName} · {fabricDetails}
                  </p>
                </div>
              </div>
              {entryMode === 'wizard' && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button variant="outline" size="sm" onClick={() => setCurrentStep(4)}>
                    السعر والمواعيد
                  </Button>
                  <Button variant="luxury" size="sm" onClick={() => setCurrentStep(5)}>
                    المراجعة والحفظ فوراً
                  </Button>
                </div>
              )}
            </div>
          )}

          {assistantPrefill && (
            <div className="p-3 rounded-xl border border-[#E08A3C]/35 bg-[#FFF8F1] dark:bg-[#1E2E36] text-xs font-bold text-[#763913] dark:text-[#F0A85E] flex items-center justify-between gap-2">
              <span>تم تجهيز هذه المسودة عبر مساعد غُرزة الذكي — راجع التفاصيل والمقاسات ثم اضغط «حفظ الطلب».</span>
            </div>
          )}

          {validationError && (
            <div id="guide-thobe-validation-alert" className="atelier-field-shake p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-500/40 rounded-xl text-rose-800 dark:text-rose-200 text-xs font-bold flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{validationError}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setValidationError(null);
                  clearSmartUiError('thobe_order_wizard');
                }}
                className="text-rose-600 dark:text-rose-400 hover:text-rose-900 dark:hover:text-white p-1 min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 flex items-center justify-center cursor-pointer shrink-0"
                aria-label="إغلاق التنبيه"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* ===================================================== */}
          {/* EXPRESS SINGLE-SCREEN MODE — Spacious & Touch-First   */}
          {/* ===================================================== */}
          {entryMode === 'express' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
              {/* Main Column: Client, Garment & Price, Measurements */}
              <div className="lg:col-span-7 xl:col-span-8 space-y-4 sm:space-y-5">
                {/* 1. Client Section */}
                <section id="guide-thobe-client-section" className={`${ORDER_MODAL_CARD_CLASS} p-4 sm:p-5 space-y-3.5`}>
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-[#E6EDF2] dark:border-[#345E67]">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-[#E08A3C]/14 text-[#B55E24] dark:text-[#F0A85E] flex items-center justify-center shrink-0">
                        <User className="w-4 h-4" />
                      </span>
                      <h3 className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-white">
                        1. العميل
                      </h3>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {!isNewClient && lastClientThobeOrder && !isEditingExisting && (
                        <button
                          type="button"
                          onClick={handleApplyLastClientOrderSpecs}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#1E2B33]/25 dark:border-[#345E67]/35 bg-[#1E2B33]/8 dark:bg-[#264B53]/35 text-[#1E2B33] dark:text-[#A9B7C0] text-xs font-black flex items-center gap-1.5 hover:bg-[#1E2B33]/14 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>استنساخ آخر طلب (#{lastClientThobeOrder.orderNumber})</span>
                        </button>
                      )}
                      <SegmentedTabs<'existing' | 'new'>
                        size="md"
                        value={isNewClient ? 'new' : 'existing'}
                        onChange={(val) => {
                          if (val === 'new') {
                            setIsNewClient(true);
                            setSelectedClientId('');
                            setClientQuery('');
                            setShowExpressClientEdit(true);
                          } else {
                            setIsNewClient(false);
                            setShowExpressClientEdit(false);
                          }
                        }}
                        items={[
                          { id: 'existing', label: 'عميل مسجل' },
                          { id: 'new', label: 'عميل جديد +' },
                        ]}
                      />
                    </div>
                  </div>

                  {!isNewClient && (
                    <div ref={clientSearchRef} className="relative">
                      <div className="relative">
                        <Search className="w-4 h-4 text-[#7B8B96] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={clientQuery}
                          onFocus={() => setIsClientDropdownOpen(true)}
                          onChange={(e) => {
                            setClientQuery(e.target.value);
                            setIsClientDropdownOpen(true);
                          }}
                          placeholder={`ابحث بالاسم أو الجوال (${clients.length})...`}
                          className="kh-input w-full min-h-[48px] pr-10 pl-3 font-bold text-sm"
                        />
                      </div>

                      {isClientDropdownOpen && (
                        <div className="absolute right-0 left-0 top-full mt-1.5 z-30 max-h-64 overflow-y-auto rounded-2xl border border-[#CFDCE4] dark:border-[#345E67] bg-white dark:bg-[#244951] shadow-xl divide-y divide-[#EDF2F6] dark:divide-[#345E67]">
                          {filteredClients.length === 0 ? (
                            <div className="p-4 text-center text-xs sm:text-sm text-[#7A6B50] dark:text-[#A6B6C0]">
                              لا يوجد عميل مطابق لـ "{clientQuery}"
                            </div>
                          ) : (
                            filteredClients.map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => {
                                  handleSelectClient(c.id);
                                  setShowExpressClientEdit(false);
                                }}
                                className={`w-full min-h-[54px] px-4 py-3 text-right flex items-center justify-between gap-3 hover:bg-[#EDF2F6] dark:hover:bg-[#1E313B] transition-colors cursor-pointer ${
                                  selectedClientId === c.id ? 'bg-[#EDF2F6] dark:bg-[#1E313B]' : ''
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="text-sm font-black text-[#1E2B33] dark:text-white truncate">
                                    {c.name}
                                  </div>
                                  <div className="text-xs text-[#7A6B50] dark:text-[#A6B6C0] flex items-center gap-1.5 mt-0.5">
                                    <span dir="ltr" className="tabular-nums">{c.phone || 'بدون جوال'}</span>
                                    {c.city && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>{c.city}</span>
                                      </>
                                    )}
                                  </div>
                                </div>
                                <span className="text-xs font-bold text-[#1E2B33] dark:text-[#A9B7C0] shrink-0">
                                  {c.measurements?.thobeFrontLength || c.measurements?.totalLength
                                    ? 'مقاسات محفوظة'
                                    : 'اختيار'}
                                </span>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Selected Client Summary Card (reduces field clutter when picked) */}
                  {!isNewClient && selectedClientId && newClientName.trim() && !showExpressClientEdit ? (
                    <div className={`p-3.5 ${ORDER_MODAL_INSET_CLASS} flex items-center justify-between gap-3`}>
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-white truncate">
                          {newClientName}
                        </div>
                        <div className="text-xs text-[#7A6B50] dark:text-[#A6B6C0] flex flex-wrap items-center gap-2">
                          <span dir="ltr" className="tabular-nums font-bold">
                            {newClientPhone || 'بدون جوال'}
                          </span>
                          {newClientCity && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{newClientCity}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowExpressClientEdit(true)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#D1BC8E] dark:border-[#345E67] bg-white dark:bg-[#244951] text-xs font-bold text-[#1E2B33] dark:text-[#A9B7C0] hover:border-[#8A6B3E] flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>تعديل</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-black text-[#1E2B33] dark:text-stone-200">
                            اسم العميل <span className="text-rose-600">*</span>
                          </label>
                          <input
                            type="text"
                            value={newClientName}
                            onChange={(e) => setNewClientName(e.target.value)}
                            placeholder="الاسم الكامل للعميل"
                            className="kh-input w-full min-h-[48px] px-3.5 text-sm font-bold"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-black text-[#1E2B33] dark:text-stone-200">
                            رقم الجوال
                          </label>
                          <input
                            type="tel"
                            dir="ltr"
                            value={newClientPhone}
                            onChange={(e) => setNewClientPhone(normalizePhoneDigits(e.target.value))}
                            placeholder="05XXXXXXXX"
                            className="kh-input w-full min-h-[48px] px-3.5 text-sm font-bold text-right tabular-nums"
                          />
                        </div>
                      </div>

                      {showExpressCityInput || newClientCity ? (
                        <div className="space-y-1.5">
                          <label className="block text-xs font-bold text-[#7A6B50] dark:text-[#A6B6C0]">
                            المدينة (اختياري)
                          </label>
                          <input
                            type="text"
                            value={newClientCity}
                            onChange={(e) => setNewClientCity(e.target.value)}
                            placeholder="المدينة"
                            className="kh-input w-full min-h-[46px] px-3.5 text-sm font-bold"
                          />
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowExpressCityInput(true)}
                          className="text-xs font-bold text-[#7A6B50] dark:text-[#A6B6C0] hover:text-[#1E2B33] dark:hover:text-white inline-flex items-center gap-1 cursor-pointer py-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>إضافة المدينة (اختياري)</span>
                        </button>
                      )}
                    </div>
                  )}
                </section>

                {/* 2. Thobe Pieces & Pricing Section (Large, Clean Rows) */}
                <section id="guide-thobe-fabric-section" className={`${ORDER_MODAL_CARD_CLASS} p-4 sm:p-5 space-y-4`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E6EDF2] dark:border-[#345E67]">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-[#E08A3C]/14 text-[#B55E24] dark:text-[#F0A85E] flex items-center justify-center shrink-0">
                        <Scissors className="w-4 h-4" />
                      </span>
                      <h3 className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-white">
                        2. القماش والسعر {pieces.length > 1 ? `(${pieces.length})` : ''}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleChangeEntryMode('wizard')}
                      className="min-h-[38px] px-3 rounded-xl text-xs font-black text-[#1E2B33] dark:text-[#A9B7C0] hover:bg-[#F5E9D0] dark:hover:bg-[#264B53] cursor-pointer transition-colors"
                    >
                      فتح المعاينة 2D ←
                    </button>
                  </div>

                  <div className="divide-y divide-[#E6EDF2] dark:divide-[#345E67]">
                    {pieces.map((piece, idx) => {
                      const isSpecsOpen = Boolean(expandedExpressPieceUids[piece.uid]);
                      const pieceCollar = COLLAR_STYLES.find(
                        (c) => c.id === (piece.thobeDesign.collarStyle || 'collar_turn_down')
                      );
                      const pieceCuff = CUFF_STYLES.find(
                        (c) => c.id === (piece.thobeDesign.cuffStyle || 'plain')
                      );
                      const piecePlacket = PLACKET_STYLES.find(
                        (pl) => pl.id === (piece.thobeDesign.placketStyle || 'hidden_zip')
                      );
                      const pieceAge: 'adult' | 'kids' =
                        piece.thobeDesign.ageCategory === 'kids' || piece.cutStyle.startsWith('kids')
                          ? 'kids'
                          : 'adult';
                      const otherColors = THOBE_COLORS.filter((c) => !c.isPopular);
                      const pieceFabObj =
                        piece.fabricSource === 'inventory'
                          ? fabrics.find((f) => f.id === piece.selectedFabricId)
                          : undefined;
                      const hasRegisteredColors =
                        resolveFabricColorTrackingMode(pieceFabObj) !== 'none';

                      return (
                        <div key={piece.uid} className={idx > 0 ? 'pt-5 mt-5 space-y-4' : 'space-y-4'}>
                          {pieces.length > 1 && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-black text-[#1E2B33] dark:text-[#F0A85E] tabular-nums">
                                قطعة #{idx + 1} · {piece.garmentType}
                              </span>
                              <div className="flex items-center gap-2">
                                {!isEditingExisting && (
                                  <button
                                    type="button"
                                    onClick={() => handleAddPiece(piece.uid)}
                                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#CFDCE4] dark:border-[#345E67] text-xs font-bold text-[#7A6B50] dark:text-[#F2F4F5] hover:bg-[#EDF2F6] dark:hover:bg-[#1E313B] flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>تكرار</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleRemovePiece(piece.uid)}
                                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#B94A58]/30 text-xs font-bold text-[#B94A58] dark:text-[#E87E8B] hover:bg-[#B94A58]/10 flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>حذف</span>
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Row A: Fabric Source + Fabric Select (Spacious, Full Labels) */}
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                            <div className="sm:col-span-4 space-y-1.5">
                              <label className="block text-xs font-black text-[#1E2B33] dark:text-stone-200">
                                مصدر القماش
                              </label>
                              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EDF2F6] dark:bg-[#141E26] border border-[#CFDCE4] dark:border-[#345E67]">
                                {[
                                  { id: 'inventory' as const, label: 'المخزون' },
                                  { id: 'client_provided' as const, label: 'من العميل' },
                                ].map((src) => {
                                  const active = piece.fabricSource === src.id;
                                  return (
                                    <button
                                      key={src.id}
                                      type="button"
                                      onClick={() => {
                                        if (idx === 0) {
                                          setFabricSource(src.id);
                                        } else {
                                          updatePiece(piece.uid, (p) => ({
                                            ...p,
                                            fabricSource: src.id,
                                          }));
                                        }
                                      }}
                                      className={`min-h-[40px] px-2 rounded-lg text-xs font-black transition-colors cursor-pointer ${
                                        active
                                          ? 'bg-[#1E2B33] text-white shadow-2xs'
                                          : 'text-[#7A6B50] dark:text-[#A6B6C0] hover:text-[#1E2B33] dark:hover:text-white'
                                      }`}
                                    >
                                      {src.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="sm:col-span-8 space-y-1.5">
                              <label className="block text-xs font-black text-[#1E2B33] dark:text-stone-200">
                                {piece.fabricSource === 'inventory' ? 'صنف القماش من المخزون' : 'وصف قماش العميل'}
                              </label>
                              {piece.fabricSource === 'inventory' ? (
                                <Select
                                  value={piece.selectedFabricId}
                                  onChange={(e) => handlePieceFabricSelection(piece.uid, e.target.value)}
                                  className="kh-input w-full min-h-[48px] px-3.5 text-sm font-bold"
                                >
                                  {fabrics.length === 0 ? (
                                    <option value="">لا توجد أقمشة</option>
                                  ) : (
                                    fabrics.map((f) => (
                                      <option key={f.id} value={f.id}>
                                        {f.name} (متاح: {f.quantity})
                                      </option>
                                    ))
                                  )}
                                </Select>
                              ) : (
                                <input
                                  type="text"
                                  value={piece.fabricDetails}
                                  onChange={(e) =>
                                    updatePiece(piece.uid, (p) => ({
                                      ...p,
                                      fabricDetails: e.target.value,
                                    }))
                                  }
                                  placeholder="مثال: سميراميس أبيض"
                                  className="kh-input w-full min-h-[48px] px-3.5 text-sm font-bold"
                                />
                              )}
                            </div>
                          </div>

                          {/* Row B: Price & Meters — Prominent Large Inputs + Comfortable Touch Presets */}
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                            <div className="sm:col-span-6 space-y-1.5">
                              <label className="block text-xs font-black text-[#1E2B33] dark:text-stone-200">
                                سعر التفصيل ({currencySymbol}) <span className="text-rose-600">*</span>
                              </label>
                              <div className="relative">
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  min="0"
                                  placeholder="0"
                                  value={piece.price}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    const parsed = raw === '' ? '' : Math.max(0, parseFloat(raw) || 0);
                                    updatePiece(piece.uid, (p) => ({ ...p, price: parsed }));
                                  }}
                                  className="kh-input w-full min-h-[52px] pl-14 pr-3.5 text-xl font-black tabular-nums text-center"
                                />
                                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#7A6B50] dark:text-[#A6B6C0] pointer-events-none">
                                  {currencySymbol}
                                </span>
                              </div>
                            </div>

                            <div className="sm:col-span-6 space-y-1.5">
                              {(() => {
                                const autoPieceMeters = calculateThobeFabricMeters({
                                  thobeFrontLength,
                                  chest,
                                  sleeveLength,
                                  thobeBottomWidth,
                                  unit,
                                  ageCategory: pieceAge,
                                  cutStyle: piece.cutStyle,
                                  fabricWidthCm: pieceFabObj?.fabricWidthCm,
                                });
                                const projectedBalance =
                                  piece.fabricSource === 'inventory' && pieceFabObj
                                    ? getProjectedInventoryBalance({
                                        fabric: pieceFabObj,
                                        colorId: piece.selectedColorId,
                                        colorName: piece.selectedColorName || piece.thobeDesign.thobeColorName,
                                        requestedMeters: Number(piece.fabricMeters) || 0,
                                        existingOrder: idx === 0 ? orderToEdit : null,
                                      })
                                    : null;
                                return (
                                  <>
                                    <div className="flex items-center justify-between gap-2">
                                      <label className="block text-xs font-black text-[#1E2B33] dark:text-stone-200">
                                        الأمتار المستهلكة
                                      </label>
                                      {!piece.isMetersManual ? (
                                        <span className="text-[11px] font-bold text-[#1E2B33] dark:text-[#A9B7C0] tabular-nums">
                                          تلقائي حسب المقاس ({autoPieceMeters} م)
                                        </span>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updatePiece(piece.uid, (p) => ({
                                              ...p,
                                              fabricMeters: autoPieceMeters,
                                              isMetersManual: false,
                                            }))
                                          }
                                          className="text-[11px] font-black text-[#E08A3C] hover:underline cursor-pointer tabular-nums"
                                        >
                                          تلقائي: {autoPieceMeters} م
                                        </button>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <input
                                        type="number"
                                        inputMode="decimal"
                                        step="0.25"
                                        min="0.5"
                                        max="20"
                                        value={piece.fabricMeters}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          if (val === '') {
                                            updatePiece(piece.uid, (p) => ({
                                              ...p,
                                              fabricMeters: '',
                                              isMetersManual: true,
                                            }));
                                          } else {
                                            const parsed = parseFloat(val);
                                            if (!Number.isNaN(parsed)) {
                                              updatePiece(piece.uid, (p) => ({
                                                ...p,
                                                fabricMeters: Math.max(0, parsed),
                                                isMetersManual: true,
                                              }));
                                            }
                                          }
                                        }}
                                        className="kh-input flex-1 min-w-[78px] min-h-[52px] px-2 text-lg font-black tabular-nums text-center"
                                      />
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        {[3, 3.5, 4.5].map((mVal) => (
                                          <button
                                            key={mVal}
                                            type="button"
                                            onClick={() =>
                                              updatePiece(piece.uid, (p) => ({
                                                ...p,
                                                fabricMeters: mVal,
                                                isMetersManual: true,
                                              }))
                                            }
                                            className={`min-h-[46px] min-w-[46px] px-2.5 rounded-xl border text-xs font-black cursor-pointer tabular-nums transition-colors ${
                                              Number(piece.fabricMeters) === mVal
                                                ? 'bg-[#1E2B33] text-white border-[#1E2B33] shadow-2xs'
                                                : 'bg-[#F0E2C6] dark:bg-[#141E26] text-[#7A6B50] dark:text-[#F2F4F5] border-[#D1BC8E] dark:border-[#345E67] hover:border-[#8A6B3E]'
                                            }`}
                                          >
                                            {mVal}م
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                    {projectedBalance && (
                                      <p
                                        className={`text-[11px] font-bold tabular-nums ${
                                          projectedBalance.isShortage
                                            ? 'text-rose-600 dark:text-rose-400'
                                            : 'text-emerald-700 dark:text-emerald-400'
                                        }`}
                                      >
                                        {projectedBalance.isShortage
                                          ? `عجز بالمخزون: متاح ${projectedBalance.effectiveAvailable} ${formatFabricUnitAr(projectedBalance.unit)}`
                                          : `المتبقي بالمخزون بعد الخصم: ${projectedBalance.remainingAfterSave} ${formatFabricUnitAr(projectedBalance.unit)}`}
                                      </p>
                                    )}
                                  </>
                                );
                              })()}
                            </div>
                          </div>

                          {/* Inventory-Registered Multi-Color Selector */}
                          {hasRegisteredColors && pieceFabObj && (
                            <InventoryFabricColorPicker
                              fabric={pieceFabObj}
                              selectedColorId={piece.selectedColorId}
                              selectedColorName={piece.selectedColorName || piece.thobeDesign.thobeColorName}
                              requestedMeters={Number(piece.fabricMeters) || 0}
                              onSelectColor={(col) => handlePieceInventoryColorSelection(piece.uid, col)}
                            />
                          )}

                          {/* Quick Color Swatches + Clean Tailoring Toggle Button */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                            {!hasRegisteredColors && (
                              <div className="flex items-center gap-2 flex-wrap">
                                {THOBE_POPULAR_COLORS.slice(0, 7).map((clr) => {
                                  const isSel =
                                    (piece.thobeDesign.thobeColor || '#FFFFFF').toLowerCase() ===
                                    clr.id.toLowerCase();
                                  return (
                                    <button
                                      key={clr.id}
                                      type="button"
                                      title={clr.shortName || clr.name}
                                      aria-label={clr.shortName || clr.name}
                                      onClick={() =>
                                        updatePiece(piece.uid, (p) => ({
                                          ...p,
                                          thobeDesign: applyThobeOptionChange(p.thobeDesign, {
                                            thobeColor: clr.id,
                                          }),
                                        }))
                                      }
                                      className={`w-9 h-9 rounded-full border transition-transform cursor-pointer flex items-center justify-center ${
                                        isSel
                                          ? 'ring-2 ring-[#E08A3C] ring-offset-2 dark:ring-offset-[#141E26] border-stone-600 scale-110'
                                          : 'border-stone-300 dark:border-[#345E67] hover:scale-105'
                                      }`}
                                      style={{ backgroundColor: clr.id }}
                                    />
                                  );
                                })}
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedExpressPieceUids((prev) => ({
                                  ...prev,
                                  [piece.uid]: !prev[piece.uid],
                                }))
                              }
                              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#141E26] hover:border-[#8A6B3E] text-xs font-bold text-[#1E2B33] dark:text-[#A9B7C0] flex items-center justify-between sm:justify-start gap-2 cursor-pointer transition-colors"
                            >
                              <span className="truncate">
                                {hasRegisteredColors && (piece.selectedColorName || piece.thobeDesign.thobeColorName)
                                  ? `${piece.selectedColorName || piece.thobeDesign.thobeColorName} · `
                                  : ''}
                                {pieceCollar?.shortName || pieceCollar?.name} · {pieceCuff?.shortName || pieceCuff?.name} · {piecePlacket?.shortName || piecePlacket?.name}
                              </span>
                              <span className="inline-flex items-center gap-1 shrink-0 font-black">
                                <span>{isSpecsOpen ? 'إخفاء' : 'تعديل التفصيل'}</span>
                                {isSpecsOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                              </span>
                            </button>
                          </div>

                          {isSpecsOpen && (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-3 border-t border-[#E6EDF2] dark:border-[#345E67] animate-in fade-in duration-150">
                              <div className="space-y-1">
                                <label className="block text-xs font-bold text-[#7A6B50] dark:text-[#A6B6C0]">
                                  الياقة
                                </label>
                                <Select
                                  value={piece.thobeDesign.collarStyle || 'collar_turn_down'}
                                  onChange={(e) =>
                                    updatePiece(piece.uid, (p) => ({
                                      ...p,
                                      thobeDesign: applyThobeOptionChange(p.thobeDesign, {
                                        collarStyle: e.target.value,
                                      }),
                                    }))
                                  }
                                  className="kh-input w-full min-h-[44px] px-3 text-xs sm:text-sm font-bold"
                                >
                                  {filterThobeOptions(COLLAR_STYLES, {
                                    ageCategory: pieceAge,
                                    showExtended: true,
                                    selectedId: piece.thobeDesign.collarStyle,
                                  }).visible.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.shortName || c.name}
                                    </option>
                                  ))}
                                </Select>
                              </div>

                              <div className="space-y-1">
                                <label className="block text-xs font-bold text-[#7A6B50] dark:text-[#A6B6C0]">
                                  الكبك
                                </label>
                                <Select
                                  value={piece.thobeDesign.cuffStyle || 'plain'}
                                  onChange={(e) =>
                                    updatePiece(piece.uid, (p) => ({
                                      ...p,
                                      thobeDesign: applyThobeOptionChange(p.thobeDesign, {
                                        cuffStyle: e.target.value,
                                      }),
                                    }))
                                  }
                                  className="kh-input w-full min-h-[44px] px-3 text-xs sm:text-sm font-bold"
                                >
                                  {CUFF_STYLES.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.shortName || c.name}
                                    </option>
                                  ))}
                                </Select>
                              </div>

                              <div className="space-y-1">
                                <label className="block text-xs font-bold text-[#7A6B50] dark:text-[#A6B6C0]">
                                  الجيب
                                </label>
                                <Select
                                  value={piece.thobeDesign.pocketStyle || 'hidden'}
                                  onChange={(e) =>
                                    updatePiece(piece.uid, (p) => ({
                                      ...p,
                                      thobeDesign: applyThobeOptionChange(p.thobeDesign, {
                                        pocketStyle: e.target.value,
                                      }),
                                    }))
                                  }
                                  className="kh-input w-full min-h-[44px] px-3 text-xs sm:text-sm font-bold"
                                >
                                  {POCKET_STYLES.map((pk) => (
                                    <option key={pk.id} value={pk.id}>
                                      {pk.shortName || pk.name}
                                    </option>
                                  ))}
                                </Select>
                              </div>

                              <div className="space-y-1">
                                <label className="block text-xs font-bold text-[#7A6B50] dark:text-[#A6B6C0]">
                                  الجبزور
                                </label>
                                <Select
                                  value={piece.thobeDesign.placketStyle || 'hidden_zip'}
                                  onChange={(e) =>
                                    updatePiece(piece.uid, (p) => ({
                                      ...p,
                                      thobeDesign: applyThobeOptionChange(p.thobeDesign, {
                                        placketStyle: e.target.value,
                                      }),
                                    }))
                                  }
                                  className="kh-input w-full min-h-[44px] px-3 text-xs sm:text-sm font-bold"
                                >
                                  {PLACKET_STYLES.map((pl) => (
                                    <option key={pl.id} value={pl.id}>
                                      {pl.shortName || pl.name}
                                    </option>
                                  ))}
                                </Select>
                              </div>

                              {!hasRegisteredColors && (
                                <div className="space-y-1">
                                  <label className="block text-xs font-bold text-[#7A6B50] dark:text-[#A6B6C0]">
                                    اللون
                                  </label>
                                  <Select
                                    value={piece.thobeDesign.thobeColor || '#FFFFFF'}
                                    onChange={(e) =>
                                      updatePiece(piece.uid, (p) => ({
                                        ...p,
                                        thobeDesign: applyThobeOptionChange(p.thobeDesign, {
                                          thobeColor: e.target.value,
                                        }),
                                      }))
                                    }
                                    className="kh-input w-full min-h-[44px] px-3 text-xs sm:text-sm font-bold"
                                  >
                                    <optgroup label="أساسية">
                                      {THOBE_POPULAR_COLORS.map((clr) => (
                                        <option key={clr.id} value={clr.id}>
                                          {clr.shortName || clr.name}
                                        </option>
                                      ))}
                                    </optgroup>
                                    <optgroup label="إضافية">
                                      {otherColors.map((clr) => (
                                        <option key={clr.id} value={clr.id}>
                                          {clr.shortName || clr.name}
                                        </option>
                                      ))}
                                    </optgroup>
                                  </Select>
                                </div>
                              )}

                              <div className="space-y-1 col-span-2 sm:col-span-1">
                                <label className="block text-xs font-bold text-[#7A6B50] dark:text-[#A6B6C0]">
                                  ملاحظة للخياط
                                </label>
                                <input
                                  type="text"
                                  value={piece.notes}
                                  onChange={(e) =>
                                    updatePiece(piece.uid, (p) => ({ ...p, notes: e.target.value }))
                                  }
                                  placeholder="ملاحظة خاصة بهذه القطعة"
                                  className="kh-input w-full min-h-[44px] px-3 text-xs sm:text-sm font-medium"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {!isEditingExisting && (
                    <button
                      type="button"
                      id="btn-add-extra-thobe-piece"
                      onClick={() => handleAddPiece()}
                      className="w-full min-h-[46px] px-4 py-2 rounded-xl border border-dashed border-[#1E2B33]/35 dark:border-[#345E67]/35 hover:bg-[#F5E9D0] dark:hover:bg-[#264B53] text-[#1E2B33] dark:text-[#A9B7C0] text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>إضافة ثوب آخر بنفس المقاسات</span>
                    </button>
                  )}
                </section>

                {/* 3. Measurements Section (2-Col Touch-Friendly on Mobile, Core 6 + Expandable Secondary) */}
                <section id="guide-thobe-measurements-section" className={`${ORDER_MODAL_CARD_CLASS} p-4 sm:p-5 space-y-3.5`}>
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-[#E6EDF2] dark:border-[#345E67]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-[#E08A3C]/14 text-[#B55E24] dark:text-[#F0A85E] flex items-center justify-center shrink-0">
                        <Ruler className="w-4 h-4" />
                      </span>
                      <h3 className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-white">
                        3. المقاسات
                      </h3>
                      <span className="px-2 py-0.5 rounded-md bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] text-[10.5px] font-black text-[#7E5514] dark:text-[#F4DC9F]">
                        القياس بـ: {unit === 'cm' ? 'سم' : 'إنش'}
                      </span>
                      <span className="text-xs font-bold text-[#7A6B50] dark:text-[#A9B7C0]">
                        ·{' '}
                        {measurementSource === 'client'
                          ? 'من ملف العميل'
                          : measurementSource === 'order'
                          ? 'من الطلب المرجعي'
                          : measurementSource === 'cleared'
                          ? 'مفرغة'
                          : 'افتراضية'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={
                          measurementSource === 'cleared'
                            ? handleRestoreDefaultMeasurements
                            : handleClearMeasurements
                        }
                        className="min-h-[40px] px-3 rounded-xl border border-[#D1BC8E] dark:border-[#345E67] text-xs font-bold text-[#7A6B50] dark:text-[#F2F4F5] hover:text-[#1E2B33] dark:hover:text-white cursor-pointer"
                      >
                        {measurementSource === 'cleared' ? 'تعبئة افتراضية' : 'تفريغ'}
                      </button>
                      <SegmentedTabs<'inch' | 'cm'>
                        size="md"
                        value={unit}
                        onChange={handleUnitToggle}
                        items={[
                          { id: 'inch', label: 'إنش' },
                          { id: 'cm', label: 'سم' },
                        ]}
                      />
                    </div>
                  </div>

                  {/* Primary 6 Measurements — Big, Easy-to-Tap 2-Column Mobile Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {[
                      { label: 'طول أمام', val: thobeFrontLength, setVal: setThobeFrontLength },
                      { label: 'الكتف', val: shoulder, setVal: setShoulder },
                      { label: 'طول الكم', val: sleeveLength, setVal: setSleeveLength },
                      { label: 'الصدر', val: chest, setVal: setChest },
                      { label: 'الرقبة', val: neck, setVal: setNeck },
                      { label: 'الكبك', val: wrist, setVal: setWrist },
                    ].map((f, i) => (
                      <div key={i} className="space-y-1.5">
                        <label className="block text-xs font-black text-[#1E2B33] dark:text-stone-200 truncate">
                          {f.label}
                        </label>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.5"
                          value={f.val}
                          onChange={(e) =>
                            f.setVal(e.target.value === '' ? '' : parseFloat(e.target.value))
                          }
                          className="kh-input w-full min-h-[48px] px-3 text-base sm:text-lg font-black tabular-nums text-center"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Secondary 3 Measurements + Notes Collapsible with Live Summary */}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowSecondaryMeasurements((prev) => !prev)}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#141E26] hover:border-[#8A6B3E] text-xs font-bold text-[#1E2B33] dark:text-[#A9B7C0] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="truncate tabular-nums">
                        {showSecondaryMeasurements
                          ? 'إخفاء المقاسات الإضافية والملاحظات'
                          : `خلف ${thobeBackLength || '—'} · خصر ${waist || '—'} · جلوة ${thobeBottomWidth || '—'}${
                              specialMeasurementNotes || customFields.length > 0 ? ' · ملاحظات' : ''
                            }`}
                      </span>
                      <span className="inline-flex items-center gap-1 shrink-0 font-black">
                        <span>{showSecondaryMeasurements ? 'إخفاء' : 'تعديل الباقي'}</span>
                        {showSecondaryMeasurements ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </span>
                    </button>

                    {showSecondaryMeasurements && (
                      <div className="mt-3 pt-3 border-t border-[#E6EDF2] dark:border-[#345E67] space-y-3 animate-in fade-in duration-150">
                        <div className="grid grid-cols-3 gap-2.5">
                          {[
                            { label: 'طول خلف', val: thobeBackLength, setVal: setThobeBackLength },
                            { label: 'الخصر', val: waist, setVal: setWaist },
                            { label: 'وسع الجلوة', val: thobeBottomWidth, setVal: setThobeBottomWidth },
                          ].map((f, i) => (
                            <div key={i} className="space-y-1">
                              <label className="block text-xs font-bold text-[#7A6B50] dark:text-[#A6B6C0] truncate">
                                {f.label}
                              </label>
                              <input
                                type="number"
                                inputMode="decimal"
                                step="0.5"
                                value={f.val}
                                onChange={(e) =>
                                  f.setVal(e.target.value === '' ? '' : parseFloat(e.target.value))
                                }
                                className="kh-input w-full min-h-[46px] px-2 text-base font-black tabular-nums text-center"
                              />
                            </div>
                          ))}
                        </div>

                        <textarea
                          rows={2}
                          value={specialMeasurementNotes}
                          onChange={(e) => setSpecialMeasurementNotes(e.target.value)}
                          placeholder="ملاحظات المقاس (مثال: ميلان كتف أيمن...)"
                          className="kh-input w-full min-h-[64px] p-3 text-xs sm:text-sm"
                        />

                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#7A6B50] dark:text-[#A6B6C0]">
                              قياسات مخصصة
                            </span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={handleAddCustomField}
                              leftIcon={<Plus className="w-3.5 h-3.5" />}
                            >
                              إضافة حقل
                            </Button>
                          </div>
                          {customFields.map((field) => (
                            <div key={field.id} className="flex items-center gap-2">
                              <input
                                type="text"
                                value={field.name}
                                onChange={(e) =>
                                  handleUpdateCustomField(field.id, { name: e.target.value })
                                }
                                placeholder="اسم القياس"
                                className="kh-input flex-1 min-h-[42px] px-3 text-xs font-bold"
                              />
                              <input
                                type="number"
                                step="0.5"
                                value={field.value}
                                onChange={(e) =>
                                  handleUpdateCustomField(field.id, {
                                    value: e.target.value === '' ? '' : parseFloat(e.target.value),
                                  })
                                }
                                placeholder="القيمة"
                                className="kh-input w-24 min-h-[42px] px-2 text-xs font-bold tabular-nums text-center"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveCustomField(field.id)}
                                className="min-h-[42px] min-w-[42px] flex items-center justify-center text-[#B94A58] hover:bg-[#B94A58]/10 rounded-xl cursor-pointer"
                                aria-label="حذف"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              </div>

              {/* Side / Checkout Column: Payment & Delivery Date */}
              <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-1">
                <section id="guide-thobe-payment-section" className={`${ORDER_MODAL_CARD_CLASS} p-4 sm:p-5 space-y-4`}>
                  <div className="flex items-center gap-2 pb-2.5 border-b border-[#E6EDF2] dark:border-[#345E67]">
                    <span className="w-7 h-7 rounded-lg bg-[#E08A3C]/14 text-[#B55E24] dark:text-[#F0A85E] flex items-center justify-center shrink-0">
                      <Wallet className="w-4 h-4" />
                    </span>
                    <h3 className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-white">
                      4. الدفع والتسليم
                    </h3>
                  </div>

                  {/* High-Contrast Total & Remaining Display */}
                  <div className={`p-3.5 ${ORDER_MODAL_INSET_CLASS} grid grid-cols-2 gap-3 tabular-nums`}>
                    <div>
                      <span className="text-[11px] text-[#7A6B50] dark:text-[#A6B6C0] font-bold block">
                        الإجمالي ({pieces.length} {pieces.length === 1 ? 'قطعة' : 'قطع'})
                      </span>
                      <strong className="text-xl font-black text-[#1E2B33] dark:text-white">
                        {combinedTotalPrice} <span className="text-xs font-bold">{currencySymbol}</span>
                      </strong>
                    </div>
                    <div className="text-left border-r border-[#CFDCE4] dark:border-[#2A3F4B] pr-3">
                      <span className="text-[11px] text-[#7A6B50] dark:text-[#A6B6C0] font-bold block">
                        المتبقي
                      </span>
                      <strong className={`text-xl font-black ${remainingTotal > 0 ? 'text-[#B55E24] dark:text-[#F0A85E]' : 'text-[#264B53] dark:text-[#A9B7C0]'}`}>
                        {remainingTotal} <span className="text-xs font-bold">{currencySymbol}</span>
                      </strong>
                    </div>
                  </div>

                  {/* Deposit Input + Large Quick-Select Buttons */}
                  <div className="space-y-2.5">
                    <label className="block text-xs font-black text-[#1E2B33] dark:text-stone-200">
                      العربون المستلم ({currencySymbol})
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      placeholder="0"
                      value={deposit}
                      disabled={hasExistingRecordedPayments}
                      readOnly={hasExistingRecordedPayments}
                      onChange={(e) => {
                        if (hasExistingRecordedPayments) return;
                        const val = e.target.value;
                        if (val === '') {
                          setDeposit('');
                        } else {
                          const parsed = parseFloat(val);
                          setDeposit(isNaN(parsed) ? '' : Math.max(0, parsed));
                        }
                      }}
                      className={`kh-input w-full min-h-[52px] px-3.5 text-xl font-black text-center text-[#264B53] dark:text-[#A9B7C0] tabular-nums ${
                        hasExistingRecordedPayments ? 'opacity-70 cursor-not-allowed' : ''
                      }`}
                    />
                    {!hasExistingRecordedPayments && combinedTotalPrice > 0 && (
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setDeposit(0)}
                          className={`min-h-[42px] px-2 rounded-xl border text-xs font-black transition-colors cursor-pointer ${
                            Number(deposit) === 0 || deposit === ''
                              ? 'bg-[#1E2B33] text-white border-[#1E2B33]'
                              : 'bg-[#F0E2C6] dark:bg-[#141E26] border-[#D1BC8E] dark:border-[#345E67] text-[#7A6B50] dark:text-[#F2F4F5]'
                          }`}
                        >
                          بدون (0)
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeposit(parseFloat((combinedTotalPrice * 0.5).toFixed(2)))}
                          className={`min-h-[42px] px-2 rounded-xl border text-xs font-black transition-colors cursor-pointer ${
                            Math.abs((Number(deposit) || 0) - combinedTotalPrice * 0.5) < 0.05
                              ? 'bg-[#1E2B33] text-white border-[#1E2B33]'
                              : 'bg-[#F0E2C6] dark:bg-[#141E26] border-[#D1BC8E] dark:border-[#345E67] text-[#1E2B33] dark:text-[#A9B7C0]'
                          }`}
                        >
                          نصف (50%)
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeposit(combinedTotalPrice)}
                          className={`min-h-[42px] px-2 rounded-xl border text-xs font-black transition-colors cursor-pointer ${
                            Math.abs((Number(deposit) || 0) - combinedTotalPrice) < 0.05
                              ? 'bg-[#264B53] text-white border-[#264B53]'
                              : 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-300'
                          }`}
                        >
                          كامل المبلغ
                        </button>
                      </div>
                    )}
                    {hasExistingRecordedPayments && (
                      <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300 leading-snug">
                        مقفل لوجود دفعات مسجلة؛ التعديل من شاشة التحصيل.
                      </p>
                    )}

                    {/* Payment Method Large Buttons */}
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      {[
                        { id: 'card', label: 'بطاقة', Icon: CreditCard },
                        { id: 'cash', label: 'كاش', Icon: Banknote },
                        { id: 'transfer', label: 'تحويل', Icon: Layers },
                      ].map((m) => {
                        const active = paymentMethod === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setPaymentMethod(m.id as any)}
                            className={`min-h-[46px] px-2.5 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#1E2B33] text-white border-[#1E2B33] shadow-2xs'
                                : 'bg-[#F0E2C6]/70 dark:bg-[#141E26] text-[#374151] dark:text-stone-300 border-[#D1BC8E] dark:border-[#345E67] hover:border-[#8A6B3E]'
                            }`}
                          >
                            <m.Icon className="w-4 h-4 shrink-0" />
                            <span>{m.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Received & Delivery Dates — Side-by-Side Clear Inputs with Duration & Validation */}
                  <div className="space-y-2.5 pt-3 border-t border-[#E6EDF2] dark:border-[#345E67]">
                    <OrderDatesFieldGroup
                      receivedDate={receivedDate}
                      deliveryDate={deliveryDate}
                      onChangeReceivedDate={setReceivedDate}
                      onChangeDeliveryDate={setDeliveryDate}
                      fittingDate={fittingDate}
                      onChangeFittingDate={setFittingDate}
                      showFittingDate={showExtraDates}
                      quickPresetDays={[3, 7, 10]}
                      compact
                    />

                    <button
                      type="button"
                      onClick={() => setShowExtraDates((prev) => !prev)}
                      className="min-h-[36px] text-xs font-bold text-[#7A6B50] dark:text-[#A6B6C0] hover:text-[#1E2B33] dark:hover:text-white flex items-center gap-1.5 cursor-pointer"
                    >
                      {showExtraDates ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      <span>{showExtraDates ? 'إخفاء موعد البروفة' : 'تعديل موعد البروفة (اختياري)'}</span>
                    </button>
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* ===================================================== */}
          {/* UNIFIED 5-STEP WIZARD MODE (MATCHES YALAK LAYOUT)     */}
          {/* ===================================================== */}
          {entryMode === 'wizard' && (
            <>
              {/* STEP 1: العميل والمقاسات */}
              {currentStep === 1 && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start animate-in fade-in duration-150">
                  <section id="guide-thobe-wizard-client-step" className={`lg:col-span-5 ${ORDER_MODAL_CARD_CLASS} space-y-4`}>
                    <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-[#E6EDF2] dark:border-[#345E67]">
                      <div className="min-w-0">
                        <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                          <User className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                          <span>الخطوة 1: بيانات العميل</span>
                        </h3>
                        <p className="text-xs text-stone-500 dark:text-[#A9B7C0] mt-0.5">
                          ابحث بالاسم أو الجوال لجلب المقاسات السابقة، أو سجّل عميلاً جديداً
                        </p>
                      </div>

                      <SegmentedTabs<'existing' | 'new'>
                        size="sm"
                        value={isNewClient ? 'new' : 'existing'}
                        onChange={(val) => {
                          if (val === 'new') {
                            setIsNewClient(true);
                            setSelectedClientId('');
                          } else {
                            setIsNewClient(false);
                          }
                        }}
                        items={[
                          { id: 'existing', label: `عميل مسجل (${clients.length})` },
                          { id: 'new', label: 'عميل جديد +' },
                        ]}
                      />
                    </div>

                    {!isNewClient ? (
                      <div className={`${ORDER_MODAL_INSET_CLASS} p-4 rounded-2xl space-y-3`}>
                        <label className="block text-xs font-bold text-stone-800 dark:text-stone-200">
                          بحث واختيار العميل من دفتر المشغل ({clients.length} عميل)
                        </label>
                        <div ref={clientSearchRef} className="relative">
                          <Search className="w-4 h-4 text-[#7B8B96] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={clientQuery}
                            onFocus={() => setIsClientDropdownOpen(true)}
                            onChange={(e) => {
                              setClientQuery(e.target.value);
                              setIsClientDropdownOpen(true);
                            }}
                            placeholder="اكتب اسم العميل أو رقم الجوال..."
                            className="kh-input pr-9 font-bold"
                          />
                          {isClientDropdownOpen && (
                            <div className="absolute right-0 left-0 top-full mt-1.5 z-30 max-h-60 overflow-y-auto rounded-xl border border-[#CFDCE4] dark:border-[#345E67] bg-white dark:bg-[#244951] shadow-xl divide-y divide-[#EDF2F6] dark:divide-[#345E67]">
                              {filteredClients.map((c) => (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => handleSelectClient(c.id)}
                                  className="w-full px-3.5 py-2.5 text-right flex items-center justify-between gap-2 hover:bg-[#EDF2F6] dark:hover:bg-[#1E313B] cursor-pointer"
                                >
                                  <span className="text-xs font-black text-[#1E2B33] dark:text-white">
                                    {c.name} — <span dir="ltr" className="tabular-nums">{c.phone}</span>
                                  </span>
                                  <span className="text-[11px] font-bold text-[#1E2B33] dark:text-[#A9B7C0]">
                                    اختيار
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {selectedClientId && (
                          <div className="space-y-2 pt-1">
                            <div className="flex items-center gap-3 text-xs text-stone-600 dark:text-stone-300">
                              <span className="flex items-center gap-1 font-semibold">
                                <Phone className="w-3.5 h-3.5 text-stone-400 dark:text-[#A9B7C0]" />
                                <span dir="ltr" className="tabular-nums">{newClientPhone || 'بدون هاتف'}</span>
                              </span>
                              {newClientCity && (
                                <span className="flex items-center gap-1 font-semibold">
                                  <MapPin className="w-3.5 h-3.5 text-stone-400 dark:text-[#A9B7C0]" />
                                  <span>{newClientCity}</span>
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 flex-wrap pt-1">
                              {lastClientThobeOrder && !isEditingExisting && (
                                <button
                                  type="button"
                                  onClick={handleApplyLastClientOrderSpecs}
                                  className="min-h-[38px] px-3 py-1 rounded-xl border border-[#264B53]/30 bg-[#264B53]/10 dark:bg-[#264B53]/30 text-[#1E2B33] dark:text-[#A9B7C0] text-xs font-black flex items-center gap-1.5 hover:bg-[#264B53]/20 transition-colors cursor-pointer"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>استنساخ آخر طلب (#{lastClientThobeOrder.orderNumber})</span>
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : null}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">اسم العميل *</label>
                        <input
                          type="text"
                          value={newClientName}
                          onChange={(e) => setNewClientName(e.target.value)}
                          placeholder="مثال: عبد الله بن فهد المنصور"
                          className="kh-input font-bold"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">رقم الجوال *</label>
                        <input
                          type="tel"
                          dir="ltr"
                          value={newClientPhone}
                          onChange={(e) => setNewClientPhone(e.target.value)}
                          placeholder="05XXXXXXXX"
                          className="kh-input font-bold text-right tabular-nums"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">المدينة / الحي</label>
                        <input
                          type="text"
                          value={newClientCity}
                          onChange={(e) => setNewClientCity(e.target.value)}
                          placeholder="مثال: الرياض - حي النخيل"
                          className="kh-input font-bold"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">ملاحظات العميل والتفضيلات</label>
                        <input
                          type="text"
                          value={newClientNotes}
                          onChange={(e) => setNewClientNotes(e.target.value)}
                          placeholder="تفضيلات العميل أو أوقات الاتصال"
                          className="kh-input font-bold"
                        />
                      </div>
                    </div>
                  </section>

                  <section id="guide-thobe-wizard-measurements-step" className={`lg:col-span-7 ${ORDER_MODAL_CARD_CLASS} space-y-4`}>
                    <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-[#E6EDF2] dark:border-[#345E67]">
                      <div className="min-w-0">
                        <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex flex-wrap items-center gap-2">
                          <Ruler className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                          <span>مقاسات الثوب</span>
                          <span className="px-2 py-0.5 rounded-md bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] text-[10.5px] font-black text-[#7E5514] dark:text-[#F4DC9F]">
                            القياس بـ: {unit === 'cm' ? 'سم' : 'إنش'}
                          </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            measurementSource === 'client'
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : measurementSource === 'order'
                              ? 'bg-[#1E2B33]/10 dark:bg-[#264B53]/40 text-[#1E2B33] dark:text-[#A9B7C0]'
                              : measurementSource === 'cleared'
                              ? 'bg-stone-100 dark:bg-[#22353E] text-stone-600 dark:text-stone-300'
                              : 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {measurementSource === 'client'
                            ? 'مستوردة من ملف العميل'
                            : measurementSource === 'order'
                            ? 'من الطلب المرجعي'
                            : measurementSource === 'cleared'
                            ? 'مفرغة — أدخل المقاسات'
                            : 'قياسات افتراضية مقترحة'}
                        </span>
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-[#A9B7C0] mt-0.5">
                        القياسات الأساسية المعتمدة بالدقة لضمان ملاءمة الثوب — التحويل بين الإنش والسم يتم تلقائياً
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={
                          measurementSource === 'cleared'
                            ? handleRestoreDefaultMeasurements
                            : handleClearMeasurements
                        }
                        className="text-xs font-bold text-[#7A6B50] dark:text-[#A6B6C0] hover:text-[#1E2B33] dark:hover:text-white underline cursor-pointer whitespace-nowrap"
                      >
                        {measurementSource === 'cleared' ? 'تعبئة افتراضية' : 'تفريغ الكل'}
                      </button>
                      <SegmentedTabs<'inch' | 'cm'>
                        size="sm"
                        value={unit}
                        onChange={handleUnitToggle}
                        items={[
                          { id: 'inch', label: 'إنش' },
                          { id: 'cm', label: 'سم' },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-[175px_1fr] gap-4 items-center">
                    <div className="rounded-2xl border border-dashed border-[#E08A3C]/50 dark:border-[#345E67] bg-[#FBF3E2]/90 dark:bg-[#0F1B22]/80 p-3 flex flex-col items-center justify-center">
                      <ThobeMeasurementGuideSVG
                        unitLabel={unit === 'inch' ? 'إنش' : 'سم'}
                        className="w-[152px] h-auto"
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-3.5">
                      {[
                        { label: 'طول الثوب (الأمام)', val: thobeFrontLength, setVal: setThobeFrontLength },
                        { label: 'طول الثوب (الخلف)', val: thobeBackLength, setVal: setThobeBackLength },
                        { label: 'الكتف', val: shoulder, setVal: setShoulder },
                        { label: 'طول الكم', val: sleeveLength, setVal: setSleeveLength },
                        { label: 'محيط الصدر', val: chest, setVal: setChest },
                        { label: 'الوسط / الخصر', val: waist, setVal: setWaist },
                        { label: 'دوران الرقبة', val: neck, setVal: setNeck },
                        { label: 'المعصم / الكبك', val: wrist, setVal: setWrist },
                        { label: 'وسع الجلوة (الأسفل)', val: thobeBottomWidth, setVal: setThobeBottomWidth },
                      ].map((f, i) => (
                        <div key={i} className="space-y-1.5">
                          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">{f.label}</label>
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.5"
                            value={f.val}
                            onChange={(e) =>
                              f.setVal(e.target.value === '' ? '' : parseFloat(e.target.value))
                            }
                            className="kh-input min-h-[44px] text-center font-black tabular-nums"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-stone-100 dark:border-[#334448]">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-stone-800 dark:text-stone-200">قياسات إضافية مخصصة</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleAddCustomField}
                        leftIcon={<Plus className="w-3.5 h-3.5" />}
                        className="text-amber-700 dark:text-amber-400"
                      >
                        إضافة حقل قياس
                      </Button>
                    </div>

                    {customFields.map((field) => (
                      <div key={field.id} className="flex flex-wrap sm:flex-nowrap items-center gap-2 mb-2">
                        <input
                          type="text"
                          value={field.name}
                          onChange={(e) => handleUpdateCustomField(field.id, { name: e.target.value })}
                          placeholder="اسم القياس"
                          className="kh-input flex-1 min-w-[140px] !min-h-[40px] !py-1.5 text-xs font-bold"
                        />
                        <input
                          type="number"
                          step="0.5"
                          value={field.value}
                          onChange={(e) =>
                            handleUpdateCustomField(field.id, {
                              value: e.target.value === '' ? '' : parseFloat(e.target.value),
                            })
                          }
                          placeholder="القيمة"
                          className="kh-input w-24 sm:w-32 !min-h-[40px] !py-1.5 text-xs font-bold tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomField(field.id)}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center text-rose-500 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-xl cursor-pointer shrink-0"
                          aria-label="حذف القياس الإضافي"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">ملاحظات القياس والبروفة</label>
                      <textarea
                        rows={2}
                        value={specialMeasurementNotes}
                        onChange={(e) => setSpecialMeasurementNotes(e.target.value)}
                        placeholder="مثال: ميلان بسيط في الكتف الأيمن"
                        className="kh-input !min-h-[72px] text-xs"
                      />
                    </div>
                  </section>
                </div>
              )}

              {/* STEP 3: القماش */}
              {currentStep === 3 && (
                <div id="guide-thobe-wizard-fabric-step" className={`${ORDER_MODAL_CARD_CLASS} space-y-4 animate-in fade-in duration-150`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6EDF2] dark:border-[#345E67]">
                    <div>
                      <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                        <Layers className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                        <span>الخطوة 3: القماش والمصدر</span>
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-[#A9B7C0] mt-0.5">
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
                      {isRepeatMode && sourceOrder?.fabricSource === 'inventory' && !hasTemplateFabricInStock && (
                        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-500/40 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                          <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          <span>
                            القماش السابق (<strong>{sourceOrder.fabricDetails}</strong>) غير متوفر بنفس المعرف. اختر القماش البديل أو حوّل لقماش العميل.
                          </span>
                        </div>
                      )}
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">اختيار القماش من مخزون المشغل</label>
                        <Select
                          value={selectedFabricId}
                          onChange={(e) => setSelectedFabricId(e.target.value)}
                          className="kh-input font-bold"
                        >
                          {fabrics.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name} ({f.color}) — المتوفر: {f.quantity} {formatFabricUnitAr(f.unit)}
                            </option>
                          ))}
                        </Select>
                      </div>

                      {currentFabricObj && (
                        <div className="p-3.5 bg-amber-50/75 dark:bg-amber-950/25 border border-[#E08A3C]/45 dark:border-amber-500/35 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950 dark:text-amber-200">
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <span
                              className="relative w-8 h-8 rounded-lg border border-[#E08A3C]/65 shadow-xs overflow-hidden shrink-0"
                              style={{ backgroundColor: primaryPiece.selectedColorHex || currentFabricObj.colorHex || '#FBF3E2' }}
                              aria-hidden="true"
                            >
                              <FabricWeaveTextureOverlay
                                kind={resolveFabricWeaveKind({
                                  name: currentFabricObj.name,
                                  category: currentFabricObj.category,
                                  composition: currentFabricObj.composition,
                                })}
                                opacity={0.34}
                              />
                            </span>
                            <div className="min-w-0 flex-1">
                              <span className="font-black block text-sm break-words">القماش المحدد: {currentFabricObj.name}</span>
                              <span className="text-amber-800 dark:text-amber-300 text-xs">
                                اللون: {primaryPiece.selectedColorName || currentFabricObj.color} · المكان: {currentFabricObj.location || 'المستودع الرئيسي'}
                              </span>
                            </div>
                          </div>
                          <div className="text-left font-black text-sm text-stone-900 dark:text-white shrink-0 tabular-nums">
                            {currentFabricObj.quantity} {formatFabricUnitAr(currentFabricObj.unit)} متوفرة
                          </div>
                        </div>
                      )}

                      {currentFabricObj && (
                        <InventoryFabricColorPicker
                          fabric={currentFabricObj}
                          selectedColorId={primaryPiece.selectedColorId}
                          selectedColorName={primaryPiece.selectedColorName || thobeDesign.thobeColorName}
                          requestedMeters={Number(fabricMeters) || 0}
                          onSelectColor={(col) => handlePieceInventoryColorSelection(primaryPiece.uid, col)}
                        />
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          {(() => {
                            const wizardAutoMeters = calculateThobeFabricMeters({
                              thobeFrontLength,
                              chest,
                              sleeveLength,
                              thobeBottomWidth,
                              unit,
                              ageCategory:
                                thobeDesign.ageCategory === 'kids' || cutStyle.startsWith('kids')
                                  ? 'kids'
                                  : 'adult',
                              cutStyle,
                              fabricWidthCm: currentFabricObj?.fabricWidthCm,
                            });
                            const wizardProjected =
                              fabricSource === 'inventory' && currentFabricObj
                                ? getProjectedInventoryBalance({
                                    fabric: currentFabricObj,
                                    colorId: primaryPiece.selectedColorId,
                                    colorName: primaryPiece.selectedColorName || thobeDesign.thobeColorName,
                                    requestedMeters: Number(fabricMeters) || 0,
                                    existingOrder: orderToEdit,
                                  })
                                : null;
                            return (
                              <>
                                <div className="flex items-center justify-between gap-2">
                                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                                    عدد الأمتار المستهلكة
                                  </label>
                                  {!primaryPiece.isMetersManual ? (
                                    <span className="text-[11px] font-bold text-[#1B5363] dark:text-[#9AC9D6] tabular-nums">
                                      تلقائي ({wizardAutoMeters} م)
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setFabricMeters(wizardAutoMeters, false)}
                                      className="text-[11px] font-black text-[#E08A3C] hover:underline cursor-pointer tabular-nums"
                                    >
                                      حساب تلقائي ({wizardAutoMeters} م)
                                    </button>
                                  )}
                                </div>
                                <input
                                  type="number"
                                  step="0.25"
                                  min="0.5"
                                  max="20"
                                  value={fabricMeters}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === '') {
                                      setFabricMeters('', true);
                                    } else {
                                      const parsed = parseFloat(val);
                                      if (!Number.isNaN(parsed)) setFabricMeters(Math.max(0, parsed), true);
                                    }
                                  }}
                                  className="kh-input font-bold tabular-nums"
                                />
                                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                                  {[3, 3.5, 4.5, 5].map((mVal) => (
                                    <button
                                      key={mVal}
                                      type="button"
                                      onClick={() => setFabricMeters(mVal, true)}
                                      className={`px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg text-[11px] font-bold cursor-pointer tabular-nums transition-colors ${
                                        Number(fabricMeters) === mVal
                                          ? 'bg-[#1B5363] text-white'
                                          : 'bg-[#EDF2F6] dark:bg-[#141E26] text-[#7A6B50] dark:text-[#A6B6C0] hover:bg-[#DCE5EC]'
                                      }`}
                                    >
                                      {mVal} م
                                    </button>
                                  ))}
                                </div>
                                {wizardProjected && (
                                  <p
                                    className={`text-xs font-bold tabular-nums ${
                                      wizardProjected.isShortage
                                        ? 'text-rose-600 dark:text-rose-400'
                                        : 'text-emerald-700 dark:text-emerald-400'
                                    }`}
                                  >
                                    {wizardProjected.isShortage
                                      ? `عجز بالمخزون: المتاح ${wizardProjected.effectiveAvailable} ${formatFabricUnitAr(wizardProjected.unit)}`
                                      : `المتبقي بالمخزون بعد الحفظ: ${wizardProjected.remainingAfterSave} ${formatFabricUnitAr(wizardProjected.unit)}`}
                                  </p>
                                )}
                              </>
                            );
                          })()}
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">مكان القماش بالمشغل</label>
                          <input
                            type="text"
                            value={fabricLocation}
                            onChange={(e) => setFabricLocation(e.target.value)}
                            placeholder="مثال: رف 3 - طاولة القص A"
                            className="kh-input font-bold"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">تفاصيل قماش العميل</label>
                        <input
                          type="text"
                          value={fabricDetails}
                          onChange={(e) => setFabricDetails(e.target.value)}
                          placeholder="مثال: قطن تيبو ياباني أصلي"
                          className="kh-input font-bold"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">أمتار قطعة العميل</label>
                          <input
                            type="number"
                            step="0.25"
                            min="0"
                            value={fabricMeters}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === '') {
                                setFabricMeters('');
                              } else {
                                const parsed = parseFloat(val);
                                if (!Number.isNaN(parsed)) setFabricMeters(Math.max(0, parsed));
                              }
                            }}
                            className="kh-input font-bold tabular-nums"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">مكان قماش العميل بالمشغل</label>
                          <input
                            type="text"
                            value={fabricLocation}
                            onChange={(e) => setFabricLocation(e.target.value)}
                            placeholder="علاقة رقم 12"
                            className="kh-input font-bold"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* STEP 2: الموديل والتصميم (الياقة، الأكمام، التطريز، والألوان) */}
              {currentStep === 2 && (() => {
                const activeWizardAge: 'adult' | 'kids' =
                  thobeDesign.ageCategory === 'kids' || cutStyle.startsWith('kids') ? 'kids' : 'adult';
                const wCollars = filterThobeOptions(COLLAR_STYLES, {
                  ageCategory: activeWizardAge,
                  showExtended: showExtendedDesignOptions,
                  selectedId: collarStyle,
                });
                const wSleeves = filterThobeOptions(THOBE_SLEEVE_STYLES, {
                  ageCategory: activeWizardAge,
                  showExtended: showExtendedDesignOptions,
                  selectedId: sleeveStyle,
                });
                const wCuffs = filterThobeOptions(CUFF_STYLES, {
                  ageCategory: activeWizardAge,
                  showExtended: showExtendedDesignOptions,
                  selectedId: cuffStyle,
                });
                const wPockets = filterThobeOptions(POCKET_STYLES, {
                  ageCategory: activeWizardAge,
                  showExtended: showExtendedDesignOptions,
                  selectedId: pocketStyle,
                });
                const wPlackets = filterThobeOptions(PLACKET_STYLES, {
                  ageCategory: activeWizardAge,
                  showExtended: showExtendedDesignOptions,
                  selectedId: placketStyle,
                });
                const wTextures = filterThobeOptions(FABRIC_TEXTURES, {
                  ageCategory: activeWizardAge,
                  showExtended: showExtendedDesignOptions,
                  selectedId: fabricTexture,
                });
                const wVisibleColors =
                  wizardColorCategory === 'popular'
                    ? (() => {
                        const selectedClr = THOBE_COLORS.find(
                          (c) => c.id.toLowerCase() === thobeColor.toLowerCase()
                        );
                        if (
                          selectedClr &&
                          !THOBE_POPULAR_COLORS.some(
                            (c) => c.id.toLowerCase() === selectedClr.id.toLowerCase()
                          )
                        ) {
                          return [selectedClr, ...THOBE_POPULAR_COLORS];
                        }
                        return THOBE_POPULAR_COLORS;
                      })()
                    : wizardColorCategory === 'all'
                    ? THOBE_COLORS
                    : THOBE_COLORS.filter((c) => c.category === wizardColorCategory);

                const selectedCollarName = COLLAR_STYLES.find((c) => c.id === collarStyle)?.shortName || thobeDesign.collarName;
                const selectedSleeveName = THOBE_SLEEVE_STYLES.find((s) => s.id === sleeveStyle)?.shortName || thobeDesign.sleeveName;
                const selectedCuffName = CUFF_STYLES.find((c) => c.id === cuffStyle)?.shortName || thobeDesign.cuffName;
                const selectedPocketName = POCKET_STYLES.find((p) => p.id === pocketStyle)?.shortName || thobeDesign.pocketName;
                const selectedPlacketName = PLACKET_STYLES.find((p) => p.id === placketStyle)?.shortName || thobeDesign.placketName;
                const selectedTextureName = FABRIC_TEXTURES.find((t) => t.id === fabricTexture)?.shortName || thobeDesign.fabricTextureName;
                const selectedColorName =
                  (fabricSource === 'inventory' && primaryPiece.selectedColorName) ||
                  thobeDesign.thobeColorName ||
                  THOBE_COLORS.find((c) => c.id.toLowerCase() === thobeColor.toLowerCase())?.name ||
                  thobeColor;
                const isWizardGroupVisible = (tab: 'collar_placket' | 'sleeves_pocket' | 'details' | 'fabric_color') =>
                  wizardShowAllDesign || wizardDesignTab === tab;

                return (
                  <div className="animate-in fade-in duration-150">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
                      <div className="lg:col-span-5 xl:col-span-5 lg:sticky lg:top-0 space-y-3 studio-svg-stage">
                        <React.Suspense fallback={<div className="w-full h-72 rounded-2xl atelier-shimmer" />}>
                          <LazySimple2DPreview
                            workshopType="thobe"
                            thobeOptions={deferredThobeDesign}
                            measurements={deferredLiveMeasurements}
                            title="معاينة تفصيل الثوب"
                            showSummary={true}
                            onPartClick={(part) => {
                              if (part === 'collar' || part === 'placket' || part === 'cut') {
                                setWizardDesignTab('collar_placket');
                              } else if (part === 'cuff' || part === 'pocket') {
                                setWizardDesignTab('sleeves_pocket');
                              } else if (part === 'fabric') {
                                setWizardDesignTab('fabric_color');
                              }
                            }}
                            onLightingChange={(mode) => updatePrimaryPieceDesign({ lighting: mode })}
                            onColorChange={
                              fabricSource === 'inventory' &&
                              resolveFabricColorTrackingMode(currentFabricObj) !== 'none'
                                ? undefined
                                : (colorHex, colorName) =>
                                    updatePrimaryPieceDesign({
                                      thobeColor: colorHex,
                                      thobeColorName: colorName,
                                    })
                            }
                            onSleeveStyleChange={(sleeveId, sleeveName) =>
                              updatePrimaryPieceDesign({ sleeveStyle: sleeveId as any, sleeveName })
                            }
                            onCuffStyleChange={(cuffId, cuffName) =>
                              updatePrimaryPieceDesign({ cuffStyle: cuffId, cuffName })
                            }
                            onAgeCategoryChange={(cat) =>
                              updatePrimaryPieceDesign({
                                ageCategory: cat,
                                cutStyle: cat === 'kids' ? 'kids_classic' : 'saudi_classic',
                                cutName: cat === 'kids' ? 'ثوب أطفال' : 'ثوب رجالي',
                              })
                            }
                          />
                        </React.Suspense>
                      </div>

                      <div className={`lg:col-span-7 xl:col-span-7 ${ORDER_MODAL_CARD_CLASS} !p-4 space-y-4`}>
                        <CustomizerCategoryBar
                          activeTab={wizardDesignTab}
                          onTabChange={(t) => setWizardDesignTab(t as 'collar_placket' | 'sleeves_pocket' | 'details' | 'fabric_color')}
                          showAllSections={wizardShowAllDesign}
                          onToggleShowAll={() => setWizardShowAllDesign((prev) => !prev)}
                          showExtendedOptions={showExtendedDesignOptions}
                          onToggleExtendedOptions={() => setShowExtendedDesignOptions((prev) => !prev)}
                          tabs={[
                            { id: 'collar_placket', label: 'الياقة والصدر' },
                            { id: 'sleeves_pocket', label: 'الأكمام والجيب' },
                            { id: 'details', label: 'التطريز والأزرار' },
                            { id: 'fabric_color', label: 'القماش واللون' },
                          ]}
                        />

                        {isWizardGroupVisible('collar_placket') && (
                          <div className="space-y-4">
                            <CustomizationSection
                              id="section-collar"
                              index={1}
                              title="الياقة"
                              activeValue={selectedCollarName}
                              actionSlot={
                                wCollars.hiddenCount > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => setShowExtendedDesignOptions(true)}
                                    className="text-[11px] font-bold text-[#B87542] dark:text-[#F0A85E] hover:underline cursor-pointer"
                                  >
                                    +{wCollars.hiddenCount} إضافية
                                  </button>
                                ) : undefined
                              }
                            >
                              <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 gap-2">
                                {wCollars.visible.map((c) => (
                                  <DesignOptionCard
                                    key={c.id}
                                    id={c.id}
                                    name={c.name}
                                    shortName={c.shortName}
                                    category="collar"
                                    selected={collarStyle === c.id}
                                    onClick={() => setCollarStyle(c.id)}
                                  />
                                ))}
                              </div>
                            </CustomizationSection>

                            <CustomizationSection
                              id="section-placket"
                              index={2}
                              title="الردة والسحاب"
                              activeValue={selectedPlacketName}
                              divided
                              actionSlot={
                                wPlackets.hiddenCount > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => setShowExtendedDesignOptions(true)}
                                    className="text-[11px] font-bold text-[#B87542] dark:text-[#F0A85E] hover:underline cursor-pointer"
                                  >
                                    +{wPlackets.hiddenCount} إضافي
                                  </button>
                                ) : undefined
                              }
                            >
                              <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 gap-2">
                                {wPlackets.visible.map((p) => (
                                  <DesignOptionCard
                                    key={p.id}
                                    id={p.id}
                                    name={p.name}
                                    shortName={p.shortName}
                                    category="placket"
                                    selected={placketStyle === p.id}
                                    onClick={() => setPlacketStyle(p.id)}
                                  />
                                ))}
                              </div>
                            </CustomizationSection>
                          </div>
                        )}

                        {isWizardGroupVisible('sleeves_pocket') && (
                          <div className={`space-y-4 ${wizardShowAllDesign ? 'pt-3.5 border-t border-[#E6EDF2] dark:border-[#345E67]' : ''}`}>
                            <CustomizationSection
                              id="section-sleeve"
                              index={3}
                              title="الأكمام"
                              activeValue={selectedSleeveName}
                              actionSlot={
                                wSleeves.hiddenCount > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => setShowExtendedDesignOptions(true)}
                                    className="text-[11px] font-bold text-[#B87542] dark:text-[#F0A85E] hover:underline cursor-pointer"
                                  >
                                    +{wSleeves.hiddenCount} إضافية
                                  </button>
                                ) : undefined
                              }
                            >
                              <div className="grid grid-cols-2 xs:grid-cols-3 gap-2">
                                {wSleeves.visible.map((s) => (
                                  <DesignOptionCard
                                    key={s.id}
                                    id={s.id}
                                    name={s.name}
                                    shortName={s.shortName}
                                    category="sleeve"
                                    selected={sleeveStyle === s.id}
                                    onClick={() => setSleeveStyle(s.id)}
                                  />
                                ))}
                              </div>
                            </CustomizationSection>

                            <CustomizationSection
                              id="section-cuff"
                              index={4}
                              title="الكبك والمعصم"
                              activeValue={selectedCuffName}
                              divided
                              actionSlot={
                                wCuffs.hiddenCount > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => setShowExtendedDesignOptions(true)}
                                    className="text-[11px] font-bold text-[#B87542] dark:text-[#F0A85E] hover:underline cursor-pointer"
                                  >
                                    +{wCuffs.hiddenCount} إضافي
                                  </button>
                                ) : undefined
                              }
                            >
                              <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 gap-2">
                                {wCuffs.visible.map((c) => (
                                  <DesignOptionCard
                                    key={c.id}
                                    id={c.id}
                                    name={c.name}
                                    shortName={c.shortName}
                                    category="cuff"
                                    selected={cuffStyle === c.id}
                                    onClick={() => setCuffStyle(c.id)}
                                  />
                                ))}
                              </div>
                            </CustomizationSection>

                            <CustomizationSection
                              id="section-pocket"
                              index={5}
                              title="جيب الصدر"
                              activeValue={selectedPocketName}
                              divided
                              actionSlot={
                                wPockets.hiddenCount > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => setShowExtendedDesignOptions(true)}
                                    className="text-[11px] font-bold text-[#B87542] dark:text-[#F0A85E] hover:underline cursor-pointer"
                                  >
                                    +{wPockets.hiddenCount} إضافي
                                  </button>
                                ) : undefined
                              }
                            >
                              <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 gap-2">
                                {wPockets.visible.map((p) => (
                                  <DesignOptionCard
                                    key={p.id}
                                    id={p.id}
                                    name={p.name}
                                    shortName={p.shortName}
                                    category="pocket"
                                    selected={pocketStyle === p.id}
                                    onClick={() => setPocketStyle(p.id)}
                                  />
                                ))}
                              </div>
                            </CustomizationSection>
                          </div>
                        )}

                        {isWizardGroupVisible('fabric_color') && (
                          <div className={`space-y-4 ${wizardShowAllDesign ? 'pt-3.5 border-t border-[#E6EDF2] dark:border-[#345E67]' : ''}`}>
                            <CustomizationSection
                              id="section-color"
                              index={6}
                              title="لون الثوب"
                              activeValue={selectedColorName}
                              activeColorHex={thobeColor}
                            >
                              {fabricSource === 'inventory' &&
                              currentFabricObj &&
                              resolveFabricColorTrackingMode(currentFabricObj) !== 'none' ? (
                                <InventoryFabricColorPicker
                                  fabric={currentFabricObj}
                                  selectedColorId={primaryPiece.selectedColorId}
                                  selectedColorName={primaryPiece.selectedColorName || thobeDesign.thobeColorName}
                                  requestedMeters={Number(fabricMeters) || 0}
                                  onSelectColor={(col) => handlePieceInventoryColorSelection(primaryPiece.uid, col)}
                                  title="الألوان المسجلة لهذا القماش في المخزون"
                                />
                              ) : (
                                <div className="space-y-2.5">
                                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                                    <button
                                      type="button"
                                      onClick={() => setWizardColorCategory('popular')}
                                      className={`px-2.5 min-h-[36px] sm:min-h-[30px] rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                        wizardColorCategory === 'popular'
                                          ? 'bg-[#1E2B33] dark:bg-[#E08A3C] text-white dark:text-[#141E26]'
                                          : 'bg-white dark:bg-[#141E26] border border-stone-200 dark:border-[#345E67] text-stone-700 dark:text-stone-200 hover:border-[#E08A3C]'
                                      }`}
                                    >
                                      الأساسية ({THOBE_POPULAR_COLORS.length})
                                    </button>
                                    {THOBE_COLOR_CATEGORIES.map((cat) => (
                                      <button
                                        key={cat.id}
                                        type="button"
                                        onClick={() => setWizardColorCategory(cat.id)}
                                        className={`px-2.5 min-h-[36px] sm:min-h-[30px] rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                          wizardColorCategory === cat.id
                                            ? 'bg-[#1E2B33] dark:bg-[#E08A3C] text-white dark:text-[#141E26]'
                                            : 'bg-white dark:bg-[#141E26] border border-stone-200 dark:border-[#345E67] text-stone-700 dark:text-stone-200 hover:border-[#E08A3C]'
                                        }`}
                                      >
                                        {cat.id === 'all' ? `الكل (${THOBE_COLORS.length})` : cat.name}
                                      </button>
                                    ))}
                                  </div>

                                  <ColorSwatchGrid
                                    presets={wVisibleColors.map((c) => ({
                                      id: c.id,
                                      hex: c.id,
                                      name: c.name,
                                      shortName: c.shortName,
                                      border: c.border,
                                    }))}
                                    selectedHex={thobeColor}
                                    onSelect={(hex) => setThobeColor(hex)}
                                  />
                                </div>
                              )}
                            </CustomizationSection>

                            <CustomizationSection
                              index={7}
                              title="ملمس القماش"
                              activeValue={selectedTextureName}
                              divided
                            >
                              <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 gap-2">
                                {wTextures.visible.map((t) => (
                                  <DesignOptionCard
                                    key={t.id}
                                    id={t.id}
                                    name={t.name}
                                    shortName={t.shortName}
                                    category="fabric"
                                    selected={fabricTexture === t.id}
                                    onClick={() => setFabricTexture(t.id)}
                                  />
                                ))}
                              </div>
                            </CustomizationSection>

                            <CustomizationSection index={8} title="إضاءة المعاينة" divided>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {THOBE_LIGHTING_MODES.map((lm) => (
                                  <OptionTile
                                    key={lm.id}
                                    selected={lighting === lm.id}
                                    tone="amber"
                                    onClick={() => setLighting(lm.id)}
                                    className="px-2.5 py-2 !min-h-[36px] flex items-center justify-center text-center"
                                  >
                                    <span className="text-[11px] font-black text-stone-900 dark:text-white">{lm.name}</span>
                                  </OptionTile>
                                ))}
                              </div>
                            </CustomizationSection>
                          </div>
                        )}
                        {isWizardGroupVisible('details') && (
                          <div className={`space-y-4 ${wizardShowAllDesign ? 'pt-3.5 border-t border-[#E6EDF2] dark:border-[#345E67]' : ''}`}>
                            <div className={`p-3.5 ${ORDER_MODAL_INSET_CLASS} rounded-2xl space-y-3`}>
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-black text-stone-900 dark:text-white flex items-center gap-1.5">
                                  <Tag className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                                  <span>تطريز شعار أو حرف العميل</span>
                                </span>
                                <label className="relative inline-flex items-center cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={hasEmbroidery}
                                    onChange={(e) => setHasEmbroidery(e.target.checked)}
                                    className="sr-only peer"
                                  />
                                  <div className="w-10 h-6 bg-stone-300 dark:bg-[#334448] rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600" />
                                </label>
                              </div>

                              {hasEmbroidery && (
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                                  <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-stone-700 dark:text-stone-300">الحرف أو الاسم المطرز</label>
                                    <input
                                      type="text"
                                      value={embroideryInitial}
                                      onChange={(e) => setEmbroideryInitial(e.target.value)}
                                      placeholder="مثال: M.R"
                                      className="kh-input !min-h-[40px] text-xs font-bold"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-stone-700 dark:text-stone-300">مكان التطريز</label>
                                    <Select
                                      value={embroideryPlacement}
                                      onChange={(e) => setEmbroideryPlacement(e.target.value as any)}
                                      className="kh-input !min-h-[40px] text-xs font-bold"
                                    >
                                      <option value="pocket">على جيب الصدر</option>
                                      <option value="cuff">على الكبك</option>
                                      <option value="collar">على الياقة</option>
                                    </Select>
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-stone-700 dark:text-stone-300 block">لون خيط التطريز</label>
                                    <AtelierColorPicker
                                      value={embroideryThreadColor}
                                      onChange={(hex) => setEmbroideryThreadColor(hex)}
                                      label="لون الخيط"
                                      showHex
                                      className="w-full justify-between"
                                    />
                                  </div>
                                </div>
                              )}
                            </div>

                            <CustomizationSection index={6} title="نوع الأزرار">
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {[
                                  { id: 'pearl', label: 'صدف طبيعي' },
                                  { id: 'bone', label: 'عظم كلاسيك' },
                                  { id: 'gold', label: 'ذهبي ملكي' },
                                  { id: 'silver', label: 'فضي مطفي' },
                                ].map((btn) => (
                                  <OptionTile
                                    key={btn.id}
                                    selected={buttonType === btn.id}
                                    tone="amber"
                                    onClick={() => setButtonType(btn.id as any)}
                                    className="p-2.5 !min-h-[40px] !text-center text-xs font-bold flex items-center justify-center"
                                  >
                                    {btn.label}
                                  </OptionTile>
                                ))}
                              </div>
                            </CustomizationSection>

                            <CustomizationSection index={7} title="كسرة الظهر" divided>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                {[
                                  { id: 'straight_plain', label: 'سادة بدون كسرة' },
                                  { id: 'single_inverted', label: 'كسرة واحدة مقلوبة' },
                                  { id: 'double_side', label: 'كسرتين جانبيتين' },
                                ].map((k) => (
                                  <OptionTile
                                    key={k.id}
                                    selected={backPleatStyle === k.id}
                                    tone="amber"
                                    onClick={() => setBackPleatStyle(k.id as any)}
                                    className="p-2.5 !min-h-[40px] !text-center text-xs font-bold flex items-center justify-center"
                                  >
                                    {k.label}
                                  </OptionTile>
                                ))}
                              </div>
                            </CustomizationSection>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* STEP 4: السعر والمواعيد */}
              {currentStep === 4 && (
                <div id="guide-thobe-wizard-payment-step" className={`${ORDER_MODAL_CARD_CLASS} space-y-4 animate-in fade-in duration-150`}>
                  <div className="pb-3 border-b border-[#E6EDF2] dark:border-[#345E67]">
                    <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      <span>الخطوة 4: السعر، الدفع، والمواعيد</span>
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-[#A9B7C0] mt-0.5">
                      حدد إجمالي السعر والعربون وطريقة الدفع ومواعيد التسليم
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                        {pieces.length > 1 ? 'سعر القطعة الأولى *' : 'إجمالي السعر *'}
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          placeholder="0"
                          value={primaryPiece.price}
                          onChange={(e) => {
                            const val = e.target.value;
                            const parsed = val === '' ? '' : Math.max(0, parseFloat(val) || 0);
                            updatePiece(primaryPiece.uid, (p) => ({ ...p, price: parsed }));
                          }}
                          className="kh-input pl-11 text-base font-black tabular-nums"
                        />
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-stone-500 dark:text-[#A9B7C0] font-bold">
                          {currencySymbol}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">العربون / المدفوع مقدماً</label>
                      <div className="relative">
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          placeholder="0"
                          value={deposit}
                          disabled={hasExistingRecordedPayments}
                          readOnly={hasExistingRecordedPayments}
                          onChange={(e) => {
                            if (hasExistingRecordedPayments) return;
                            const val = e.target.value;
                            if (val === '') {
                              setDeposit('');
                            } else {
                              const parsed = parseFloat(val);
                              setDeposit(isNaN(parsed) ? '' : Math.max(0, parsed));
                            }
                          }}
                          className={`kh-input pl-11 text-base font-black text-emerald-700 dark:text-emerald-400 tabular-nums ${
                            hasExistingRecordedPayments ? 'opacity-70 cursor-not-allowed' : ''
                          }`}
                        />
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-stone-500 dark:text-[#A9B7C0] font-bold">
                          {currencySymbol}
                        </span>
                      </div>
                      {!hasExistingRecordedPayments && combinedTotalPrice > 0 && (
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
                            onClick={() => setDeposit(parseFloat((combinedTotalPrice * 0.5).toFixed(2)))}
                            className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-[#F0E2C6] dark:bg-[#141E26] hover:bg-[#E5D4B0] text-[11px] font-bold text-[#1E2B33] dark:text-[#A9B7C0] cursor-pointer"
                          >
                            نصف (50%)
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeposit(combinedTotalPrice)}
                            className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                          >
                            كامل المبلغ
                          </button>
                        </div>
                      )}
                      {hasExistingRecordedPayments && (
                        <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                          مقفل لوجود دفعات مسجلة؛ التعديل من شاشة التحصيل وسندات القبض.
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">المبلغ المتبقي</label>
                      <div className="min-h-[44px] px-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/35 rounded-xl flex items-center justify-between text-base font-black text-amber-900 dark:text-amber-300 tabular-nums">
                        <span>{remainingTotal}</span>
                        <span className="text-xs font-bold text-amber-700 dark:text-amber-400">{currencySymbol}</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 pt-2">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">طريقة سداد الدفعة المقدمة</label>
                    <div className="grid grid-cols-1 xs:grid-cols-3 gap-2.5">
                      {[
                        { id: 'card', label: 'بطاقة / مدى' },
                        { id: 'cash', label: 'نقداً (كاش)' },
                        { id: 'transfer', label: 'تحويل بنكي' },
                      ].map((m) => (
                        <OptionTile
                          key={m.id}
                          selected={paymentMethod === m.id}
                          tone="amber"
                          onClick={() => setPaymentMethod(m.id as any)}
                          className="p-3 !text-center text-xs font-bold"
                        >
                          {m.label}
                        </OptionTile>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E6EDF2] dark:border-[#345E67]">
                    <OrderDatesFieldGroup
                      receivedDate={receivedDate}
                      deliveryDate={deliveryDate}
                      onChangeReceivedDate={setReceivedDate}
                      onChangeDeliveryDate={setDeliveryDate}
                      fittingDate={fittingDate}
                      onChangeFittingDate={setFittingDate}
                      showFittingDate
                      quickPresetDays={[3, 7, 10]}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">ملاحظات وتعليمات الخياط</label>
                    <textarea
                      rows={2}
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder="أي توجيهات إضافية للقص أو الخياطة..."
                      className="kh-input !min-h-[72px] text-xs"
                    />
                  </div>

                  <OptionalAccessorySection
                    value={orderAccessory}
                    onChange={setOrderAccessory}
                    currencySymbol={currencySymbol}
                    idPrefix="wizard-accessory"
                  />
                </div>
              )}

              {/* STEP 5: مراجعة الطلب */}
              {currentStep === 5 && (
                <div className={`${ORDER_MODAL_CARD_CLASS} space-y-4 animate-in fade-in duration-150`}>
                  <div className="pb-3 border-b border-[#E6EDF2] dark:border-[#345E67]">
                    <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                      <ClipboardCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>الخطوة 5: مراجعة الطلب وتأكيده</span>
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-[#A9B7C0] mt-0.5">
                      تأكد من صحة المقاسات والتصميم والحسابات قبل الاعتماد النهائي
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
                    <div className={`${ORDER_MODAL_INSET_CLASS} rounded-2xl p-3.5 flex flex-col items-center justify-center text-center overflow-hidden gap-2.5`}>
                      <div className="w-full h-56 flex items-center justify-center">
                        <React.Suspense fallback={<div className="w-full h-full rounded-xl atelier-shimmer" />}>
                          <LazySimple2DPreview
                            compact
                            compactLayout="showcase"
                            showSummary={false}
                            workshopType="thobe"
                            thobeOptions={deferredThobeDesign}
                            measurements={deferredLiveMeasurements}
                            title="معاينة نهائية"
                            className="w-full h-full"
                          />
                        </React.Suspense>
                      </div>
                      <div className="space-y-0.5">
                        <h4 className="font-extrabold text-sm sm:text-base text-stone-900 dark:text-white">{garmentType}</h4>
                        <p className="text-xs text-stone-500 dark:text-[#A6B6C0]">
                          {thobeDesignObject.collarName} · {thobeDesignObject.cuffName}
                        </p>
                      </div>
                    </div>

                    <div className="md:col-span-2 space-y-3 text-xs flex flex-col justify-between">
                      <div className={`p-3.5 ${ORDER_MODAL_INSET_CLASS} space-y-2`}>
                        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-dashed border-[#E08A3C]/40">
                          <span className="inline-flex items-center gap-1.5 text-stone-500 dark:text-[#A9B7C0] font-bold">
                            <User className="w-3.5 h-3.5 text-[#A07424] dark:text-[#F0A85E]" />
                            <span>العميل:</span>
                          </span>
                          <div className="flex items-center gap-2.5">
                            <strong className="text-stone-900 dark:text-white text-sm">{newClientName}</strong>
                            <button
                              type="button"
                              onClick={() => setCurrentStep(1)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#A65C1B] dark:text-[#F0A85E] hover:underline cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              تعديل
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-stone-500 dark:text-[#A9B7C0] font-bold">
                            <Phone className="w-3.5 h-3.5 text-[#A07424] dark:text-[#F0A85E]" />
                            <span>الجوال:</span>
                          </span>
                          <span dir="ltr" className="font-semibold text-stone-900 dark:text-white tabular-nums">{newClientPhone}</span>
                        </div>
                      </div>

                      {(() => {
                        const unitLabelAr = unit === 'cm' ? 'سم' : 'إنش';
                        return (
                          <div className={`p-3.5 ${ORDER_MODAL_INSET_CLASS} space-y-2`}>
                            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-dashed border-[#E08A3C]/40">
                              <span className="inline-flex items-center gap-1.5 text-stone-600 dark:text-[#DCE8EC] font-black">
                                <Ruler className="w-3.5 h-3.5 text-[#A07424] dark:text-[#F0A85E]" />
                                <span>المقاسات المعتمدة</span>
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#FBF3E2] dark:bg-[#14252C] border border-[#DECDA6] dark:border-[#2B434E] text-[#7E5514] dark:text-[#F4DC9F]">
                                  {unitLabelAr}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setCurrentStep(1)}
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#A65C1B] dark:text-[#F0A85E] hover:underline cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  تعديل
                                </button>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-stone-700 dark:text-stone-300 tabular-nums">
                              <div>الطول: <strong className="text-stone-900 dark:text-white">{thobeFrontLength || '—'}</strong></div>
                              <div>الكتف: <strong className="text-stone-900 dark:text-white">{shoulder || '—'}</strong></div>
                              <div>الكم: <strong className="text-stone-900 dark:text-white">{sleeveLength || '—'}</strong></div>
                              <div>الصدر: <strong className="text-stone-900 dark:text-white">{chest || '—'}</strong></div>
                              <div>الرقبة: <strong className="text-stone-900 dark:text-white">{neck || '—'}</strong></div>
                              <div>الكبك: <strong className="text-stone-900 dark:text-white">{wrist || '—'}</strong></div>
                            </div>
                          </div>
                        );
                      })()}

                      <div className={`p-3.5 ${ORDER_MODAL_INSET_CLASS} space-y-2 text-stone-700 dark:text-stone-300`}>
                        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-dashed border-[#E08A3C]/40">
                          <span className="inline-flex items-center gap-1.5 font-bold text-stone-500 dark:text-[#A9B7C0]">
                            <Scissors className="w-3.5 h-3.5 text-[#A07424] dark:text-[#F0A85E]" />
                            <span>القطع والقماش والمواعيد</span>
                          </span>
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => setCurrentStep(2)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#A65C1B] dark:text-[#F0A85E] hover:underline cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              تعديل التصميم
                            </button>
                            <button
                              type="button"
                              onClick={() => setCurrentStep(3)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#A65C1B] dark:text-[#F0A85E] hover:underline cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              تعديل القماش
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 pb-1 border-b border-dashed border-[#E08A3C]/25">
                          <span className="font-bold text-stone-500 dark:text-[#A9B7C0]">عدد القطع:</span>
                          <strong className="text-stone-900 dark:text-white tabular-nums">{pieces.length}</strong>
                        </div>
                        <div className="flex items-center justify-between gap-2 pb-1 border-b border-dashed border-[#E08A3C]/25">
                          <span className="inline-flex items-center gap-1.5 font-bold text-stone-500 dark:text-[#A9B7C0]">
                            <Layers className="w-3.5 h-3.5 text-[#A07424] dark:text-[#F0A85E]" />
                            <span>القماش:</span>
                          </span>
                          <strong className="text-stone-900 dark:text-white text-left">
                            {fabricSource === 'inventory' ? currentFabricObj?.name : fabricDetails} ({fabricMeters} متر)
                          </strong>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 tabular-nums">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            <span>تاريخ الاستلام: <strong className="text-stone-900 dark:text-white">{receivedDate}</strong></span>
                            {fittingDate && (
                              <>
                                <span className="text-[#D4DEE5] dark:text-[#3E5358]" aria-hidden="true">·</span>
                                <span>البروفة: <strong className="text-amber-700 dark:text-amber-400">{fittingDate}</strong></span>
                              </>
                            )}
                            <span className="text-[#D4DEE5] dark:text-[#3E5358]" aria-hidden="true">·</span>
                            <span>تاريخ التسليم: <strong className="text-[#1E2B33] dark:text-[#E08A3C]">{deliveryDate}</strong></span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setCurrentStep(4)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#A65C1B] dark:text-[#F0A85E] hover:underline cursor-pointer shrink-0"
                          >
                            <Edit3 className="w-3 h-3" />
                            تعديل المواعيد والسداد
                          </button>
                        </div>
                      </div>

                      <div className="p-4 bg-gradient-to-l from-[#FBF3E2] to-[#F2E6CF] dark:from-[#244951] dark:to-[#141E26] rounded-2xl border-2 border-[#E08A3C]/65 dark:border-[#E08A3C]/50 shadow-sm grid grid-cols-3 gap-2 text-center tabular-nums">
                        <div className="px-2 py-1 border-l border-dashed border-[#E08A3C]/45">
                          <span className="text-[#6E6557] dark:text-[#A6BAC4] block text-[11px] font-bold">الإجمالي</span>
                          <strong className="text-[#1E2B33] dark:text-white text-sm sm:text-base font-black">
                            {combinedTotalPrice} <span className="text-[11px]">{currencySymbol}</span>
                          </strong>
                        </div>
                        <div className="px-2 py-1 border-l border-dashed border-[#E08A3C]/45">
                          <span className="text-[#6E6557] dark:text-[#A6BAC4] block text-[11px] font-bold">المدفوع</span>
                          <strong className="text-emerald-700 dark:text-emerald-400 text-sm sm:text-base font-black">
                            {Number(deposit) || 0} <span className="text-[11px]">{currencySymbol}</span>
                          </strong>
                        </div>
                        <div className="px-2 py-1">
                          <span className="text-[#6E6557] dark:text-[#A6BAC4] block text-[11px] font-bold">المتبقي</span>
                          <strong className="text-[#A65C1B] dark:text-[#F4DC9F] text-sm sm:text-base font-black">
                            {remainingTotal} <span className="text-[11px]">{currencySymbol}</span>
                          </strong>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </ModalShell>

      <ConfirmDialogModal
        isOpen={showExitConfirm}
        title="هل تريد الخروج من إنشاء الطلب؟"
        description={
          canUseDraft
            ? 'سيتم حفظ مسودة مؤقتة لبياناتك عند الرجوع، أو يمكنك تجاهلها والخروج.'
            : 'قد تفقد البيانات التي أدخلتها إذا أغلقت النافذة الآن.'
        }
        confirmLabel="خروج وحذف المسودة"
        cancelLabel="متابعة إنشاء الطلب"
        variant="warning"
        emphasizeCancel
        onConfirm={() => {
          setShowExitConfirm(false);
          if (canUseDraft) {
            try {
              localStorage.removeItem(draftStorageKey);
            } catch {
              // Ignore storage error
            }
          }
          onClose();
        }}
        onCancel={() => setShowExitConfirm(false)}
      />
    </>
  );
};
