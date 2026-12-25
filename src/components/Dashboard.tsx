import React, { useState, useEffect, useMemo, useDeferredValue, useCallback } from 'react';
import {
  ClipboardList,
  Users,
  UserPlus,
  CheckCircle2,
  Plus,
  Scissors,
  MessageCircle,
  Package,
  Search,
  X,
  Calendar,
  Clock,
  ChevronLeft,
  Phone,
  AlertCircle,
  ShieldCheck,
  AlertTriangle,
  Eye,
  Check,
  Flame,
  Copy,
  Receipt,
  ArrowLeft,
  Tag,
  GraduationCap,
} from 'lucide-react';
import { Order, Client, TailorShop, InventoryFabric, AppTab, WorkshopType } from '../types';
import { getGraduationAlertSummary, isGraduationOrder } from '../utils/graduationOrder';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { getWhatsAppDirectUrl } from '../utils/phoneUtils';
import { openSafeExternalUrl } from '../utils/navigationUtils';
import { savePendingWhatsAppMessage } from '../utils/whatsAppStorage';
import { getCurrencySymbol } from '../utils/currency';
import { calculateOrderFinancials } from '../utils/orderFinancials';
import { isOrderOverdue } from '../utils/reportCalculations';
import { AnimatedCounter } from './ui/AnimatedCounter';
import { Button, EmptyState, StatCard, GhurzahAlertBadge } from './ui/DesignSystem';
import {
  Atelier3DShears,
  AtelierStageCrest,
  BespokeGarmentSilhouette,
} from './ui/AtelierCraftVectors';
import {
  getDeliveryScheduleInfo,
  getFittingScheduleInfo,
  getOrderSwatchColors,
} from '../utils/orderPresentation';
import { toast } from './ui/ToastNotification';
import atelierHeroBg from '../assets/images/atelier_hero_bg_v2_1798130219068.jpg';
import { isImagePreloaded } from '../utils/offlineImagePreloader';
import { playAtelierSound } from '../utils/atelierAudio';
import { isYalakOrder } from '../data/yalakModels';
import { isShirtOrder } from '../data/shirtOptions';
import { isPantsOrder } from '../data/pantsOptions';
import { isSuitOrder } from '../data/suitOptions';
import { isNecktieOrder } from '../data/necktieOptions';
import { isShopFeatureEnabled } from '../utils/featureFlags';
import { copyTextToClipboard } from '../utils/clipboard';
import { normalizeArabicText, prepareSearchMatcher } from '../utils/searchUtils';
import { normalizePhoneDigits } from '../utils/phoneUtils';
import {
  applyInventoryLowStockFilter,
  applyOrdersQuickFilter,
  getDashboardTabState,
  OrdersTabViewState,
  setDashboardTabState,
} from '../utils/tabViewStateStore';

interface DashboardProps {
  orders: Order[];
  clients: Client[];
  fabrics?: InventoryFabric[];
  onOpenNewOrder: () => void;
  onOpenNewClient: () => void;
  onSelectOrder: (order: Order) => void;
  onAdvanceStatus: (orderId: string) => void;
  onNavigateTab: (tab: AppTab) => void;
  onOpenInventory?: () => void;
  onOpenDeliveryAlerts?: () => void;
  onOpenQuickPos?: (order?: Order | null) => void;
  onOpenCommandPalette?: () => void;
  onOpenProductionBoard?: () => void;
  shop?: TailorShop;
  workshopType?: WorkshopType;
}

type OrderFilterTab = 'all' | 'today' | 'stage_1' | 'stage_2' | 'stage_3' | 'ready' | 'urgent' | 'unpaid';

// Helper for the 4 physical atelier stages with visual tools metadata
function getOrderPipelineStage(status: string): {
  step: number;
  label: string;
  nextActionLabel: string;
} {
  switch (status) {
    case 'received':
      return { step: 1, label: 'استلام وتجهيز', nextActionLabel: 'نقل إلى القص' };
    case 'cutting':
      return { step: 2, label: 'مرحلة القص', nextActionLabel: 'نقل إلى الخياطة' };
    case 'sewing':
    case 'fitting':
      return { step: 3, label: 'الخياطة والبروفة', nextActionLabel: 'جاهز للاستلام' };
    case 'ready':
      return { step: 4, label: 'جاهز للتسليم', nextActionLabel: 'تأكيد التسليم' };
    case 'delivered':
      return { step: 4, label: 'تم التسليم بنجاح', nextActionLabel: 'الطلب مكتمل' };
    default:
      return { step: 1, label: 'قيد المتابعة', nextActionLabel: 'تحديث الحالة' };
  }
}

