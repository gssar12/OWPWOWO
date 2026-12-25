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
} from 'lucide-react';
import { AppTab, TailorShop, User } from '../types';
import { GhorzahEmblem, GhorzahAiMark } from './AppLogo';
import {
  Atelier3DShears,
  AtelierButtonOrnaments,
  AtelierCornerCrests,
  AtelierOrnamentalDivider,
  AtelierTapeRulerTrim,
} from './ui/AtelierCraftVectors';
import { PWAInstallButton } from './PWAInstallControl';
import { forceAppUpdate } from '../utils/usePWAInstall';
import { isShopFeatureEnabled } from '../utils/featureFlags';
import { isProductTypeEnabled } from '../utils/productTypes';
import { preloadModal, preloadTabChunk } from '../utils/modalPreloader';
import { playAtelierSound } from '../utils/atelierAudio';
import { dispatchAtelierBurst } from '../utils/transitionLogic';
import { GhurzahAlertBadge } from './ui/DesignSystem';
import { toast } from './ui/ToastNotification';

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

export const SidebarDrawer: React.FC<SidebarDrawerProps> = ({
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
}) => {
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isVisible, setIsVisible] = useState(false);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const panelRef = useRef<HTMLElement | null>(null);
  const touchStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    mode: 'pending' | 'horizontal' | 'vertical';
  } | null>(null);

  // Smooth mount / unmount lifecycle for entrance and exit transitions
  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      setDragOffsetX(0);
      setIsDragging(false);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setIsVisible(true);
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
      };
    }

    setIsVisible(false);
    setDragOffsetX(0);
    setIsDragging(false);
    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, 270);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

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
        setIsDragging(true);
      } else if (dx < -14) {
        start.mode = 'vertical';
        return;
      }
    }

    if (start.mode === 'horizontal') {
      setDragOffsetX(Math.max(0, dx));
    }
  }, []);

  const handleTouchEnd = useCallback(() => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.mode !== 'horizontal') {
      setIsDragging(false);
      setDragOffsetX(0);
      return;
    }

    const elapsed = Math.max(1, Date.now() - start.time);
    const velocity = dragOffsetX / elapsed;
    setIsDragging(false);

    if (dragOffsetX > 85 || (dragOffsetX > 36 && velocity > 0.35)) {
      setDragOffsetX(0);
      onClose();
    } else {
      setDragOffsetX(0);
    }
  }, [dragOffsetX, onClose]);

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

  const roleLabel =
    currentUser?.role === 'owner'
      ? 'مدير المشغل'
      : currentUser?.role === 'receptionist'
      ? 'موظف استقبال'
      : currentUser?.role === 'tailor'
      ? 'خياط'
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

  const coreItems: DrawerNavItem[] = [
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

  const tailoringItems: DrawerNavItem[] = [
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
    ...(onOpenFamilyGroups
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
    ...(onOpenCustomerDisplay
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

  const managementItems: DrawerNavItem[] = [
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
    ...(onOpenDeliveryAlerts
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
    ...(whatsappEnabled && onOpenPendingWhatsApp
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
    {
      id: 'shop-profile',
      label: 'بيانات المشغل والشعار',
      description: 'الاسم والعنوان وترويسة الفاتورة',
      icon: Building2,
      onClick: () => triggerAction(onOpenShopProfile),
    },
    ...(onOpenBranchManager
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

  const managementAlertTotal = (deliveryAlertCount || 0) + (pendingWhatsAppCount || 0);
  const tailoringAlertTotal = familyGroupsCount > 0 ? familyGroupsCount : 0;

  const quickTools = [
    ...(onOpenQuickPos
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
        }}
        onFocus={() => {
          if (item.tabId) preloadTabChunk(item.tabId);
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
        className={`group/btn relative overflow-hidden w-full flex items-center justify-between gap-2.5 px-3 rounded-xl text-right transition-[background-color,border-color,color,transform,opacity,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CC7233] ${
          staggerIndex !== undefined
            ? isVisible
              ? 'opacity-100 translate-x-0'
              : 'opacity-0 translate-x-3'
            : ''
        } ${
          compact ? 'min-h-[42px] py-1.5' : 'min-h-[46px] py-2'
        } ${
          isActive
            ? 'bg-gradient-to-l from-[#175146] to-[#0E362E] text-white border border-[#E8C986]/58 atelier-btn-highlight'
            : 'bg-transparent hover:bg-[#FFFFFF] dark:hover:bg-[#17282D] text-[#121817] dark:text-[#DCE8EC] border border-transparent hover:border-[#E3D9C6] dark:hover:border-[#2A4249]'
        }`}
      >
        {isActive && <AtelierButtonOrnaments variant="primary" size="sm" />}
        {!isActive && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-4 h-[1px] bg-gradient-to-l from-transparent via-[#C5963E]/55 dark:via-[#E8C986]/45 to-transparent opacity-0 group-hover/btn:opacity-100 transition-opacity duration-200"
          />
        )}

        <span className="relative z-[1] flex items-center gap-3 min-w-0 flex-1">
          <span
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-[background-color,border-color,transform] duration-200 ${
              isActive
                ? 'bg-[#E8C986]/20 text-[#F4DC9F] border border-[#E8C986]/50 shadow-[inset_0_1px_0_rgba(255,250,235,0.28)]'
                : 'bg-[#FFFFFF] dark:bg-[#142327] text-[#123E35] dark:text-[#E8C986] border border-[#E3D9C6] dark:border-[#273E44] shadow-[0_1px_2px_rgba(12,42,36,0.05)] group-hover/btn:border-[#C5963E]/50 dark:group-hover/btn:border-[#E8C986]/45'
            }`}
          >
            <IconComp className="w-4 h-4 transition-transform duration-200 group-hover/btn:scale-110" />
          </span>

          <span
            className={`text-[13px] truncate ${
              isActive
                ? 'font-black text-white'
                : 'font-bold text-[#171C20] dark:text-[#EAF0F4]'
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
                ? 'text-[#FCE7B2]'
                : 'text-[#8C7B5E] dark:text-[#8DA2AE] opacity-70 group-hover/btn:opacity-100 group-hover/btn:-translate-x-0.5'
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
        onClick={isOpen ? onClose : undefined}
        aria-hidden="true"
        className={`fixed inset-0 bg-[#071117]/72 dark:bg-[#071117]/84 md:bg-[#071117]/64 md:dark:bg-[#071117]/78 md:backdrop-blur-[3px] transition-opacity duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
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
        style={
          dragOffsetX > 0
            ? { transform: `translate3d(${dragOffsetX}px, 0, 0)` }
            : undefined
        }
        className={`relative z-10 h-[100dvh] max-h-[100dvh] w-[86vw] max-w-[336px] sm:w-[356px] sm:max-w-[372px] bg-[#FAF7F1] dark:bg-[#0D191C] text-[#121817] dark:text-white border-l border-[#DDD1BC] dark:border-[#273E44] atelier-modal-elevation flex flex-col overflow-hidden will-change-transform ${
          isDragging
            ? 'transition-none'
            : 'transition-transform duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none'
        } ${isVisible ? 'translate-x-0' : 'translate-x-full'}`}
      >
        {/* Top Imperial Maison Header */}
        <div className="relative overflow-hidden shrink-0 px-4 py-4 pt-[max(1rem,env(safe-area-inset-top))] bg-gradient-to-l from-[#0C2A24] via-[#123A32] to-[#17433A] text-white border-b border-[#E8C986]/38 flex items-center justify-between gap-2.5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-l from-transparent via-[#F4DC9F]/80 to-transparent"
          />
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 atelier-silk-grid opacity-38" />
          <AtelierCornerCrests tone="gold" className="inset-1.5 opacity-60" />

          <div className="relative z-10 flex items-center gap-3 min-w-0 flex-1">
            <GhorzahEmblem
              className="w-10 h-10 rounded-xl shrink-0 ring-1 ring-[#E8C986]/45"
              isDark={true}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-base font-black text-white tracking-tight leading-none">
                  غُـرزة
                </span>
                <span className="text-[#E8C986]/55 text-xs" aria-hidden="true">◆</span>
                <span className="text-xs font-extrabold text-[#F3D79B] truncate">
                  {shopDisplayName}
                </span>
              </div>
              <p className="text-[11px] text-[#D4E4DF]/82 mt-1 truncate">
                دار التفصيل والإدارة السحابية
              </p>
            </div>
          </div>

          <button
            type="button"
            id="btn-close-sidebar-drawer"
            onClick={onClose}
            aria-label="إغلاق القائمة"
            title="إغلاق القائمة"
            className="group/close relative z-10 min-w-[42px] min-h-[42px] rounded-xl bg-white/8 hover:bg-white/15 text-[#E5EFF4] hover:text-white border border-[#E8C986]/28 flex items-center justify-center transition-colors cursor-pointer shrink-0 active:scale-95"
          >
            <X className="w-4.5 h-4.5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/close:rotate-90" />
          </button>
          <AtelierTapeRulerTrim className="absolute bottom-0 inset-x-0 opacity-28" />
        </div>

        {/* Luxury Action Zone (Primary CTA + Compact 3-Tool Strip) */}
        {!isSuspended && (onOpenNewOrder || quickTools.length > 0) && (
          <div className="shrink-0 px-4 pt-3.5 pb-2.5 space-y-2.5 border-b border-[#E3D9C6] dark:border-[#22373D] bg-[#FFFFFF]/80 dark:bg-[#122024]/85">
            {onOpenNewOrder && (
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
                  <Atelier3DShears variant="steel" className="w-5 h-5 shrink-0 transition-transform duration-150 group-hover/btn:scale-110 group-hover/btn:-rotate-6" />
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
                      onClick={() => {
                        playAtelierSound(tool.accent === 'gold' ? 'threadSnap' : 'softTap');
                        tool.onClick();
                      }}
                      className={`group/btn atelier-btn-parchment relative overflow-hidden min-h-[42px] px-2 py-1.5 rounded-xl flex items-center justify-center gap-1.5 text-[11px] font-extrabold transition-all duration-150 cursor-pointer active:scale-[0.97] ${
                        tool.accent === 'gold'
                          ? 'bg-gradient-to-b from-[#FFFDF7] to-[#F7EEDB] hover:from-[#FFFFFF] hover:to-[#F2E5C9] text-[#7A5114] border border-[#DEC087] dark:from-[#213339] dark:to-[#18282D] dark:hover:from-[#273D44] dark:hover:to-[#1E3137] dark:text-[#F3D79B] dark:border-[#E8C986]/42'
                          : 'bg-gradient-to-b from-[#FFFFFF] to-[#F6F1E7] hover:from-[#FFFFFF] hover:to-[#EFE8DA] text-[#121817] border border-[#E3D9C6] dark:from-[#17282D] dark:to-[#122024] dark:hover:from-[#1E3339] dark:hover:to-[#17292E] dark:text-[#DCE8EC] dark:border-[#2B434A]'
                      }`}
                    >
                      <ToolIcon className="w-3.5 h-3.5 shrink-0 text-[#123E35] dark:text-[#E8C986]" />
                      <span className="truncate">{tool.label}</span>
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
            <div className="p-4 rounded-2xl bg-[#D83E53]/10 dark:bg-[#D83E53]/18 border border-[#D83E53]/35 space-y-2 text-right">
              <div className="flex items-center gap-2 text-[#BD2B3F] dark:text-[#EE687B] font-black text-xs">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>حساب المشغل متوقف</span>
              </div>
              <p className="text-[11px] text-[#BD2B3F]/90 dark:text-[#F594A1] leading-relaxed">
                الوصول إلى أقسام المشغل مقيد مؤقتاً. يمكنك مراجعة بيانات الحساب أدناه أو التواصل مع الإدارة.
              </p>
            </div>
          ) : (
            <>
              {/* 1. Core Primary Routes (Always Visible, Crisp 1-Line Luxury Rows) */}
              <div className="space-y-1">
                <div className="px-2 pb-1 text-[11px] font-black text-[#7C5A2B] dark:text-[#ECC882]/90 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rotate-45 bg-[#B8863B] dark:bg-[#ECC882] shrink-0" aria-hidden="true" />
                  <span>التنقل الأساسي</span>
                </div>
                <div className="space-y-1">
                  {coreItems.map((item, idx) => renderNavRow(item, false, idx))}
                </div>
              </div>

              <AtelierOrnamentalDivider className="opacity-70" />

              {/* 2. Collapsible Secondary Groups */}
              <div className="space-y-2">
                {/* Group A: Tailoring & Operations */}
                <div className="atelier-luxe-frame rounded-2xl border border-[#E3D9C6] dark:border-[#24393F] bg-[#FFFFFF] dark:bg-[#132226] overflow-hidden">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedGroup((prev) => (prev === 'tailoring' ? null : 'tailoring'))
                    }
                    aria-expanded={expandedGroup === 'tailoring'}
                    className="w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-2 text-right cursor-pointer hover:bg-[#FAF7F1] dark:hover:bg-[#192C31] transition-colors"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Atelier3DShears className="w-5 h-5 shrink-0" />
                      <span className="text-xs font-black text-[#121817] dark:text-white truncate">
                        التفصيل والتشغيل
                      </span>
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      {tailoringAlertTotal > 0 && expandedGroup !== 'tailoring' && (
                        <GhurzahAlertBadge count={tailoringAlertTotal} tone="amber" />
                      )}
                  <ChevronDown
                        className={`w-4 h-4 text-[#7C6B50] dark:text-[#9CB2B9] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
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
                      <div className="px-2 pb-2 pt-1 space-y-0.5 border-t border-[#EFE8DA] dark:border-[#22373D]">
                        {tailoringItems.map((item) => renderNavRow(item, true))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Group B: Reports, Alerts & Settings */}
                <div className="atelier-luxe-frame rounded-2xl border border-[#E3D9C6] dark:border-[#24393F] bg-[#FFFFFF] dark:bg-[#132226] overflow-hidden">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedGroup((prev) => (prev === 'management' ? null : 'management'))
                    }
                    aria-expanded={expandedGroup === 'management'}
                    className="w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-2 text-right cursor-pointer hover:bg-[#FAF7F1] dark:hover:bg-[#192C31] transition-colors"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Settings className="w-4 h-4 text-[#123E35] dark:text-[#E8C986] shrink-0" />
                      <span className="text-xs font-black text-[#121817] dark:text-white truncate">
                        التقارير والإدارة
                      </span>
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      {managementAlertTotal > 0 && expandedGroup !== 'management' && (
                        <GhurzahAlertBadge count={managementAlertTotal} tone="rose" />
                      )}
                      <ChevronDown
                        className={`w-4 h-4 text-[#7C6B50] dark:text-[#9CB2B9] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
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
                      <div className="px-2 pb-2 pt-1 space-y-1 border-t border-[#EFE8DA] dark:border-[#22373D]">
                        {managementItems.map((item) => renderNavRow(item, true))}

                        <div className="pt-1.5 mt-1 border-t border-[#EFE8DA] dark:border-[#22373D] space-y-1.5">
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
                            className="w-full min-h-[40px] flex items-center gap-2.5 px-3 py-1.5 text-xs text-[#177247] dark:text-[#5BE0A1] bg-[#1F8F5A]/10 dark:bg-[#4CD493]/12 hover:bg-[#1F8F5A]/18 dark:hover:bg-[#4CD493]/20 border border-[#1F8F5A]/30 dark:border-[#4CD493]/35 rounded-xl text-right font-bold transition-colors cursor-pointer"
                          >
                            <RotateCw className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">تحديث النظام لآخر إصدار</span>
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
        <div className="shrink-0 px-4 py-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] bg-[#FFFFFF] dark:bg-[#122024] border-t border-[#E3D9C6] dark:border-[#273E44] shadow-[0_-4px_14px_-6px_rgba(12,42,36,0.06)] space-y-2.5">
          <div className="flex items-center justify-between gap-2.5 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="atelier-medallion w-10 h-10 rounded-xl bg-gradient-to-b from-[#1A584B] to-[#0E362E] text-[#F3D79B] border border-[#E8C986]/50 flex items-center justify-center shrink-0">
                <UserIcon className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0 flex-1 text-right">
                <div className="text-xs font-black text-[#121817] dark:text-white truncate">
                  {currentUser ? currentUser.name : 'زائر النظام'}
                </div>
                <div className="text-[11px] text-[#5A564D] dark:text-[#C8D8DE] truncate mt-0.5">
                  <span>{shopDisplayName}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="text-[#946620] dark:text-[#F3D79B] font-bold">{roleLabel}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              title={isDarkMode ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
              aria-label={isDarkMode ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
              className="group/theme atelier-btn-parchment min-w-[42px] min-h-[42px] rounded-xl bg-gradient-to-b from-[#FAF7F1] to-[#EFE8DA] dark:from-[#1B2F35] dark:to-[#132327] border border-[#DDD1BC] dark:border-[#2B434A] flex items-center justify-center text-[#123E35] dark:text-[#E8C986] transition-colors cursor-pointer shrink-0 active:scale-95"
            >
              {isDarkMode ? (
                <Sun className="w-4.5 h-4.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/theme:rotate-45" />
              ) : (
                <Moon className="w-4.5 h-4.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/theme:-rotate-12" />
              )}
            </button>
          </div>

          {currentUser ? (
            <button
              type="button"
              id="sidebar-btn-logout"
              onClick={() => triggerAction(onLogout)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold text-[#BD2B3F] dark:text-[#F2798A] bg-[#D83E53]/10 dark:bg-[#D83E53]/16 hover:bg-[#D83E53]/18 border border-[#D83E53]/35 flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.985]"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>تسجيل الخروج</span>
            </button>
          ) : (
            <button
              type="button"
              id="sidebar-btn-login"
              onClick={() => triggerAction(onOpenLogin)}
              className="group/btn relative overflow-hidden w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-black text-white bg-gradient-to-b from-[#175146] to-[#0E362E] hover:from-[#1D6053] hover:to-[#124238] border border-[#E8C986]/55 atelier-btn-highlight flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.985]"
            >
              <AtelierButtonOrnaments variant="primary" size="sm" />
              <LogIn className="relative z-[1] w-4 h-4 text-[#F3D79B] shrink-0" />
              <span className="relative z-[1]">تسجيل الدخول لحساب المشغل</span>
            </button>
          )}
        </div>
      </aside>
    </div>,
    document.body
  );
};
