import React, { useState, useEffect, useMemo, useDeferredValue, useCallback, useTransition, useRef } from 'react';
import {
  ClipboardList,
  Search,
  Plus,
  Flame,
  AlertTriangle,
  X,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  Wallet,
  SlidersHorizontal,
  ScanLine,
  CheckCircle2,
  CheckSquare,
  Download,
  Clock,
  Sparkles,
} from 'lucide-react';
import { Order, OrderStatus, TailorShop, User, WorkshopType } from '../types';
import { getCurrencySymbol, formatCount, formatNumber } from '../utils/currency';
import { normalizeArabicText, prepareSearchMatcher } from '../utils/searchUtils';
import { calculateOrderFinancials } from '../utils/orderFinancials';
import { getOrdersTabState, setOrdersTabState } from '../utils/tabViewStateStore';
import {
  getDeliveryScheduleInfo,
  getOrderSortDefaultDirection,
  SortDirection,
  sortOrdersList,
  SortOrderKey,
} from '../utils/orderPresentation';
import { ConfirmDialogModal } from './ui/ConfirmDialogModal';
import {
  getQuickWhatsAppMessageForOrder,
  savePendingWhatsAppMessage,
  WhatsAppTemplateKey,
} from '../utils/whatsAppStorage';
import { normalizePhoneDigits } from '../utils/phoneUtils';
import { toast } from './ui/ToastNotification';
import { isYalakOrder } from '../data/yalakModels';
import { isShirtOrder } from '../data/shirtOptions';
import { isPantsOrder } from '../data/pantsOptions';
import { isSuitOrder } from '../data/suitOptions';
import { isNecktieOrder } from '../data/necktieOptions';
import { isShopFeatureEnabled } from '../utils/featureFlags';
import { isProductTypeEnabled, resolveOrderProductType } from '../utils/productTypes';
import { getShopProfile } from '../utils/authStorage';
import { hasStaffPermission, isTailorScopedToAssignedOrders } from '../utils/staffPermissions';
import { ensureOrderTrackingToken, buildOrderTrackingUrl } from '../utils/trackingUtils';
import { copyTextToClipboard } from '../utils/clipboard';
import { WhatsAppTemplateModal } from './WhatsAppTemplateModal';
import { OrderBarcodeModal } from './OrderBarcodeModal';
import { OrderScanLookupModal } from './OrderScanLookupModal';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import {
  OrderCardItem,
  OrderFinancialSnapshot,
  OrderScheduleSnapshot,
} from './OrderListItems';
import {
  buildOrderToFamilyGroupMap,
  FAMILY_GROUPS_CHANGE_EVENT,
} from '../utils/familyGroupStorage';
import {
  SegmentedTabs,
  Select,
  Button,
  EmptyState,
  MoneyDisplay,
} from './ui/DesignSystem';
import {
  AtelierCornerCrests,
  AtelierSilkThreadArc,
  AtelierTextileCrest,
} from './ui/AtelierCraftVectors';
import { SearchNoResultsSVG } from './ui/GhurzahAestheticArt';
import ordersTailoringHeroImg from '../assets/images/ghurza_orders_craft_4k_1798299654514.jpg';
import fabricEmptyAtelierImg from '../assets/images/ghurza_empty_atelier_4k_1798351353380.jpg';
import { lazyWithRetry } from '../utils/lazyWithRetry';

const LazyScrapFabricModal = lazyWithRetry(() =>
  import('./ScrapFabricModal').then((m) => ({ default: m.ScrapFabricModal }))
);

export type OrdersViewMode = 'cards' | 'table';
type StageFilterKey = 'all' | 'active' | 'new' | 'in_progress' | 'ready' | 'delivered' | 'cancelled';
type PaymentFilterKey = 'all' | 'due_balance' | 'partial_deposit' | 'paid';
type ProductFilterKey = 'all' | 'thobe' | 'yalak' | 'suit' | 'shirt' | 'pants' | 'necktie';

const SORT_STORAGE_KEY = 'khayt_orders_sort_by_v1';
const SORT_DIR_STORAGE_KEY = 'khayt_orders_sort_dir_v1';

const VALID_SORT_KEYS: SortOrderKey[] = [
  'smart_priority',
  'newest',
  'delivery_soon',
  'highest_due',
  'order_number',
  'client_name',
];

interface OrdersListProps {
  orders: Order[];
  shop?: TailorShop | null;
  currentUser?: User | null;
  workshopType?: WorkshopType;
  initialViewMode?: OrdersViewMode;
  onViewModeChange?: (mode: OrdersViewMode) => void;
  onOpenNewOrder: () => void;
  onEditOrder: (order: Order) => void;
  onRepeatOrder?: (order: Order) => void;
  onViewOrder?: (order: Order) => void;
  onDeleteOrder: (orderId: string) => void;
  onPrintOrderReceipt: (order: Order) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onOpenQuickPos?: (order: Order) => void;
  onScrapFabric?: (orderId: string, reason: string) => void;
  onUnscrapFabric?: (orderId: string) => void;
  onPreviewCustomerView?: (trackingToken: string) => void;
}

