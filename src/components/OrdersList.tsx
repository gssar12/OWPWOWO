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
import { getCurrencySymbol } from '../utils/currency';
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
} from './ui/DesignSystem';
import {
  AtelierSilkThreadArc,
  AtelierTextileCrest,
} from './ui/AtelierCraftVectors';
import ordersTailoringHeroImg from '../assets/images/orders_tailoring_hero_v2_1798130217626.jpg';
import fabricEmptyAtelierImg from '../assets/images/fabric_empty_atelier_1797713273428.jpg';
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
  const canDeleteOrders = !currentUser || currentUser.role === 'owner';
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
      {/* 1. Serene Luxury Atelier Orders Header */}
      <section
        aria-label="إدارة الطلبات والتفصيل"
        className="relative rounded-[24px] overflow-hidden bg-gradient-to-l from-[#133A42] via-[#0E2830] to-[#08151B] border border-[#E5944D]/40 px-5 py-6 sm:px-7 sm:py-7 text-white shadow-[0_14px_34px_-18px_rgba(8,21,27,0.65)] min-h-[144px] sm:min-h-[160px] flex items-center"
      >
        <img
          src={ordersTailoringHeroImg}
          alt="طاولة قص وتفصيل الثياب الرجالية الفاخرة"
          loading="eager"
          decoding="sync"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-left opacity-88 sm:opacity-95"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-l from-[#0A2027]/90 via-[#0A2027]/66 to-[#0A2027]/14"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#07181E]/28 via-transparent to-[#07181E]/42"
        />
        <AtelierSilkThreadArc className="pointer-events-none absolute inset-x-0 bottom-0 h-20 opacity-45" />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] bg-gradient-to-l from-transparent via-[#F5C794]/70 to-transparent"
        />

        <div className="relative z-10 w-full flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-2xl bg-[#0A1E25]/85 border border-[#F0B173]/35 shadow-[inset_0_1px_0_rgba(245,199,148,0.22),0_8px_20px_-8px_rgba(0,0,0,0.45)] flex items-center justify-center shrink-0 text-[#F5C794]">
              <AtelierTextileCrest className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>

            <div className="min-w-0 space-y-1">
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight leading-snug">
                الطلبات والتفصيل
              </h1>
              <p className="text-xs sm:text-[13.5px] text-[#CFE0E6]/88 leading-relaxed">
                متابعة هادئة لمراحل التفصيل، مواعيد التسليم، والمدفوعات من لوحة واحدة
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 w-full lg:w-auto shrink-0">
            <Button
              id="btn-new-order-main"
              type="button"
              variant="luxury"
              size="md"
              onClick={onOpenNewOrder}
              leftIcon={<Plus className="w-4 h-4 stroke-[2.5] shrink-0" />}
              className="col-span-2 sm:order-3 sm:w-auto min-h-[44px] px-5 atelier-gold-sheen border border-amber-200/45 shadow-[0_8px_20px_-8px_rgba(204,114,51,0.55)] whitespace-nowrap motion-reduce:transition-none"
            >
              <span>طلب جديد</span>
            </Button>

            <Button
              id="btn-orders-scan-barcode"
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setIsScanLookupOpen(true)}
              leftIcon={<ScanLine className="w-4 h-4 text-[#F5C794] shrink-0" />}
              title="قراءة باركود أو رمز QR للطلب"
              className="sm:order-2 min-h-[44px] whitespace-nowrap bg-white/10! hover:bg-white/16! text-white! border-white/15! backdrop-blur-xs motion-reduce:transition-none"
            >
              <span>فحص باركود</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={handleExportOrdersCsv}
              leftIcon={<Download className="w-4 h-4 text-[#F5C794]/90 shrink-0" />}
              title="تصدير الطلبات الظاهرة إلى ملف Excel / CSV"
              className="sm:order-1 min-h-[44px] whitespace-nowrap bg-[#081920]/65! hover:bg-[#12303B]/90! text-[#E5EFF3]! border-[#F0B173]/25! motion-reduce:transition-none"
            >
              <span>تصدير CSV</span>
            </Button>
          </div>
        </div>
      </section>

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
          className={`group relative rounded-2xl p-4 sm:px-5 sm:py-4.5 text-right border transition-all duration-200 motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#154A52] dark:focus-visible:outline-[#78D3DC] ${
            stageFilter === 'active'
              ? 'bg-[#EEF5F4] dark:bg-[#16363F] border-[#154A52]/55 dark:border-[#52BFC9]/55 shadow-[0_8px_22px_-12px_rgba(21,74,82,0.28)]'
              : 'bg-gradient-to-b from-[#FEFCF7] to-[#F7F1E4] dark:from-[#1A2A33] dark:to-[#15232B] border-[#DFD2BA]/90 dark:border-[#283D47] hover:border-[#154A52]/40 dark:hover:border-[#52BFC9]/40 hover:-translate-y-0.5 shadow-[0_2px_10px_-6px_rgba(21,27,31,0.08)] dark:shadow-[0_4px_14px_-8px_rgba(0,0,0,0.4)]'
          }`}
        >
          {stageFilter === 'active' && (
            <span aria-hidden="true" className="absolute top-0 inset-x-5 h-[2.5px] rounded-b-full bg-[#154A52] dark:bg-[#52BFC9]" />
          )}
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#61584B] dark:text-[#9CB0BC]">
            <span className="truncate">قيد التفصيل النشطة</span>
            <span className="w-8 h-8 rounded-xl bg-[#154A52]/10 dark:bg-[#78D3DC]/12 border border-[#154A52]/12 dark:border-[#78D3DC]/15 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
              <Sparkles className="w-4 h-4 text-[#154A52] dark:text-[#78D3DC]" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl sm:text-[26px] font-black text-[#121920] dark:text-white tabular-nums leading-none">
              {summaryStats.active.toLocaleString()}
            </span>
            {stageFilter === 'active' && (
              <span className="text-[10.5px] font-black text-[#154A52] dark:text-[#78D3DC]">مصفّى</span>
            )}
          </div>
          <div className="mt-2.5 space-y-1.5">
            <div className="h-[3px] w-full rounded-full bg-[#E6DAC4]/80 dark:bg-[#233742] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-l from-[#154A52] to-[#2B7B85] dark:from-[#52BFC9] dark:to-[#78D3DC] transition-[width] duration-300"
                style={{ width: `${activeSharePct}%` }}
              />
            </div>
            <div className="text-[11px] text-[#6E6557] dark:text-[#8CA0AC] truncate">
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
          className={`group relative rounded-2xl p-4 sm:px-5 sm:py-4.5 text-right border transition-all duration-200 motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 ${
            dueAttentionOnly
              ? 'bg-rose-50/90 dark:bg-rose-950/35 border-rose-400/70 dark:border-rose-500/50 shadow-[0_8px_22px_-12px_rgba(216,62,83,0.28)]'
              : 'bg-gradient-to-b from-[#FEFCF7] to-[#F7F1E4] dark:from-[#1A2A33] dark:to-[#15232B] border-[#DFD2BA]/90 dark:border-[#283D47] hover:border-rose-400/45 dark:hover:border-rose-500/40 hover:-translate-y-0.5 shadow-[0_2px_10px_-6px_rgba(21,27,31,0.08)] dark:shadow-[0_4px_14px_-8px_rgba(0,0,0,0.4)]'
          }`}
        >
          {dueAttentionOnly && (
            <span aria-hidden="true" className="absolute top-0 inset-x-5 h-[2.5px] rounded-b-full bg-rose-500" />
          )}
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#61584B] dark:text-[#9CB0BC]">
            <span className="truncate">تسليم اليوم والمتأخر</span>
            <span
              className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                summaryStats.overdue > 0
                  ? 'bg-rose-500/10 dark:bg-rose-500/15 border-rose-500/15'
                  : 'bg-amber-500/10 dark:bg-amber-500/15 border-amber-500/15'
              }`}
            >
              <Clock
                className={`w-4 h-4 ${
                  summaryStats.overdue > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <span
              className={`text-2xl sm:text-[26px] font-black tabular-nums leading-none ${
                summaryStats.overdue > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-[#121920] dark:text-white'
              }`}
            >
              {summaryStats.dueTodayOrOverdue.toLocaleString()}
            </span>
            {dueAttentionOnly && (
              <span className="text-[10.5px] font-black text-rose-600 dark:text-rose-400">مصفّى</span>
            )}
          </div>
          <div className="mt-2.5 space-y-1.5">
            <div className="h-[3px] w-full rounded-full bg-[#E6DAC4]/80 dark:bg-[#233742] overflow-hidden">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${
                  summaryStats.overdue > 0
                    ? 'bg-gradient-to-l from-rose-500 to-rose-400'
                    : 'bg-gradient-to-l from-amber-500 to-amber-400'
                }`}
                style={{ width: `${dueOrdersSharePct}%` }}
              />
            </div>
            <div className="text-[11px] text-[#6E6557] dark:text-[#8CA0AC] truncate tabular-nums">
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
          className={`group relative rounded-2xl p-4 sm:px-5 sm:py-4.5 text-right border transition-all duration-200 motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
            stageFilter === 'ready'
              ? 'bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-500/60 dark:border-emerald-500/45 shadow-[0_8px_22px_-12px_rgba(31,143,90,0.28)]'
              : 'bg-gradient-to-b from-[#FEFCF7] to-[#F7F1E4] dark:from-[#1A2A33] dark:to-[#15232B] border-[#DFD2BA]/90 dark:border-[#283D47] hover:border-emerald-500/45 dark:hover:border-emerald-400/40 hover:-translate-y-0.5 shadow-[0_2px_10px_-6px_rgba(21,27,31,0.08)] dark:shadow-[0_4px_14px_-8px_rgba(0,0,0,0.4)]'
          }`}
        >
          {stageFilter === 'ready' && (
            <span aria-hidden="true" className="absolute top-0 inset-x-5 h-[2.5px] rounded-b-full bg-emerald-600 dark:bg-emerald-400" />
          )}
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#61584B] dark:text-[#9CB0BC]">
            <span className="truncate">جاهز للاستلام</span>
            <span className="w-8 h-8 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/14 border border-emerald-500/15 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl sm:text-[26px] font-black text-emerald-700 dark:text-emerald-400 tabular-nums leading-none">
              {summaryStats.ready.toLocaleString()}
            </span>
            {stageFilter === 'ready' && (
              <span className="text-[10.5px] font-black text-emerald-700 dark:text-emerald-400">مصفّى</span>
            )}
          </div>
          <div className="mt-2.5 space-y-1.5">
            <div className="h-[3px] w-full rounded-full bg-[#E6DAC4]/80 dark:bg-[#233742] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-l from-emerald-600 to-emerald-400 transition-[width] duration-300"
                style={{ width: `${readySharePct}%` }}
              />
            </div>
            <div className="text-[11px] text-[#6E6557] dark:text-[#8CA0AC] truncate">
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
          className={`group relative rounded-2xl p-4 sm:px-5 sm:py-4.5 text-right border transition-all duration-200 motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CC7233] ${
            paymentFilter === 'due_balance'
              ? 'bg-[#F8ECD5] dark:bg-[#2A291F] border-[#CC7233]/65 dark:border-[#E5944D]/55 shadow-[0_8px_22px_-12px_rgba(154,121,69,0.26)]'
              : 'bg-gradient-to-b from-[#FEFCF7] to-[#F7F1E4] dark:from-[#1A2A33] dark:to-[#15232B] border-[#DFD2BA]/90 dark:border-[#283D47] hover:border-[#CC7233]/45 dark:hover:border-[#E5944D]/45 hover:-translate-y-0.5 shadow-[0_2px_10px_-6px_rgba(21,27,31,0.08)] dark:shadow-[0_4px_14px_-8px_rgba(0,0,0,0.4)]'
          }`}
        >
          {paymentFilter === 'due_balance' && (
            <span aria-hidden="true" className="absolute top-0 inset-x-5 h-[2.5px] rounded-b-full bg-[#CC7233] dark:bg-[#E5944D]" />
          )}
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#61584B] dark:text-[#9CB0BC]">
            <span className="truncate">متبقي للتحصيل</span>
            <span className="w-8 h-8 rounded-xl bg-[#CC7233]/10 dark:bg-[#E5944D]/14 border border-[#CC7233]/15 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
              <Wallet className="w-4 h-4 text-[#CC7233] dark:text-[#E5944D]" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl sm:text-[26px] font-black text-[#B85E22] dark:text-[#F0B173] tabular-nums leading-none truncate">
              {summaryStats.totalRemaining.toLocaleString()}{' '}
              <span className="text-xs font-bold text-[#61584B] dark:text-[#9CB0BC]">{currencySymbol}</span>
            </span>
            {paymentFilter === 'due_balance' && (
              <span className="text-[10.5px] font-black text-[#B85E22] dark:text-[#F0B173] shrink-0">مصفّى</span>
            )}
          </div>
          <div className="mt-2.5 space-y-1.5">
            <div className="h-[3px] w-full rounded-full bg-[#E6DAC4]/80 dark:bg-[#233742] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-l from-[#CC7233] to-[#F0B173] transition-[width] duration-300"
                style={{ width: `${unpaidOrdersSharePct}%` }}
              />
            </div>
            <div className="text-[11px] text-[#6E6557] dark:text-[#8CA0AC] truncate tabular-nums">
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
        className="bg-gradient-to-b from-[#FEFCF7] to-[#F6EFE1] dark:from-[#1A2A33] dark:to-[#15232B] rounded-2xl border border-[#DFD2BA]/95 dark:border-[#283D47] divide-y divide-[#E7DCC7]/80 dark:divide-[#233640] shadow-[0_3px_14px_-8px_rgba(21,27,31,0.08)] dark:shadow-[0_6px_18px_-10px_rgba(0,0,0,0.45)]"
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
                    className={`min-h-[38px] sm:min-h-[36px] px-3 sm:px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all duration-150 motion-reduce:transition-none cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#154A52] dark:focus-visible:outline-[#F0B173] ${
                      isActive
                        ? 'bg-[#154A52] dark:bg-[#85673B] text-white font-black shadow-[0_4px_12px_-4px_rgba(21,74,82,0.45)] dark:shadow-[0_4px_12px_-4px_rgba(204,114,51,0.45)]'
                        : 'text-[#4C555C] dark:text-[#C8D6DF] hover:bg-[#ECE2CE]/80 dark:hover:bg-[#223540]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10.5px] font-black tabular-nums px-1.5 py-0.5 rounded-md leading-none ${
                        isActive
                          ? 'bg-white/18 text-white'
                          : 'bg-[#E8DEC9]/80 dark:bg-[#0F1B23]/75 text-[#665E52] dark:text-[#8FA4B0]'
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
              <Search className="w-4 h-4 text-[#857A69] dark:text-[#8EA2AE] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                className="kh-input w-full pl-12 pr-10 py-2 text-xs sm:text-[13px] min-h-[42px] bg-[#FAF5EA]/90! dark:bg-[#0E1A22]/90! border-[#DACDB5]! dark:border-[#2C424E]! focus:border-[#154A52]! dark:focus:border-[#E5944D]!"
              />
              {searchTerm ? (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="مسح البحث"
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg text-stone-400 hover:text-stone-700 dark:text-[#93A1AA] dark:hover:text-white hover:bg-stone-200/70 dark:hover:bg-[#22353E] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <kbd
                  aria-hidden="true"
                  className="hidden sm:inline-flex items-center justify-center absolute left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-md bg-[#EAE0CC]/80 dark:bg-[#1E313B] text-[10px] font-black text-[#6E6456] dark:text-[#93A1AA] border border-[#D4C5AA] dark:border-[#324954] pointer-events-none"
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
                className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectionMode
                    ? 'bg-[#154A52] dark:bg-[#85673B] text-white border-[#154A52] dark:border-[#B69458]'
                    : 'bg-[#FAF5EA]/85 dark:bg-[#0E1A22] text-[#2B3338] dark:text-[#D0DBE2] border-[#DACDB5] dark:border-[#2C424E] hover:bg-[#ECE2CE] dark:hover:bg-[#223540]'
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
                className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  urgentOnly
                    ? 'bg-rose-500/14 text-rose-700 dark:text-rose-300 border-rose-400/75 dark:border-rose-500/50'
                    : 'bg-[#FAF5EA]/85 dark:bg-[#0E1A22] text-[#2B3338] dark:text-[#D0DBE2] border-[#DACDB5] dark:border-[#2C424E] hover:bg-[#ECE2CE] dark:hover:bg-[#223540]'
                }`}
              >
                <Flame className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>مستعجل</span>
                <span className="tabular-nums text-[11px] font-black">({summaryStats.urgent})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowFiltersPanel((v) => !v)}
              className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                showFiltersPanel || activeAdvancedCount > 0
                  ? 'bg-[#154A52] dark:bg-[#85673B] text-white border-[#154A52] dark:border-[#B69458]'
                  : 'bg-[#FAF5EA]/85 dark:bg-[#0E1A22] text-[#2B3338] dark:text-[#D0DBE2] border-[#DACDB5] dark:border-[#2C424E] hover:bg-[#ECE2CE] dark:hover:bg-[#223540]'
              }`}
              aria-expanded={showFiltersPanel || activeAdvancedCount > 0}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span>تصفية وترتيب</span>
              {activeAdvancedCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-amber-300 dark:bg-[#0A151C] text-stone-950 dark:text-[#F0B173] text-[10px] font-black tabular-nums leading-none">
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
                className="min-h-[42px] px-3 rounded-xl text-xs font-bold text-[#9E4F1B] dark:text-[#F0B173] bg-[#CC7233]/10 dark:bg-[#E5944D]/14 border border-[#CC7233]/30 hover:bg-[#CC7233]/18 cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>مسح</span>
              </button>
            )}
          </div>

          {/* درج الخيارات المنظم (النوع + الترتيب والتجميع + الدفع والمواعيد) */}
          {(showFiltersPanel || activeAdvancedCount > 0) && (
            <div className="atelier-view-enter pt-3.5 border-t border-[#E7DCC7]/80 dark:border-[#233640] space-y-3">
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
                <div className="flex items-center min-h-[38px] bg-[#FAF5EA]/90 dark:bg-[#0E1A22] border border-[#DACDB5] dark:border-[#2C424E] rounded-xl divide-x divide-x-reverse divide-[#E2D6BF] dark:divide-[#273B45] overflow-hidden">
                  <div className="flex items-center pr-2.5 pl-1">
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#154A52] dark:text-[#E5944D] shrink-0 ml-1" />
                    <Select
                      aria-label="ترتيب الطلبات"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortOrderKey)}
                      className="bg-transparent text-xs font-bold text-[#171C20] dark:text-stone-100 focus:outline-none py-1.5 px-1 rounded-lg min-w-[115px]"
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
                    className="min-h-[38px] px-2.5 shrink-0 text-stone-600 dark:text-[#D0DBE2] hover:bg-[#ECE2CE] dark:hover:bg-[#1E313B] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    {sortDirection === 'asc' ? (
                      <ArrowUp className="w-3.5 h-3.5" />
                    ) : (
                      <ArrowDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {/* السداد */}
                <div className="flex items-center min-h-[38px] bg-[#FAF5EA]/90 dark:bg-[#0E1A22] border border-[#DACDB5] dark:border-[#2C424E] rounded-xl px-2.5">
                  <Wallet className="w-3.5 h-3.5 text-[#666B6E] dark:text-[#93A1AA] shrink-0 ml-1.5" />
                  <Select
                    aria-label="تصفية حسب حالة السداد"
                    value={paymentFilter}
                    onChange={(e) => startTransition(() => setPaymentFilter(e.target.value as PaymentFilterKey))}
                    className="bg-transparent text-xs font-bold text-[#171C20] dark:text-stone-200 focus:outline-none py-1 px-1.5 rounded-lg min-w-[130px]"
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
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    overdueOnly
                      ? 'bg-rose-500/14 text-rose-700 dark:text-rose-300 border-rose-400/75 dark:border-rose-500/50'
                      : 'bg-[#FAF5EA]/90 dark:bg-[#0E1A22] text-[#2B3338] dark:text-[#D0DBE2] border-[#DACDB5] dark:border-[#2C424E] hover:bg-[#ECE2CE] dark:hover:bg-[#223540]'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                  <span>متأخر فقط</span>
                  {summaryStats.overdue > 0 && (
                    <span className="tabular-nums text-[11px] font-black">({summaryStats.overdue})</span>
                  )}
                </button>
              </div>
            </div>
          )}

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B6254] dark:text-[#93A1AA] font-medium tabular-nums">
              <span>
                عرض{' '}
                <strong className="text-[#121920] dark:text-white font-black">
                  {filteredOrders.length}
                </strong>{' '}
                من أصل{' '}
                <strong className="text-[#121920] dark:text-white font-black">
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
          className="atelier-view-enter rounded-2xl bg-gradient-to-l from-[#143F47] to-[#0D272F] text-white border border-[#E5944D]/35 px-4 py-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3 shadow-[0_10px_26px_-12px_rgba(8,22,28,0.5)]"
        >
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={handleSelectAllFiltered}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 font-black cursor-pointer transition-colors whitespace-nowrap"
            >
              {filteredOrders.every((o) => selectedIdSet.has(o.id))
                ? 'إلغاء تحديد الكل'
                : `تحديد الكل (${filteredOrders.length})`}
            </button>
            <span className="font-bold text-[#D6E2E8] tabular-nums">
              تم تحديد{' '}
              <strong className="text-[#F5C794] font-black">{selectedOrderIds.length}</strong>{' '}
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
                className="px-3 py-2 rounded-xl text-[11px] font-black transition-colors whitespace-nowrap bg-white/10 hover:bg-[#826438] text-white border border-white/15 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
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
            icon={<ClipboardList className="w-6 h-6" />}
            backdropImage={fabricEmptyAtelierImg}
            backdropAlt="طاولة تفصيل فاخرة جاهزة لاستقبال الطلبات"
            title={
              orders.length === 0
                ? 'لا توجد طلبات مسجلة حتى الآن'
                : 'لا توجد طلبيات تطابق خيارات التصفية الحالية'
            }
            description={
              orders.length === 0
                ? 'ابدأ بتسجيل أول طلب تفصيل لمتابعة المقاسات والقماش ومراحل الإنتاج.'
                : 'جرّب مسح فلاتر البحث أو أضف طلب تفصيل جديد.'
            }
            action={
              <>
                {hasActiveFilters && orders.length > 0 && (
                  <Button variant="outline" size="md" onClick={resetAllFilters}>
                    مسح الفلاتر
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="md"
                  onClick={onOpenNewOrder}
                  leftIcon={<Plus className="w-4 h-4 shrink-0" />}
                >
                  تسجيل طلب جديد
                </Button>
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
                  canRepeatOrder={Boolean(orderMetaById.repeatable.get(order.id))}
                  isMenuOpen={openMenuOrderId === order.id}
                  familyGroupName={orderFamilyGroupMap[order.id]?.name || order.familyGroupName}
                  isPhoneCopied={copiedPhoneId === order.id}
                  selectionMode={selectionMode}
                  isSelected={selectedIdSet.has(order.id)}
                  onToggleSelect={handleToggleSelectOrder}
                  onOpenOrder={handleOpenOrder}
                  onEditOrder={onEditOrder}
                  onUpdateStatus={onUpdateOrderStatus}
                  onOpenQuickPos={onOpenQuickPos}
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
                  className="px-6 py-2.5 rounded-xl bg-[#FEFCF7] dark:bg-[#16262F] hover:bg-[#EFE5D2] dark:hover:bg-[#223540] border border-[#DACDB5] dark:border-[#304750] text-xs font-black text-[#154A52] dark:text-[#F0B173] transition-colors motion-reduce:transition-none cursor-pointer shadow-2xs"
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
