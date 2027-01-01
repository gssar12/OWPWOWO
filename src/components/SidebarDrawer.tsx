import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  LayoutDashboard,
  ClipboardList,
  Users,
  Package,
  Scissors,
  Wallet,
  BarChart3,
  Settings,
  Building2,
  Zap,
  Bell,
  MessageCircle,
  Sparkles,
  Search,
  Moon,
  Sun,
  LogOut,
  LogIn,
  X,
  ChevronLeft,
  ChevronDown,
  User as UserIcon,
  RotateCw,
  ShieldAlert,
  Tag,
  Monitor,
  Trash2,
  Truck,
  RotateCcw,
  FileText,
  History,
  GraduationCap,
  KeyRound,
  ShieldCheck,
} from 'lucide-react';
import { AppTab, TailorShop, User } from '../types';
import { GhorzahEmblem, GhorzahAiMark } from './AppLogo';
import {
  AtelierCornerCrests,
  AtelierOrnamentalDivider,
  AtelierTapeRulerTrim,
} from './ui/AtelierCraftVectors';
import { ClientCollarMonogramAccent } from './ui/GhurzahAestheticArt';
import { PWAInstallButton } from './PWAInstallControl';
import { forceAppUpdate } from '../utils/usePWAInstall';
import { isShopFeatureEnabled } from '../utils/featureFlags';
import { isProductTypeEnabled } from '../utils/productTypes';
import { preloadModal, preloadTabChunk } from '../utils/modalPreloader';
import { playAtelierSound } from '../utils/atelierAudio';
import { dispatchAtelierBurst } from '../utils/transitionLogic';
import { GhurzahAlertBadge } from './ui/DesignSystem';
import { toast } from './ui/ToastNotification';
import {
  canUserAccessTab,
  getRoleArabicLabel,
  hasStaffPermission,
} from '../utils/staffPermissions';
import atelierHeroBgImg from '../assets/images/ghurza_petrol_atelier_hero_1798299651870.jpg';

export interface SidebarDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  shop: TailorShop;
  currentUser: User | null;
  isSuspended?: boolean;
  urgentOrdersCount: number;
  lowStockCount?: number;
  deliveryAlertCount?: number;
  pendingWhatsAppCount?: number;
  isDarkMode: boolean;
  onToggleTheme: () => void;
  onOpenShopProfile: () => void;
  onOpenNewOrder?: () => void;
  onOpenQuickPos?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenDeliveryAlerts?: () => void;
  onOpenPendingWhatsApp?: () => void;
  onOpenSmartAssistant?: () => void;
  onOpenWelcome?: () => void;
  onOpenLogin: () => void;
  onLogout: () => void;
  trashCount?: number;
  onOpenTrashBin?: () => void;
  onOpenCustomerDisplay?: () => void;
  familyGroupsCount?: number;
  onOpenFamilyGroups?: () => void;
  branchesCount?: number;
  activeBranchName?: string;
  onOpenBranchManager?: () => void;
  onOpenStaffSwitch?: () => void;
  onOpenStaffManagement?: () => void;
}

interface DrawerNavItem {
  id: string;
  tabId?: AppTab;
  label: string;
  description: string;
  icon: React.FC<{ className?: string }>;
  badge?: number;
  badgeTone?: 'rose' | 'amber' | 'emerald';
  onClick?: () => void;
  accent?: 'luxury';
}

interface DrawerNavGroup {
  id: string;
  title: string;
  items: DrawerNavItem[];
}