const OrdersListComponent: React.FC<OrdersListProps> = ({
  orders,
  shop,
  currentUser,
  workshopType: _workshopType = 'thobe',
  initialViewMode: _initialViewMode = 'cards',
  onViewModeChange: _onViewModeChange,
  onOpenNewOrder,
  onEditOrder,
  onRepeatOrder,
  onViewOrder,
  onDeleteOrder,
  onPrintOrderReceipt,
  onUpdateOrderStatus,
  onOpenQuickPos,
  onScrapFabric,
  onUnscrapFabric,
  onPreviewCustomerView,
}) => {
  const canDeleteOrders = hasStaffPermission(currentUser, 'orders.delete');
  const canCreateOrders = hasStaffPermission(currentUser, 'orders.create');
  const canReceivePayments = hasStaffPermission(currentUser, 'finance.payments');
  const isTailorAssignedScope = isTailorScopedToAssignedOrders(currentUser);
  const whatsappEnabled = isShopFeatureEnabled(shop, 'whatsappAlerts');
  const resolvedShop = useMemo(() => shop || getShopProfile(), [shop]);
  const workshopScopeId = resolvedShop?.id;
  const savedViewState = getOrdersTabState(workshopScopeId);
  const [isPendingTransition, startTransition] = useTransition();
  const [orderFamilyGroupMap, setOrderFamilyGroupMap] = useState<
    Record<string, { id: string; name: string }>
  >(() => (workshopScopeId ? buildOrderToFamilyGroupMap(workshopScopeId) : {}));

  useEffect(() => {
    if (!workshopScopeId) {
      setOrderFamilyGroupMap({});
      return;
    }
    const syncMap = () => setOrderFamilyGroupMap(buildOrderToFamilyGroupMap(workshopScopeId));
    syncMap();
    window.addEventListener(FAMILY_GROUPS_CHANGE_EVENT, syncMap);
    return () => window.removeEventListener(FAMILY_GROUPS_CHANGE_EVENT, syncMap);
  }, [workshopScopeId]);

  const [searchTerm, setSearchTerm] = useState(() => savedViewState?.searchTerm ?? '');
  const [productFilter, setProductFilter] = useState<ProductFilterKey>(
    () => savedViewState?.productFilter ?? 'all'
  );
  const [stageFilter, setStageFilter] = useState<StageFilterKey>(
    () => savedViewState?.stageFilter ?? 'all'
  );
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilterKey>(
    () => savedViewState?.paymentFilter ?? 'all'
  );
  const [overdueOnly, setOverdueOnly] = useState(() => savedViewState?.overdueOnly ?? false);
  const [dueAttentionOnly, setDueAttentionOnly] = useState(
    () => savedViewState?.dueAttentionOnly ?? false
  );
  const [urgentOnly, setUrgentOnly] = useState(() => savedViewState?.urgentOnly ?? false);

  const [sortBy, setSortByState] = useState<SortOrderKey>(() => {
    try {
      const saved = localStorage.getItem(SORT_STORAGE_KEY) as SortOrderKey | null;
      if (saved && VALID_SORT_KEYS.includes(saved)) return saved;
    } catch {
      // ignore storage errors
    }
    return 'smart_priority';
  });
  const [sortDirection, setSortDirectionState] = useState<SortDirection>(() => {
    try {
      const savedDir = localStorage.getItem(SORT_DIR_STORAGE_KEY) as SortDirection | null;
      if (savedDir === 'asc' || savedDir === 'desc') return savedDir;
    } catch {
      // ignore storage errors
    }
    return 'asc';
  });
  const setSortBy = useCallback((nextSort: SortOrderKey, customDir?: SortDirection) => {
    const resolvedDir = customDir ?? getOrderSortDefaultDirection(nextSort);
    startTransition(() => {
      setSortByState(nextSort);
      setSortDirectionState(resolvedDir);
    });
    try {
      localStorage.setItem(SORT_STORAGE_KEY, nextSort);
      localStorage.setItem(SORT_DIR_STORAGE_KEY, resolvedDir);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleSortDirection = useCallback(() => {
    const nextDir: SortDirection = sortDirection === 'asc' ? 'desc' : 'asc';
    startTransition(() => {
      setSortDirectionState(nextDir);
    });
    try {
      localStorage.setItem(SORT_DIR_STORAGE_KEY, nextDir);
    } catch {
      // ignore storage errors
    }
  }, [sortDirection]);

  const [showFiltersPanel, setShowFiltersPanel] = useState(
    () => savedViewState?.showFiltersPanel ?? false
  );
  const [barcodeModalOrder, setBarcodeModalOrder] = useState<Order | null>(null);
  const [isScanLookupOpen, setIsScanLookupOpen] = useState(false);
  const lastWorkshopScopeRef = React.useRef<string | undefined>(workshopScopeId);

  useEffect(() => {
    if (lastWorkshopScopeRef.current !== workshopScopeId) {
      lastWorkshopScopeRef.current = workshopScopeId;
      const saved = getOrdersTabState(workshopScopeId);
      setSearchTerm(saved?.searchTerm ?? '');
      setProductFilter(saved?.productFilter ?? 'all');
      setStageFilter(saved?.stageFilter ?? 'all');
      setPaymentFilter(saved?.paymentFilter ?? 'all');
      setOverdueOnly(saved?.overdueOnly ?? false);
      setDueAttentionOnly(saved?.dueAttentionOnly ?? false);
      setUrgentOnly(saved?.urgentOnly ?? false);
      setShowFiltersPanel(saved?.showFiltersPanel ?? false);
      return;
    }
    setOrdersTabState(
      {
        searchTerm,
        productFilter,
        stageFilter,
        paymentFilter,
        overdueOnly,
        dueAttentionOnly,
        urgentOnly,
        showFiltersPanel,
        collapsedGroupIds: {},
      },
      workshopScopeId
    );
  }, [
    workshopScopeId,
    searchTerm,
    productFilter,
    stageFilter,
    paymentFilter,
    overdueOnly,
    dueAttentionOnly,
    urgentOnly,
    showFiltersPanel,
  ]);

  const [openMenuOrderId, setOpenMenuOrderId] = useState<string | null>(null);
  const [currencySymbol, setCurrencySymbol] = useState(getCurrencySymbol());
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);
  const [orderToCancel, setOrderToCancel] = useState<Order | null>(null);
  const [orderToScrap, setOrderToScrap] = useState<Order | null>(null);
  const [orderToUnscrap, setOrderToUnscrap] = useState<Order | null>(null);
  const [whatsAppModalOrder, setWhatsAppModalOrder] = useState<Order | null>(null);
  const [whatsAppModalTemplate, setWhatsAppModalTemplate] = useState<WhatsAppTemplateKey | undefined>(
    undefined
  );
  const [copiedPhoneId, setCopiedPhoneId] = useState<string | null>(null);

  useEffect(() => {
    const onCurr = () => setCurrencySymbol(getCurrencySymbol());
    window.addEventListener('currencyChange', onCurr);
    return () => window.removeEventListener('currencyChange', onCurr);
  }, []);

  useEffect(() => {
    if (!openMenuOrderId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuOrderId(null);
      }
    };
    const onPointerDown = (e: MouseEvent | PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest('[data-order-menu]')) {
        setOpenMenuOrderId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [openMenuOrderId]);

  const todayStr = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const orderMetaById = useMemo(() => {
    const financials = new Map<string, OrderFinancialSnapshot>();
    const schedules = new Map<string, OrderScheduleSnapshot>();
    const repeatable = new Map<string, boolean>();
    for (let i = 0; i < orders.length; i++) {
      const o = orders[i];
      financials.set(o.id, calculateOrderFinancials(o));
      schedules.set(o.id, getDeliveryScheduleInfo(o.deliveryDate, o.status, todayStr));
      repeatable.set(o.id, !isNecktieOrder(o) && isProductTypeEnabled(resolvedShop, resolveOrderProductType(o)));
    }
    return { financials, schedules, repeatable };
  }, [orders, todayStr, resolvedShop]);

  const orderSearchIndex = useMemo(() => {
    const map = new Map<string, { fields: string[]; phoneDigits: string }>();
    for (let i = 0; i < orders.length; i++) {
      const order = orders[i];
      const rawFields: (string | undefined)[] = [
        order.orderNumber,
        order.clientName,
        order.garmentType,
        order.yalakDetails?.modelName,
        order.yalakDetails?.faceOneColorName,
        order.shirtDetails?.collarName,
        order.shirtDetails?.cuffName,
        order.shirtDetails?.fabricColorName,
        order.shirtDetails?.fabricTypeName,
        order.pantsDetails?.cutName,
        order.pantsDetails?.pocketName,
        order.pantsDetails?.waistClosureName,
        order.pantsDetails?.fabricColorName,
        order.pantsDetails?.fabricTypeName,
        order.necktieDetails?.productName,
        order.necktieDetails?.tieTypeLabel,
        order.necktieDetails?.colorName,
        order.necktieDetails?.material,
        order.necktieDetails?.patternName,
        order.fabricDetails,
        order.inventoryFabricName,
        order.fabricLocation,
        order.notes,
      ];
      if (order.suitDetails) {
        rawFields.push(
          'بدلة جاكيت بنطال صديري',
          order.suitDetails.jacket?.design?.collarName,
          order.suitDetails.jacket?.design?.fabricColorName,
          order.suitDetails.jacket?.design?.fabricTypeName,
          order.suitDetails.pants?.design?.cutName
        );
        if (order.suitDetails.hasVest) {
          rawFields.push(order.suitDetails.vest?.design?.collarName);
        }
      }
      const fields: string[] = [];
      for (let f = 0; f < rawFields.length; f++) {
        const val = rawFields[f];
        if (val) {
          const norm = normalizeArabicText(val);
          if (norm) fields.push(norm);
        }
      }
      map.set(order.id, {
        fields,
        phoneDigits: order.clientPhone ? normalizePhoneDigits(order.clientPhone).replace(/\D/g, '') : '',
      });
    }
    return map;
  }, [orders]);

  const summaryStats = useMemo(() => {
    let cNew = 0;
    let cProgress = 0;
    let cReady = 0;
    let cDelivered = 0;
    let cCancelled = 0;
    let cOverdue = 0;
    let cDueToday = 0;
    let cUrgent = 0;
    let cThobe = 0;
    let cYalak = 0;
    let cSuit = 0;
    let cShirt = 0;
    let cPants = 0;
    let cNecktie = 0;
    let cActiveThobe = 0;
    let cActiveYalak = 0;
    let cActiveSuit = 0;
    let cActiveShirt = 0;
    let cActivePants = 0;
    let cActiveNecktie = 0;
    let cDueOrders = 0;
    let totalRemaining = 0;

    for (const o of orders) {
      const yalak = isYalakOrder(o);
      const shirt = !yalak && isShirtOrder(o);
      const suit = !yalak && !shirt && isSuitOrder(o);
      const pants = !yalak && !shirt && !suit && isPantsOrder(o);
      const necktie = !yalak && !shirt && !suit && !pants && isNecktieOrder(o);
      if (yalak) cYalak++;
      else if (shirt) cShirt++;
      else if (suit) cSuit++;
      else if (pants) cPants++;
      else if (necktie) cNecktie++;
      else cThobe++;

      if (o.status === 'cancelled') {
        cCancelled++;
        continue;
      }

      const fin = orderMetaById.financials.get(o.id) || calculateOrderFinancials(o);
      const isDelivered = o.status === 'delivered';
      const dDateStr = (o.deliveryDate || '').slice(0, 10);

      if (!isDelivered) {
        if (yalak) cActiveYalak++;
        else if (shirt) cActiveShirt++;
        else if (suit) cActiveSuit++;
        else if (pants) cActivePants++;
        else if (necktie) cActiveNecktie++;
        else cActiveThobe++;
      }

      if (o.status === 'received') cNew++;
      if (o.status === 'cutting' || o.status === 'sewing' || o.status === 'fitting') cProgress++;
      if (o.status === 'ready') cReady++;
      if (isDelivered) cDelivered++;

      if (!isDelivered && dDateStr) {
        if (dDateStr < todayStr) cOverdue++;
        else if (dDateStr === todayStr) cDueToday++;
      }
      if (!isDelivered && o.isUrgent) cUrgent++;
      if (fin.remainingPrice > 0) {
        cDueOrders++;
        totalRemaining += fin.remainingPrice;
      }
    }

    return {
      all: orders.length,
      thobeCount: cThobe,
      yalakCount: cYalak,
      suitCount: cSuit,
      shirtCount: cShirt,
      pantsCount: cPants,
      necktieCount: cNecktie,
      activeThobes: cActiveThobe,
      activeYalaks: cActiveYalak,
      activeSuits: cActiveSuit,
      activeShirts: cActiveShirt,
      activePants: cActivePants,
      activeNeckties: cActiveNecktie,
      new: cNew,
      in_progress: cProgress,
      ready: cReady,
      delivered: cDelivered,
      cancelled: cCancelled,
      active: cNew + cProgress + cReady,
      overdue: cOverdue,
      dueToday: cDueToday,
      dueTodayOrOverdue: cOverdue + cDueToday,
      urgent: cUrgent,
      dueOrdersCount: cDueOrders,
      totalRemaining: Math.round(totalRemaining * 100) / 100,
    };
  }, [orders, orderMetaById.financials, todayStr]);

  const deferredSearchTerm = useDeferredValue(searchTerm);

  const filteredOrders = useMemo(() => {
    const matcher = prepareSearchMatcher(deferredSearchTerm);

    const list = orders.filter((order) => {
      if (productFilter === 'yalak' && !isYalakOrder(order)) return false;
      if (productFilter === 'shirt' && (isYalakOrder(order) || !isShirtOrder(order))) return false;
      if (productFilter === 'suit' && (isYalakOrder(order) || isShirtOrder(order) || !isSuitOrder(order))) return false;
      if (productFilter === 'pants' && (isYalakOrder(order) || isShirtOrder(order) || isSuitOrder(order) || !isPantsOrder(order))) return false;
      if (productFilter === 'necktie' && (isYalakOrder(order) || isShirtOrder(order) || isSuitOrder(order) || isPantsOrder(order) || !isNecktieOrder(order))) return false;
      if (productFilter === 'thobe' && (isYalakOrder(order) || isShirtOrder(order) || isSuitOrder(order) || isPantsOrder(order) || isNecktieOrder(order))) return false;

      if (matcher.hasQuery) {
        const entry = orderSearchIndex.get(order.id);
        if (!entry || !matcher.matchesNormalizedFields(entry.fields, entry.phoneDigits)) {
          return false;
        }
      }

      if (stageFilter === 'active' && (order.status === 'delivered' || order.status === 'cancelled')) {
        return false;
      }
      if (stageFilter === 'new' && order.status !== 'received') return false;
      if (
        stageFilter === 'in_progress' &&
        order.status !== 'cutting' &&
        order.status !== 'sewing' &&
        order.status !== 'fitting'
      ) {
        return false;
      }
      if (stageFilter === 'ready' && order.status !== 'ready') {
        return false;
      }
      if (stageFilter === 'delivered' && order.status !== 'delivered') return false;
      if (stageFilter === 'cancelled' && order.status !== 'cancelled') return false;

      const fin = orderMetaById.financials.get(order.id) || calculateOrderFinancials(order);
      if (paymentFilter === 'due_balance' && (order.status === 'cancelled' || fin.remainingPrice <= 0)) {
        return false;
      }
      if (
        paymentFilter === 'partial_deposit' &&
        (order.status === 'cancelled' || fin.totalPaid <= 0 || fin.remainingPrice <= 0)
      ) {
        return false;
      }
      if (paymentFilter === 'paid' && (order.status === 'cancelled' || !fin.isFullyPaid)) {
        return false;
      }

      if (overdueOnly) {
        const dDateStr = (order.deliveryDate || '').slice(0, 10);
        const isLate =
          order.status !== 'delivered' &&
          order.status !== 'cancelled' &&
          Boolean(dDateStr && dDateStr < todayStr);
        if (!isLate) return false;
      }

      if (dueAttentionOnly) {
        const dDateStr = (order.deliveryDate || '').slice(0, 10);
        const needsAttention =
          order.status !== 'delivered' &&
          order.status !== 'cancelled' &&
          Boolean(dDateStr && dDateStr <= todayStr);
        if (!needsAttention) return false;
      }

      if (urgentOnly && !order.isUrgent) return false;

      return true;
    });

    return sortOrdersList(list, sortBy, sortDirection, todayStr);
  }, [
    orders,
    orderSearchIndex,
    orderMetaById.financials,
    deferredSearchTerm,
    productFilter,
    stageFilter,
    paymentFilter,
    overdueOnly,
    dueAttentionOnly,
    urgentOnly,
    sortBy,
    sortDirection,
    todayStr,
  ]);

  const activeAdvancedCount =
    (productFilter !== 'all' ? 1 : 0) +
    (paymentFilter !== 'all' ? 1 : 0) +
    (overdueOnly ? 1 : 0) +
    (dueAttentionOnly ? 1 : 0);

  const hasActiveFilters =
    activeAdvancedCount > 0 ||
    urgentOnly ||
    stageFilter !== 'all' ||
    searchTerm.trim().length > 0;

  const resetAllFilters = useCallback(() => {
    setSearchTerm('');
    startTransition(() => {
      setProductFilter('all');
      setStageFilter('all');
      setPaymentFilter('all');
      setOverdueOnly(false);
      setDueAttentionOnly(false);
      setUrgentOnly(false);
    });
  }, []);

  const handleOpenOrder = useCallback(
    (order: Order) => {
      if (onViewOrder) onViewOrder(order);
      else onEditOrder(order);
    },
    [onViewOrder, onEditOrder]
  );

  const openBarcodeForOrder = useCallback((order: Order, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setOpenMenuOrderId(null);
    const trackingToken = ensureOrderTrackingToken(order);
    setBarcodeModalOrder(order.trackingToken === trackingToken ? order : { ...order, trackingToken });
  }, []);

  const copiedPhoneTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedPhoneTimerRef.current !== null) {
        window.clearTimeout(copiedPhoneTimerRef.current);
        copiedPhoneTimerRef.current = null;
      }
    };
  }, []);

  const handleCopyPhone = useCallback(async (order: Order, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!order.clientPhone?.trim()) return;
    const ok = await copyTextToClipboard(order.clientPhone.trim());
    if (ok) {
      setCopiedPhoneId(order.id);
      toast.success('تم نسخ رقم الجوال', order.clientName);
      if (copiedPhoneTimerRef.current !== null) {
        window.clearTimeout(copiedPhoneTimerRef.current);
      }
      copiedPhoneTimerRef.current = window.setTimeout(() => {
        copiedPhoneTimerRef.current = null;
        setCopiedPhoneId((prev) => (prev === order.id ? null : prev));
      }, 1800);
    } else {
      toast.error('تعذر النسخ التلقائي إلى الحافظة');
    }
  }, []);

  const handleCopyTrackingLink = useCallback(async (order: Order, e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenMenuOrderId(null);
    const trackingToken = ensureOrderTrackingToken(order);
    const url = buildOrderTrackingUrl(trackingToken);
    if (!url) {
      toast.error('تعذّر إنشاء رابط التتبع لهذا الطلب');
      return;
    }
    const ok = await copyTextToClipboard(url);
    if (ok) {
      toast.success('تم نسخ رابط متابعة الطلب للعميل', `#${order.orderNumber} · ${order.clientName}`);
    } else {
      toast.error('تعذر نسخ رابط التتبع تلقائياً');
    }
  }, []);

  const openTemplatesForOrder = useCallback(
    (order: Order, e?: React.MouseEvent, initialTemplate?: WhatsAppTemplateKey) => {
      if (e) e.stopPropagation();
      setOpenMenuOrderId(null);
      if (!whatsappEnabled) {
        toast.error('ميزة تنبيهات ورسائل واتساب غير مفعّلة في باقة المشغل الحالية');
        return;
      }
      const trackingToken = ensureOrderTrackingToken(order);
      const normalized = order.trackingToken === trackingToken ? order : { ...order, trackingToken };
      setWhatsAppModalTemplate(initialTemplate);
      setWhatsAppModalOrder(normalized);
    },
    [whatsappEnabled]
  );

  const handleQuickWhatsAppSend = useCallback(
    (order: Order, e: React.MouseEvent, preferredTemplate?: WhatsAppTemplateKey) => {
      e.stopPropagation();
      setOpenMenuOrderId(null);
      if (!whatsappEnabled) {
        toast.error('ميزة تنبيهات ورسائل واتساب غير مفعّلة في باقة المشغل الحالية');
        return;
      }
      if (!order.clientPhone?.trim()) {
        toast.error('لا يوجد رقم جوال مسجل لهذا العميل');
        return;
      }
      const trackingToken = ensureOrderTrackingToken(order);
      const normalized = order.trackingToken === trackingToken ? order : { ...order, trackingToken };
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const { label, message } = getQuickWhatsAppMessageForOrder(
          normalized,
          resolvedShop,
          preferredTemplate
        );
        savePendingWhatsAppMessage({
          orderId: normalized.id,
          orderNumber: normalized.orderNumber,
          clientName: normalized.clientName,
          clientPhone: normalized.clientPhone || '',
          message,
          templateLabel: label,
          workshopId: resolvedShop?.id,
        });
        toast.info(
          `لا يوجد اتصال بالإنترنت — تم حفظ رسالة (${label}) في صندوق انتظار الواتساب`,
          normalized.clientName
        );
        return;
      }
      // Open preview template modal instead of auto-sending externally
      setWhatsAppModalTemplate(preferredTemplate || 'invoice_summary');
      setWhatsAppModalOrder(normalized);
    },
    [whatsappEnabled, resolvedShop]
  );

  const handleToggleMenu = useCallback((orderId: string) => {
    setOpenMenuOrderId((prev) => (prev === orderId ? null : orderId));
  }, []);

  const handleCloseMenu = useCallback(() => {
    setOpenMenuOrderId(null);
  }, []);

  const activeGarmentHint = useMemo(() => {
    const parts: string[] = [];
    if (summaryStats.activeThobes > 0) parts.push(`${summaryStats.activeThobes} ثوب`);
    if (summaryStats.activeYalaks > 0) parts.push(`${summaryStats.activeYalaks} يلق`);
    if (summaryStats.activeSuits > 0) parts.push(`${summaryStats.activeSuits} بدلة`);
    if (summaryStats.activeShirts > 0) parts.push(`${summaryStats.activeShirts} قميص`);
    if (summaryStats.activePants > 0) parts.push(`${summaryStats.activePants} بنطال`);
    if (summaryStats.activeNeckties > 0) parts.push(`${summaryStats.activeNeckties} كرفتة`);
    return parts.length > 0 ? parts.join(' · ') : 'لا توجد طلبات نشطة حالياً';
  }, [summaryStats]);

  const stageTabs = useMemo<Array<{ id: StageFilterKey; label: string; count: number }>>(
    () => [
      { id: 'all', label: 'الكل', count: summaryStats.all },
      { id: 'active', label: 'النشطة', count: summaryStats.active },
      { id: 'new', label: 'استلام', count: summaryStats.new },
      { id: 'in_progress', label: 'قيد العمل', count: summaryStats.in_progress },
      { id: 'ready', label: 'جاهز', count: summaryStats.ready },
      { id: 'delivered', label: 'تم التسليم', count: summaryStats.delivered },
      { id: 'cancelled', label: 'ملغي', count: summaryStats.cancelled },
    ],
    [
      summaryStats.all,
      summaryStats.active,
      summaryStats.new,
      summaryStats.in_progress,
      summaryStats.ready,
      summaryStats.delivered,
      summaryStats.cancelled,
    ]
  );

  const activeSharePct = summaryStats.all > 0
    ? Math.min(100, Math.round((summaryStats.active / summaryStats.all) * 100))
    : 0;
  const readySharePct = summaryStats.active > 0
    ? Math.min(100, Math.round((summaryStats.ready / summaryStats.active) * 100))
    : 0;
  const dueOrdersSharePct = summaryStats.active > 0
    ? Math.min(100, Math.round((summaryStats.dueTodayOrOverdue / summaryStats.active) * 100))
    : 0;
  const unpaidOrdersSharePct = summaryStats.all > 0
    ? Math.min(100, Math.round((summaryStats.dueOrdersCount / summaryStats.all) * 100))
    : 0;

  const productFilterItems = useMemo(() => {
    const items: Array<{ id: ProductFilterKey; label: string; count: number }> = [
      { id: 'all', label: 'الكل', count: summaryStats.all },
    ];
    if (isProductTypeEnabled(resolvedShop, 'thobe') || summaryStats.thobeCount > 0) {
      items.push({ id: 'thobe', label: 'الأثواب', count: summaryStats.thobeCount });
    }
    if (isProductTypeEnabled(resolvedShop, 'yalak') || summaryStats.yalakCount > 0) {
      items.push({ id: 'yalak', label: 'اليلقات', count: summaryStats.yalakCount });
    }
    if (isProductTypeEnabled(resolvedShop, 'suit') || summaryStats.suitCount > 0) {
      items.push({ id: 'suit', label: 'البدلات', count: summaryStats.suitCount });
    }
    if (isProductTypeEnabled(resolvedShop, 'shirt') || summaryStats.shirtCount > 0) {
      items.push({ id: 'shirt', label: 'القمصان', count: summaryStats.shirtCount });
    }
    if (isProductTypeEnabled(resolvedShop, 'pants') || summaryStats.pantsCount > 0) {
      items.push({ id: 'pants', label: 'البناطيل', count: summaryStats.pantsCount });
    }
    if (summaryStats.necktieCount > 0) {
      items.push({ id: 'necktie', label: 'الكرفتات', count: summaryStats.necktieCount });
    }
    return items;
  }, [resolvedShop, summaryStats]);

  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [tableVisibleCount, setTableVisibleCount] = useState(40);

  useEffect(() => {
    setTableVisibleCount(40);
  }, [filteredOrders.length]);

  // Prune stale selections if orders change or get filtered out
  useEffect(() => {
    if (selectedOrderIds.length === 0) return;
    const validIds = new Set(orders.map((o) => o.id));
    setSelectedOrderIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [orders, selectedOrderIds.length]);

  const selectedIdSet = useMemo(() => new Set(selectedOrderIds), [selectedOrderIds]);

  const handleToggleSelectOrder = useCallback((orderId: string) => {
    setSelectedOrderIds((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]
    );
  }, []);

  const handleToggleSelectionMode = useCallback(() => {
    setSelectionMode((prev) => {
      if (prev) setSelectedOrderIds([]);
      return !prev;
    });
  }, []);

  const handleSelectAllFiltered = useCallback(() => {
    const filteredIds = filteredOrders.map((o) => o.id);
    const allSelected =
      filteredIds.length > 0 && filteredIds.every((id) => selectedIdSet.has(id));
    if (allSelected) {
      setSelectedOrderIds([]);
    } else {
      setSelectedOrderIds(filteredIds);
    }
  }, [filteredOrders, selectedIdSet]);

  const handleBatchStatusChange = useCallback(
    (nextStatus: OrderStatus) => {
      if (selectedOrderIds.length === 0) return;
      const targetLabel = ORDER_STATUS_CONFIG[nextStatus]?.label || nextStatus;
      let updatedCount = 0;
      for (const orderId of selectedOrderIds) {
        onUpdateOrderStatus(orderId, nextStatus);
        updatedCount++;
      }
      toast.success(`تم تحديث مرحلة (${updatedCount}) طلب إلى «${targetLabel}»`);
      setSelectedOrderIds([]);
      setSelectionMode(false);
    },
    [selectedOrderIds, onUpdateOrderStatus]
  );

  const handleExportOrdersCsv = useCallback(() => {
    if (filteredOrders.length === 0) {
      toast.error('لا توجد طلبات لتصديرها');
      return;
    }
    const escapeCell = (val: unknown) => {
      const str = String(val ?? '').replace(/\r?\n/g, ' ');
      return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };
    const headers = [
      'رقم الطلب',
      'العميل',
      'الجوال',
      'نوع القطعة',
      'القماش',
      'الأمتار',
      'الرف',
      'الحالة',
      'تاريخ الاستلام',
      'تاريخ التسليم',
      'الإجمالي',
      'المدفوع',
      'المتبقي',
    ];
    const rows = filteredOrders.map((ord) => {
      const fin = orderMetaById.financials.get(ord.id) || calculateOrderFinancials(ord);
      const statusLabel = ORDER_STATUS_CONFIG[ord.status]?.label || ord.status;
      return [
        `#${ord.orderNumber}`,
        ord.clientName,
        ord.clientPhone || '',
        ord.garmentType || '',
        ord.fabricDetails || '',
        ord.fabricMeters ?? '',
        ord.fabricLocation || '',
        statusLabel,
        ord.receivedDate || '',
        ord.deliveryDate || '',
        fin.totalPrice,
        fin.totalPaid,
        fin.remainingPrice,
      ]
        .map(escapeCell)
        .join(',');
    });
    const csvContent = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ghorzah-orders-${todayStr}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`تم تصدير (${filteredOrders.length}) طلب إلى ملف CSV`);
  }, [filteredOrders, orderMetaById.financials, todayStr]);



  const visibleTableOrders = useMemo(
    () =>
      filteredOrders.length > tableVisibleCount
        ? filteredOrders.slice(0, tableVisibleCount)
        : filteredOrders,
    [filteredOrders, tableVisibleCount]
  );

  return (
    <div className="space-y-5 sm:space-y-6 pb-8">
      {/* 1. Serene Luxury Atelier Orders Header (Full-Bleed Backdrop) */}
      <section
        aria-label="إدارة الطلبات والتفصيل"
        className="group atelier-hero-crown relative rounded-[22px] sm:rounded-[26px] overflow-hidden bg-[#141E26] border border-[#F0A85E]/52 text-white max-w-full"
      >
        <img
          src={ordersTailoringHeroImg}
          alt="طاولة قص وتفصيل الثياب الرجالية الفاخرة"
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.02] pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-l from-[#0E1A22]/94 via-[#152731]/78 to-[#141E26]/30"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D1820]/72 via-transparent to-[#0D1820]/18"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-10 w-64 h-64 rounded-full bg-[radial-gradient(circle,rgba(240,168,94,0.18)_0%,rgba(240,168,94,0.04)_48%,transparent_72%)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] z-20 atelier-gold-hairline opacity-95"
        />
        <AtelierSilkThreadArc className="pointer-events-none absolute inset-x-0 bottom-0 h-16 opacity-35 z-10" />
        <AtelierCornerCrests tone="gold" className="inset-3 opacity-80 z-20 hidden sm:block" />

        <div className="relative z-10 px-4 py-5 sm:px-7 sm:py-6 lg:px-8 lg:py-7 flex flex-col xl:flex-row xl:items-center justify-between gap-4 min-w-0 max-w-full">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
            <div className="atelier-medallion w-11 h-11 sm:w-[54px] sm:h-[54px] rounded-2xl bg-gradient-to-b from-[#2A535C] via-[#1B3841] to-[#102028] border border-[#F4BC78]/60 shadow-[inset_0_1px_0_rgba(255,246,224,0.34),0_12px_24px_-10px_rgba(0,0,0,0.65)] flex items-center justify-center shrink-0 text-[#F4BC78]">
              <AtelierTextileCrest className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>

            <div className="min-w-0 space-y-1">
              <h1 className="text-xl sm:text-2xl lg:text-[26px] font-black text-[#FFFDF8] tracking-tight leading-snug drop-shadow-[0_2px_10px_rgba(7,17,22,0.7)]">
                الطلبات والتفصيل
              </h1>
              <p className="text-xs sm:text-[14px] font-medium text-[#E4EEF1] leading-relaxed drop-shadow-[0_1px_4px_rgba(7,17,22,0.55)]">
                متابعة هادئة لمراحل التفصيل، مواعيد التسليم، والمدفوعات من لوحة واحدة
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full xl:w-auto xl:justify-end min-w-0 max-w-full">
            {canCreateOrders && (
              <Button
                id="btn-new-order-main"
                type="button"
                variant="luxury"
                size="lg"
                onClick={onOpenNewOrder}
                leftIcon={<Plus className="w-4 h-4 stroke-[2.5] shrink-0" />}
                className="col-span-2 sm:order-3 sm:w-auto min-h-[46px] px-5 atelier-gold-sheen border border-amber-200/50 shadow-[0_8px_18px_-8px_rgba(130,92,42,0.42)] whitespace-nowrap motion-reduce:transition-none"
              >
                <span>طلب جديد</span>
              </Button>
            )}

            <Button
              id="btn-orders-scan-barcode"
              type="button"
              variant="primary"
              size="md"
              onClick={() => setIsScanLookupOpen(true)}
              leftIcon={<ScanLine className="w-4 h-4 text-[#F4BC78] shrink-0" />}
              title="قراءة باركود أو رمز QR للطلب"
              className="atelier-royal-header-glass-btn sm:order-2 min-w-0 max-w-full min-h-[44px] px-2.5 sm:px-4 font-extrabold motion-reduce:transition-none"
            >
              <span className="truncate">فحص باركود</span>
            </Button>

            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={handleExportOrdersCsv}
              leftIcon={<Download className="w-4 h-4 text-[#F4BC78] shrink-0" />}
              title="تصدير الطلبات الظاهرة إلى ملف Excel / CSV"
              className="atelier-royal-header-glass-btn sm:order-1 min-w-0 max-w-full min-h-[44px] px-2.5 sm:px-4 font-extrabold motion-reduce:transition-none"
            >
              <span className="truncate">تصدير الجدول</span>
            </Button>
          </div>
        </div>
      </section>

      {isTailorAssignedScope && (
        <div
          role="status"
          className="rounded-2xl px-4 py-3 bg-[#FBF3E2] dark:bg-[#1A333A] border border-[#E08A3C]/45 dark:border-[#F0A85E]/35 flex flex-wrap items-center justify-between gap-2 text-right"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#264B53] text-[#F0A85E] flex items-center justify-center shrink-0">
              <ClipboardList className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs sm:text-[13px] font-black text-[#1E2B33] dark:text-[#F2F4F5]">
                الطلبات المسندة إليك فقط ({formatCount(orders.length)})
              </div>
              <p className="text-[11px] sm:text-xs text-[#6F6046] dark:text-[#B9C8CE] leading-relaxed">
                يمكنك استعراض تفاصيل التصميم والمقاسات وتحديث مراحل القص والخياطة والتجهيز للطلبات المسندة لحسابك.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 2. Calm Sculpted KPI Ribbon (4 Restful Interactive Metric Tiles) */}
      <section
        id="guide-orders-kpi-strip"
        aria-label="مؤشرات متابعة الطلبات"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        {/* KPI 1: قيد التفصيل النشطة */}
        <button
          type="button"
          onClick={() => {
            startTransition(() => {
              setDueAttentionOnly(false);
              setOverdueOnly(false);
              setStageFilter((prev) => (prev === 'active' ? 'all' : 'active'));
            });
          }}
          className={`group relative overflow-hidden min-w-0 rounded-2xl p-3.5 sm:px-5 sm:py-4.5 text-right border transition-all duration-200 motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#264B53] dark:focus-visible:outline-[#F0A85E] ${
            stageFilter === 'active'
              ? 'bg-[#E6ECEF]/45 dark:bg-[#264B53] border-[#264B53] dark:border-[#E08A3C]/65 shadow-[0_8px_22px_-12px_rgba(30,43,51,0.32)]'
              : 'bg-gradient-to-b from-[#FFFCF5] to-[#FBF3E2] dark:from-[#244951] dark:to-[#141E26] border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C]/65 dark:hover:border-[#F0A85E]/50 hover:-translate-y-0.5 shadow-[0_2px_10px_-6px_rgba(30,43,51,0.1)] dark:shadow-[0_4px_14px_-8px_rgba(0,0,0,0.4)]'
          }`}
        >
          {stageFilter === 'active' ? (
            <span aria-hidden="true" className="absolute top-0 inset-x-5 h-[2.5px] rounded-b-full bg-[#E08A3C] dark:bg-[#F0A85E]" />
          ) : (
            <span aria-hidden="true" className="pointer-events-none absolute top-0 inset-x-5 h-[1.5px] bg-gradient-to-l from-transparent via-[#E08A3C]/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          )}
          <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px] font-extrabold text-[#1E2B33] dark:text-[#F2F4F5] leading-snug">
            <span className="line-clamp-2">قيد التفصيل النشطة</span>
            <span className="w-8 h-8 rounded-xl bg-[#E6ECEF]/60 dark:bg-[#264B53]/40 border border-[#264B53]/20 dark:border-[#345E67]/25 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
              <Sparkles className="w-4 h-4 text-[#264B53] dark:text-[#F0A85E]" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between gap-2 min-w-0">
            <span className="text-[22px] sm:text-[30px] font-black ghorzah-kpi-num text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums leading-[1.2] py-0.5 truncate">
              {formatCount(summaryStats.active)}
            </span>
            {stageFilter === 'active' && (
              <span className="text-xs font-black text-[#A65C1B] dark:text-[#F0A85E] shrink-0">مصفّى</span>
            )}
          </div>
          <div className="mt-2.5 space-y-1.5">
            <div className="h-[3px] w-full rounded-full bg-[#F0E2C6] dark:bg-[#141E26] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-l from-[#1E2B33] to-[#264B53] dark:from-[#264B53] dark:to-[#E08A3C] transition-[width] duration-300"
                style={{ width: `${activeSharePct}%` }}
              />
            </div>
            <div className="text-xs font-semibold text-[#6F6046] dark:text-[#A9B7C0] leading-snug">
              {activeGarmentHint}
            </div>
          </div>
        </button>

        {/* KPI 2: تسليم اليوم والمتأخر */}
        <button
          type="button"
          onClick={() => {
            startTransition(() => {
              setOverdueOnly(false);
              setStageFilter('all');
              setDueAttentionOnly((v) => !v);
            });
          }}
          className={`group relative overflow-hidden min-w-0 rounded-2xl p-3.5 sm:px-5 sm:py-4.5 text-right border transition-all duration-200 motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B94A58] ${
            dueAttentionOnly
              ? 'bg-[#F7E7E1] dark:bg-[#B94A58]/20 border-[#B94A58] dark:border-[#E87E8B] shadow-[0_8px_22px_-12px_rgba(185,74,88,0.28)]'
              : summaryStats.overdue > 0
              ? 'bg-gradient-to-b from-[#FFFCF5] to-[#F7E7E1]/55 dark:from-[#244951] dark:to-[#1C2122] border-[#DFB1A6] dark:border-[#B94A58]/45 hover:border-[#B94A58] hover:-translate-y-0.5 shadow-[0_2px_10px_-6px_rgba(185,74,88,0.12)]'
              : 'bg-gradient-to-b from-[#FFFCF5] to-[#FBF3E2] dark:from-[#244951] dark:to-[#141E26] border-[#DECDA6] dark:border-[#345E67] hover:border-[#B87355]/60 hover:-translate-y-0.5 shadow-[0_2px_10px_-6px_rgba(30,43,51,0.1)] dark:shadow-[0_4px_14px_-8px_rgba(0,0,0,0.4)]'
          }`}
        >
          {dueAttentionOnly && (
            <span aria-hidden="true" className="absolute top-0 inset-x-5 h-[2.5px] rounded-b-full bg-[#B94A58]" />
          )}
          <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px] font-extrabold text-[#1E2B33] dark:text-[#F2F4F5] leading-snug">
            <span className="line-clamp-2">تسليم اليوم والمتأخر</span>
            <span
              className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                summaryStats.overdue > 0
                  ? 'bg-[#F7E7E1] dark:bg-[#B94A58]/20 border-[#DFB1A6] dark:border-[#B94A58]/35'
                  : 'bg-[#F5DCBB]/50 dark:bg-[#B87355]/20 border-[#E08A3C]/35'
              }`}
            >
              <Clock
                className={`w-4 h-4 ${
                  summaryStats.overdue > 0
                    ? 'text-[#B94A58] dark:text-[#E87E8B]'
                    : 'text-[#8E4F37] dark:text-[#E09F84]'
                }`}
              />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between gap-2 min-w-0">
            <span
              className={`text-[22px] sm:text-[30px] font-black ghorzah-kpi-num tabular-nums leading-[1.2] py-0.5 truncate ${
                summaryStats.overdue > 0
                  ? 'text-[#B94A58] dark:text-[#E87E8B]'
                  : 'text-[#1E2B33] dark:text-[#F2F4F5]'
              }`}
            >
              {formatCount(summaryStats.dueTodayOrOverdue)}
            </span>
            {dueAttentionOnly && (
              <span className="text-xs font-black text-[#B94A58] dark:text-[#E87E8B] shrink-0">مصفّى</span>
            )}
          </div>
          <div className="mt-2.5 space-y-1.5">
            <div className="h-[3px] w-full rounded-full bg-[#F0E2C6] dark:bg-[#141E26] overflow-hidden">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${
                  summaryStats.overdue > 0
                    ? 'bg-gradient-to-l from-[#B94A58] to-[#DFB1A6]'
                    : 'bg-gradient-to-l from-[#B87355] to-[#E08A3C]'
                }`}
                style={{ width: `${dueOrdersSharePct}%` }}
              />
            </div>
            <div className="text-xs font-semibold text-[#6F6046] dark:text-[#A9B7C0] leading-snug tabular-nums">
              {summaryStats.dueTodayOrOverdue > 0
                ? `متأخر ${summaryStats.overdue} · اليوم ${summaryStats.dueToday}`
                : 'كل الطلبات ضمن الموعد'}
            </div>
          </div>
        </button>

        {/* KPI 3: جاهز للاستلام */}
        <button
          type="button"
          onClick={() => {
            startTransition(() => {
              setDueAttentionOnly(false);
              setOverdueOnly(false);
              setStageFilter((prev) => (prev === 'ready' ? 'all' : 'ready'));
            });
          }}
          className={`group relative overflow-hidden min-w-0 rounded-2xl p-3.5 sm:px-5 sm:py-4.5 text-right border transition-all duration-200 motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#264B53] ${
            stageFilter === 'ready'
              ? 'bg-[#E6ECEF]/55 dark:bg-[#264B53]/80 border-[#264B53]/65 dark:border-[#E08A3C]/60 shadow-[0_8px_22px_-12px_rgba(30,43,51,0.3)]'
              : 'bg-gradient-to-b from-[#FFFCF5] to-[#FBF3E2] dark:from-[#244951] dark:to-[#141E26] border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C]/60 dark:hover:border-[#F0A85E]/50 hover:-translate-y-0.5 shadow-[0_2px_10px_-6px_rgba(30,43,51,0.08)] dark:shadow-[0_4px_14px_-8px_rgba(0,0,0,0.45)]'
          }`}
        >
          {stageFilter === 'ready' && (
            <span aria-hidden="true" className="absolute top-0 inset-x-5 h-[2.5px] rounded-b-full bg-[#E08A3C] dark:bg-[#F0A85E]" />
          )}
          <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px] font-extrabold text-[#1E2B33] dark:text-[#F2F4F5]">
            <span className="line-clamp-2">جاهز للاستلام</span>
            <span className="w-8 h-8 rounded-xl bg-[#E6ECEF]/70 dark:bg-[#264B53]/35 border border-[#264B53]/25 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
              <CheckCircle2 className="w-4 h-4 text-[#217860] dark:text-[#5CD1B0]" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between gap-2 min-w-0">
            <span className="text-[22px] sm:text-[30px] font-black ghorzah-kpi-num text-[#217860] dark:text-[#5CD1B0] tabular-nums leading-[1.2] py-0.5 truncate">
              {formatCount(summaryStats.ready)}
            </span>
            {stageFilter === 'ready' && (
              <span className="text-xs font-black text-[#A65C1B] dark:text-[#F0A85E] shrink-0">مصفّى</span>
            )}
          </div>
          <div className="mt-2.5 space-y-1.5">
            <div className="h-[3px] w-full rounded-full bg-[#F0E2C6] dark:bg-[#141E26] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-l from-[#264B53] to-[#E08A3C] transition-[width] duration-300"
                style={{ width: `${readySharePct}%` }}
              />
            </div>
            <div className="text-xs font-semibold text-[#6F6046] dark:text-[#A9B7C0] leading-snug">
              {summaryStats.ready > 0 ? 'اضغط لعرض الجاهز للتسليم' : 'لا توجد طلبات جاهزة'}
            </div>
          </div>
        </button>

        {/* KPI 4: متبقي للتحصيل */}
        <button
          type="button"
          onClick={() => {
            startTransition(() => {
              setPaymentFilter((prev) => (prev === 'due_balance' ? 'all' : 'due_balance'));
            });
          }}
          className={`group relative overflow-hidden min-w-0 rounded-2xl p-3.5 sm:px-5 sm:py-4.5 text-right border transition-all duration-200 motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B87355] ${
            paymentFilter === 'due_balance'
              ? 'bg-[#F5DCBB]/45 dark:bg-[#2B2418] border-[#E08A3C]/75 dark:border-[#F0A85E]/55 shadow-[0_8px_22px_-12px_rgba(224,138,60,0.28)]'
              : 'bg-gradient-to-b from-[#FFFCF5] to-[#FBF3E2] dark:from-[#244951] dark:to-[#141E26] border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C]/65 dark:hover:border-[#F0A85E]/50 hover:-translate-y-0.5 shadow-[0_2px_10px_-6px_rgba(30,43,51,0.08)] dark:shadow-[0_4px_14px_-8px_rgba(0,0,0,0.45)]'
          }`}
        >
          {paymentFilter === 'due_balance' && (
            <span aria-hidden="true" className="absolute top-0 inset-x-5 h-[2.5px] rounded-b-full bg-[#B87355] dark:bg-[#F0A85E]" />
          )}
          <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px] font-extrabold text-[#1E2B33] dark:text-[#F2F4F5]">
            <span className="line-clamp-2">متبقي للتحصيل</span>
            <span className="w-8 h-8 rounded-xl bg-[#F5DCBB]/65 dark:bg-[#F0A85E]/16 border border-[#E08A3C]/35 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
              <Wallet className="w-4 h-4 text-[#A65C1B] dark:text-[#F0A85E]" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between gap-1.5 min-w-0">
            <MoneyDisplay
              amount={summaryStats.totalRemaining}
              currency={currencySymbol}
              className="text-[20px] sm:text-[28px] lg:text-[30px] font-black ghorzah-kpi-num text-[#8E4F37] dark:text-[#E09F84] leading-[1.2] py-0.5 max-w-full overflow-hidden text-ellipsis"
              unitClassName="text-xs font-extrabold text-[#6F6046] dark:text-[#A9B7C0]"
            />
            {paymentFilter === 'due_balance' && (
              <span className="text-xs font-black text-[#8E4F37] dark:text-[#E09F84] shrink-0">مصفّى</span>
            )}
          </div>
          <div className="mt-2.5 space-y-1.5">
            <div className="h-[3px] w-full rounded-full bg-[#F0E2C6] dark:bg-[#141E26] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-l from-[#B87355] to-[#E08A3C] transition-[width] duration-300"
                style={{ width: `${unpaidOrdersSharePct}%` }}
              />
            </div>
            <div className="text-xs font-semibold text-[#6F6046] dark:text-[#A9B7C0] leading-snug tabular-nums">
              {summaryStats.dueOrdersCount > 0
                ? `${summaryStats.dueOrdersCount} طلب متبقي عليه دفعة`
                : 'جميع الطلبات مسددة'}
            </div>
          </div>
        </button>
      </section>

      {/* 3. Calm Search, Stage Tabs & View Switcher Command Surface */}
      <section
        aria-label="تصفية وعرض الطلبات"
        className="bg-gradient-to-b from-[#FFFCF5] to-[#FBF3E2] dark:from-[#244951] dark:to-[#141E26] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] divide-y divide-[#F0E2C6] dark:divide-[#345E67]/75 shadow-[0_3px_14px_-8px_rgba(30,43,51,0.08)] dark:shadow-[0_6px_18px_-10px_rgba(0,0,0,0.45)]"
      >
        {/* الصف 1: تبويبات المراحل + محول العرض */}
        <div className="px-4 py-3 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="overflow-x-auto no-scrollbar touch-pan-x -mx-1 px-1">
            <div className="flex flex-nowrap items-center gap-1.5 min-w-max">
              {stageTabs.map((tab) => {
                const isActive = stageFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => startTransition(() => setStageFilter(tab.id))}
                    className={`min-h-[44px] sm:min-h-[38px] px-3 sm:px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all duration-150 motion-reduce:transition-none cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#264B53] dark:focus-visible:outline-[#F0A85E] ${
                      isActive
                        ? 'bg-[#264B53] dark:bg-[#F0A85E] text-white dark:text-[#141E26] font-black shadow-[0_4px_12px_-4px_rgba(30,43,51,0.42)] dark:shadow-[0_4px_12px_-4px_rgba(240,168,94,0.4)]'
                        : 'text-[#1E2B33] dark:text-[#F2F4F5]/85 hover:bg-[#F0E2C6] dark:hover:bg-[#264B53]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-xs font-black tabular-nums px-1.5 py-0.5 rounded-md leading-none ${
                        isActive
                          ? 'bg-white/20 dark:bg-[#141E26]/15 text-white dark:text-[#141E26]'
                          : 'bg-[#F0E2C6] dark:bg-[#141E26] text-[#6F6046] dark:text-[#A9B7C0]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* الصف 2: البحث النظيف + تحديد متعدد + مستعجل + زر التصفية والترتيب */}
        <div className="px-4 py-3 sm:px-5 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div id="guide-orders-search-bar" className="relative w-full sm:w-auto sm:flex-1 sm:min-w-[220px]">
              <Search className="w-4 h-4 text-[#6F6046] dark:text-[#A9B7C0] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                data-atelier-search="true"
                placeholder="ابحث برقم الطلب، اسم العميل، الجوال، القماش، أو الرف..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && searchTerm) {
                    e.stopPropagation();
                    setSearchTerm('');
                  }
                }}
                className="kh-input w-full pl-12 pr-10 py-2 text-xs sm:text-[13px] min-h-[44px] bg-[#FFFCF5]! dark:bg-[#141E26]! border-[#D1BC8E]! dark:border-[#345E67]! focus:border-[#264B53]! dark:focus:border-[#F0A85E]!"
              />
              {searchTerm ? (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="مسح البحث"
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-11 h-11 rounded-lg text-[#6F6046] hover:text-[#1E2B33] dark:text-[#A9B7C0] dark:hover:text-white hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : (
                <kbd
                  aria-hidden="true"
                  className="hidden sm:inline-flex items-center justify-center absolute left-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-md bg-[#F0E2C6] dark:bg-[#264B53] text-xs font-black text-[#6F6046] dark:text-[#A9B7C0] border border-[#D1BC8E] dark:border-[#345E67] pointer-events-none"
                >
                  /
                </kbd>
              )}
            </div>

            {filteredOrders.length > 0 && (
              <button
                type="button"
                onClick={handleToggleSelectionMode}
                aria-pressed={selectionMode}
                className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectionMode
                    ? 'bg-[#264B53] dark:bg-[#F0A85E] text-white dark:text-[#141E26] border-[#264B53] dark:border-[#F0A85E]'
                    : 'bg-[#FFFCF5] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#F2F4F5] border-[#D1BC8E] dark:border-[#345E67] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53]'
                }`}
                title="تحديد عدة طلبات لنقل مرحلتها دفعة واحدة"
              >
                <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                <span>{selectionMode ? 'إنهاء التحديد' : 'تحديد متعدد'}</span>
              </button>
            )}

            {summaryStats.urgent > 0 && (
              <button
                type="button"
                onClick={() => startTransition(() => setUrgentOnly((v) => !v))}
                className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  urgentOnly
                    ? 'bg-[#F7E7E1] dark:bg-[#3B1815] text-[#B94A58] dark:text-[#E87E8B] border-[#DFB1A6] dark:border-[#B94A58]/50'
                    : 'bg-[#FFFCF5] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#F2F4F5] border-[#D1BC8E] dark:border-[#345E67] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53]'
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-[#8E4F37] dark:text-[#E09F84] shrink-0" />
                <span>مستعجل</span>
                <span className="tabular-nums text-xs font-black">({summaryStats.urgent})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowFiltersPanel((v) => !v)}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                showFiltersPanel || activeAdvancedCount > 0
                  ? 'bg-[#264B53] dark:bg-[#F0A85E] text-white dark:text-[#141E26] border-[#264B53] dark:border-[#F0A85E]'
                  : 'bg-[#FFFCF5] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#F2F4F5] border-[#D1BC8E] dark:border-[#345E67] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53]'
              }`}
              aria-expanded={showFiltersPanel || activeAdvancedCount > 0}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span>تصفية وترتيب</span>
              {activeAdvancedCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-[#F0A85E] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#F0A85E] text-xs font-black tabular-nums leading-none">
                  {activeAdvancedCount}
                </span>
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                  showFiltersPanel || activeAdvancedCount > 0 ? 'rotate-180' : ''
                }`}
              />
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="min-h-[44px] px-3.5 rounded-xl text-xs font-bold text-[#8E4F37] dark:text-[#E09F84] bg-[#F5DCBB]/35 dark:bg-[#B87355]/14 border border-[#E08A3C]/45 hover:bg-[#F5DCBB]/55 cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>مسح</span>
              </button>
            )}
          </div>

          {/* درج الخيارات المنظم (النوع + الترتيب والتجميع + الدفع والمواعيد) */}
          {(showFiltersPanel || activeAdvancedCount > 0) && (
            <div className="atelier-view-enter pt-3.5 border-t border-[#F0E2C6] dark:border-[#345E67]/75 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <SegmentedTabs<ProductFilterKey>
                  size="sm"
                  value={productFilter}
                  onChange={(val) => startTransition(() => setProductFilter(val))}
                  items={productFilterItems}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* الترتيب */}
                <div className="flex items-center min-h-[44px] bg-[#FFFCF5] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] rounded-xl divide-x divide-x-reverse divide-[#F0E2C6] dark:divide-[#345E67] overflow-hidden">
                  <div className="flex items-center pr-2.5 pl-1">
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#264B53] dark:text-[#F0A85E] shrink-0 ml-1" />
                    <Select
                      aria-label="ترتيب الطلبات"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortOrderKey)}
                      className="bg-transparent text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5] focus:outline-none py-2 px-1 rounded-lg min-w-[115px]"
                    >
                      <option value="smart_priority">الأولوية الذكية</option>
                      <option value="newest">الأحدث تسجيلاً</option>
                      <option value="delivery_soon">الأقرب تسليماً</option>
                      <option value="highest_due">الأعلى متبقي</option>
                      <option value="order_number">رقم الطلب</option>
                      <option value="client_name">اسم العميل</option>
                    </Select>
                  </div>
                  <button
                    type="button"
                    onClick={toggleSortDirection}
                    title={sortDirection === 'asc' ? 'الترتيب: تصاعدي (اضغط للعكس)' : 'الترتيب: تنازلي (اضغط للعكس)'}
                    aria-label="عكس اتجاه الترتيب"
                    className="min-w-[44px] min-h-[44px] px-2.5 shrink-0 text-[#6F6046] dark:text-[#F2F4F5] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    {sortDirection === 'asc' ? (
                      <ArrowUp className="w-4 h-4" />
                    ) : (
                      <ArrowDown className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* السداد */}
                <div className="flex items-center min-h-[44px] bg-[#FFFCF5] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] rounded-xl px-2.5">
                  <Wallet className="w-3.5 h-3.5 text-[#6F6046] dark:text-[#A9B7C0] shrink-0 ml-1.5" />
                  <Select
                    aria-label="تصفية حسب حالة السداد"
                    value={paymentFilter}
                    onChange={(e) => startTransition(() => setPaymentFilter(e.target.value as PaymentFilterKey))}
                    className="bg-transparent text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5] focus:outline-none py-2 px-1.5 rounded-lg min-w-[130px]"
                  >
                    <option value="all">كل حالات السداد</option>
                    <option value="due_balance">متبقي للتحصيل</option>
                    <option value="partial_deposit">عربون جزئي</option>
                    <option value="paid">مسدد بالكامل</option>
                  </Select>
                </div>

                {/* المتأخرة */}
                <button
                  type="button"
                  onClick={() => {
                    startTransition(() => {
                      setDueAttentionOnly(false);
                      setOverdueOnly((v) => !v);
                    });
                  }}
                  className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    overdueOnly
                      ? 'bg-[#F7E7E1] dark:bg-[#3B1815] text-[#B94A58] dark:text-[#E87E8B] border-[#DFB1A6] dark:border-[#B94A58]/50'
                      : 'bg-[#FFFCF5] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#F2F4F5] border-[#D1BC8E] dark:border-[#345E67] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53]'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-[#B94A58] dark:text-[#E87E8B] shrink-0" />
                  <span>متأخر فقط</span>
                  {summaryStats.overdue > 0 && (
                    <span className="tabular-nums text-xs font-black">({summaryStats.overdue})</span>
                  )}
                </button>
              </div>
            </div>
          )}

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6F6046] dark:text-[#A9B7C0] font-medium tabular-nums">
              <span>
                عرض{' '}
                <strong className="text-[#1E2B33] dark:text-white font-black">
                  {filteredOrders.length}
                </strong>{' '}
                من أصل{' '}
                <strong className="text-[#1E2B33] dark:text-white font-black">
                  {orders.length}
                </strong>{' '}
                طلب
              </span>
            </div>
          )}
        </div>
      </section>

      {/* 3.5 شريط التحديث الجماعي عند تفعيل التحديد المتعدد */}
      {selectionMode && filteredOrders.length > 0 && (
        <section
          aria-label="إجراءات التحديث الجماعي"
          className="atelier-view-enter rounded-2xl bg-gradient-to-l from-[#1E2B33] to-[#264B53] text-white border border-[#E08A3C]/45 px-4 py-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3 shadow-[0_10px_26px_-12px_rgba(30,43,51,0.5)]"
        >
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={handleSelectAllFiltered}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 font-black cursor-pointer transition-colors whitespace-nowrap"
            >
              {filteredOrders.every((o) => selectedIdSet.has(o.id))
                ? 'إلغاء تحديد الكل'
                : `تحديد الكل (${filteredOrders.length})`}
            </button>
            <span className="font-bold text-[#F5ECD7] tabular-nums">
              تم تحديد{' '}
              <strong className="text-[#F0A85E] font-black">{selectedOrderIds.length}</strong>{' '}
              طلب
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { status: 'cutting' as OrderStatus, label: 'نقل للقص' },
                { status: 'sewing' as OrderStatus, label: 'نقل للخياطة' },
                { status: 'fitting' as OrderStatus, label: 'تحويل للبروفة' },
                { status: 'ready' as OrderStatus, label: 'جاهز للتسليم' },
                { status: 'delivered' as OrderStatus, label: 'تم التسليم' },
              ] as const
            ).map((step) => (
              <button
                key={step.status}
                type="button"
                disabled={selectedOrderIds.length === 0}
                onClick={() => handleBatchStatusChange(step.status)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-black transition-colors whitespace-nowrap bg-white/12 hover:bg-[#E08A3C] hover:text-[#141E26] text-white border border-white/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                {step.label}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 4. Orders Content — Cards Grid */}
      <div id="guide-orders-list-area" className={isPendingTransition ? 'opacity-85 transition-opacity duration-150' : ''}>
        {filteredOrders.length === 0 ? (
          <EmptyState
            icon={
              orders.length === 0 ? (
                <ClipboardList className="w-6 h-6" />
              ) : (
                <SearchNoResultsSVG className="w-12 h-12 text-[#1E2B33] dark:text-[#F0A85E]" />
              )
            }
            backdropImage={orders.length === 0 ? fabricEmptyAtelierImg : undefined}
            backdropAlt={orders.length === 0 ? 'طاولة تفصيل فاخرة جاهزة لاستقبال الطلبات' : undefined}
            title={
              orders.length === 0
                ? isTailorAssignedScope
                  ? 'لا توجد طلبات مسندة إليك حالياً'
                  : 'لا توجد طلبات مسجلة حتى الآن'
                : 'لا توجد طلبيات تطابق خيارات التصفية الحالية'
            }
            description={
              orders.length === 0
                ? isTailorAssignedScope
                  ? 'ستظهر هنا فور قيام صاحب المشغل أو الاستقبال بإسناد طلبات تفصيل لحسابك.'
                  : 'ابدأ بتسجيل أول طلب تفصيل لمتابعة المقاسات والقماش ومراحل الإنتاج.'
                : 'جرّب مسح فلاتر البحث أو تغيير التصفية.'
            }
            action={
              <>
                {hasActiveFilters && orders.length > 0 && (
                  <Button variant="outline" size="md" onClick={resetAllFilters}>
                    مسح الفلاتر
                  </Button>
                )}
                {canCreateOrders && (
                  <Button
                    variant="primary"
                    size="md"
                    onClick={onOpenNewOrder}
                    leftIcon={<Plus className="w-4 h-4 shrink-0" />}
                  >
                    تسجيل طلب جديد
                  </Button>
                )}
              </>
            }
          />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {visibleTableOrders.map((order) => (
                <OrderCardItem
                  key={order.id}
                  order={order}
                  fin={orderMetaById.financials.get(order.id) || calculateOrderFinancials(order)}
                  schedule={
                    orderMetaById.schedules.get(order.id) ||
                    getDeliveryScheduleInfo(order.deliveryDate, order.status, todayStr)
                  }
                  currencySymbol={currencySymbol}
                  whatsappEnabled={whatsappEnabled}
                  canDeleteOrders={canDeleteOrders}
                  canRepeatOrder={canCreateOrders && Boolean(orderMetaById.repeatable.get(order.id))}
                  isMenuOpen={openMenuOrderId === order.id}
                  familyGroupName={orderFamilyGroupMap[order.id]?.name || order.familyGroupName}
                  isPhoneCopied={copiedPhoneId === order.id}
                  selectionMode={selectionMode}
                  isSelected={selectedIdSet.has(order.id)}
                  onToggleSelect={handleToggleSelectOrder}
                  onOpenOrder={handleOpenOrder}
                  onEditOrder={onEditOrder}
                  onUpdateStatus={onUpdateOrderStatus}
                  onOpenQuickPos={canReceivePayments ? onOpenQuickPos : undefined}
                  onOpenBarcode={openBarcodeForOrder}
                  onOpenWhatsAppTemplates={openTemplatesForOrder}
                  onQuickWhatsApp={handleQuickWhatsAppSend}
                  onPrintReceipt={onPrintOrderReceipt}
                  onCopyPhone={handleCopyPhone}
                  onCopyTrackingLink={handleCopyTrackingLink}
                  onRepeatOrder={onRepeatOrder}
                  onToggleMenu={handleToggleMenu}
                  onCloseMenu={handleCloseMenu}
                  onRequestDelete={setOrderToDelete}
                  onRequestScrap={setOrderToScrap}
                  onRequestUnscrap={setOrderToUnscrap}
                  onRequestCancel={setOrderToCancel}
                />
              ))}
            </div>

            {filteredOrders.length > visibleTableOrders.length && (
              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => setTableVisibleCount((c) => c + 40)}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#FFFCF5] dark:bg-[#244951] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] border border-[#D1BC8E] dark:border-[#345E67] text-xs font-black text-[#264B53] dark:text-[#F0A85E] transition-colors motion-reduce:transition-none cursor-pointer shadow-2xs"
                >
                  عرض المزيد ({filteredOrders.length - visibleTableOrders.length} طلب متبقي)
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* WhatsApp Smart Templates Modal */}
      {whatsappEnabled && whatsAppModalOrder && (
        <WhatsAppTemplateModal
          isOpen={Boolean(whatsAppModalOrder)}
          onClose={() => {
            setWhatsAppModalOrder(null);
            setWhatsAppModalTemplate(undefined);
          }}
          order={whatsAppModalOrder}
          initialTemplate={whatsAppModalTemplate}
          shop={resolvedShop}
        />
      )}

      <ConfirmDialogModal
        isOpen={Boolean(orderToUnscrap)}
        title="التراجع عن إتلاف القماش"
        description="هل تريد التراجع عن إتلاف القماش واسترجاع الأمتار للمخزون؟"
        confirmLabel="نعم، استرجع الأمتار"
        cancelLabel="تراجع"
        variant="warning"
        onConfirm={() => {
          if (orderToUnscrap && onUnscrapFabric) {
            onUnscrapFabric(orderToUnscrap.id);
          }
          setOrderToUnscrap(null);
        }}
        onCancel={() => setOrderToUnscrap(null)}
      />

      {/* Cancel Order Confirmation Modal */}
      <ConfirmDialogModal
        isOpen={Boolean(orderToCancel)}
        title="تأكيد إلغاء الطلب"
        description={
          orderToCancel
            ? `هل أنت متأكد من إلغاء طلب العميل "${orderToCancel.clientName}" (رقم #${orderToCancel.orderNumber})؟`
            : ''
        }
        confirmLabel="نعم، ألغِ الطلب"
        cancelLabel="تراجع"
        variant="warning"
        onConfirm={() => {
          if (orderToCancel) {
            onUpdateOrderStatus(orderToCancel.id, 'cancelled');
          }
          setOrderToCancel(null);
        }}
        onCancel={() => setOrderToCancel(null)}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmDialogModal
        isOpen={Boolean(orderToDelete)}
        title="تأكيد حذف الطلب"
        description={
          orderToDelete
            ? `هل أنت متأكد من حذف طلب العميل "${orderToDelete.clientName}" (رقم #${orderToDelete.orderNumber})؟`
            : ''
        }
        confirmLabel="نعم، احذف الطلب"
        cancelLabel="تراجع"
        variant="danger"
        onConfirm={() => {
          if (orderToDelete) {
            onDeleteOrder(orderToDelete.id);
          }
          setOrderToDelete(null);
        }}
        onCancel={() => setOrderToDelete(null)}
      />

      {/* Scrap Fabric Confirmation Modal */}
      {orderToScrap && (
        <React.Suspense fallback={null}>
          <LazyScrapFabricModal
            isOpen={Boolean(orderToScrap)}
            onClose={() => setOrderToScrap(null)}
            order={orderToScrap}
            onConfirmScrap={(orderId, reason) => {
              if (onScrapFabric) {
                onScrapFabric(orderId, reason);
              }
              setOrderToScrap(null);
            }}
          />
        </React.Suspense>
      )}

      {/* Order Barcode Modal */}
      {barcodeModalOrder && resolvedShop && (
        <OrderBarcodeModal
          isOpen={Boolean(barcodeModalOrder)}
          onClose={() => setBarcodeModalOrder(null)}
          order={barcodeModalOrder}
          shop={resolvedShop}
          onPreviewCustomerView={onPreviewCustomerView}
        />
      )}

      {/* Order Scan Lookup Modal */}
      {isScanLookupOpen && (
        <OrderScanLookupModal
          isOpen={isScanLookupOpen}
          onClose={() => setIsScanLookupOpen(false)}
          orders={orders}
          onSelectOrder={(ord) => (onViewOrder ? onViewOrder(ord) : onEditOrder(ord))}
          onOpenBarcodeModal={(ord) => openBarcodeForOrder(ord)}
          onUpdateOrderStatus={onUpdateOrderStatus}
        />
      )}
    </div>
  );
};

export const OrdersList = React.memo(OrdersListComponent);
