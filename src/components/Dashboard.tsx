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
import { getCurrencySymbol, formatNumber, formatMoney } from '../utils/currency';
import { calculateOrderFinancials } from '../utils/orderFinancials';
import { isOrderOverdue } from '../utils/reportCalculations';
import { AnimatedCounter } from './ui/AnimatedCounter';
import { Button, EmptyState, MoneyDisplay, StatCard, GhurzahAlertBadge } from './ui/DesignSystem';
import {
  Atelier3DShears,
  AtelierCornerCrests,
  AtelierSilkThreadArc,
  AtelierStageCrest,
  BespokeGarmentSilhouette,
} from './ui/AtelierCraftVectors';
import {
  GarmentMiniGlyph,
  GoldScaleAccent,
  NeedleStitchAccent,
  StitchSeparatorBand,
  resolveOrderGarmentKind,
} from './ui/GhurzahAestheticArt';
import {
  getDeliveryScheduleInfo,
  getFittingScheduleInfo,
  getOrderSwatchColors,
} from '../utils/orderPresentation';
import { toast } from './ui/ToastNotification';
import atelierHeroBg from '../assets/images/ghurza_petrol_atelier_hero_1798299651870.jpg';
import coutureThobeImg from '../assets/images/ghurza_couture_thobe_4k_1798300837344.jpg';
import coutureSuitImg from '../assets/images/ghurza_couture_suit_4k_1798300838006.jpg';
import fabricVaultImg from '../assets/images/ghurza_fabric_vault_4k_1798299654348.jpg';
import clientsSalonImg from '../assets/images/ghurza_clients_salon_4k_1798299657188.jpg';
import { isImagePreloaded } from '../utils/offlineImagePreloader';
import { playAtelierSound } from '../utils/atelierAudio';
import { preloadModal, preloadTabChunk } from '../utils/modalPreloader';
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
  onSelectClient?: (client: Client) => void;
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
  onSelectClient,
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
      {/* 1. ترويسة الدار الملكية + نافذة العرض 4K الواضحة و3 إجراءات سريعة       */}
      {/* ======================================================================= */}
      <section
        aria-label="ترحيب المشغل والإجراءات السريعة"
        className="atelier-royal-stage group relative rounded-[22px] sm:rounded-[28px] overflow-hidden border border-[#F0A85E]/48 ring-1 ring-inset ring-[#F0A85E]/20 text-white atelier-fade-slide motion-reduce:animate-none"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] z-30 atelier-gold-hairline opacity-95"
        />

        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          {/* العمود التحريري الأيمن: الترحيب واسم الدار والإجراءات السريعة */}
          <div className="order-2 md:order-1 md:col-span-7 lg:col-span-7 relative px-4 py-5 sm:px-7 sm:py-7 lg:px-9 lg:py-8 flex flex-col justify-center gap-4 sm:gap-5 min-w-0">
            <div
              className="pointer-events-none absolute -top-24 -right-10 w-80 h-80 rounded-full"
              style={{ background: 'radial-gradient(circle, rgba(240,168,94,0.17) 0%, transparent 70%)' }}
              aria-hidden="true"
            />
            <div className="absolute inset-0 atelier-silk-grid pointer-events-none opacity-[0.09]" aria-hidden="true" />
            <AtelierSilkThreadArc className="pointer-events-none absolute inset-x-0 bottom-0 h-20 opacity-35" />

            <div className="relative z-10 space-y-2 sm:space-y-2.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap text-xs sm:text-[13px]">
                <span className="w-5 h-[1.5px] bg-[#E08A3C] rounded-full hidden sm:inline-block" aria-hidden="true" />
                <span className="text-[#F4BC78] font-extrabold tracking-normal">
                  {timeGreeting}
                </span>
                <span className="text-[#F0A85E]/55 font-bold" aria-hidden="true">·</span>
                <span className="text-[#F7F3EA] font-bold inline-flex items-center gap-1.5 tabular-nums">
                  <Calendar className="w-3.5 h-3.5 stroke-[2.1] text-[#F0A85E] shrink-0" />
                  <span>{todayFormatted}</span>
                </span>
              </div>

              <h1 className="text-xl sm:text-[27px] lg:text-[32px] font-black tracking-tight text-[#FFFDF8] leading-snug text-balance break-words drop-shadow-[0_2px_10px_rgba(7,17,22,0.55)]">
                {shop?.name || 'لوحة إدارة المشغل'}
              </h1>

              <p className="text-xs sm:text-[14.5px] font-medium text-[#D8E4EA] leading-relaxed max-w-xl">
                ملخص عمل اليوم وأهم الطلبات التي تحتاج متابعتك الآن
              </p>
            </div>

            {/* 3 إجراءات سريعة فقط: طلب جديد، عميل جديد، تسجيل دفعة */}
            <div className="relative z-10 grid grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2 sm:gap-3 pt-1 w-full">
              <button
                type="button"
                id="btn-dashboard-new-order"
                onMouseEnter={() => preloadModal('thobe')}
                onFocus={() => preloadModal('thobe')}
                onClick={() => {
                  playAtelierSound('snip');
                  onOpenNewOrder();
                }}
                className="group/btn relative overflow-hidden col-span-2 sm:col-span-1 btn-new-order flex items-center justify-center gap-2 px-5 sm:px-6 py-2.5 text-[13.5px] sm:text-sm cursor-pointer min-h-[46px] whitespace-nowrap"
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
                className="group/btn ghorzah-hero-btn-secondary relative overflow-hidden min-w-0 flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 bg-gradient-to-b from-[#264B53]/95 to-[#162B33]/95 hover:from-[#2E5963] hover:to-[#1B343D] text-[#FFFFFF] border border-[#F0A85E]/32 hover:border-[#F0A85E]/70 rounded-[12px] text-[12.5px] sm:text-[13px] font-bold transition-[background-color,border-color,transform] duration-150 motion-reduce:transition-none cursor-pointer min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C]"
              >
                <UserPlus className="relative z-[1] w-[16px] h-[16px] sm:w-[17px] sm:h-[17px] stroke-[1.85] text-[#F0A85E] shrink-0" />
                <span className="relative z-[1] truncate">عميل جديد</span>
              </button>

              {onOpenQuickPos && (
                <button
                  type="button"
                  id="btn-dashboard-quick-pos"
                  onClick={() => {
                    playAtelierSound('cash');
                    onOpenQuickPos();
                  }}
                  className="group/btn ghorzah-hero-btn-secondary relative overflow-hidden min-w-0 flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 bg-gradient-to-b from-[#264B53]/95 to-[#162B33]/95 hover:from-[#2E5963] hover:to-[#1B343D] text-[#FFFFFF] border border-[#F0A85E]/32 hover:border-[#F0A85E]/70 rounded-[12px] text-[12.5px] sm:text-[13px] font-bold transition-[background-color,border-color,transform] duration-150 motion-reduce:transition-none cursor-pointer min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C]"
                >
                  <Receipt className="relative z-[1] w-[16px] h-[16px] sm:w-[17px] sm:h-[17px] stroke-[1.85] text-[#F0A85E] shrink-0" />
                  <span className="relative z-[1] truncate">تسجيل دفعة</span>
                </button>
              )}
            </div>
          </div>

          {/* نافذة العرض الفوتوغرافي 4K غير المقصوصة (واضحة بالكامل على الايباد واللابتوب والجوال) */}
          <div className="order-1 md:order-2 md:col-span-5 lg:col-span-5 atelier-gallery-stage relative aspect-[16/9] md:aspect-auto md:min-h-[234px] lg:min-h-[258px] xl:min-h-[272px] overflow-hidden shrink-0">
            <img
              src={atelierHeroBg}
              alt="مشهد حصري لدار غُرزة للتفصيل الرجالي الفاخر"
              loading="eager"
              decoding={isImagePreloaded(atelierHeroBg) ? 'sync' : 'async'}
              referrerPolicy="no-referrer"
              className={`${isImagePreloaded(atelierHeroBg) ? '' : 'atelier-hero-backdrop-settle '}atelier-photo-crisp w-full h-full object-cover object-center group-hover:scale-[1.03]`}
            />
            {/* تلاشي ناعم جداً على الحافة اليمنى فقط لدمج الصورة بالخلفية البترولية بدون تعتيم المشهد */}
            <div
              className="hidden md:block absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-[#18333C] via-[#18333C]/48 to-transparent pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="md:hidden absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#10222A] via-[#10222A]/45 to-transparent pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-[#0D1E25]/22 via-transparent to-[#0D1E25]/08 pointer-events-none"
              aria-hidden="true"
            />
            <span aria-hidden="true" className="atelier-gallery-mat z-10" />
            <AtelierCornerCrests tone="gold" className="inset-2.5 opacity-90 z-20" />
          </div>
        </div>
      </section>

      {/* بطاقة البداية السريعة لأول استخدام فقط (تختفي تلقائياً بعد أول طلب أو عند الإخفاء) */}
      {orders.length === 0 && !quickStartDismissed && (
        <section
          aria-label="بداية سريعة"
          className="rounded-2xl border border-[#DECDA6] dark:border-[#345E67] bg-gradient-to-b from-[#FFFCF5] to-[#FBF3E2] dark:from-[#244951] dark:to-[#141E26] p-4 sm:p-5 shadow-2xs"
        >
          <div className="flex items-start justify-between gap-3 mb-3.5">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-[#F2F4F5]">
                أهلاً بك في غرزة — ابدأ بـ 3 خطوات
              </h2>
              <p className="text-xs text-[#6F6046] dark:text-[#A9B7C0] mt-0.5">
                تختفي هذه البطاقة تلقائياً بعد تسجيل أول طلب.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDismissQuickStart}
              aria-label="إخفاء بطاقة البداية السريعة"
              className="min-h-[44px] px-3 rounded-xl text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] inline-flex items-center gap-1 cursor-pointer transition-colors motion-reduce:transition-none shrink-0 focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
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
              className="flex items-center justify-between gap-3 p-3.5 min-h-[58px] rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#141E26] hover:border-[#E08A3C] text-right transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#264B53]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                    clients.length > 0
                      ? 'bg-[#E6ECEF] text-[#264B53] dark:bg-[#264B53]/25 dark:text-[#A9B7C0]'
                      : 'bg-[#264B53]/12 text-[#264B53] dark:bg-[#345E67]/45 dark:text-[#A9B7C0]'
                  }`}
                >
                  {clients.length > 0 ? <Check className="w-4 h-4" /> : '1'}
                </span>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-[#F2F4F5]">
                    أضف عميلاً
                  </div>
                  <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0]">
                    {clients.length > 0 ? `تمت إضافة ${clients.length}` : 'الاسم والجوال والمقاس'}
                  </div>
                </div>
              </div>
              <ChevronLeft className="w-4 h-4 text-[#6F6046] dark:text-[#A9B7C0] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                playAtelierSound('snip');
                onOpenNewOrder();
              }}
              className="flex items-center justify-between gap-3 p-3.5 min-h-[58px] rounded-2xl border border-[#E08A3C]/60 dark:border-[#F0A85E]/45 bg-[#F5DCBB]/35 dark:bg-[#F0A85E]/12 hover:border-[#E08A3C] text-right transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-[#264B53] dark:bg-[#F0A85E] text-white dark:text-[#141E26] flex items-center justify-center text-xs font-black shrink-0">
                  2
                </span>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-[#F2F4F5]">
                    أنشئ طلباً
                  </div>
                  <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0]">
                    القماش والسعر وموعد التسليم
                  </div>
                </div>
              </div>
              <ChevronLeft className="w-4 h-4 text-[#A65C1B] dark:text-[#F0A85E] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="flex items-center justify-between gap-3 p-3.5 min-h-[58px] rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#141E26] hover:border-[#E08A3C] text-right transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#264B53]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-[#264B53]/12 text-[#264B53] dark:bg-[#345E67]/45 dark:text-[#A9B7C0] flex items-center justify-center text-xs font-black shrink-0">
                  3
                </span>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-[#F2F4F5]">
                    تابع التسليم
                  </div>
                  <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0]">
                    من القص حتى التسليم للعميل
                  </div>
                </div>
              </div>
              <ChevronLeft className="w-4 h-4 text-[#6F6046] dark:text-[#A9B7C0] shrink-0" />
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
            icon={<GoldScaleAccent variant="collected" className="w-4.5 h-4.5" />}
            tone="sky"
            onClick={() => onNavigateTab('reports')}
            value={
              <span className="inline-flex items-baseline gap-1 tabular-nums whitespace-nowrap">
                <span dir="ltr" lang="en"><AnimatedCounter value={totalPaid} /></span>
                <span className="text-xs font-bold text-[#6F6046] dark:text-[#D5E3E8]">{currencySymbol}</span>
              </span>
            }
            hint={
              <span className="flex flex-col gap-1.5 w-full">
                <span className="block h-[3px] w-full rounded-full bg-[#E8DFCE] dark:bg-[#22373D] overflow-hidden">
                  <span
                    className="block h-full rounded-full bg-gradient-to-l from-[#E08A3C] to-[#F0A85E]"
                    style={{ width: `${Math.min(100, Math.max(8, collectionRate))}%` }}
                  />
                </span>
                <span>التحصيل {collectionRate}% · عرض التقارير</span>
              </span>
            }
          />

          <StatCard
            className="atelier-stagger-4 motion-reduce:animate-none"
            label="العملاء"
            icon={<Users className="w-4 h-4 stroke-[1.85]" />}
            tone="emerald"
            onClick={() => onNavigateTab('clients')}
            value={<span dir="ltr" lang="en"><AnimatedCounter value={clients.length} /></span>}
            hint="ملفات ومقاسات محفوظة"
          />
        </div>
      </section>

      {/* ======================================================================= */}
      {/* 2.5 معرض الدار البصري الفاخر (بطاقات Lookbook 4K متناسقة الأبعاد)       */}
      {/* ======================================================================= */}
      <section aria-label="أقسام الدار السريعة">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            {
              id: 'atelier-showcase-new-order',
              title: 'تفصيل وطلب جديد',
              kicker: 'استوديو الحياكة',
              metric: `${activeOrders.length} طلب جارٍ`,
              img: coutureThobeImg,
              alt: 'ثوب سعودي رجالي فاخر',
              pos: 'object-center',
              onPreload: () => preloadModal('thobe'),
              onClick: () => {
                playAtelierSound('snip');
                onOpenNewOrder();
              },
            },
            {
              id: 'atelier-showcase-customizer',
              title: 'معاينة الموديلات',
              kicker: 'المخصص البصري',
              metric: 'ثوب · يلق · بدلة',
              img: coutureSuitImg,
              alt: 'بدلة رجالية مفصلة فاخرة',
              pos: 'object-[50%_20%]',
              onPreload: () => preloadTabChunk('customizer'),
              onClick: () => {
                playAtelierSound('softTap');
                onNavigateTab('customizer');
              },
            },
            {
              id: 'atelier-showcase-inventory',
              title: 'خزانة الأقمشة',
              kicker: 'المخزون والخامات',
              metric: `${totalFabricsCount} صنف مسجل`,
              img: fabricVaultImg,
              alt: 'خزانة أقمشة فاخرة مرتبة',
              pos: 'object-center',
              onPreload: () => preloadTabChunk('inventory'),
              onClick: () => {
                playAtelierSound('softTap');
                if (onOpenInventory) onOpenInventory();
                else onNavigateTab('inventory');
              },
            },
            {
              id: 'atelier-showcase-clients',
              title: 'صالون العملاء',
              kicker: 'المقاسات والملفات',
              metric: `${clients.length} عميل محفوظ`,
              img: clientsSalonImg,
              alt: 'صالون قياس كبار الشخصيات',
              pos: 'object-center',
              onPreload: () => preloadTabChunk('clients'),
              onClick: () => {
                playAtelierSound('softTap');
                onNavigateTab('clients');
              },
            },
          ].map((card) => (
            <button
              key={card.id}
              id={card.id}
              type="button"
              onMouseEnter={card.onPreload}
              onFocus={card.onPreload}
              onClick={card.onClick}
              className="atelier-lookbook-card atelier-hover-sheen group rounded-[20px] sm:rounded-[22px] border border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C] dark:hover:border-[#F0A85E]/80 text-right flex flex-col active:scale-[0.985] motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C]"
            >
              {/* مسرح الصورة 4K بنسبة 16:10 المثالية لمنع الطي أو القص على الايباد واللابتوب */}
              <div className="atelier-gallery-stage relative w-full aspect-[16/10] overflow-hidden shrink-0">
                <img
                  src={card.img}
                  alt={card.alt}
                  loading="eager"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className={`atelier-photo-crisp w-full h-full object-cover ${card.pos} group-hover:scale-[1.06]`}
                />
                {/* تدرج خفيف جداً أسفل الحافة فقط مع الحفاظ على سطوع الصورة بالكامل */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0D1E25]/62 via-[#0D1E25]/18 to-transparent"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 inset-x-5 h-[1.5px] atelier-gold-hairline opacity-70 group-hover:opacity-100 transition-opacity duration-200"
                />
                <span aria-hidden="true" className="atelier-gallery-mat" />

                <div className="absolute bottom-2.5 inset-x-3 z-10 flex items-center justify-between gap-2">
                  <span className="text-[10.5px] sm:text-[11px] font-bold text-[#F7DFBA] tracking-wide drop-shadow-[0_1px_4px_rgba(7,17,22,0.9)] truncate">
                    {card.kicker}
                  </span>
                  <span className="w-7 h-7 rounded-lg bg-[#0D1E25]/78 backdrop-blur-sm border border-[#F0A85E]/45 flex items-center justify-center text-[#F4BC78] shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5">
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>

              {/* لوحة البيانات التحريرية النظيفة أسفل الصورة */}
              <div className="relative px-3.5 py-3 sm:px-4 sm:py-3.5 flex flex-col justify-between gap-0.5 min-w-0 flex-1">
                <div className="text-[13.5px] sm:text-[15.5px] font-black text-[#1E2B33] dark:text-[#F8F4EC] group-hover:text-[#244951] dark:group-hover:text-[#F4BC78] transition-colors leading-snug truncate">
                  {card.title}
                </div>
                <div className="text-[11.5px] sm:text-xs font-semibold text-[#6F6046] dark:text-[#B2C3CC] tabular-nums truncate">
                  {card.metric}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* ======================================================================= */}
      {/* 3. يحتاج انتباهك الآن (تسليمات اليوم، متأخرات، نقص مخزون، مبالغ متبقية) */}
      {/* ======================================================================= */}
      <section
        aria-label="يحتاج انتباهك الآن"
        className="ghorzah-stat-card atelier-luxe-frame atelier-copper-edge-highlight rounded-2xl border border-[#DECDA6] dark:border-[#345E67] bg-gradient-to-b from-[#FFFCF5] to-[#FBF3E2] dark:from-[#244951] dark:to-[#141E26] overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#F0E2C6] dark:border-[#345E67]/75 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                attentionItemsCount > 0
                  ? 'bg-gradient-to-b from-[#E08A3C] to-[#A65C1B] border-[#F0A85E]/65 text-white shadow-[inset_0_1px_0_rgba(255,250,235,0.42),inset_0_-1.5px_0_rgba(68,42,8,0.34),0_4px_10px_-3px_rgba(164,116,36,0.38)] dark:from-[#E08A3C]/45 dark:to-[#A65C1B]/45 dark:border-[#F0A85E]/55 dark:text-[#F0A85E]'
                  : 'bg-gradient-to-b from-[#264B53] to-[#1E2B33] border-[#A9B7C0]/40 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.32),inset_0_-1.5px_0_rgba(20,30,38,0.4),0_4px_10px_-3px_rgba(30,43,51,0.38)]'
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
                <h2 className="text-[15px] sm:text-[17px] font-black text-[#1E2B33] dark:text-[#F2F4F5] leading-tight">
                  يحتاج انتباهك الآن
                </h2>
                {attentionItemsCount > 0 && (
                  <GhurzahAlertBadge count={attentionItemsCount} tone="amber" />
                )}
              </div>
              <p className="text-xs sm:text-[13px] font-semibold text-[#6F6046] dark:text-[#A9B7C0] mt-0.5 line-clamp-2">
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
              className="atelier-btn-parchment hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-[#D1BC8E] dark:border-[#345E67] bg-gradient-to-b from-[#FFFCF5] to-[#F0E2C6] dark:from-[#264B53] dark:to-[#141E26] text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5] hover:border-[#E08A3C]/75 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C]"
            >
              <Package className="w-3.5 h-3.5 text-[#A65C1B] dark:text-[#F0A85E] shrink-0" />
              <span>حركة مخزون</span>
            </button>

            {onOpenDeliveryAlerts && (overdueOrders.length > 0 || todayDeliveries.length > 0) && (
              <button
                type="button"
                onClick={onOpenDeliveryAlerts}
                className="atelier-btn-parchment hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-[#D1BC8E] dark:border-[#345E67] bg-gradient-to-b from-[#FFFCF5] to-[#F0E2C6] dark:from-[#264B53] dark:to-[#141E26] text-xs font-bold text-[#264B53] dark:text-[#A9B7C0] hover:border-[#E08A3C]/75 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C]"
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
            className="px-4 sm:px-5 py-2.5 border-b border-[#F0E2C6] dark:border-[#345E67]/75 bg-[#264B53]/7 dark:bg-[#264B53]/55 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="flex items-center gap-2 font-bold text-[#264B53] dark:text-[#A9B7C0] min-w-0">
              <GraduationCap className="w-4 h-4 shrink-0 text-[#8E4F37] dark:text-[#E09F84]" />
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
              className="inline-flex items-center gap-1 min-h-[44px] px-3 rounded-xl border border-[#264B53]/30 dark:border-[#345E67]/35 bg-[#FFFCF5] dark:bg-[#141E26] text-xs font-bold text-[#264B53] dark:text-[#A9B7C0] hover:border-[#E08A3C] cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
            >
              <span>عرض طلبات التخرج</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-x-reverse divide-[#F0E2C6] dark:divide-[#345E67]/75">
          {/* تسليمات اليوم */}
          <button
            type="button"
            onClick={() => {
              setActiveFilter('today');
              scrollToOrdersSection();
            }}
            className="group relative p-4 sm:px-5 sm:py-4 text-right hover:bg-[#F0E2C6]/35 dark:hover:bg-[#264B53]/65 transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer flex flex-col justify-between gap-2 min-h-[96px] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#E08A3C]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-4 h-[2px] bg-gradient-to-l from-transparent via-[#B87355]/75 dark:via-[#B87355]/75 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200"
            />
            <div className="flex items-center justify-between gap-2 text-[12.5px] sm:text-[13px] font-extrabold text-[#1E2B33] dark:text-[#F2F4F5]">
              <span className="flex items-center gap-1.5">
                <span>تسليمات اليوم</span>
                {todayDeliveries.length > 0 && (
                  <GhurzahAlertBadge count={todayDeliveries.length} tone="amber" size="sm" />
                )}
              </span>
              <Clock
                className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                  todayDeliveries.length > 0
                    ? 'text-[#8E4F37] dark:text-[#E09F84]'
                    : 'text-[#264B53] dark:text-[#A9B7C0]'
                }`}
              />
            </div>
            <div
              className={`text-[28px] sm:text-[32px] font-black ghorzah-kpi-num tabular-nums leading-[1.2] py-0.5 ${
                todayDeliveries.length > 0
                  ? 'text-[#8E4F37] dark:text-[#E09F84]'
                  : 'text-[#264B53] dark:text-[#A9B7C0]'
              }`}
            >
              <AnimatedCounter value={todayDeliveries.length} />
            </div>
            <div className="text-xs font-semibold text-[#6F6046] dark:text-[#A9B7C0] flex items-center justify-between gap-1">
              <span>
                {todayDeliveries.length > 0 ? 'اضغط للمتابعة' : 'لا تسليمات اليوم'}
              </span>
              <ChevronLeft className="w-3.5 h-3.5 opacity-75 group-hover:-translate-x-0.5 transition-transform motion-reduce:transition-none shrink-0" />
            </div>
          </button>

          {/* طلبات متأخرة */}
          <button
            type="button"
            onClick={() =>
              navigateToFilteredOrders({ overdueOnly: true, showFiltersPanel: true })
            }
            className="group relative p-4 sm:px-5 sm:py-4.5 text-right hover:bg-[#F0E2C6]/35 dark:hover:bg-[#264B53]/65 transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer flex flex-col justify-between gap-2.5 min-h-[104px] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#E08A3C]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-4 h-[2px] bg-gradient-to-l from-transparent via-[#B94A58]/75 dark:via-[#E87E8B]/75 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200"
            />
            <div className="flex items-center justify-between gap-2 text-[12.5px] sm:text-[13px] font-extrabold text-[#1E2B33] dark:text-[#F2F4F5]">
              <span className="flex items-center gap-1.5">
                <span>طلبات متأخرة</span>
                {overdueOrders.length > 0 && (
                  <GhurzahAlertBadge count={overdueOrders.length} tone="rose" size="sm" />
                )}
              </span>
              <AlertTriangle
                className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                  overdueOrders.length > 0
                    ? 'text-[#B94A58] dark:text-[#E87E8B]'
                    : 'text-[#264B53] dark:text-[#A9B7C0]'
                }`}
              />
            </div>
            <div
              className={`text-[28px] sm:text-[32px] font-black ghorzah-kpi-num tabular-nums leading-[1.2] py-0.5 ${
                overdueOrders.length > 0
                  ? 'text-[#B94A58] dark:text-[#E87E8B]'
                  : 'text-[#264B53] dark:text-[#A9B7C0]'
              }`}
            >
              <AnimatedCounter value={overdueOrders.length} />
            </div>
            <div className="text-xs font-semibold text-[#6F6046] dark:text-[#A9B7C0] flex items-center justify-between gap-1">
              <span>
                {overdueOrders.length > 0 ? 'اضغط لعرض المتأخرة' : 'المواعيد منضبطة'}
              </span>
              <ChevronLeft className="w-3.5 h-3.5 opacity-75 group-hover:-translate-x-0.5 transition-transform motion-reduce:transition-none shrink-0" />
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
            className="group relative p-4 sm:px-5 sm:py-4.5 text-right hover:bg-[#F0E2C6]/35 dark:hover:bg-[#264B53]/65 transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer flex flex-col justify-between gap-2.5 min-h-[104px] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#E08A3C]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-4 h-[2px] bg-gradient-to-l from-transparent via-[#264B53]/70 dark:via-[#E08A3C]/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200"
            />
            <div className="flex items-center justify-between gap-2 text-[12.5px] sm:text-[13px] font-extrabold text-[#1E2B33] dark:text-[#F2F4F5]">
              <span className="flex items-center gap-1.5 flex-wrap">
                <span>نقص مخزون</span>
                {lowStockCount > 0 ? (
                  <GhurzahAlertBadge count={lowStockCount} tone="amber" size="sm" />
                ) : totalFabricsCount > 0 ? (
                  <span className="px-2 py-0.5 rounded text-xs font-extrabold bg-[#E6ECEF]/65 text-[#264B53] border border-[#264B53]/25 dark:bg-[#264B53]/20 dark:text-[#A9B7C0] dark:border-[#345E67]/30">
                    مخزون كفاية
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded text-xs font-extrabold bg-[#F0E2C6] dark:bg-[#264B53] text-[#6F6046] dark:text-[#A9B7C0]">
                    ما سجلت شي
                  </span>
                )}
              </span>
              <Package
                className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                  lowStockCount > 0
                    ? 'text-[#8E4F37] dark:text-[#E09F84]'
                    : totalFabricsCount > 0
                    ? 'text-[#264B53] dark:text-[#A9B7C0]'
                    : 'text-[#6F6046] dark:text-[#A9B7C0]'
                }`}
              />
            </div>
            <div
              className={`text-[22px] sm:text-[28px] lg:text-[30px] font-black ghorzah-kpi-num tabular-nums leading-[1.2] py-0.5 max-w-full overflow-hidden text-ellipsis ${
                lowStockCount > 0
                  ? 'text-[#8E4F37] dark:text-[#E09F84]'
                  : totalFabricsCount > 0
                  ? 'text-[#217860] dark:text-[#5CD1B0]'
                  : 'text-[#6F6046] dark:text-[#A9B7C0]'
              }`}
            >
              <AnimatedCounter value={lowStockCount} />
            </div>
            <div className="text-xs font-semibold text-[#6F6046] dark:text-[#A9B7C0] flex items-center justify-between gap-1">
              <span className="line-clamp-2">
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
              <ChevronLeft className="w-3.5 h-3.5 opacity-75 group-hover:-translate-x-0.5 transition-transform motion-reduce:transition-none shrink-0" />
            </div>
          </button>

          {/* مبالغ متبقية */}
          <button
            type="button"
            onClick={() =>
              navigateToFilteredOrders({ paymentFilter: 'due_balance', showFiltersPanel: true })
            }
            className="group relative overflow-hidden min-w-0 p-3.5 sm:px-5 sm:py-4.5 text-right hover:bg-[#F0E2C6]/35 dark:hover:bg-[#264B53]/65 transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer flex flex-col justify-between gap-2.5 min-h-[104px] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#E08A3C]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-4 h-[2px] bg-gradient-to-l from-transparent via-[#E08A3C]/75 dark:via-[#F0A85E]/75 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200"
            />
            <div className="flex items-center justify-between gap-1.5 text-[12.5px] sm:text-[13px] font-extrabold text-[#1E2B33] dark:text-[#F2F4F5] min-w-0">
              <span className="flex items-center gap-1.5 min-w-0 flex-wrap">
                <span className="truncate">مبالغ متبقية</span>
                {remainingBalanceOrders.length > 0 && (
                  <GhurzahAlertBadge count={remainingBalanceOrders.length} tone="amber" size="sm" />
                )}
              </span>
              <GoldScaleAccent variant="remaining" className="w-5 h-5 shrink-0 transition-transform duration-200 group-hover:scale-110" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <div
                className={`text-[22px] sm:text-[28px] lg:text-[30px] font-black ghorzah-kpi-num tabular-nums leading-[1.2] py-0.5 flex flex-wrap items-baseline gap-1 max-w-full overflow-hidden ${
                  totalRemainingBalance > 0
                    ? 'text-[#8E4F37] dark:text-[#E09F84]'
                    : 'text-[#217860] dark:text-[#5CD1B0]'
                }`}
              >
                <AnimatedCounter value={totalRemainingBalance} />
                <span className="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]">{currencySymbol}</span>
              </div>
              <div className="h-[3px] w-full rounded-full bg-[#F0E2C6] dark:bg-[#141E26] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-[#B87355] to-[#E08A3C]"
                  style={{
                    width: `${
                      totalRevenue > 0
                        ? Math.min(100, Math.max(4, Math.round((totalRemainingBalance / totalRevenue) * 100)))
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
            <div className="text-xs font-semibold text-[#6F6046] dark:text-[#A9B7C0] flex items-center justify-between gap-1">
              <span>
                {totalRemainingBalance > 0
                  ? `عند ${remainingBalanceOrders.length} ${remainingBalanceOrders.length === 1 ? 'طلب' : 'طلبات'}`
                  : 'كل الفواتير مسددة'}
              </span>
              <ChevronLeft className="w-3.5 h-3.5 opacity-75 group-hover:-translate-x-0.5 transition-transform motion-reduce:transition-none shrink-0" />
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
        className="ghorzah-stat-card atelier-luxe-frame atelier-copper-edge-highlight bg-gradient-to-b from-[#FFFCF5] to-[#FBF3E2] dark:from-[#244951] dark:to-[#141E26] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] overflow-visible transition-colors"
      >

        {/* رأس القسم المدمج + البحث السريع + شريط الأولوية */}
        <div className="relative p-4 sm:p-5 border-b border-[#F0E2C6] dark:border-[#345E67]/75 flex flex-col gap-3.5">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-b from-[#264B53] to-[#1E2B33] text-[#F0A85E] border border-[#E08A3C]/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-1.5px_0_rgba(20,30,38,0.42),0_4px_12px_-3px_rgba(30,43,51,0.4)] flex items-center justify-center shrink-0">
                  <ClipboardList className="w-4 h-4" />
                </div>
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h2 className="font-black text-[#1E2B33] dark:text-[#F2F4F5] text-[15px] sm:text-[17px] tracking-tight">
                    متابعة الطلبات الحالية
                  </h2>
                  <span className="text-[13px] font-black text-[#264B53] dark:text-[#F0A85E] ghorzah-kpi-num tabular-nums">
                    ({displayedOrders.length})
                  </span>
                  {activeGarmentMixLabel && (
                    <span className="hidden sm:inline text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0] tabular-nums">
                      · {activeGarmentMixLabel}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={navigateToCurrentFilterOrders}
                className="lg:hidden min-h-[44px] px-2 text-xs font-bold text-[#264B53] dark:text-[#F0A85E] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>عرض الكل</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* البحث + روابط سريعة في صف واحد على الشاشات الكبيرة */}
            <div className="flex items-center gap-2 flex-1 lg:max-w-xl">
              <div className="group relative flex-1 min-w-0">
                <Scissors className="w-4 h-4 text-[#A65C1B] dark:text-[#F0A85E] group-focus-within:text-[#264B53] dark:group-focus-within:text-[#F0A85E] transition-colors absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                  className="kh-input w-full pr-10 pl-16 py-2 text-xs sm:text-sm min-h-[44px]"
                />
                <div className="absolute left-1 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  {searchQuery ? (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="مسح البحث"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#6F6046] hover:text-[#1E2B33] dark:text-[#A9B7C0] dark:hover:text-white rounded-lg hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] transition-colors motion-reduce:transition-none cursor-pointer"
                      title="مسح البحث (Esc)"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  ) : onOpenCommandPalette ? (
                    <button
                      type="button"
                      onClick={onOpenCommandPalette}
                      aria-label="فتح الأوامر السريعة"
                      className="hidden sm:flex items-center gap-1 px-2.5 min-h-[36px] rounded-lg bg-[#F0E2C6] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#F2F4F5] text-xs font-bold border border-[#D1BC8E] dark:border-[#345E67] cursor-pointer hover:text-[#B87355] dark:hover:text-[#F0A85E] transition-colors motion-reduce:transition-none"
                      title="الأوامر السريعة (⌘K)"
                    >
                      <kbd dir="ltr" className="font-mono">⌘K</kbd>
                    </button>
                  ) : null}
                </div>

                {searchQuery.trim() && (
                  <div className="absolute top-full mt-2 inset-x-0 bg-[#FFFCF5]/[0.99] dark:bg-[#244951]/[0.99] md:bg-[#FFFCF5]/98 md:dark:bg-[#244951]/98 md:backdrop-blur-md rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] atelier-modal-elevation p-2.5 z-40 space-y-1 max-h-80 overflow-y-auto overscroll-contain animate-in fade-in slide-in-from-top-1 duration-150 motion-reduce:animate-none">
                    <div className="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0] pb-1.5 px-2 border-b border-[#F0E2C6] dark:border-[#345E67] flex items-center justify-between">
                      <span>نتائج البحث ({totalSearchMatches})</span>
                      {totalSearchMatches > 0 && (
                        <span className="text-[#A65C1B] dark:text-[#F0A85E]">Enter للفتح</span>
                      )}
                    </div>

                    {totalSearchMatches === 0 ? (
                      <div className="py-5 px-3 text-center space-y-2.5">
                        <p className="text-xs text-[#6F6046] dark:text-[#A9B7C0]">
                          لا توجد نتائج مطابقة لـ «{searchQuery}»
                        </p>
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="min-h-[44px] px-4 rounded-xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#141E26] text-xs font-bold text-[#264B53] dark:text-[#A9B7C0] hover:border-[#E08A3C] transition-colors motion-reduce:transition-none cursor-pointer"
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
                              className="w-full text-right p-2.5 min-h-[44px] hover:bg-[#F0E2C6]/60 dark:hover:bg-[#264B53] rounded-xl cursor-pointer flex items-center justify-between gap-3 text-xs transition-colors motion-reduce:transition-none"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="w-7 h-7 rounded-lg bg-[#F5DCBB]/65 text-[#8E4F37] dark:bg-[#B87355]/18 dark:text-[#E09F84] flex items-center justify-center shrink-0">
                                  <ClipboardList className="w-3.5 h-3.5" />
                                </span>
                                <div className="min-w-0">
                                  <span className="font-bold text-[#1E2B33] dark:text-[#F2F4F5] flex items-center gap-1.5 flex-wrap">
                                    <span className="font-mono text-[#A65C1B] dark:text-[#F0A85E] tabular-nums">#{order.orderNumber}</span>
                                    <span>{order.clientName}</span>
                                  </span>
                                  <span className="text-[#6F6046] dark:text-[#A9B7C0] text-xs block">
                                    طلب · {statusCfg?.label || order.status}
                                  </span>
                                </div>
                              </div>
                              <MoneyDisplay
                                amount={fin.totalPrice}
                                className="font-bold text-[#1E2B33] dark:text-white shrink-0"
                                unitClassName="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]"
                              />
                            </button>
                          );
                        })}

                        {clientSearchResults.slice(0, 6).map(client => (
                          <button
                            key={`cli-${client.id}`}
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              if (onSelectClient) {
                                onSelectClient(client);
                              } else {
                                onNavigateTab('clients');
                              }
                            }}
                            className="w-full text-right p-2.5 min-h-[44px] hover:bg-[#F0E2C6]/60 dark:hover:bg-[#264B53] rounded-xl cursor-pointer flex items-center justify-between gap-3 text-xs transition-colors motion-reduce:transition-none"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-7 h-7 rounded-lg bg-[#E6ECEF]/65 text-[#264B53] dark:bg-[#345E67]/45 dark:text-[#A9B7C0] flex items-center justify-center shrink-0">
                                <Users className="w-3.5 h-3.5" />
                              </span>
                              <div className="min-w-0">
                                <span className="font-bold text-[#1E2B33] dark:text-[#F2F4F5] block">{client.name}</span>
                                <span className="text-[#6F6046] dark:text-[#A9B7C0] text-xs font-mono block tabular-nums" dir="ltr">
                                  {client.phone || 'بدون جوال'}
                                </span>
                              </div>
                            </div>
                            <span className="text-xs font-bold text-[#264B53] dark:text-[#A9B7C0] shrink-0">عميل</span>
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
                            className="w-full text-right p-2.5 min-h-[44px] hover:bg-[#F0E2C6]/60 dark:hover:bg-[#264B53] rounded-xl cursor-pointer flex items-center justify-between gap-3 text-xs transition-colors motion-reduce:transition-none"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-7 h-7 rounded-lg bg-[#E6ECEF]/70 text-[#264B53] dark:bg-[#264B53]/22 dark:text-[#A9B7C0] flex items-center justify-center shrink-0">
                                <Package className="w-3.5 h-3.5" />
                              </span>
                              <div className="min-w-0">
                                <span className="font-bold text-[#1E2B33] dark:text-[#F2F4F5] block">{fabric.name}</span>
                                <span className="text-[#6F6046] dark:text-[#A9B7C0] text-xs block tabular-nums">
                                  قماش · متاح {fabric.quantity} {fabric.unit === 'meter' ? 'متر' : fabric.unit === 'yard' ? 'ياردة' : fabric.unit === 'roll' ? 'لفة' : 'قطعة'}
                                </span>
                              </div>
                            </div>
                            <span className={`text-xs font-bold shrink-0 ${fabric.quantity <= fabric.minAlertThreshold ? 'text-[#8E4F37] dark:text-[#E09F84]' : 'text-[#264B53] dark:text-[#A9B7C0]'}`}>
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
                className="hidden lg:inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#141E26] text-xs font-bold text-[#264B53] dark:text-[#F0A85E] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
                className="ghorzah-recessed-track h-2.5 w-full rounded-full overflow-hidden flex gap-0.5 bg-[#F0E2C6] dark:bg-[#141E26] p-[1.5px]"
                aria-label="شريط توزيع الطلبات على مراحل التنفيذ"
              >
                {[
                  { id: 'stage_1' as OrderFilterTab, label: 'استلام', count: stage1Orders.length, cls: 'bg-[#E08A3C] rounded-full' },
                  { id: 'stage_2' as OrderFilterTab, label: 'قص', count: stage2Orders.length, cls: 'bg-[#1E2B33] dark:bg-[#345E67] rounded-full' },
                  { id: 'stage_3' as OrderFilterTab, label: 'خياطة وبروفة', count: stage3Orders.length, cls: 'bg-[#8E4F37] rounded-full' },
                  { id: 'ready' as OrderFilterTab, label: 'جاهز', count: stage4Orders.length, cls: 'bg-[#264B53] dark:bg-[#264B53] rounded-full' },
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

            <div className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1.5 text-xs pb-0.5">
              <button
                type="button"
                onClick={() => setActiveFilter('all')}
                className={`min-h-[44px] px-3.5 rounded-xl font-bold whitespace-nowrap shrink-0 transition-[background-color,color,border-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C] ${
                  activeFilter === 'all'
                    ? 'bg-gradient-to-b from-[#264B53] to-[#1E2B33] text-white border-[#E08A3C]/60 atelier-btn-highlight'
                    : 'atelier-btn-parchment bg-gradient-to-b from-[#FFFCF5] to-[#F0E2C6] dark:from-[#264B53] dark:to-[#141E26] text-[#1E2B33] dark:text-[#F2F4F5] border-[#D1BC8E] dark:border-[#345E67] hover:border-[#E08A3C]/75'
                }`}
              >
                الكل
              </button>

              {[
                { id: 'stage_1' as OrderFilterTab, stage: 1 as const, label: 'استلام', count: stage1Orders.length, textCls: 'text-[#A65C1B] dark:text-[#F0A85E]' },
                { id: 'stage_2' as OrderFilterTab, stage: 2 as const, label: 'قص', count: stage2Orders.length, textCls: 'text-[#264B53] dark:text-[#A9B7C0]' },
                { id: 'stage_3' as OrderFilterTab, stage: 3 as const, label: 'خياطة وبروفة', count: stage3Orders.length, textCls: 'text-[#8E4F37] dark:text-[#E09F84]' },
                { id: 'ready' as OrderFilterTab, stage: 4 as const, label: 'جاهز', count: stage4Orders.length, textCls: 'text-[#217860] dark:text-[#5CD1B0]' },
                { id: 'urgent' as OrderFilterTab, stage: null, label: 'مستعجل', count: urgentOrders.length, textCls: 'text-[#B94A58] dark:text-[#E87E8B]' },
              ].map((seg) => {
                const isSelected = activeFilter === seg.id;
                return (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => setActiveFilter((prev) => (prev === seg.id ? 'all' : seg.id))}
                    className={`min-h-[44px] px-3.5 rounded-xl font-bold whitespace-nowrap shrink-0 transition-[background-color,color,border-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer inline-flex items-center gap-1.5 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C] ${
                      isSelected
                        ? 'bg-[#FFFCF5] dark:bg-[#264B53] border-[#E08A3C] dark:border-[#F0A85E] ring-1 ring-[#E08A3C]/30 shadow-[0_3px_10px_-3px_rgba(223,163,42,0.25)] text-[#1E2B33] dark:text-white'
                        : 'atelier-btn-parchment bg-gradient-to-b from-[#FFFCF5] to-[#F3E6CA] dark:from-[#244951] dark:to-[#141E26] text-[#1E2B33] dark:text-[#F2F4F5] border-[#D1BC8E] dark:border-[#345E67] hover:border-[#E08A3C]/75'
                    }`}
                  >
                    {seg.stage ? (
                      <AtelierStageCrest stage={seg.stage} className={`w-3.5 h-3.5 shrink-0 ${seg.textCls}`} />
                    ) : (
                      <Clock className={`w-3.5 h-3.5 shrink-0 ${seg.textCls}`} />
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
                  className="min-h-[44px] px-3.5 rounded-xl font-bold whitespace-nowrap shrink-0 bg-[#264B53] dark:bg-[#F0A85E] text-white dark:text-[#141E26] inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C]"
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
              icon={<Scissors className="w-6 h-6 text-[#A65C1B] dark:text-[#F0A85E]" />}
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
                    className={`atelier-order-card atelier-card-cascade group overflow-hidden rounded-2xl border p-4 transition-[transform,border-color,box-shadow,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer flex flex-col justify-between gap-3 bg-gradient-to-b from-[#FFFCF5] to-[#FBF3E2] dark:from-[#244951] dark:to-[#141E26] hover:-translate-y-0.5 ${
                      isOverdue
                        ? 'border-[#B94A58]/70 dark:border-[#B94A58]/55'
                        : 'border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C]/80 dark:hover:border-[#F0A85E]/60'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-0 inset-x-6 h-[1.5px] bg-gradient-to-l from-transparent ${
                        isOverdue ? 'via-[#B94A58]/75' : 'via-[#E08A3C]/80 dark:via-[#F0A85E]/75'
                      } to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200`}
                    />
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div
                            className="relative w-9 h-9 rounded-xl bg-gradient-to-b from-[#FFFCF5] to-[#F0E2C6] dark:from-[#264B53] dark:to-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:shadow-none"
                            aria-hidden="true"
                          >
                            <GarmentMiniGlyph
                              kind={resolveOrderGarmentKind(order)}
                              className="w-6 h-6"
                            />
                            <span
                              className="atelier-swatch-hover absolute -bottom-1.5 -left-1.5 w-3 h-3 rounded-full border border-white dark:border-[#141E26] ring-1 ring-black/15 dark:ring-[#F0A85E]/55 shadow-2xs"
                              style={{
                                background:
                                  swatch.isReversible && swatch.secondaryColor
                                    ? `linear-gradient(135deg, ${swatch.primaryColor} 50%, ${swatch.secondaryColor} 50%)`
                                    : swatch.primaryColor,
                              }}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h3 className="font-black text-[14.5px] sm:text-[15px] text-[#1E2B33] dark:text-[#F2F4F5] group-hover:text-[#264B53] dark:group-hover:text-[#F0A85E] transition-colors duration-150 line-clamp-2">
                                {order.clientName}
                              </h3>
                              <span className="ghorzah-kpi-num font-black text-[12.5px] text-[#A65C1B] dark:text-[#F0A85E] tabular-nums shrink-0">
                                #{order.orderNumber}
                              </span>
                              {order.isUrgent && (
                                <span title="مستعجل" className="inline-flex items-center gap-1 text-xs font-black text-[#8E4F37] dark:text-[#E09F84] shrink-0">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#B87355] shrink-0" aria-hidden="true" />
                                  مستعجل
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1 text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0] tabular-nums mt-0.5">
                              <span dir="ltr">{order.clientPhone || 'بدون جوال'}</span>
                              {order.clientPhone?.trim() && (
                                <button
                                  type="button"
                                  onClick={(e) => handleCopyPhone(e, order)}
                                  title="نسخ رقم الجوال"
                                  aria-label="نسخ رقم الجوال"
                                  className="min-w-[44px] min-h-[44px] -my-2 inline-flex items-center justify-center rounded-xl hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] cursor-pointer"
                                >
                                  {copiedPhoneId === order.id ? (
                                    <Check className="w-3.5 h-3.5 text-[#264B53] dark:text-[#A9B7C0]" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-left shrink-0 tabular-nums">
                          <div className="text-[16px] sm:text-[17px] font-black ghorzah-kpi-num text-[#1E2B33] dark:text-white leading-tight">
                            <MoneyDisplay
                              amount={fin.totalPrice}
                              unitClassName="text-xs font-extrabold text-[#6F6046] dark:text-[#A9B7C0]"
                            />
                          </div>
                          <div
                            className={`text-xs font-extrabold mt-0.5 ${
                              fin.remainingPrice > 0
                                ? 'text-[#8E4F37] dark:text-[#E09F84]'
                                : 'text-[#264B53] dark:text-[#A9B7C0]'
                            }`}
                          >
                            {fin.remainingPrice > 0 ? (
                              <MoneyDisplay
                                amount={fin.remainingPrice}
                                prefix={<span>متبقي</span>}
                                unitClassName="text-xs font-bold text-[#8E4F37]/85 dark:text-[#E09F84]/85"
                              />
                            ) : (
                              <span className="inline-flex items-center gap-1">
                                <span>مسدد</span>
                                <Check className="w-3.5 h-3.5 stroke-[2.75] shrink-0" aria-hidden="true" />
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-[#F0E2C6] dark:border-[#345E67]/75">
                        <div className="inline-flex items-center flex-wrap gap-1.5 font-bold text-[#264B53] dark:text-[#A9B7C0] min-w-0">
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
                          <span>{order.garmentType || garmentLabel}</span>
                          {order.fabricDetails && (
                            <span className="text-xs font-medium text-[#6F6046] dark:text-[#A9B7C0]">
                              · {order.fabricDetails}
                            </span>
                          )}
                        </div>

                        <div className="text-xs tabular-nums flex items-center gap-2 shrink-0">
                          {order.deliveryDate ? (
                            <span className={`font-bold ${isOverdue ? 'text-[#B94A58] dark:text-[#E87E8B]' : 'text-[#1E2B33] dark:text-[#F2F4F5]'}`}>
                              {schedule.label || order.deliveryDate.slice(0, 10)}
                            </span>
                          ) : (
                            <span className="text-[#6F6046] dark:text-[#A9B7C0]">غير محدد</span>
                          )}
                          {fittingInfo && (
                            <span className="text-[#8E4F37] dark:text-[#E09F84]">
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
                                ? 'bg-[#264B53]'
                                : isOverdue
                                ? 'bg-[#B94A58]'
                                : 'bg-[#E08A3C]'
                            }`}
                          />
                          <span className="text-[#1E2B33] dark:text-[#F2F4F5]">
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
                                    ? 'w-6 bg-gradient-to-l from-[#264B53] to-[#E08A3C] dark:from-[#264B53] dark:to-[#F0A85E]'
                                    : 'w-5 bg-[#264B53] dark:bg-[#264B53]'
                                  : 'w-4 bg-[#D1BC8E] dark:bg-[#345E67]'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex flex-wrap items-center justify-between gap-1.5 pt-2.5 border-t border-[#F0E2C6] dark:border-[#345E67]/75"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        variant="primary"
                        size="sm"
                        className="min-h-[44px] px-3 text-xs"
                        leftIcon={<CheckCircle2 className="w-3.5 h-3.5 text-[#F0A85E]" />}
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
                            className="min-h-[44px] px-3 rounded-xl text-xs font-black text-[#8E4F37] dark:text-[#E09F84] bg-[#F5DCBB]/45 dark:bg-[#B87355]/15 hover:bg-[#F5DCBB]/70 border border-[#E08A3C]/45 dark:border-[#B87355]/35 inline-flex items-center gap-1 cursor-pointer"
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
                            className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#141E26] text-[#264B53] dark:text-[#A9B7C0] hover:bg-[#E6ECEF]/40 dark:hover:bg-[#264B53] flex items-center justify-center cursor-pointer"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onSelectOrder(order)}
                          title="عرض التفاصيل"
                          aria-label="عرض التفاصيل"
                          className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#F2F4F5] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Eye className="w-4 h-4 text-[#A65C1B] dark:text-[#F0A85E]" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[#F0E2C6] dark:border-[#345E67]/75 flex flex-wrap items-center justify-center gap-2.5">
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

      {/* 8px repeating gold dashed stitch decorative band above footer */}
      <StitchSeparatorBand className="pt-2 opacity-85" />

    </div>
  );
};

export const Dashboard = React.memo(DashboardComponent);