const SidebarDrawerComponent: React.FC<SidebarDrawerProps> = ({
  isOpen,
  onClose,
  activeTab,
  onSelectTab,
  shop,
  currentUser,
  isSuspended = false,
  urgentOrdersCount,
  lowStockCount = 0,
  deliveryAlertCount = 0,
  pendingWhatsAppCount = 0,
  isDarkMode,
  onToggleTheme,
  onOpenShopProfile,
  onOpenNewOrder,
  onOpenQuickPos,
  onOpenCommandPalette,
  onOpenDeliveryAlerts,
  onOpenPendingWhatsApp,
  onOpenSmartAssistant,
  onOpenWelcome,
  onOpenLogin,
  onLogout,
  trashCount = 0,
  onOpenTrashBin,
  onOpenCustomerDisplay,
  familyGroupsCount = 0,
  onOpenFamilyGroups,
  branchesCount = 1,
  activeBranchName,
  onOpenBranchManager,
  onOpenStaffSwitch,
  onOpenStaffManagement,
}) => {
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isVisible, setIsVisible] = useState(false);

  const panelRef = useRef<HTMLElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const dragOffsetXRef = useRef(0);
  const dragRafRef = useRef<number | null>(null);
  const touchStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    mode: 'pending' | 'horizontal' | 'vertical';
  } | null>(null);

  const clearInlineDragStyles = useCallback(() => {
    if (dragRafRef.current !== null) {
      cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
    dragOffsetXRef.current = 0;
    if (panelRef.current) {
      panelRef.current.style.transition = '';
      panelRef.current.style.transform = '';
    }
    if (backdropRef.current) {
      backdropRef.current.style.transition = '';
      backdropRef.current.style.opacity = '';
    }
  }, []);

  // Smooth mount / unmount lifecycle for entrance and exit transitions
  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      clearInlineDragStyles();
      const raf1 = requestAnimationFrame(() => {
        setIsVisible(true);
      });
      return () => {
        cancelAnimationFrame(raf1);
      };
    }

    setIsVisible(false);
    clearInlineDragStyles();
    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, 270);
    return () => window.clearTimeout(timer);
  }, [isOpen, clearInlineDragStyles]);

  // Body scroll lock while drawer is open
  useEffect(() => {
    if (!shouldRender || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.overscrollBehavior = prevOverscroll;
    };
  }, [shouldRender]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Swipe-to-close to the right (natural direction for right-edge RTL drawer)
  const handleTouchStart = useCallback((e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    touchStartRef.current = {
      x: t.clientX,
      y: t.clientY,
      time: Date.now(),
      mode: 'pending',
    };
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    if (!start || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;

    if (start.mode === 'pending') {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        start.mode = 'vertical';
        return;
      }
      if (dx > 12 && dx > Math.abs(dy) * 1.2) {
        start.mode = 'horizontal';
        if (panelRef.current) panelRef.current.style.transition = 'none';
        if (backdropRef.current) backdropRef.current.style.transition = 'none';
      } else if (dx < -14) {
        start.mode = 'vertical';
        return;
      }
    }

    if (start.mode === 'horizontal') {
      const nextOffset = Math.max(0, dx);
      dragOffsetXRef.current = nextOffset;
      if (dragRafRef.current === null) {
        dragRafRef.current = requestAnimationFrame(() => {
          dragRafRef.current = null;
          const offset = dragOffsetXRef.current;
          if (panelRef.current) {
            panelRef.current.style.transform = offset > 0 ? `translate3d(${offset}px, 0, 0)` : '';
          }
          if (backdropRef.current) {
            const width = panelRef.current?.offsetWidth || 340;
            const progress = Math.min(1, offset / width);
            backdropRef.current.style.opacity = String(Math.max(0.15, 1 - progress * 0.85));
          }
        });
      }
    }
  }, []);

  const handleTouchEnd = useCallback(() => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const finalOffset = dragOffsetXRef.current;
    clearInlineDragStyles();
    if (!start || start.mode !== 'horizontal') {
      return;
    }

    const elapsed = Math.max(1, Date.now() - start.time);
    const velocity = finalOffset / elapsed;

    if (finalOffset > 85 || (finalOffset > 36 && velocity > 0.35)) {
      onClose();
    }
  }, [clearInlineDragStyles, onClose]);

  const [expandedGroup, setExpandedGroup] = useState<'tailoring' | 'management' | null>(() => {
    if (
      activeTab === 'graduation' ||
      activeTab === 'tailorDeliveries' ||
      activeTab === 'suppliers' ||
      activeTab === 'customizer' ||
      activeTab === 'returns'
    ) {
      return 'tailoring';
    }
    if (activeTab === 'reports' || activeTab === 'activity' || activeTab === 'settings') {
      return 'management';
    }
    return null;
  });

  useEffect(() => {
    if (
      activeTab === 'graduation' ||
      activeTab === 'tailorDeliveries' ||
      activeTab === 'suppliers' ||
      activeTab === 'customizer' ||
      activeTab === 'returns'
    ) {
      setExpandedGroup('tailoring');
    } else if (activeTab === 'reports' || activeTab === 'activity' || activeTab === 'settings') {
      setExpandedGroup('management');
    }
  }, [activeTab]);

  if (!shouldRender || typeof document === 'undefined') {
    return null;
  }

  const shopDisplayName = shop?.name?.trim() || 'مشغل الخياطة الراقية';
  const whatsappEnabled = isShopFeatureEnabled(shop, 'whatsappAlerts');
  const customizerEnabled = isShopFeatureEnabled(shop, 'thobeCustomizer');

  const roleLabel = currentUser
    ? currentUser.jobTitle || getRoleArabicLabel(currentUser.role)
    : 'حساب ضيف';

  const triggerTab = (tab: AppTab) => {
    onSelectTab(tab);
    onClose();
  };

  const triggerAction = (fn?: () => void) => {
    onClose();
    if (fn) {
      window.setTimeout(() => fn(), 60);
    }
  };

  const canCreateOrders = hasStaffPermission(currentUser, 'orders.create');
  const canUsePos = hasStaffPermission(currentUser, 'finance.payments');
  const canManageSettings = hasStaffPermission(currentUser, 'settings.view');

  const rawCoreItems: DrawerNavItem[] = [
    {
      id: 'dashboard',
      tabId: 'dashboard',
      label: 'الرئيسية',
      description: 'أرقام اليوم وما يحتاج متابعتك الآن',
      icon: LayoutDashboard,
    },
    {
      id: 'orders',
      tabId: 'orders',
      label: 'الطلبات',
      description: 'جميع طلبات التفصيل ومراحلها',
      icon: ClipboardList,
      badge: urgentOrdersCount,
      badgeTone: 'rose',
    },
    {
      id: 'clients',
      tabId: 'clients',
      label: 'العملاء',
      description: 'بيانات العملاء ومقاساتهم المحفوظة',
      icon: Users,
    },
    {
      id: 'inventory',
      tabId: 'inventory',
      label: 'المخزون',
      description: 'الأقمشة والألوان وتنبيهات النقص',
      icon: Package,
      badge: lowStockCount,
      badgeTone: 'amber',
    },
    {
      id: 'invoices',
      tabId: 'invoices',
      label: 'فواتير المبيعات',
      description: 'فواتير الطلبات وحالة السداد',
      icon: FileText,
    },
    {
      id: 'accounts',
      tabId: 'accounts',
      label: 'الحسابات',
      description: 'المقبوضات والمصروفات والمتبقي',
      icon: Wallet,
    },
  ];
  const coreItems = rawCoreItems.filter((item) => !item.tabId || canUserAccessTab(currentUser, item.tabId));

  const rawTailoringItems: DrawerNavItem[] = [
    {
      id: 'graduation',
      tabId: 'graduation',
      label: 'طلبات لبس التخرج',
      description: 'أطقم التخرج، التطريز وقوائم الخريجين',
      icon: GraduationCap,
    },
    {
      id: 'tailorDeliveries',
      tabId: 'tailorDeliveries',
      label: 'تسليمات الخياطين',
      description: 'متابعة تسليم القطع وأعمال الخياطين',
      icon: Scissors,
    },
    {
      id: 'suppliers',
      tabId: 'suppliers',
      label: 'الموردون والمشتريات',
      description: 'بيانات الموردين وأوامر شراء الأقمشة',
      icon: Truck,
    },
    ...(customizerEnabled
      ? [
          {
            id: 'customizer',
            tabId: 'customizer' as AppTab,
            label: 'المخصص البصري',
            description: 'معاينة الياقات والكبكات والتفصيل',
            icon: Scissors,
          },
        ]
      : []),
    ...(onOpenFamilyGroups && canCreateOrders
      ? [
          {
            id: 'family-groups',
            label: 'طلبات العائلة',
            description: 'جمع طلبات المناسبة بفاتورة واحدة',
            icon: Users,
            badge: familyGroupsCount > 0 ? familyGroupsCount : undefined,
            badgeTone: 'amber' as const,
            onClick: () => triggerAction(onOpenFamilyGroups),
          },
        ]
      : []),
    ...(onOpenCustomerDisplay && (canCreateOrders || hasStaffPermission(currentUser, 'customizer.use'))
      ? [
          {
            id: 'customer-display',
            label: 'شاشة العميل',
            description: 'عرض التصميم والسعر على شاشة ثانية',
            icon: Monitor,
            onClick: () => triggerAction(onOpenCustomerDisplay),
          },
        ]
      : []),
    {
      id: 'returns',
      tabId: 'returns',
      label: 'الإرجاع',
      description: 'تسجيل المرتجعات والاستبدال',
      icon: RotateCcw,
    },
  ];
  const tailoringItems = rawTailoringItems.filter((item) => !item.tabId || canUserAccessTab(currentUser, item.tabId));

  const rawManagementItems: DrawerNavItem[] = [
    ...(currentUser?.role === 'owner' && onOpenStaffManagement
      ? [
          {
            id: 'staff-management',
            label: 'الموظفون والصلاحيات',
            description: 'إضافة موظفين وتعيين رمز PIN وصلاحيات كل حساب',
            icon: ShieldCheck,
            accent: 'luxury' as const,
            onClick: () => triggerAction(onOpenStaffManagement),
          },
        ]
      : []),
    {
      id: 'reports',
      tabId: 'reports',
      label: 'التقارير',
      description: 'ملخص المبيعات والأداء',
      icon: BarChart3,
    },
    {
      id: 'activity',
      tabId: 'activity',
      label: 'سجل النشاط',
      description: 'أحدث العمليات والتعديلات',
      icon: History,
    },
    ...(onOpenDeliveryAlerts && canUserAccessTab(currentUser, 'orders')
      ? [
          {
            id: 'delivery-alerts',
            label: 'تنبيهات التسليم',
            description: 'مواعيد اليوم والطلبات المتأخرة',
            icon: Bell,
            badge: deliveryAlertCount,
            badgeTone: 'rose' as const,
            onClick: () => triggerAction(onOpenDeliveryAlerts),
          },
        ]
      : []),
    ...(whatsappEnabled && onOpenPendingWhatsApp && (canCreateOrders || hasStaffPermission(currentUser, 'clients.manage'))
      ? [
          {
            id: 'whatsapp-outbox',
            label: 'رسائل واتساب المعلقة',
            description: 'إرسال إشعارات الجاهزية للعملاء',
            icon: MessageCircle,
            badge: pendingWhatsAppCount,
            badgeTone: 'emerald' as const,
            onClick: () => triggerAction(onOpenPendingWhatsApp),
          },
        ]
      : []),
    {
      id: 'settings',
      tabId: 'settings',
      label: 'الإعدادات',
      description: 'المظهر والعملة ووحدة القياس والنسخ',
      icon: Settings,
    },
    ...(canManageSettings
      ? [
          {
            id: 'shop-profile',
            label: 'بيانات المشغل والشعار',
            description: 'الاسم والعنوان وترويسة الفاتورة',
            icon: Building2,
            onClick: () => triggerAction(onOpenShopProfile),
          },
        ]
      : []),
    ...(onOpenBranchManager && currentUser?.role === 'owner'
      ? [
          {
            id: 'branch-manager',
            label: 'الفروع',
            description: activeBranchName
              ? `الفرع الحالي: ${activeBranchName}`
              : 'التبديل بين فروع المشغل',
            icon: Building2,
            badge: branchesCount > 1 ? branchesCount : undefined,
            badgeTone: 'emerald' as const,
            onClick: () => triggerAction(onOpenBranchManager),
          },
        ]
      : []),
    ...(onOpenTrashBin && (!currentUser || currentUser.role === 'owner')
      ? [
          {
            id: 'trash-bin',
            label: 'سلة المحذوفات',
            description: 'استعادة العناصر المحذوفة خلال 30 يوماً',
            icon: Trash2,
            badge: trashCount,
            badgeTone: 'amber' as const,
            onClick: () => triggerAction(onOpenTrashBin),
          },
        ]
      : []),
    ...(onOpenWelcome
      ? [
          {
            id: 'welcome-guide',
            label: 'دليل الاستخدام',
            description: 'شرح سريع لأهم خطوات العمل',
            icon: Sparkles,
            onClick: () => triggerAction(onOpenWelcome),
          },
        ]
      : []),
  ];
  const managementItems = rawManagementItems.filter((item) => !item.tabId || canUserAccessTab(currentUser, item.tabId));

  const managementAlertTotal = (deliveryAlertCount || 0) + (pendingWhatsAppCount || 0);
  const tailoringAlertTotal = familyGroupsCount > 0 ? familyGroupsCount : 0;

  const quickTools = [
    ...(onOpenQuickPos && canUsePos
      ? [
          {
            id: 'quick-pos',
            label: 'نقطة البيع',
            title: 'تحصيل سريع وإصدار سند قبض',
            icon: Zap,
            accent: 'teal' as const,
            onClick: () => triggerAction(onOpenQuickPos),
          },
        ]
      : []),
    ...(onOpenSmartAssistant
      ? [
          {
            id: 'smart-assistant',
            label: 'المساعد',
            title: 'مساعد غُرزة الذكي',
            icon: GhorzahAiMark,
            accent: 'gold' as const,
            onClick: () => triggerAction(onOpenSmartAssistant),
          },
        ]
      : []),
    ...(onOpenCommandPalette
      ? [
          {
            id: 'quick-search',
            label: 'بحث سريع',
            title: 'وصول فوري للعملاء والطلبات',
            icon: Search,
            accent: 'stone' as const,
            onClick: () => triggerAction(onOpenCommandPalette),
          },
        ]
      : []),
  ];

  const renderNavRow = (item: DrawerNavItem, compact = false, staggerIndex?: number) => {
    const IconComp = item.icon;
    const isActive = Boolean(item.tabId && activeTab === item.tabId);
    const hasBadge = item.badge !== undefined && item.badge > 0;
    const staggerStyle: React.CSSProperties | undefined =
      staggerIndex !== undefined
        ? {
            transitionDelay: isVisible ? `${Math.min(staggerIndex, 5) * 24}ms` : '0ms',
          }
        : undefined;

    return (
      <button
        key={item.id}
        id={`sidebar-nav-item-${item.id}`}
        type="button"
        title={item.description}
        style={staggerStyle}
        onMouseEnter={() => {
          if (item.tabId) preloadTabChunk(item.tabId);
          else if (item.id === 'staff-management') preloadModal('staffManagement');
          else if (item.id === 'staff-switch') preloadModal('staffPinSwitch');
        }}
        onPointerDown={() => {
          if (item.tabId) preloadTabChunk(item.tabId);
          else if (item.id === 'staff-management') preloadModal('staffManagement');
          else if (item.id === 'staff-switch') preloadModal('staffPinSwitch');
        }}
        onFocus={() => {
          if (item.tabId) preloadTabChunk(item.tabId);
          else if (item.id === 'staff-management') preloadModal('staffManagement');
          else if (item.id === 'staff-switch') preloadModal('staffPinSwitch');
        }}
        onClick={(e) => {
          playAtelierSound(item.accent === 'luxury' ? 'threadSnap' : 'softTap');
          const rect = e.currentTarget.getBoundingClientRect();
          const x = e.clientX > 0 ? e.clientX : rect.left + rect.width / 2;
          const y = e.clientY > 0 ? e.clientY : rect.top + rect.height / 2;
          dispatchAtelierBurst({
            x,
            y,
            tone: item.accent === 'luxury' ? 'gold' : 'teal',
            intensity: 'micro',
          });
          if (item.tabId) {
            triggerTab(item.tabId);
          } else if (item.onClick) {
            item.onClick();
          }
        }}
        aria-current={isActive ? 'page' : undefined}
        className={`group/btn relative overflow-hidden w-full flex items-center justify-between gap-2.5 px-3 rounded-xl text-right transition-[background-color,border-color,color,transform,opacity,box-shadow] duration-220 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer active:scale-[0.985] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C] ${
          staggerIndex !== undefined
            ? isVisible
              ? 'opacity-100 translate-x-0'
              : 'opacity-0 translate-x-2'
            : ''
        } ${
          compact ? 'min-h-[44px] py-1.5' : 'min-h-[46px] py-2'
        } ${
          isActive
            ? 'bg-gradient-to-l from-[#2A535C] via-[#1F3E47] to-[#162C34] text-[#FFFCF5] border border-[#F0A85E]/78 shadow-[inset_0_1px_0_rgba(255,248,228,0.28),0_8px_18px_-8px_rgba(12,22,28,0.58)] atelier-btn-highlight'
            : 'bg-transparent hover:bg-[#FFFEFB] dark:hover:bg-[#244951]/90 text-[#1E2B33] dark:text-[#C5D2D8] border border-transparent hover:border-[#DECDA6] dark:hover:border-[#345E67] hover:shadow-[0_6px_16px_-10px_rgba(20,30,38,0.16)]'
        }`}
      >
        {isActive ? (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-4 h-[1px] atelier-gold-hairline opacity-90"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 w-[3.5px] h-5 rounded-l-full bg-gradient-to-b from-[#F7D199] via-[#E08A3C] to-[#F7D199] shadow-[0_0_10px_rgba(244,188,120,0.7)]"
            />
          </>
        ) : (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-4 h-[1px] atelier-gold-hairline opacity-0 group-hover/btn:opacity-75 transition-opacity duration-200"
          />
        )}

        <span className="relative z-[1] flex items-center gap-3 min-w-0 flex-1">
          <span
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-[background-color,border-color,transform,box-shadow] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              isActive
                ? 'bg-[#F4BC78]/22 text-[#F4BC78] border border-[#F0A85E]/70 shadow-[inset_0_1px_0_rgba(255,250,235,0.32),0_0_12px_-4px_rgba(240,168,94,0.45)]'
                : 'bg-gradient-to-b from-[#FFFEFB] to-[#F5E9D0] dark:from-[#264B53] dark:to-[#1B3740] text-[#1E2B33] dark:text-[#F4BC78] border border-[#DECDA6] dark:border-[#345E67] shadow-[0_1px_2px_rgba(30,43,51,0.06)] group-hover/btn:border-[#E08A3C]/75 dark:group-hover/btn:border-[#F0A85E]/65'
            }`}
          >
            <IconComp className="w-4 h-4 transition-transform duration-200 group-hover/btn:scale-110" />
          </span>

          <span
            className={`text-[13px] truncate ${
              isActive
                ? 'font-black text-[#FFFCF5]'
                : 'font-bold text-[#1E2B33] dark:text-[#F2F4F5]'
            }`}
          >
            {item.label}
          </span>
        </span>

        <span className="relative z-[1] flex items-center gap-1.5 shrink-0">
          {hasBadge && (
            <GhurzahAlertBadge
              count={item.badge ?? 0}
              tone={
                item.badgeTone === 'emerald'
                  ? 'emerald'
                  : item.badgeTone === 'amber'
                  ? 'amber'
                  : 'rose'
              }
            />
          )}
          <ChevronLeft
            className={`w-3.5 h-3.5 transition-transform duration-150 ${
              isActive
                ? 'text-[#F0A85E]'
                : 'text-[#6F6046] dark:text-[#A9B7C0] opacity-75 group-hover/btn:opacity-100 group-hover/btn:-translate-x-0.5'
            }`}
          />
        </span>
      </button>
    );
  };

  return createPortal(
    <div
      dir="rtl"
      className={`fixed inset-0 z-[120] flex justify-start overflow-hidden select-none ${
        isVisible ? '' : 'pointer-events-none'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="القائمة الجانبية للتنقل"
    >
      {/* Dimmed Backdrop */}
      <div
        ref={backdropRef}
        onClick={isOpen ? onClose : undefined}
        aria-hidden="true"
        className={`fixed inset-0 bg-[#0D1921]/72 dark:bg-[#091218]/84 md:bg-[#0D1921]/64 md:dark:bg-[#091218]/78 md:backdrop-blur-[5px] transition-opacity duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          isVisible ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Right-Anchored Roman Atelier Sidebar Drawer */}
      <aside
        id="ghorzah-sidebar-drawer"
        ref={panelRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onClick={(e) => e.stopPropagation()}
        className={`relative z-10 h-[100dvh] max-h-[100dvh] w-[86vw] max-w-[336px] sm:w-[356px] sm:max-w-[372px] bg-gradient-to-b from-[#FDF7EA] to-[#F5E9D0] dark:from-[#1B2D35] dark:to-[#132128] text-[#1E2B33] dark:text-[#F2F4F5] border-l border-[#D1BC8E] dark:border-[#345E67] atelier-modal-elevation flex flex-col overflow-hidden transition-transform duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-transform ${
          isVisible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Top Imperial Maison Header with Crisp 4K Atelier Backdrop */}
        <div className="atelier-royal-stage relative overflow-hidden shrink-0 px-4 py-5 pt-[max(1.2rem,env(safe-area-inset-top))] text-[#F2F4F5] border-b border-[#E08A3C]/48 flex items-center justify-between gap-2.5">
          <img
            src={atelierHeroBgImg}
            alt=""
            aria-hidden="true"
            loading="eager"
            decoding="async"
            referrerPolicy="no-referrer"
            className="atelier-photo-crisp pointer-events-none absolute inset-0 w-full h-full object-cover object-center opacity-58"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-l from-[#0E1E25]/92 via-[#152B34]/74 to-[#1B3741]/42"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-0 h-[1.5px] atelier-gold-hairline opacity-95"
          />
          <AtelierCornerCrests tone="gold" className="inset-1.5 opacity-75" />

          <div className="relative z-10 flex items-center gap-3 min-w-0 flex-1">
            <GhorzahEmblem
              className="w-10 h-10 rounded-xl shrink-0 ring-1 ring-[#E08A3C]/60"
              isDark={true}
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="text-base font-black text-[#FFFCF5] tracking-tight leading-none shrink-0">
                  غُـرزة
                </span>
                <span className="text-[#F0A85E]/85 text-xs shrink-0" aria-hidden="true">◆</span>
                <span className="text-xs text-[#A9B7C0] font-semibold">
                  دار التفصيل السحابية
                </span>
              </div>
              <p className="text-xs font-extrabold text-[#F0A85E] leading-snug line-clamp-2 mt-1">
                {shopDisplayName}
              </p>
            </div>
          </div>

          <button
            type="button"
            id="btn-close-sidebar-drawer"
            onClick={onClose}
            aria-label="إغلاق القائمة"
            title="إغلاق القائمة"
            className="group/close relative z-10 min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/18 text-[#F2F4F5] hover:text-white border border-[#E08A3C]/35 flex items-center justify-center transition-colors cursor-pointer shrink-0 active:scale-95"
          >
            <X className="w-4.5 h-4.5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/close:rotate-90" />
          </button>
          <AtelierTapeRulerTrim className="absolute bottom-0 inset-x-0 opacity-28" />
        </div>

        {/* Luxury Action Zone (Primary CTA + Compact 3-Tool Strip) */}
        {!isSuspended && ((onOpenNewOrder && canCreateOrders) || quickTools.length > 0) && (
          <div className="shrink-0 px-4 pt-3.5 pb-2.5 space-y-2.5 border-b border-[#DECDA6] dark:border-[#345E67] bg-[#FFFCF5]/90 dark:bg-[#244951]/85">
            {onOpenNewOrder && canCreateOrders && (
              <button
                type="button"
                id="sidebar-btn-new-order"
                onMouseEnter={() => preloadModal('thobe')}
                onFocus={() => preloadModal('thobe')}
                onClick={(e) => {
                  playAtelierSound('snip');
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = e.clientX > 0 ? e.clientX : rect.left + rect.width / 2;
                  const y = e.clientY > 0 ? e.clientY : rect.top + rect.height / 2;
                  dispatchAtelierBurst({ x, y, tone: 'gold', intensity: 'subtle' });
                  triggerAction(onOpenNewOrder);
                }}
                className="group/btn relative overflow-hidden w-full min-h-[46px] px-5 py-2.5 btn-new-order text-white text-xs sm:text-[13px] font-black flex items-center justify-between gap-2 cursor-pointer active:scale-[0.985]"
              >
                <span className="relative z-[2] flex items-center gap-2 min-w-0">
                  <Scissors className="w-4 h-4 text-[#FFF4D2] shrink-0 transition-transform duration-150 group-hover/btn:scale-110 group-hover/btn:-rotate-6" />
                  <span className="truncate">طلب تفصيل جديد</span>
                </span>
                <span className="relative z-[2] text-sm font-black text-[#FFF4D2] shrink-0">+</span>
              </button>
            )}

            {quickTools.length > 0 && (
              <div
                className={`grid gap-2 ${
                  quickTools.length === 3
                    ? 'grid-cols-3'
                    : quickTools.length === 2
                    ? 'grid-cols-2'
                    : 'grid-cols-1'
                }`}
              >
                {quickTools.map((tool) => {
                  const ToolIcon = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      id={`sidebar-nav-item-${tool.id}`}
                      type="button"
                      title={tool.title}
                      onMouseEnter={() => {
                        if (tool.id === 'smart-assistant') preloadModal('smartAssistant');
                      }}
                      onPointerDown={() => {
                        if (tool.id === 'smart-assistant') preloadModal('smartAssistant');
                      }}
                      onFocus={() => {
                        if (tool.id === 'smart-assistant') preloadModal('smartAssistant');
                      }}
                      onClick={() => {
                        playAtelierSound(tool.accent === 'gold' ? 'threadSnap' : 'softTap');
                        tool.onClick();
                      }}
                      className={`group/btn atelier-btn-parchment relative overflow-hidden min-w-0 min-h-[44px] px-1.5 sm:px-2 py-1.5 rounded-xl flex items-center justify-center gap-1 text-xs font-extrabold transition-[transform,background-color,border-color,color,box-shadow] duration-150 cursor-pointer active:scale-[0.97] ${
                        tool.accent === 'gold'
                          ? 'bg-gradient-to-b from-[#FFFCF5] to-[#F5DCBB]/55 hover:from-[#FFFFFF] hover:to-[#F5DCBB]/85 text-[#A65C1B] border border-[#E08A3C]/65 dark:from-[#264B53] dark:to-[#244951] dark:hover:from-[#264B53] dark:hover:to-[#264B53] dark:text-[#F0A85E] dark:border-[#E08A3C]/55'
                          : 'bg-gradient-to-b from-[#FFFCF5] to-[#F0E2C6]/75 hover:from-[#FFFFFF] hover:to-[#F0E2C6] text-[#1E2B33] border border-[#DECDA6] dark:from-[#264B53] dark:to-[#244951] dark:hover:from-[#264B53] dark:hover:to-[#264B53] dark:text-[#F2F4F5] dark:border-[#345E67]'
                      }`}
                    >
                      <ToolIcon className="w-3.5 h-3.5 shrink-0 text-[#1E2B33] dark:text-[#F0A85E]" />
                      <span className="truncate min-w-0">{tool.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Calm, Hierarchical Scrollable Navigation */}
        <nav
          aria-label="أقسام النظام"
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-3.5 py-3.5 space-y-4"
        >
          {isSuspended ? (
            <div className="p-4 rounded-2xl bg-[#F7E7E1] dark:bg-[#B94A58]/18 border border-[#B94A58]/35 space-y-2 text-right">
              <div className="flex items-center gap-2 text-[#B94A58] dark:text-[#E87E8B] font-black text-xs">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>حساب المشغل متوقف</span>
              </div>
              <p className="text-xs text-[#9E3C32] dark:text-[#F3D2CA] leading-relaxed">
                الوصول إلى أقسام المشغل مقيد مؤقتاً. يمكنك مراجعة بيانات الحساب أدناه أو التواصل مع الإدارة.
              </p>
            </div>
          ) : (
            <>
              {/* 1. Core Primary Routes (Always Visible, Crisp 1-Line Luxury Rows) */}
              {coreItems.length > 0 && (
                <div className="space-y-1">
                  <div className="px-2 pb-1 text-xs font-black text-[#A65C1B] dark:text-[#F0A85E]/90 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rotate-45 bg-[#E08A3C] dark:bg-[#F0A85E] shrink-0" aria-hidden="true" />
                    <span>التنقل الأساسي</span>
                  </div>
                  <div className="space-y-1">
                    {coreItems.map((item, idx) => renderNavRow(item, false, idx))}
                  </div>
                </div>
              )}

              {coreItems.length > 0 && (tailoringItems.length > 0 || managementItems.length > 0) && (
                <AtelierOrnamentalDivider className="opacity-70" />
              )}

              {/* 2. Collapsible Secondary Groups */}
              <div className="space-y-2">
                {/* Group A: Tailoring & Operations */}
                {tailoringItems.length > 0 && (
                  <div className="border-t border-[#DECDA6]/75 dark:border-[#345E67]/75 pt-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedGroup((prev) => (prev === 'tailoring' ? null : 'tailoring'))
                      }
                      aria-expanded={expandedGroup === 'tailoring'}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-right cursor-pointer hover:bg-[#FFFCF5] dark:hover:bg-[#264B53] transition-colors"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-[#FFFCF5] dark:bg-[#244951] text-[#1E2B33] dark:text-[#F0A85E] border border-[#DECDA6] dark:border-[#345E67]">
                          <Scissors className="w-4 h-4 shrink-0" />
                        </span>
                        <span className="text-[13px] font-bold text-[#1E2B33] dark:text-[#F2F4F5] truncate">
                          التفصيل والتشغيل
                        </span>
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        {tailoringAlertTotal > 0 && expandedGroup !== 'tailoring' && (
                          <GhurzahAlertBadge count={tailoringAlertTotal} tone="amber" />
                        )}
                        <ChevronDown
                          className={`w-4 h-4 text-[#6F6046] dark:text-[#A9B7C0] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                            expandedGroup === 'tailoring' ? 'rotate-180' : ''
                          }`}
                        />
                      </span>
                    </button>
                    <div
                      aria-hidden={expandedGroup !== 'tailoring'}
                      className={`grid transition-[grid-template-rows,opacity,visibility] duration-[230ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                        expandedGroup === 'tailoring'
                          ? 'grid-rows-[1fr] opacity-100 visible'
                          : 'grid-rows-[0fr] opacity-0 invisible pointer-events-none'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="pr-3 pb-1.5 pt-1 space-y-0.5 border-r border-[#DECDA6]/70 dark:border-[#345E67]/70 mr-6">
                          {tailoringItems.map((item) => renderNavRow(item, true))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Group B: Reports, Alerts & Settings */}
                <div className="border-t border-[#DECDA6]/75 dark:border-[#345E67]/75 pt-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedGroup((prev) => (prev === 'management' ? null : 'management'))
                    }
                    aria-expanded={expandedGroup === 'management'}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-right cursor-pointer hover:bg-[#FFFCF5] dark:hover:bg-[#264B53] transition-colors"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-[#FFFCF5] dark:bg-[#244951] text-[#1E2B33] dark:text-[#F0A85E] border border-[#DECDA6] dark:border-[#345E67]">
                        <Settings className="w-4 h-4 shrink-0" />
                      </span>
                      <span className="text-[13px] font-bold text-[#1E2B33] dark:text-[#F2F4F5] truncate">
                        التقارير والإدارة
                      </span>
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      {managementAlertTotal > 0 && expandedGroup !== 'management' && (
                        <GhurzahAlertBadge count={managementAlertTotal} tone="rose" />
                      )}
                      <ChevronDown
                        className={`w-4 h-4 text-[#6F6046] dark:text-[#A9B7C0] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          expandedGroup === 'management' ? 'rotate-180' : ''
                        }`}
                      />
                    </span>
                  </button>
                  <div
                    aria-hidden={expandedGroup !== 'management'}
                    className={`grid transition-[grid-template-rows,opacity,visibility] duration-[230ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                      expandedGroup === 'management'
                        ? 'grid-rows-[1fr] opacity-100 visible'
                        : 'grid-rows-[0fr] opacity-0 invisible pointer-events-none'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="px-2 pb-2 pt-1 space-y-1 border-t border-[#DECDA6] dark:border-[#345E67]">
                        {managementItems.map((item) => renderNavRow(item, true))}

                        <div className="pt-1.5 mt-1 border-t border-[#DECDA6] dark:border-[#345E67] space-y-1.5">
                          <PWAInstallButton variant="menu" onActionComplete={onClose} />
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              toast.info('جاري مسح الذاكرة المؤقتة وتحميل آخر إصدار...');
                              window.setTimeout(() => {
                                forceAppUpdate();
                              }, 300);
                            }}
                            className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 text-xs text-[#1E2B33] dark:text-[#A9B7C0] bg-[#E6ECEF]/55 dark:bg-[#264B53]/35 hover:bg-[#E6ECEF]/80 dark:hover:bg-[#264B53]/55 border border-[#264B53]/30 dark:border-[#345E67]/35 rounded-xl text-right font-bold transition-colors cursor-pointer"
                          >
                            <RotateCw className="w-3.5 h-3.5 shrink-0" />
                            <span>تحديث النظام لآخر إصدار</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </nav>

        {/* Pinned Roman Atelier Account & Theme Footer */}
        <div className="shrink-0 px-4 py-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] bg-[#FFFCF5] dark:bg-[#244951] border-t border-[#DECDA6] dark:border-[#345E67] shadow-[0_-4px_14px_-6px_rgba(30,43,51,0.06)] space-y-2.5">
          <div className="flex items-center justify-between gap-2.5 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="relative atelier-medallion w-10 h-10 rounded-xl bg-gradient-to-b from-[#264B53] to-[#1E2B33] text-[#F0A85E] border border-[#E08A3C]/65 flex flex-col items-center justify-center shrink-0">
                <ClientCollarMonogramAccent className="w-4 h-1.5 text-[#F0A85E]/85 -mb-0.5" />
                <UserIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1 text-right">
                <div className="text-xs font-black text-[#1E2B33] dark:text-[#F2F4F5] leading-snug line-clamp-2">
                  {currentUser ? currentUser.name : 'زائر النظام'}
                </div>
                <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0] leading-snug mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <span className="truncate max-w-[140px]">{shopDisplayName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#A65C1B] dark:text-[#F0A85E] font-bold whitespace-nowrap">{roleLabel}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              title={isDarkMode ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
              aria-label={isDarkMode ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
              className="group/theme atelier-btn-parchment min-w-[44px] min-h-[44px] rounded-xl bg-gradient-to-b from-[#FFFCF5] to-[#F0E2C6] dark:from-[#264B53] dark:to-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] flex items-center justify-center text-[#1E2B33] dark:text-[#F0A85E] transition-colors cursor-pointer shrink-0 active:scale-95"
            >
              {isDarkMode ? (
                <Sun className="w-4.5 h-4.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/theme:rotate-45" />
              ) : (
                <Moon className="w-4.5 h-4.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/theme:-rotate-12" />
              )}
            </button>
          </div>

          {currentUser ? (
            <div className="flex items-center justify-between gap-2 pt-0.5">
              {onOpenStaffSwitch && !isSuspended && (
                <button
                  type="button"
                  id="sidebar-btn-switch-staff"
                  onClick={() => triggerAction(onOpenStaffSwitch)}
                  className="flex-1 min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-black text-[#FFFCF5] bg-gradient-to-l from-[#264B53] to-[#1E2B33] hover:from-[#2C5861] hover:to-[#243740] border border-[#E08A3C]/50 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-[0.985]"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#F0A85E] shrink-0" />
                  <span>تبديل الموظف (PIN)</span>
                </button>
              )}
              <button
                type="button"
                id="sidebar-btn-logout"
                onClick={() => triggerAction(onLogout)}
                className="min-h-[42px] px-3.5 py-1.5 rounded-xl text-xs font-bold text-[#9E3C32] dark:text-[#E09F84] bg-transparent hover:bg-[#F7E7E1] dark:hover:bg-[#B94A58]/15 border border-[#DECDA6] dark:border-[#345E67] hover:border-[#B94A58]/45 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-[0.985]"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>خروج</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              id="sidebar-btn-login"
              onClick={() => triggerAction(onOpenLogin)}
              className="group/btn relative overflow-hidden w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-black text-[#FFFCF5] bg-gradient-to-b from-[#264B53] to-[#1E2B33] hover:from-[#264B53] hover:to-[#1E2B33] border border-[#E08A3C]/65 atelier-btn-highlight flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.985]"
            >
              <LogIn className="relative z-[1] w-4 h-4 text-[#F0A85E] shrink-0" />
              <span className="relative z-[1]">تسجيل الدخول لحساب المشغل</span>
            </button>
          )}
        </div>
      </aside>
    </div>,
    document.body
  );
};

export const SidebarDrawer = React.memo(SidebarDrawerComponent);