const DashboardComponent: React.FC<DashboardProps> = ({
  orders,
  clients,
  fabrics = [],
  onOpenNewOrder,
  onOpenNewClient,
  onSelectOrder,
  onAdvanceStatus,
  onNavigateTab,
  onOpenInventory,
  onOpenDeliveryAlerts,
  onOpenQuickPos,
  onOpenCommandPalette,
  onOpenProductionBoard: _onOpenProductionBoard,
  shop,
  workshopType = 'thobe'
}) => {
  const garmentLabel = 'ثوب';
  const atelierTitle = 'مشغل وتفصيل الأثواب الراقية';
  
  const workshopScopeId = shop?.id;
  const savedDashboardViewState = getDashboardTabState(workshopScopeId);
  const [currencySymbol, setCurrencySymbol] = useState(getCurrencySymbol());
  const [searchQuery, setSearchQuery] = useState(() => savedDashboardViewState?.searchQuery ?? '');
  const [activeFilter, setActiveFilter] = useState<OrderFilterTab>(
    () => savedDashboardViewState?.activeFilter ?? 'all'
  );
  const [copiedPhoneId, setCopiedPhoneId] = useState<string | null>(null);
  const quickStartKey = `ghorzah_quickstart_hidden_${workshopScopeId || 'default'}`;
  const [quickStartDismissed, setQuickStartDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(quickStartKey) === 'true';
    } catch {
      return false;
    }
  });
  const lastWorkshopScopeRef = React.useRef<string | undefined>(workshopScopeId);

  const timeGreeting = useMemo(() => {
    const h = new Date().getHours();
    return h < 12 ? 'صباح الخير' : 'مساء الخير';
  }, []);

  useEffect(() => {
    if (lastWorkshopScopeRef.current !== workshopScopeId) {
      lastWorkshopScopeRef.current = workshopScopeId;
      const saved = getDashboardTabState(workshopScopeId);
      setSearchQuery(saved?.searchQuery ?? '');
      setActiveFilter(saved?.activeFilter ?? 'all');
      try {
        setQuickStartDismissed(localStorage.getItem(quickStartKey) === 'true');
      } catch {
        setQuickStartDismissed(false);
      }
      return;
    }
    setDashboardTabState({ activeFilter, searchQuery }, workshopScopeId);
  }, [workshopScopeId, activeFilter, searchQuery, quickStartKey]);

  const handleDismissQuickStart = useCallback(() => {
    setQuickStartDismissed(true);
    try {
      localStorage.setItem(quickStartKey, 'true');
    } catch {
      // ignore storage errors
    }
  }, [quickStartKey]);

  const navigateToFilteredOrders = useCallback(
    (
      preset: Partial<
        Pick<
          OrdersTabViewState,
          | 'stageFilter'
          | 'paymentFilter'
          | 'overdueOnly'
          | 'dueAttentionOnly'
          | 'urgentOnly'
          | 'showFiltersPanel'
        >
      >
    ) => {
      applyOrdersQuickFilter(preset, workshopScopeId);
      onNavigateTab('orders');
    },
    [workshopScopeId, onNavigateTab]
  );

  const navigateToCurrentFilterOrders = useCallback(() => {
    if (activeFilter === 'ready') {
      navigateToFilteredOrders({ stageFilter: 'ready' });
    } else if (activeFilter === 'unpaid') {
      navigateToFilteredOrders({ paymentFilter: 'due_balance', showFiltersPanel: true });
    } else if (activeFilter === 'today') {
      navigateToFilteredOrders({ dueAttentionOnly: true, showFiltersPanel: true });
    } else if (activeFilter === 'urgent') {
      navigateToFilteredOrders({ urgentOnly: true });
    } else if (activeFilter === 'stage_1') {
      navigateToFilteredOrders({ stageFilter: 'new' });
    } else if (activeFilter === 'stage_2' || activeFilter === 'stage_3') {
      navigateToFilteredOrders({ stageFilter: 'in_progress' });
    } else {
      onNavigateTab('orders');
    }
  }, [activeFilter, navigateToFilteredOrders, onNavigateTab]);

  useEffect(() => {
    const handleCurr = () => setCurrencySymbol(getCurrencySymbol());
    window.addEventListener('currencyChange', handleCurr);
    return () => window.removeEventListener('currencyChange', handleCurr);
  }, []);

  const todayStr = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const todayFormatted = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('ar-SA-u-nu-latn', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }).format(new Date());
    } catch {
      return new Date().toLocaleDateString('en-GB');
    }
  }, []);

  // Single-pass computation for all dashboard order aggregates
  const {
    activeOrders,
    todayDeliveries,
    overdueOrders,
    urgentOrders,
    stage1Orders,
    stage2Orders,
    stage3Orders,
    stage4Orders,
    remainingBalanceOrders,
    totalRemainingBalance,
    totalRevenue,
    totalPaid,
    collectionRate,
    financialsByOrderId
  } = useMemo(() => {
    const act: Order[] = [];
    const tod: Order[] = [];
    const over: Order[] = [];
    const urg: Order[] = [];
    const s1: Order[] = [];
    const s2: Order[] = [];
    const s3: Order[] = [];
    const s4: Order[] = [];
    const rem: Order[] = [];
    const finMap = new Map<string, ReturnType<typeof calculateOrderFinancials>>();
    let remTotal = 0;
    let rev = 0;
    let paid = 0;

    for (let i = 0; i < orders.length; i++) {
      const o = orders[i];
      if (o.status === 'cancelled') continue;

      const fin = calculateOrderFinancials(o);
      finMap.set(o.id, fin);
      rev += fin.totalPrice;
      paid += fin.totalPaid;

      if (fin.remainingPrice > 0) {
        rem.push(o);
        remTotal += fin.remainingPrice;
      }

      if (o.status !== 'delivered') {
        act.push(o);
        if (o.isUrgent) urg.push(o);
      }

      const d = o.deliveryDate?.slice(0, 10);
      if (o.status !== 'delivered' && d === todayStr) {
        tod.push(o);
      }

      if (isOrderOverdue(o)) {
        over.push(o);
      }

      if (o.status === 'received') s1.push(o);
      else if (o.status === 'cutting') s2.push(o);
      else if (o.status === 'sewing' || o.status === 'fitting') s3.push(o);
      else if (o.status === 'ready') s4.push(o);
    }

    const rate = rev > 0 ? Math.round((paid / rev) * 100) : 100;

    return {
      activeOrders: act,
      todayDeliveries: tod,
      overdueOrders: over,
      urgentOrders: urg,
      stage1Orders: s1,
      stage2Orders: s2,
      stage3Orders: s3,
      stage4Orders: s4,
      remainingBalanceOrders: rem,
      totalRemainingBalance: Math.round(remTotal * 100) / 100,
      totalRevenue: Math.round(rev * 100) / 100,
      totalPaid: Math.round(paid * 100) / 100,
      collectionRate: rate,
      financialsByOrderId: finMap
    };
  }, [orders, todayStr]);

  // Low stock fabrics count (same rule as InventoryList)
  const totalFabricsCount = fabrics.length;
  const lowStockCount = useMemo(() => {
    let low = 0;
    for (const f of fabrics) {
      if (f.quantity <= f.minAlertThreshold) low++;
    }
    return low;
  }, [fabrics]);

  // Optional calm alerts for active graduation orders (ceremony within 14 or 3 days)
  const graduationAlerts = useMemo(
    () => getGraduationAlertSummary(orders, todayStr),
    [orders, todayStr]
  );

  const activeGarmentMixLabel = useMemo(() => {
    let thobe = 0;
    let yalak = 0;
    let suit = 0;
    let shirt = 0;
    let pants = 0;
    for (const o of activeOrders) {
      if (isYalakOrder(o)) yalak++;
      else if (isShirtOrder(o)) shirt++;
      else if (isSuitOrder(o)) suit++;
      else if (isPantsOrder(o)) pants++;
      else thobe++;
    }
    const parts: string[] = [];
    if (thobe > 0) parts.push(`${thobe} ثوب`);
    if (yalak > 0) parts.push(`${yalak} يلق`);
    if (suit > 0) parts.push(`${suit} بدلة`);
    if (shirt > 0) parts.push(`${shirt} قميص`);
    if (pants > 0) parts.push(`${pants} بنطال`);
    return parts.join(' · ');
  }, [activeOrders]);

  const deferredSearchQuery = useDeferredValue(searchQuery);

  const orderSearchIndex = useMemo(() => {
    const map = new Map<string, { fields: string[]; phoneDigits: string }>();
    for (let i = 0; i < orders.length; i++) {
      const o = orders[i];
      const rawFields = [o.orderNumber, o.clientName, o.fabricDetails, o.fabricLocation, o.fabricColor, o.notes];
      const fields: string[] = [];
      for (let f = 0; f < rawFields.length; f++) {
        const val = rawFields[f];
        if (val) {
          const norm = normalizeArabicText(val);
          if (norm) fields.push(norm);
        }
      }
      map.set(o.id, {
        fields,
        phoneDigits: o.clientPhone ? normalizePhoneDigits(o.clientPhone).replace(/\D/g, '') : '',
      });
    }
    return map;
  }, [orders]);

  // Unified Search Results (orders + clients + fabrics)
  const searchResults = useMemo(() => {
    const matcher = prepareSearchMatcher(deferredSearchQuery);
    if (!matcher.hasQuery) return [];
    return orders.filter(o => {
      const entry = orderSearchIndex.get(o.id);
      return Boolean(entry && matcher.matchesNormalizedFields(entry.fields, entry.phoneDigits));
    });
  }, [orders, orderSearchIndex, deferredSearchQuery]);

  const clientSearchResults = useMemo(() => {
    const matcher = prepareSearchMatcher(deferredSearchQuery);
    if (!matcher.hasQuery) return [];
    return clients.filter(c => {
      const fields = [c.name, c.city, c.notes]
        .map(v => (v ? normalizeArabicText(v) : ''))
        .filter(Boolean);
      const phoneDigits = c.phone ? normalizePhoneDigits(c.phone).replace(/\D/g, '') : '';
      return matcher.matchesNormalizedFields(fields, phoneDigits);
    });
  }, [clients, deferredSearchQuery]);

  const fabricSearchResults = useMemo(() => {
    const matcher = prepareSearchMatcher(deferredSearchQuery);
    if (!matcher.hasQuery) return [];
    return fabrics.filter(f => {
      const fields = [f.name, f.color, f.supplierName, f.location, f.skuCode]
        .map(v => (v ? normalizeArabicText(v) : ''))
        .filter(Boolean);
      return matcher.matchesNormalizedFields(fields, '');
    });
  }, [fabrics, deferredSearchQuery]);

  const totalSearchMatches =
    searchResults.length + clientSearchResults.length + fabricSearchResults.length;

  // Filtered orders list for the unified work table
  const displayedOrders = useMemo(() => {
    switch (activeFilter) {
      case 'today':
        return orders.filter(o => {
          if (o.status === 'cancelled') return false;
          return o.deliveryDate?.slice(0, 10) === todayStr || o.fittingDate?.slice(0, 10) === todayStr;
        });
      case 'stage_1':
        return stage1Orders;
      case 'stage_2':
        return stage2Orders;
      case 'stage_3':
        return stage3Orders;
      case 'ready':
        return stage4Orders;
      case 'urgent':
        return urgentOrders;
      case 'unpaid':
        return remainingBalanceOrders;
      case 'all':
      default:
        return activeOrders;
    }
  }, [activeFilter, orders, activeOrders, remainingBalanceOrders, todayStr, stage1Orders, stage2Orders, stage3Orders, stage4Orders, urgentOrders]);

  const [dashboardTableLimit, setDashboardTableLimit] = useState(15);
  useEffect(() => {
    setDashboardTableLimit(15);
  }, [activeFilter, displayedOrders.length]);
  const visibleDashboardOrders = useMemo(
    () =>
      displayedOrders.length > dashboardTableLimit
        ? displayedOrders.slice(0, dashboardTableLimit)
        : displayedOrders,
    [displayedOrders, dashboardTableLimit]
  );

  const whatsappEnabled = isShopFeatureEnabled(shop, 'whatsappAlerts');
  const shopNameDisplay = shop?.name || 'مشغل الخياطة الفاخرة';

  // Courteous, tailored Arabic WhatsApp update based on order's exact stage
  const handleSendWhatsAppUpdate = useCallback((e: React.MouseEvent, order: Order) => {
    e.stopPropagation();
    if (!whatsappEnabled) {
      toast.error('ميزة تنبيهات ورسائل واتساب غير مفعّلة في باقة المشغل الحالية');
      return;
    }
    if (!order.clientPhone?.trim()) {
      toast.error('لا يوجد رقم جوال مسجل لهذا العميل');
      return;
    }

    let stageNote = `في مرحلة المتابعة والعمل المتقن`;
    if (order.status === 'received') {
      stageNote = `تم استلام طلبكم وتجهيز الأقمشة والمقاسات بعناية`;
    } else if (order.status === 'cutting') {
      stageNote = `طلبكم الآن على طاولة القص والباترون بعناية وحرفية تامة`;
    } else if (order.status === 'sewing' || order.status === 'fitting') {
      stageNote = `طلبكم الآن في مرحلة الخياطة الدقيقة والبروفة وجاري إنجازه بأعلى جودة`;
    } else if (order.status === 'ready') {
      stageNote = `يسعدنا إبلاغكم بأن طلبكم جاهز تماماً للاستلام النهائي من المشغل! نتشرف بزيارتكم في أي وقت`;
    }

    const message = `السلام عليكم ورحمة الله، عميلنا العزيز ${order.clientName}،\nتحية طيبة من ${shopNameDisplay}.\nنود إحاطتكم بمستجدات طلبكم رقم #${order.orderNumber}:\n📌 الحالة: (${stageNote})\nشاكرين ومقدرين ثقتكم الكريمة بنا.`;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      savePendingWhatsAppMessage({
        orderId: order.id,
        orderNumber: order.orderNumber,
        clientName: order.clientName,
        clientPhone: order.clientPhone,
        message,
        templateLabel: 'تحديث حالة الطلب',
        workshopId: shop?.id,
      });
      toast.info('لا يوجد اتصال بالإنترنت — تم حفظ الرسالة في صندوق انتظار الواتساب', order.clientName);
      return;
    }

    const url = getWhatsAppDirectUrl(order.clientPhone, message);
    openSafeExternalUrl(url);
  }, [shopNameDisplay, whatsappEnabled, shop?.id]);

  const handleQuickAdvanceStatus = useCallback((e: React.MouseEvent, orderId: string) => {
    e.stopPropagation();
    onAdvanceStatus(orderId);
  }, [onAdvanceStatus]);

  const handleCopyPhone = useCallback(async (e: React.MouseEvent, order: Order) => {
    e.stopPropagation();
    if (!order.clientPhone?.trim()) return;
    const ok = await copyTextToClipboard(order.clientPhone.trim());
    if (ok) {
      setCopiedPhoneId(order.id);
      toast.success('تم نسخ رقم الجوال', order.clientName);
      window.setTimeout(() => {
        setCopiedPhoneId((prev) => (prev === order.id ? null : prev));
      }, 1800);
    } else {
      toast.error('تعذر النسخ التلقائي إلى الحافظة');
    }
  }, []);

  const scrollToOrdersSection = useCallback(() => {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('dashboard-orders-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const attentionItemsCount =
    (todayDeliveries.length > 0 ? 1 : 0) +
    (overdueOrders.length > 0 ? 1 : 0) +
    (lowStockCount > 0 ? 1 : 0) +
    (totalRemainingBalance > 0 ? 1 : 0);

  return (
    <div className="space-y-4 sm:space-y-5 pb-16 overflow-x-hidden select-text">

      {/* ======================================================================= */}
      {/* 1. ترويسة هادئة و3 إجراءات سريعة فقط (بدون أرقام مكررة)                 */}
      {/* ======================================================================= */}
      <section
        aria-label="ترحيب المشغل والإجراءات السريعة"
        className="ghorzah-hero-depth relative rounded-[22px] sm:rounded-[24px] overflow-hidden bg-[#0C2A24] border border-[#E8C986]/38 px-6 py-7 sm:px-8 sm:py-7 lg:p-8 text-white atelier-fade-slide motion-reduce:animate-none"
      >
        <img
          src={atelierHeroBg}
          alt=""
          loading="eager"
          decoding={isImagePreloaded(atelierHeroBg) ? 'sync' : 'async'}
          className={`${isImagePreloaded(atelierHeroBg) ? '' : 'atelier-hero-backdrop-settle '}absolute inset-0 w-full h-full object-cover object-center pointer-events-none opacity-100 brightness-[1.08] contrast-[1.06] saturate-[1.08]`}
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-l from-[#0C2A24]/86 via-[#18433A]/58 to-[#0C2A24]/16 pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -top-20 -right-12 w-72 h-72 rounded-full bg-[#C5963E]/12 blur-3xl"
          aria-hidden="true"
        />
        <div className="absolute inset-0 atelier-silk-grid pointer-events-none opacity-12" aria-hidden="true" />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-10 h-[1px] bg-gradient-to-l from-transparent via-[#E8C986]/65 to-transparent"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-[8px] rounded-[15px] sm:rounded-[17px] border border-[#E8C986]/20"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
          <div className="space-y-2.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap text-xs">
              <span className="text-[#F3D79B] font-semibold tracking-normal drop-shadow-[0_1px_2px_rgba(12,42,36,0.72)]">
                {timeGreeting}
              </span>
              <span className="text-white/35" aria-hidden="true">·</span>
              <span className="text-[#EFF7F4] font-medium inline-flex items-center gap-1.5 tabular-nums drop-shadow-[0_1px_2px_rgba(12,42,36,0.72)]">
                <Calendar className="w-3.5 h-3.5 stroke-[1.85] text-[#E8C986] shrink-0" />
                <span>{todayFormatted}</span>
              </span>
            </div>

            <h1 className="text-[19px] sm:text-2xl lg:text-[26px] font-bold tracking-tight text-white leading-snug text-balance drop-shadow-[0_2px_6px_rgba(12,42,36,0.62)]">
              {shop?.name || 'لوحة إدارة المشغل'}
            </h1>

            <p className="text-[13px] sm:text-sm text-[#EAF4F0]/94 leading-relaxed max-w-xl drop-shadow-[0_1px_3px_rgba(12,42,36,0.62)]">
              ملخص عمل اليوم وأهم الطلبات التي تحتاج متابعتك الآن
            </p>
          </div>

          {/* 3 إجراءات سريعة فقط: طلب جديد، عميل جديد، تسجيل دفعة */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1 lg:pt-0 w-full lg:w-auto shrink-0">
            <button
              type="button"
              id="btn-dashboard-new-order"
              onClick={() => {
                playAtelierSound('snip');
                onOpenNewOrder();
              }}
              className="group/btn relative overflow-hidden col-span-2 sm:col-span-1 btn-new-order flex items-center justify-center gap-2 px-6 py-2.5 text-[13.5px] sm:text-sm cursor-pointer min-h-[46px] whitespace-nowrap"
            >
              <Scissors className="relative z-[2] w-[17px] h-[17px] stroke-[1.85] text-[#FFFFFF] shrink-0 transition-transform duration-150 group-hover/btn:-rotate-6" />
              <span className="relative z-[2]">طلب جديد</span>
            </button>

            <button
              type="button"
              id="btn-dashboard-new-client"
              onClick={() => {
                playAtelierSound('pop');
                onOpenNewClient();
              }}
              className="group/btn ghorzah-hero-btn-secondary relative overflow-hidden flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-b from-[#174D42]/95 to-[#0E342C]/95 hover:from-[#1C5A4E] hover:to-[#124036] text-[#FFFFFF] border border-[#236759]/70 rounded-[12px] text-[13px] font-bold motion-reduce:transition-none cursor-pointer min-h-[44px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B7A3]"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-[3px] rounded-[9px] border-[1.5px] border-dashed border-[#69B7A3]/90 group-hover/btn:border-[#8AD1BF] transition-colors"
              />
              <UserPlus className="relative z-[1] w-[17px] h-[17px] stroke-[1.85] text-[#9EE2D0] shrink-0" />
              <span className="relative z-[1]">عميل جديد</span>
            </button>

            {onOpenQuickPos && (
              <button
                type="button"
                id="btn-dashboard-quick-pos"
                onClick={() => {
                  playAtelierSound('cash');
                  onOpenQuickPos();
                }}
                className="group/btn ghorzah-hero-btn-secondary relative overflow-hidden flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-b from-[#174D42]/95 to-[#0E342C]/95 hover:from-[#1C5A4E] hover:to-[#124036] text-[#FFFFFF] border border-[#236759]/70 rounded-[12px] text-[13px] font-bold motion-reduce:transition-none cursor-pointer min-h-[44px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#69B7A3]"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[3px] rounded-[9px] border-[1.5px] border-dashed border-[#69B7A3]/90 group-hover/btn:border-[#8AD1BF] transition-colors"
                />
                <Receipt className="relative z-[1] w-[17px] h-[17px] stroke-[1.85] text-[#9EE2D0] shrink-0" />
                <span className="relative z-[1]">تسجيل دفعة</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* بطاقة البداية السريعة لأول استخدام فقط (تختفي تلقائياً بعد أول طلب أو عند الإخفاء) */}
      {orders.length === 0 && !quickStartDismissed && (
        <section
          aria-label="بداية سريعة"
          className="rounded-[22px] border border-[#C9B99B] dark:border-[#304750] bg-[#FBF6EB] dark:bg-[#182730] p-4 sm:p-5 shadow-2xs"
        >
          <div className="flex items-start justify-between gap-3 mb-3.5">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-[#171C20] dark:text-white">
                أهلاً بك في غرزة — ابدأ بـ 3 خطوات
              </h2>
              <p className="text-xs text-[#61584B] dark:text-[#9CB0BC] mt-0.5">
                تختفي هذه البطاقة تلقائياً بعد تسجيل أول طلب.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDismissQuickStart}
              aria-label="إخفاء بطاقة البداية السريعة"
              className="min-h-[40px] px-2.5 rounded-xl text-xs font-bold text-[#61584B] dark:text-[#9CB0BC] hover:bg-[#ECE2CE] dark:hover:bg-[#233742] inline-flex items-center gap-1 cursor-pointer transition-colors motion-reduce:transition-none shrink-0 focus-visible:outline-2 focus-visible:outline-[#CC7233]"
            >
              <X className="w-3.5 h-3.5" />
              <span>إخفاء</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => {
                playAtelierSound('pop');
                onOpenNewClient();
              }}
              className="flex items-center justify-between gap-3 p-3.5 min-h-[58px] rounded-2xl border border-[#D8CAAF] dark:border-[#304750] bg-[#F3EBD9]/75 dark:bg-[#132129] hover:border-[#8A6B3E] text-right transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#CC7233]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                    clients.length > 0
                      ? 'bg-[#1F8F5A]/15 text-[#177247] dark:text-[#4CD493]'
                      : 'bg-[#154A52]/12 text-[#154A52] dark:text-[#78D3DC]'
                  }`}
                >
                  {clients.length > 0 ? <Check className="w-4 h-4" /> : '1'}
                </span>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-black text-[#171C20] dark:text-white truncate">
                    أضف عميلاً
                  </div>
                  <div className="text-[11px] text-[#61584B] dark:text-[#9CB0BC] truncate">
                    {clients.length > 0 ? `تمت إضافة ${clients.length}` : 'الاسم والجوال والمقاس'}
                  </div>
                </div>
              </div>
              <ChevronLeft className="w-4 h-4 text-[#61584B] dark:text-[#9CB0BC] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                playAtelierSound('snip');
                onOpenNewOrder();
              }}
              className="flex items-center justify-between gap-3 p-3.5 min-h-[58px] rounded-2xl border border-[#CC7233]/45 dark:border-[#E5944D]/45 bg-[#CC7233]/10 dark:bg-[#E5944D]/12 hover:border-[#8A6B3E] text-right transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#CC7233]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-[#806237] text-white flex items-center justify-center text-xs font-black shrink-0">
                  2
                </span>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-black text-[#171C20] dark:text-white truncate">
                    أنشئ طلباً
                  </div>
                  <div className="text-[11px] text-[#61584B] dark:text-[#9CB0BC] truncate">
                    القماش والسعر وموعد التسليم
                  </div>
                </div>
              </div>
              <ChevronLeft className="w-4 h-4 text-[#B55E24] dark:text-[#F0B173] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="flex items-center justify-between gap-3 p-3.5 min-h-[58px] rounded-2xl border border-[#D8CAAF] dark:border-[#304750] bg-[#F3EBD9]/75 dark:bg-[#132129] hover:border-[#8A6B3E] text-right transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#CC7233]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-[#154A52]/12 text-[#154A52] dark:text-[#78D3DC] flex items-center justify-center text-xs font-black shrink-0">
                  3
                </span>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-black text-[#171C20] dark:text-white truncate">
                    تابع التسليم
                  </div>
                  <div className="text-[11px] text-[#61584B] dark:text-[#9CB0BC] truncate">
                    من القص حتى التسليم للعميل
                  </div>
                </div>
              </div>
              <ChevronLeft className="w-4 h-4 text-[#61584B] dark:text-[#9CB0BC] shrink-0" />
            </button>
          </div>
        </section>
      )}

      {/* ======================================================================= */}
      {/* 2. أهم أرقام اليوم فقط (4 مؤشرات بدون أي تكرار)                         */}
      {/* ======================================================================= */}
      <section aria-label="أهم أرقام اليوم">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5">
          <StatCard
            className="atelier-stagger-1 motion-reduce:animate-none"
            label="الطلبات الجارية"
            icon={<ClipboardList className="w-4 h-4 stroke-[1.85]" />}
            tone="amber"
            active={activeFilter === 'all'}
            onClick={() => {
              setActiveFilter('all');
              scrollToOrdersSection();
            }}
            value={<span dir="ltr" lang="en"><AnimatedCounter value={activeOrders.length} /></span>}
            hint="قيد العمل حالياً"
          />

          <StatCard
            className="atelier-stagger-2 motion-reduce:animate-none"
            label="جاهز للتسليم"
            icon={<CheckCircle2 className="w-4 h-4 stroke-[1.85]" />}
            tone="emerald"
            active={activeFilter === 'ready'}
            badge={stage4Orders.length > 0 ? <GhurzahAlertBadge count={stage4Orders.length} tone="emerald" size="sm" /> : undefined}
            onClick={() => navigateToFilteredOrders({ stageFilter: 'ready' })}
            value={<span dir="ltr" lang="en"><AnimatedCounter value={stage4Orders.length} /></span>}
            hint={stage4Orders.length > 0 ? 'اضغط لعرض الجاهزة للتسليم' : 'لا طلبات جاهزة الآن'}
          />

          <StatCard
            className="atelier-stagger-3 motion-reduce:animate-none"
            label="إجمالي المحصّل"
            icon={<Receipt className="w-4 h-4 stroke-[1.85]" />}
            tone="sky"
            onClick={() => onNavigateTab('reports')}
            value={
              <span className="inline-flex items-baseline gap-1">
                <span dir="ltr" lang="en"><AnimatedCounter value={totalPaid} /></span>
                <span className="text-xs font-bold text-[#3E4543] dark:text-[#D0DBE2]">{currencySymbol}</span>
              </span>
            }
            hint="عرض ملخص التقارير"
          />

          <StatCard
            className="atelier-stagger-4 motion-reduce:animate-none"
            label="العملاء"
            icon={<Users className="w-4 h-4 stroke-[1.85]" />}
            tone="burgundy"
            onClick={() => onNavigateTab('clients')}
            value={<span dir="ltr" lang="en"><AnimatedCounter value={clients.length} /></span>}
            hint="ملفات ومقاسات محفوظة"
          />
        </div>
      </section>

      {/* ======================================================================= */}
      {/* 3. يحتاج انتباهك الآن (تسليمات اليوم، متأخرات، نقص مخزون، مبالغ متبقية) */}
      {/* ======================================================================= */}
      <section
        aria-label="يحتاج انتباهك الآن"
        className="ghorzah-stat-card atelier-luxe-frame atelier-copper-edge-highlight rounded-[22px] border border-[#E3D9C6] dark:border-[#273E44] bg-gradient-to-b from-[#FFFFFF] to-[#FDFBF7] dark:from-[#16272B] dark:to-[#122024] overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#EFE8DA] dark:border-[#22373D] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                attentionItemsCount > 0
                  ? 'bg-gradient-to-b from-[#D2A34B] to-[#9E7023] border-[#EAC987]/55 text-white shadow-[inset_0_1px_0_rgba(255,250,235,0.42),inset_0_-1.5px_0_rgba(68,42,8,0.34),0_4px_10px_-3px_rgba(164,116,36,0.38)] dark:from-[#C2933C]/40 dark:to-[#8C641D]/45 dark:border-[#E8C986]/45 dark:text-[#F0D395]'
                  : 'bg-gradient-to-b from-[#1A584B] to-[#0E362E] border-[#348573]/50 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.32),inset_0_-1.5px_0_rgba(5,20,16,0.4),0_4px_10px_-3px_rgba(12,42,36,0.38)] dark:from-[#1B5749] dark:to-[#10382F] dark:border-[#4CD493]/38 dark:text-[#8EE7C5]'
              }`}
            >
              {attentionItemsCount > 0 ? (
                <AlertCircle className="w-4 h-4" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-black text-[#121817] dark:text-white leading-tight">
                  يحتاج انتباهك الآن
                </h2>
                {attentionItemsCount > 0 && (
                  <GhurzahAlertBadge count={attentionItemsCount} tone="amber" />
                )}
              </div>
              <p className="text-[11.5px] text-[#5A564D] dark:text-[#9CB2B9] mt-0.5 truncate">
                {attentionItemsCount > 0
                  ? 'أهم الأمور العاجلة التي تستحق مراجعتك اليوم'
                  : 'كل شيء منضبط اليوم — لا توجد متأخرات أو نواقص أو مبالغ معلقة'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => (onOpenInventory ? onOpenInventory() : onNavigateTab('inventory'))}
              className="atelier-btn-parchment hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-[#DDD1BC] dark:border-[#2A4249] bg-gradient-to-b from-[#FFFFFF] to-[#F6F1E7] dark:from-[#192D32] dark:to-[#132327] text-xs font-bold text-[#121817] dark:text-[#D3E0E4] hover:border-[#C5963E]/65 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5963E]"
            >
              <Package className="w-3.5 h-3.5 text-[#B58530] dark:text-[#E8C986] shrink-0" />
              <span>حركة مخزون</span>
            </button>

            {onOpenDeliveryAlerts && (overdueOrders.length > 0 || todayDeliveries.length > 0) && (
              <button
                type="button"
                onClick={onOpenDeliveryAlerts}
                className="atelier-btn-parchment hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-[#DDD1BC] dark:border-[#2A4249] bg-gradient-to-b from-[#FFFFFF] to-[#F6F1E7] dark:from-[#192D32] dark:to-[#132327] text-xs font-bold text-[#123E35] dark:text-[#84DCE5] hover:border-[#C5963E]/65 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5963E]"
              >
                <span>عرض التنبيهات</span>
                <GhurzahAlertBadge count={overdueOrders.length + todayDeliveries.length} tone="rose" />
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Optional Graduation Ceremony Alert — hidden completely when none exist */}
        {graduationAlerts.totalAlertCount > 0 && (
          <div
            role="status"
            aria-live="polite"
            className="px-4 sm:px-5 py-2.5 border-b border-[#E3D6BF] dark:border-[#263A44] bg-[#154A52]/6 dark:bg-[#52BFC9]/10 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="flex items-center gap-2 font-bold text-[#154A52] dark:text-[#78D3DC] min-w-0">
              <GraduationCap className="w-4 h-4 shrink-0 text-[#CC7233] dark:text-[#F0B173]" />
              <GhurzahAlertBadge count={graduationAlerts.totalAlertCount} tone="amber" />
              <span className="tabular-nums">
                {graduationAlerts.urgentDeliveryOrders.length > 0 &&
                graduationAlerts.startSoonOrders.length > 0
                  ? `طلبات تخرج: ${graduationAlerts.urgentDeliveryOrders.length} تسليم خلال 3 أيام · ${graduationAlerts.startSoonOrders.length} بدء/تنفيذ خلال 14 يوماً`
                  : graduationAlerts.urgentDeliveryOrders.length > 0
                  ? `طلب تخرج قريب: ${graduationAlerts.urgentDeliveryOrders.length} للتسليم خلال 3 أيام`
                  : `طلب تخرج قريب: ${graduationAlerts.startSoonOrders.length} للبدء/التنفيذ خلال 14 يوماً`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('graduation')}
              className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg border border-[#154A52]/25 dark:border-[#52BFC9]/35 bg-[#FBF6EB] dark:bg-[#16262E] text-[11.5px] font-bold text-[#154A52] dark:text-[#78D3DC] hover:border-[#8A6B3E] cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#CC7233]"
            >
              <span>عرض طلبات التخرج</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-x-reverse divide-[#EFE9DA] dark:divide-[#263A44]">
          {/* تسليمات اليوم */}
          <button
            type="button"
            onClick={() => {
              setActiveFilter('today');
              scrollToOrdersSection();
            }}
            className="group relative p-4 sm:px-5 sm:py-4 text-right hover:bg-[#FAF7F1] dark:hover:bg-[#1E303A] transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer flex flex-col justify-between gap-2 min-h-[96px] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#B6873B]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-4 h-[2px] bg-gradient-to-l from-transparent via-[#CC7233]/70 dark:via-[#F0B173]/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200"
            />
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#4E483E] dark:text-[#9CB0BC]">
              <span className="flex items-center gap-1.5">
                <span>تسليمات اليوم</span>
                {todayDeliveries.length > 0 && (
                  <GhurzahAlertBadge count={todayDeliveries.length} tone="amber" size="sm" />
                )}
              </span>
              <Clock
                className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                  todayDeliveries.length > 0
                    ? 'text-[#9A7137] dark:text-[#F0B173]'
                    : 'text-[#17443D] dark:text-[#4CD493]'
                }`}
              />
            </div>
            <div
              className={`text-2xl font-black tabular-nums leading-none ${
                todayDeliveries.length > 0
                  ? 'text-[#8B622B] dark:text-[#F0B173]'
                  : 'text-[#17443D] dark:text-[#4CD493]'
              }`}
            >
              <AnimatedCounter value={todayDeliveries.length} />
            </div>
            <div className="text-[11px] text-[#5D574D] dark:text-[#8CA0AC] flex items-center justify-between gap-1">
              <span className="truncate">
                {todayDeliveries.length > 0 ? 'اضغط للمتابعة' : 'لا تسليمات اليوم'}
              </span>
              <ChevronLeft className="w-3.5 h-3.5 opacity-60 group-hover:-translate-x-0.5 transition-transform motion-reduce:transition-none shrink-0" />
            </div>
          </button>

          {/* طلبات متأخرة */}
          <button
            type="button"
            onClick={() =>
              navigateToFilteredOrders({ overdueOnly: true, showFiltersPanel: true })
            }
            className="group relative p-4 sm:px-5 sm:py-4 text-right hover:bg-[#FAF7F1] dark:hover:bg-[#1E303A] transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer flex flex-col justify-between gap-2 min-h-[96px] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#B6873B]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-4 h-[2px] bg-gradient-to-l from-transparent via-[#B43245]/70 dark:via-[#FF8596]/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200"
            />
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#4E483E] dark:text-[#9CB0BC]">
              <span className="flex items-center gap-1.5">
                <span>طلبات متأخرة</span>
                {overdueOrders.length > 0 && (
                  <GhurzahAlertBadge count={overdueOrders.length} tone="rose" size="sm" />
                )}
              </span>
              <AlertTriangle
                className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                  overdueOrders.length > 0
                    ? 'text-[#B43245] dark:text-[#FF8596]'
                    : 'text-[#17443D] dark:text-[#4CD493]'
                }`}
              />
            </div>
            <div
              className={`text-2xl font-black tabular-nums leading-none ${
                overdueOrders.length > 0
                  ? 'text-[#A62538] dark:text-[#FF8596]'
                  : 'text-[#17443D] dark:text-[#4CD493]'
              }`}
            >
              <AnimatedCounter value={overdueOrders.length} />
            </div>
            <div className="text-[11px] text-[#5D574D] dark:text-[#8CA0AC] flex items-center justify-between gap-1">
              <span className="truncate">
                {overdueOrders.length > 0 ? 'اضغط لعرض المتأخرة' : 'المواعيد منضبطة'}
              </span>
              <ChevronLeft className="w-3.5 h-3.5 opacity-60 group-hover:-translate-x-0.5 transition-transform motion-reduce:transition-none shrink-0" />
            </div>
          </button>

          {/* نقص مخزون */}
          <button
            type="button"
            onClick={() => {
              if (lowStockCount > 0) {
                applyInventoryLowStockFilter(workshopScopeId);
              }
              if (onOpenInventory) onOpenInventory();
              else onNavigateTab('inventory');
            }}
            aria-label={
              lowStockCount > 0
                ? `نقص مخزون: ${lowStockCount} صنف — اضغط لعرض النواقص فقط`
                : totalFabricsCount > 0
                ? `نقص مخزون: 0 — مخزون كفاية والأرصدة مستقرة لـ ${totalFabricsCount} صنف مسجل`
                : 'نقص مخزون: ما سجلت أصناف بعد — اضغط لفتح المخزون وإضافة أقمشة'
            }
            className="group relative p-4 sm:px-5 sm:py-4 text-right hover:bg-[#FAF7F1] dark:hover:bg-[#1E303A] transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer flex flex-col justify-between gap-2 min-h-[96px] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#B6873B]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-4 h-[2px] bg-gradient-to-l from-transparent via-[#17443D]/65 dark:via-[#4CD493]/65 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200"
            />
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#4E483E] dark:text-[#9CB0BC]">
              <span className="flex items-center gap-1.5 flex-wrap">
                <span>نقص مخزون</span>
                {lowStockCount > 0 ? (
                  <GhurzahAlertBadge count={lowStockCount} tone="amber" size="sm" />
                ) : totalFabricsCount > 0 ? (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#17443D]/10 text-[#17443D] border border-[#17443D]/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/25">
                    مخزون كفاية
                  </span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#756857]/12 dark:bg-[#8CA0AC]/20 text-[#574E41] dark:text-[#A7BAC5]">
                    ما سجلت شي
                  </span>
                )}
              </span>
              <Package
                className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                  lowStockCount > 0
                    ? 'text-[#9A7137] dark:text-[#F0B173]'
                    : totalFabricsCount > 0
                    ? 'text-[#17443D] dark:text-[#4CD493]'
                    : 'text-[#6E6354] dark:text-[#8CA0AC]'
                }`}
              />
            </div>
            <div
              className={`text-2xl font-black tabular-nums leading-none ${
                lowStockCount > 0
                  ? 'text-[#8B622B] dark:text-[#F0B173]'
                  : totalFabricsCount > 0
                  ? 'text-[#17443D] dark:text-[#4CD493]'
                  : 'text-[#5C5347] dark:text-[#8CA0AC]'
              }`}
            >
              <AnimatedCounter value={lowStockCount} />
            </div>
            <div className="text-[11px] text-[#5D574D] dark:text-[#8CA0AC] flex items-center justify-between gap-1">
              <span className="truncate">
                {lowStockCount > 0
                  ? 'اضغط لعرض النواقص فقط'
                  : totalFabricsCount > 0
                  ? `الأرصدة مستقرة · ${totalFabricsCount} ${
                      totalFabricsCount === 1
                        ? 'قماش مسجل'
                        : totalFabricsCount === 2
                        ? 'قماشان مسجلان'
                        : totalFabricsCount <= 10
                        ? 'أقمشة مسجلة'
                        : 'قماش مسجل'
                    }`
                  : 'ما سجلت أقمشة بعد · اضغط للإضافة'}
              </span>
              <ChevronLeft className="w-3.5 h-3.5 opacity-60 group-hover:-translate-x-0.5 transition-transform motion-reduce:transition-none shrink-0" />
            </div>
          </button>

          {/* مبالغ متبقية */}
          <button
            type="button"
            onClick={() =>
              navigateToFilteredOrders({ paymentFilter: 'due_balance', showFiltersPanel: true })
            }
            className="group relative p-4 sm:px-5 sm:py-4 text-right hover:bg-[#FAF7F1] dark:hover:bg-[#1E303A] transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer flex flex-col justify-between gap-2 min-h-[96px] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#B6873B]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-4 h-[2px] bg-gradient-to-l from-transparent via-[#9A7137]/70 dark:via-[#F0B173]/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200"
            />
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#4E483E] dark:text-[#9CB0BC]">
              <span className="flex items-center gap-1.5">
                <span>مبالغ متبقية</span>
                {remainingBalanceOrders.length > 0 && (
                  <GhurzahAlertBadge count={remainingBalanceOrders.length} tone="amber" size="sm" />
                )}
              </span>
              <Receipt
                className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                  totalRemainingBalance > 0
                    ? 'text-[#9A7137] dark:text-[#F0B173]'
                    : 'text-[#17443D] dark:text-[#4CD493]'
                }`}
              />
            </div>
            <div
              className={`text-2xl font-black tabular-nums leading-none truncate ${
                totalRemainingBalance > 0
                  ? 'text-[#8B622B] dark:text-[#F0B173]'
                  : 'text-[#17443D] dark:text-[#4CD493]'
              }`}
            >
              <AnimatedCounter value={totalRemainingBalance} />{' '}
              <span className="text-xs font-bold text-[#5D574D] dark:text-[#9CB0BC]">{currencySymbol}</span>
            </div>
            <div className="text-[11px] text-[#5D574D] dark:text-[#8CA0AC] flex items-center justify-between gap-1">
              <span className="truncate">
                {totalRemainingBalance > 0
                  ? `عند ${remainingBalanceOrders.length} ${remainingBalanceOrders.length === 1 ? 'طلب' : 'طلبات'}`
                  : 'كل الفواتير مسددة'}
              </span>
              <ChevronLeft className="w-3.5 h-3.5 opacity-60 group-hover:-translate-x-0.5 transition-transform motion-reduce:transition-none shrink-0" />
            </div>
          </button>
        </div>
      </section>


      {/* ======================================================================= */}
      {/* 4. متابعة الطلبات (رسم واحد مفيد لمراحل الإنتاج + بحث مباشر)          */}
      {/* ======================================================================= */}
      <section
        id="dashboard-orders-section"
        aria-label="متابعة الطلبات الحالية"
        className="ghorzah-stat-card atelier-luxe-frame atelier-copper-edge-highlight bg-gradient-to-b from-[#FFFFFF] to-[#FDFBF7] dark:from-[#16272B] dark:to-[#122024] rounded-[22px] border border-[#E3D9C6] dark:border-[#273E44] overflow-visible transition-colors"
      >

        {/* رأس القسم المدمج + البحث السريع + شريط الأولوية */}
        <div className="relative p-4 sm:p-5 border-b border-[#EFE8DA] dark:border-[#22373D] flex flex-col gap-3.5">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-b from-[#1A584B] to-[#0E362E] text-white border border-[#348573]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.34),inset_0_-1.5px_0_rgba(5,20,16,0.42),0_4px_12px_-3px_rgba(12,42,36,0.4)] flex items-center justify-center shrink-0">
                  <ClipboardList className="w-4 h-4" />
                </div>
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h2 className="font-black text-[#121817] dark:text-white text-sm sm:text-base tracking-tight">
                    متابعة الطلبات الحالية
                  </h2>
                  <span className="text-xs font-bold text-[#4F565B] dark:text-[#C8D8DE] tabular-nums">
                    ({displayedOrders.length})
                  </span>
                  {activeGarmentMixLabel && (
                    <span className="hidden sm:inline text-[11px] font-bold text-[#666B6E] dark:text-[#96ABB4] tabular-nums">
                      · {activeGarmentMixLabel}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={navigateToCurrentFilterOrders}
                className="lg:hidden text-xs font-bold text-[#154A52] dark:text-[#F0B173] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>عرض الكل</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* البحث + روابط سريعة في صف واحد على الشاشات الكبيرة */}
            <div className="flex items-center gap-2 flex-1 lg:max-w-xl">
              <div className="group relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#666B6E] dark:text-[#A6B6C0] group-focus-within:text-[#CC7233] dark:group-focus-within:text-[#E5944D] transition-colors absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  data-atelier-search="true"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && searchQuery) {
                      e.preventDefault();
                      setSearchQuery('');
                    } else if (e.key === 'Enter') {
                      if (searchResults.length > 0) {
                        e.preventDefault();
                        const first = searchResults[0];
                        setSearchQuery('');
                        onSelectOrder(first);
                      } else if (clientSearchResults.length > 0) {
                        e.preventDefault();
                        setSearchQuery('');
                        onNavigateTab('clients');
                      } else if (fabricSearchResults.length > 0) {
                        e.preventDefault();
                        setSearchQuery('');
                        if (onOpenInventory) onOpenInventory();
                        else onNavigateTab('inventory');
                      }
                    }
                  }}
                  placeholder="ابحث عن طلب، عميل، جوال، أو قماش..."
                  className="kh-input w-full pr-10 pl-16 py-2 text-xs sm:text-sm min-h-[44px] sm:min-h-[40px]"
                />
                <div className="absolute left-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  {searchQuery ? (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="مسح البحث"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#666B6E] hover:text-[#171C20] dark:text-[#D0DBE2] dark:hover:text-white rounded-lg hover:bg-[#DDD0B8] dark:hover:bg-[#233742] transition-colors motion-reduce:transition-none cursor-pointer"
                      title="مسح البحث (Esc)"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  ) : onOpenCommandPalette ? (
                    <button
                      type="button"
                      onClick={onOpenCommandPalette}
                      aria-label="فتح الأوامر السريعة"
                      className="hidden sm:flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#DDD0B8] dark:bg-[#0C161D] text-[#4F565B] dark:text-[#D0DBE2] text-[10px] font-bold border border-[#C9B99B] dark:border-[#304750] cursor-pointer hover:text-[#C86F32] dark:hover:text-[#E5944D] transition-colors motion-reduce:transition-none"
                      title="الأوامر السريعة (⌘K)"
                    >
                      <kbd className="font-mono">⌘K</kbd>
                    </button>
                  ) : null}
                </div>

                {searchQuery.trim() && (
                  <div className="absolute top-full mt-2 inset-x-0 bg-[#FFFFFF]/[0.99] dark:bg-[#142327]/[0.99] md:bg-[#FFFFFF]/98 md:dark:bg-[#142327]/98 md:backdrop-blur-md rounded-2xl border border-[#DDD1BC] dark:border-[#2C454C] atelier-modal-elevation p-2.5 z-40 space-y-1 max-h-80 overflow-y-auto overscroll-contain animate-in fade-in slide-in-from-top-1 duration-150 motion-reduce:animate-none">
                    <div className="text-[11px] font-bold text-[#4F565B] dark:text-[#C8D8DE] pb-1.5 px-2 border-b border-[#EAE2D2] dark:border-[#22373D] flex items-center justify-between">
                      <span>نتائج البحث ({totalSearchMatches})</span>
                      {totalSearchMatches > 0 && (
                        <span className="text-[#946620] dark:text-[#E8C986]">Enter للفتح</span>
                      )}
                    </div>

                    {totalSearchMatches === 0 ? (
                      <div className="py-5 px-3 text-center space-y-2.5">
                        <p className="text-xs text-[#666B6E] dark:text-[#C5CDD2]">
                          لا توجد نتائج مطابقة لـ «{searchQuery}»
                        </p>
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="min-h-[38px] px-3.5 rounded-xl border border-[#C9B99B] dark:border-[#364F59] bg-[#FBF6EB] dark:bg-[#132129] text-xs font-bold text-[#154A52] dark:text-[#78D3DC] hover:border-[#8A6B3E] transition-colors motion-reduce:transition-none cursor-pointer"
                        >
                          مسح البحث
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {searchResults.slice(0, 8).map(order => {
                          const fin = financialsByOrderId.get(order.id) ?? calculateOrderFinancials(order);
                          const statusCfg = ORDER_STATUS_CONFIG[order.status];
                          return (
                            <button
                              key={`ord-${order.id}`}
                              type="button"
                              onClick={() => {
                                setSearchQuery('');
                                onSelectOrder(order);
                              }}
                              className="w-full text-right p-2.5 min-h-[44px] hover:bg-[#E4D7BF] dark:hover:bg-[#22353E] rounded-xl cursor-pointer flex items-center justify-between gap-3 text-xs transition-colors motion-reduce:transition-none"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="w-7 h-7 rounded-lg bg-[#CC7233]/12 text-[#B55E24] dark:text-[#F0B173] flex items-center justify-center shrink-0">
                                  <ClipboardList className="w-3.5 h-3.5" />
                                </span>
                                <div className="min-w-0">
                                  <span className="font-bold text-[#171C20] dark:text-white flex items-center gap-1.5 truncate">
                                    <span className="font-mono text-[#694E28] dark:text-[#F0B173] tabular-nums">#{order.orderNumber}</span>
                                    <span className="truncate">{order.clientName}</span>
                                  </span>
                                  <span className="text-[#666B6E] dark:text-[#C5CDD2] text-[11px] block truncate">
                                    طلب · {statusCfg?.label || order.status}
                                  </span>
                                </div>
                              </div>
                              <span className="font-bold text-[#171C20] dark:text-white tabular-nums shrink-0">
                                {fin.totalPrice} {currencySymbol}
                              </span>
                            </button>
                          );
                        })}

                        {clientSearchResults.slice(0, 6).map(client => (
                          <button
                            key={`cli-${client.id}`}
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              onNavigateTab('clients');
                            }}
                            className="w-full text-right p-2.5 min-h-[44px] hover:bg-[#E4D7BF] dark:hover:bg-[#22353E] rounded-xl cursor-pointer flex items-center justify-between gap-3 text-xs transition-colors motion-reduce:transition-none"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-7 h-7 rounded-lg bg-[#154A52]/12 text-[#154A52] dark:text-[#78D3DC] flex items-center justify-center shrink-0">
                                <Users className="w-3.5 h-3.5" />
                              </span>
                              <div className="min-w-0">
                                <span className="font-bold text-[#171C20] dark:text-white block truncate">{client.name}</span>
                                <span className="text-[#666B6E] dark:text-[#C5CDD2] text-[11px] font-mono block tabular-nums truncate" dir="ltr">
                                  {client.phone || 'بدون جوال'}
                                </span>
                              </div>
                            </div>
                            <span className="text-[11px] font-bold text-[#154A52] dark:text-[#78D3DC] shrink-0">عميل</span>
                          </button>
                        ))}

                        {fabricSearchResults.slice(0, 6).map(fabric => (
                          <button
                            key={`fab-${fabric.id}`}
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              if (onOpenInventory) onOpenInventory();
                              else onNavigateTab('inventory');
                            }}
                            className="w-full text-right p-2.5 min-h-[44px] hover:bg-[#E4D7BF] dark:hover:bg-[#22353E] rounded-xl cursor-pointer flex items-center justify-between gap-3 text-xs transition-colors motion-reduce:transition-none"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-7 h-7 rounded-lg bg-[#1F8F5A]/12 text-[#177247] dark:text-[#4CD493] flex items-center justify-center shrink-0">
                                <Package className="w-3.5 h-3.5" />
                              </span>
                              <div className="min-w-0">
                                <span className="font-bold text-[#171C20] dark:text-white block truncate">{fabric.name}</span>
                                <span className="text-[#666B6E] dark:text-[#C5CDD2] text-[11px] block truncate tabular-nums">
                                  قماش · متاح {fabric.quantity} {fabric.unit === 'meter' ? 'متر' : fabric.unit === 'yard' ? 'ياردة' : fabric.unit === 'roll' ? 'لفة' : 'قطعة'}
                                </span>
                              </div>
                            </div>
                            <span className={`text-[11px] font-bold shrink-0 ${fabric.quantity <= fabric.minAlertThreshold ? 'text-[#B55E24] dark:text-[#F0B173]' : 'text-[#177247] dark:text-[#4CD493]'}`}>
                              {fabric.quantity <= fabric.minAlertThreshold ? 'قرب يخلص' : 'مخزون'}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={navigateToCurrentFilterOrders}
                className="hidden lg:inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-[#C9B99B] dark:border-[#304750] text-xs font-bold text-[#154A52] dark:text-[#F0B173] hover:bg-[#DDD0B8] dark:hover:bg-[#233742] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>إدارة الطلبات</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* رسم واحد بسيط ومفيد: توزيع الطلبات الجارية حسب المرحلة */}
          <div className="relative z-10 space-y-2.5">
            {activeOrders.length > 0 && (
              <div
                className="ghorzah-recessed-track h-2.5 w-full rounded-full overflow-hidden flex gap-0.5 bg-[#EAE3D5] dark:bg-[#0A1417] p-[1.5px]"
                aria-label="شريط توزيع الطلبات على مراحل التنفيذ"
              >
                {[
                  { id: 'stage_1' as OrderFilterTab, label: 'استلام', count: stage1Orders.length, cls: 'bg-gradient-to-l from-[#B48430] to-[#E2BA68] rounded-full' },
                  { id: 'stage_2' as OrderFilterTab, label: 'قص', count: stage2Orders.length, cls: 'bg-gradient-to-l from-[#123E35] to-[#2B7C6B] rounded-full' },
                  { id: 'stage_3' as OrderFilterTab, label: 'خياطة وبروفة', count: stage3Orders.length, cls: 'bg-gradient-to-l from-[#1B4252] to-[#3B829E] rounded-full' },
                  { id: 'ready' as OrderFilterTab, label: 'جاهز', count: stage4Orders.length, cls: 'bg-gradient-to-l from-[#187A4E] to-[#4CD493] rounded-full' },
                ]
                  .filter((s) => s.count > 0)
                  .map((seg) => {
                    const pct = Math.max(4, Math.round((seg.count / activeOrders.length) * 100));
                    return (
                      <button
                        key={seg.id}
                        type="button"
                        onClick={() => setActiveFilter((prev) => (prev === seg.id ? 'all' : seg.id))}
                        title={`${seg.label}: ${seg.count} (${pct}%)`}
                        style={{ width: `${pct}%` }}
                        className={`atelier-bar-segment h-full cursor-pointer motion-reduce:transition-none ${seg.cls} ${
                          activeFilter !== 'all' && activeFilter !== seg.id ? 'opacity-30' : 'opacity-95 hover:opacity-100'
                        }`}
                      />
                    );
                  })}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setActiveFilter('all')}
                className={`min-h-[38px] px-3 rounded-xl font-bold transition-[background-color,color,border-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5963E] ${
                  activeFilter === 'all'
                    ? 'bg-gradient-to-b from-[#175146] to-[#0E362E] text-white border-[#E8C986]/50 atelier-btn-highlight'
                    : 'atelier-btn-parchment bg-gradient-to-b from-[#FFFFFF] to-[#F6F1E7] dark:from-[#17282D] dark:to-[#111F23] text-[#121817] dark:text-[#D3E0E4] border-[#E3D9C6] dark:border-[#273E44] hover:border-[#C5963E]/70'
                }`}
              >
                الكل
              </button>

              {[
                { id: 'stage_1' as OrderFilterTab, stage: 1 as const, label: 'استلام', count: stage1Orders.length, textCls: 'text-[#946620] dark:text-[#ECCD8B]' },
                { id: 'stage_2' as OrderFilterTab, stage: 2 as const, label: 'قص', count: stage2Orders.length, textCls: 'text-[#123E35] dark:text-[#78D3DC]' },
                { id: 'stage_3' as OrderFilterTab, stage: 3 as const, label: 'خياطة وبروفة', count: stage3Orders.length, textCls: 'text-[#1B4252] dark:text-[#8AC9F0]' },
                { id: 'ready' as OrderFilterTab, stage: 4 as const, label: 'جاهز', count: stage4Orders.length, textCls: 'text-[#123E35] dark:text-[#4CD493]' },
                { id: 'urgent' as OrderFilterTab, stage: null, label: 'مستعجل', count: urgentOrders.length, textCls: 'text-[#8C2536] dark:text-[#FF8596]' },
              ].map((seg) => {
                const isSelected = activeFilter === seg.id;
                return (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => setActiveFilter((prev) => (prev === seg.id ? 'all' : seg.id))}
                    className={`min-h-[38px] px-3 rounded-xl font-bold transition-[background-color,color,border-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer inline-flex items-center gap-1.5 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5963E] ${
                      isSelected
                        ? 'bg-[#FFFFFF] dark:bg-[#1C3137] border-[#C5963E] dark:border-[#E8C986] ring-1 ring-[#C5963E]/24 shadow-[0_3px_10px_-3px_rgba(197,150,62,0.22)] text-[#121817] dark:text-white'
                        : 'atelier-btn-parchment bg-gradient-to-b from-[#FFFFFF] to-[#F6F1E7] dark:from-[#17282D] dark:to-[#111F23] text-[#353C3A] dark:text-[#D3E0E4] border-[#E3D9C6] dark:border-[#273E44] hover:border-[#C5963E]/70'
                    }`}
                  >
                    {seg.stage ? (
                      <AtelierStageCrest stage={seg.stage} className={`w-3.5 h-3.5 shrink-0 ${seg.textCls}`} />
                    ) : (
                      <Flame className={`w-3.5 h-3.5 shrink-0 ${seg.textCls}`} />
                    )}
                    <span>{seg.label}</span>
                    <span className={`tabular-nums font-black ${seg.textCls}`}>{seg.count}</span>
                  </button>
                );
              })}

              {(activeFilter === 'today' || activeFilter === 'unpaid') && (
                <button
                  type="button"
                  onClick={() => setActiveFilter('all')}
                  className="min-h-[38px] px-3 rounded-xl font-bold bg-[#806237] text-white inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CC7233]"
                >
                  <span>{activeFilter === 'today' ? 'تسليمات اليوم' : 'مبالغ متبقية'}</span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* جدول الطلبات المرتب بدقة */}
        {displayedOrders.length === 0 ? (
          <div className="p-4 sm:p-6">
            <EmptyState
              icon={<Atelier3DShears className="w-7 h-7" />}
              title={
                searchQuery.trim()
                  ? 'لا توجد طلبات مطابقة للبحث'
                  : activeFilter !== 'all'
                  ? 'لا توجد طلبات ضمن هذا التصنيف الآن'
                  : 'لم تسجل أي طلب بعد'
              }
              description={
                searchQuery.trim()
                  ? 'جرّب اسماً أو رقم جوال آخر أو امسح البحث.'
                  : activeFilter !== 'all'
                  ? 'يمكنك عرض كل الطلبات الجارية لمتابعة باقي المراحل.'
                  : 'ابدأ بتسجيل أول طلب تفصيل وسيظهر هنا مع مراحل تنفيذه.'
              }
              action={
                searchQuery.trim() ? (
                  <Button variant="outline" size="md" onClick={() => setSearchQuery('')}>
                    مسح البحث
                  </Button>
                ) : activeFilter !== 'all' ? (
                  <Button variant="outline" size="md" onClick={() => setActiveFilter('all')}>
                    عرض كل الطلبات
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="md"
                    leftIcon={<Plus className="w-4 h-4" />}
                    onClick={onOpenNewOrder}
                  >
                    إنشاء أول طلب
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <div className="p-3.5 sm:p-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {visibleDashboardOrders.map((order, idx) => {
                const fin = financialsByOrderId.get(order.id) ?? calculateOrderFinancials(order);
                const pipeline = getOrderPipelineStage(order.status);
                const statusCfg = ORDER_STATUS_CONFIG[order.status];
                const swatch = getOrderSwatchColors(order);
                const schedule = getDeliveryScheduleInfo(order.deliveryDate, order.status, todayStr);
                const fittingInfo = getFittingScheduleInfo(order.fittingDate, order.status, todayStr);
                const isOverdue = schedule.tone === 'rose';

                return (
                  <article
                    key={`${activeFilter}-${order.id}`}
                    style={{ '--atelier-delay': `${Math.min(idx, 5) * 32}ms` } as React.CSSProperties}
                    onClick={() => onSelectOrder(order)}
                    className={`atelier-order-card atelier-card-cascade group overflow-hidden rounded-2xl border p-4 transition-[transform,border-color,box-shadow,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer flex flex-col justify-between gap-3 bg-gradient-to-b from-[#FFFFFF] to-[#FCF9F3] dark:from-[#17282D] dark:to-[#122024] hover:-translate-y-0.5 ${
                      isOverdue
                        ? 'border-rose-400/65 dark:border-rose-500/45'
                        : 'border-[#E3D9C6] dark:border-[#273E44] hover:border-[#C5963E]/75 dark:hover:border-[#E8C986]/60'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-0 inset-x-6 h-[1.5px] bg-gradient-to-l from-transparent ${
                        isOverdue ? 'via-[#D83E53]/75' : 'via-[#C5963E]/75 dark:via-[#E8C986]/75'
                      } to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200`}
                    />
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span
                            aria-hidden="true"
                            className="atelier-swatch-hover mt-1 w-3.5 h-3.5 rounded-full border border-black/15 dark:border-white/25 ring-2 ring-[#E5944D]/20 dark:ring-[#F6D692]/20 shrink-0"
                            style={{
                              background:
                                swatch.isReversible && swatch.secondaryColor
                                  ? `linear-gradient(135deg, ${swatch.primaryColor} 50%, ${swatch.secondaryColor} 50%)`
                                  : swatch.primaryColor,
                            }}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h3 className="font-black text-sm text-[#171C20] dark:text-white group-hover:text-[#C86F32] dark:group-hover:text-[#E5944D] transition-colors duration-150 truncate">
                                {order.clientName}
                              </h3>
                              <span className="font-mono font-black text-xs text-[#C86F32] dark:text-[#E5944D] tabular-nums">
                                #{order.orderNumber}
                              </span>
                              {order.isUrgent && (
                                <span title="مستعجل" className="inline-flex items-center gap-0.5 text-[10px] font-black text-[#D83E53] dark:text-[#EE687B]">
                                  <Flame className="w-3 h-3 shrink-0" />
                                  مستعجل
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#525E68] dark:text-[#9CB0BC] tabular-nums mt-0.5">
                              <span dir="ltr">{order.clientPhone || 'بدون جوال'}</span>
                              {order.clientPhone?.trim() && (
                                <button
                                  type="button"
                                  onClick={(e) => handleCopyPhone(e, order)}
                                  title="نسخ رقم الجوال"
                                  aria-label="نسخ رقم الجوال"
                                  className="w-5 h-5 inline-flex items-center justify-center rounded hover:bg-[#D5C6AA] dark:hover:bg-[#2A414E] cursor-pointer"
                                >
                                  {copiedPhoneId === order.id ? (
                                    <Check className="w-3 h-3 text-[#1F8F5A] dark:text-[#4CD493]" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-left shrink-0 tabular-nums">
                          <div className="text-sm font-black text-[#171C20] dark:text-white">
                            {fin.totalPrice.toLocaleString()} {currencySymbol}
                          </div>
                          <div
                            className={`text-[11px] font-bold ${
                              fin.remainingPrice > 0
                                ? 'text-[#C86F32] dark:text-[#E5944D]'
                                : 'text-[#177247] dark:text-[#4CD493]'
                            }`}
                          >
                            {fin.remainingPrice > 0
                              ? `متبقي ${fin.remainingPrice.toLocaleString()} ${currencySymbol}`
                              : 'مسدد ✓'}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-[#E6DAC4]/80 dark:border-[#243842]">
                        <div className="inline-flex items-center gap-1.5 font-bold text-[#154A52] dark:text-[#78D3DC] min-w-0">
                          {isNecktieOrder(order) ? (
                            <Tag className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <BespokeGarmentSilhouette
                              type={
                                isYalakOrder(order)
                                  ? 'yalak'
                                  : isShirtOrder(order)
                                  ? 'shirt'
                                  : isSuitOrder(order)
                                  ? 'suit'
                                  : isPantsOrder(order)
                                  ? 'pants'
                                  : 'thobe'
                              }
                              className="w-3.5 h-3.5 shrink-0"
                            />
                          )}
                          <span className="truncate">{order.garmentType || garmentLabel}</span>
                          {order.fabricDetails && (
                            <span className="text-[11px] font-medium text-[#5C5347] dark:text-[#9CB0BC] truncate">
                              · {order.fabricDetails}
                            </span>
                          )}
                        </div>

                        <div className="text-[11px] tabular-nums flex items-center gap-2 shrink-0">
                          {order.deliveryDate ? (
                            <span className={`font-bold ${isOverdue ? 'text-[#C42D42] dark:text-[#FF8596]' : 'text-[#171C20] dark:text-[#E2EBF0]'}`}>
                              {schedule.label || order.deliveryDate.slice(0, 10)}
                            </span>
                          ) : (
                            <span className="text-[#6E6557] dark:text-[#8CA0AC]">غير محدد</span>
                          )}
                          {fittingInfo && (
                            <span className="text-[#9E4F1B] dark:text-[#F0B173]">
                              · بروفة {fittingInfo.dateStr}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1.5 text-xs font-black">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              order.status === 'ready' || order.status === 'delivered'
                                ? 'bg-[#1F8F5A]'
                                : isOverdue
                                ? 'bg-[#D83E53]'
                                : 'bg-[#806237]'
                            }`}
                          />
                          <span className="text-[#171C20] dark:text-white">
                            {statusCfg?.label || order.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4].map((s) => (
                            <span
                              key={s}
                              className={`h-1.5 rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                s <= pipeline.step
                                  ? s === pipeline.step
                                    ? 'w-6 bg-gradient-to-l from-[#1F8F5A] to-[#4CD493] dark:from-[#2CB373] dark:to-[#7DE0AE]'
                                    : 'w-5 bg-[#1F8F5A] dark:bg-[#4CD493]'
                                  : 'w-4 bg-[#D8CAAF] dark:bg-[#2C424C]'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex flex-wrap items-center justify-between gap-1.5 pt-2.5 border-t border-[#E6DAC4]/80 dark:border-[#243842]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        variant="primary"
                        size="sm"
                        className="min-h-[36px] px-2.5 text-[11px]"
                        leftIcon={<CheckCircle2 className="w-3.5 h-3.5 text-[#F0B173]" />}
                        onClick={(e) => handleQuickAdvanceStatus(e, order.id)}
                      >
                        {pipeline.nextActionLabel}
                      </Button>

                      <div className="flex items-center gap-1.5">
                        {onOpenQuickPos && fin.remainingPrice > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenQuickPos(order);
                            }}
                            title="تحصيل المتبقي وإصدار سند قبض"
                            className="min-h-[36px] px-2.5 rounded-lg text-[11px] font-black text-[#9E4F1B] dark:text-[#F0B173] bg-[#CC7233]/12 dark:bg-[#E5944D]/15 hover:bg-[#CC7233]/22 border border-[#CC7233]/25 dark:border-[#E5944D]/30 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Receipt className="w-3.5 h-3.5 shrink-0" />
                            <span>تحصيل</span>
                          </button>
                        )}

                        {order.clientPhone && whatsappEnabled && (
                          <button
                            type="button"
                            onClick={(e) => handleSendWhatsAppUpdate(e, order)}
                            title="إرسال تحديث عبر واتساب"
                            aria-label="إرسال تحديث عبر واتساب"
                            className="w-9 h-9 rounded-lg border border-[#C9B99B] dark:border-[#304750] bg-[#F9F3E6]/75 dark:bg-[#15242D] text-[#177247] dark:text-[#4CD493] hover:bg-[#1F8F5A]/12 flex items-center justify-center cursor-pointer"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onSelectOrder(order)}
                          title="عرض التفاصيل"
                          aria-label="عرض التفاصيل"
                          className="w-9 h-9 rounded-lg border border-[#C9B99B] dark:border-[#304750] bg-[#F9F3E6]/75 dark:bg-[#15242D] text-[#171C20] dark:text-[#D0DBE2] hover:bg-[#E4D7BF] dark:hover:bg-[#233742] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#C86F32] dark:text-[#E5944D]" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[#DACDB5] dark:border-[#2A3F49] flex flex-wrap items-center justify-center gap-2.5">
              {displayedOrders.length > visibleDashboardOrders.length && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDashboardTableLimit((c) => c + 25)}
                >
                  عرض المزيد ({displayedOrders.length - visibleDashboardOrders.length} طلب متبقي)
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={navigateToCurrentFilterOrders}
                rightIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              >
                {activeFilter !== 'all' ? 'عرض الطلبات المطابقة في السجل' : 'عرض سجل جميع الطلبات'}
              </Button>
            </div>
          </div>
        )}
      </section>

    </div>
  );
};

export const Dashboard = React.memo(DashboardComponent);
