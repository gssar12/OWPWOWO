import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Building2,
  LogOut,
  ChevronDown,
  User as UserIcon,
  Bell,
  Sparkles,
  Settings,
  Moon,
  Sun,
  MessageCircle,
  Search,
  Menu,
  Volume2,
  VolumeX,
  Plus,
  KeyRound,
  ShieldCheck,
} from 'lucide-react';
import { getWorkshopPreferences, saveWorkshopPreferences } from '../utils/themeStorage';
import {
  isAudioFeedbackEnabled,
  setAudioFeedbackEnabled,
  subscribeAudioFeedback,
  playAtelierSound,
} from '../utils/atelierAudio';
import { User, TailorShop, AppTab, WorkshopType } from '../types';
import { GhorzahEmblem, GhorzahAiMark } from './AppLogo';
import { getTabDisplayLabel } from '../utils/workshopRouting';
import { PendingWhatsAppModal } from './PendingWhatsAppModal';
import { getPendingWhatsAppMessages } from '../utils/whatsAppStorage';
import { isShopFeatureEnabled } from '../utils/featureFlags';
import { SidebarDrawer } from './SidebarDrawer';
import { dispatchAtelierBurst, dispatchThemeEclipseEvent } from '../utils/transitionLogic';
import { preloadModal, preloadTabChunk } from '../utils/modalPreloader';
import { GhurzahAlertBadge } from './ui/DesignSystem';
import {
  canUserAccessTab,
  getRoleShortArabicLabel,
  hasStaffPermission,
} from '../utils/staffPermissions';

interface NavbarProps {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  urgentOrdersCount: number;
  lowStockCount?: number;
  criticalDeliveriesCount?: number;
  onRefreshData: () => void;
  currentUser: User | null;
  shop: TailorShop;
  workshopType?: WorkshopType;
  isSuspended?: boolean;
  onOpenLogin: () => void;
  onOpenShopProfile: () => void;
  onLogout: () => void;
  onOpenDeliveryAlerts?: () => void;
  onOpenQuickPos?: () => void;
  onOpenWelcome?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenSmartAssistant?: () => void;
  onOpenNewOrder?: () => void;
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

const NavbarComponent: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  urgentOrdersCount,
  lowStockCount = 0,
  criticalDeliveriesCount = 0,
  currentUser,
  shop,
  workshopType = 'thobe',
  isSuspended = false,
  onOpenLogin,
  onOpenShopProfile,
  onLogout,
  onOpenDeliveryAlerts,
  onOpenQuickPos,
  onOpenWelcome,
  onOpenCommandPalette,
  onOpenSmartAssistant,
  onOpenNewOrder,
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
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('dark') || getWorkshopPreferences().theme === 'dark';
  });
  const [soundEnabled, setSoundEnabled] = useState(() => isAudioFeedbackEnabled());
  const [showPendingWhatsApp, setShowPendingWhatsApp] = useState(false);
  const [pendingWhatsAppCount, setPendingWhatsAppCount] = useState(() => getPendingWhatsAppMessages(shop?.id).length);

  useEffect(() => {
    return subscribeAudioFeedback(setSoundEnabled);
  }, []);

  useEffect(() => {
    const syncPending = () => {
      setPendingWhatsAppCount(getPendingWhatsAppMessages(shop?.id).length);
    };
    window.addEventListener('pendingWhatsAppChange', syncPending);
    return () => window.removeEventListener('pendingWhatsAppChange', syncPending);
  }, [shop?.id]);

  useEffect(() => {
    const syncThemeState = () => {
      if (typeof document !== 'undefined') {
        setIsDarkMode(document.documentElement.classList.contains('dark'));
      }
    };
    window.addEventListener('workshopPrefsChange', syncThemeState);
    return () => window.removeEventListener('workshopPrefsChange', syncThemeState);
  }, []);

  useEffect(() => {
    const handleOpenSidebarEvent = () => {
      setShowUserMenu(false);
      setIsSidebarOpen(true);
    };
    window.addEventListener('ghorzah:openSidebar', handleOpenSidebarEvent);
    return () => window.removeEventListener('ghorzah:openSidebar', handleOpenSidebarEvent);
  }, []);

  const handleCloseSidebar = useCallback(() => {
    setIsSidebarOpen(false);
  }, []);

  const handleOpenPendingWhatsApp = useCallback(() => {
    setShowPendingWhatsApp(true);
  }, []);

  const handleToggleTheme = useCallback((evt?: React.MouseEvent<HTMLButtonElement>) => {
    playAtelierSound('modeSwitch');
    const nextTheme = isDarkMode ? 'light' : 'dark';
    const rect = evt?.currentTarget?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : (typeof window !== 'undefined' ? window.innerWidth / 2 : 720);
    const y = rect ? rect.top + rect.height / 2 : 32;
    dispatchThemeEclipseEvent({ x, y, toDark: nextTheme === 'dark' });
    setIsDarkMode(nextTheme === 'dark');
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => {
        window.setTimeout(() => {
          saveWorkshopPreferences({ theme: nextTheme });
        }, 36);
      });
    } else {
      saveWorkshopPreferences({ theme: nextTheme });
    }
  }, [isDarkMode]);

  const handleToggleSound = (evt?: React.MouseEvent<HTMLButtonElement>) => {
    const next = !soundEnabled;
    setAudioFeedbackEnabled(next);
    setSoundEnabled(next);
    if (next) {
      playAtelierSound('atelierReveal');
      const rect = evt?.currentTarget?.getBoundingClientRect();
      const x = rect ? rect.left + rect.width / 2 : (typeof window !== 'undefined' ? window.innerWidth / 2 : 720);
      const y = rect ? rect.top + rect.height / 2 : 64;
      dispatchAtelierBurst({ x, y, tone: 'emerald', intensity: 'vivid' });
    }
  };

  useEffect(() => {
    if (!showUserMenu) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setShowUserMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showUserMenu]);

  const whatsappEnabled = isShopFeatureEnabled(shop, 'whatsappAlerts');
  const shopDisplayName = shop?.name?.trim() || 'مشغل الخياطة الراقية';
  const currentTabLabel = getTabDisplayLabel(activeTab, workshopType);
  const deliveryAlertCount = criticalDeliveriesCount > 0 ? criticalDeliveriesCount : urgentOrdersCount;
  const userFirstName = currentUser?.name?.trim().split(/\s+/)[0] || '';

  return (
    <header className="sticky top-0 z-30 w-full max-w-full bg-gradient-to-b from-[#FFFEFB]/98 to-[#FAF2E2]/96 dark:from-[#1B2C34]/98 dark:to-[#16242B]/96 md:backdrop-blur-md border-b border-[#DECDA6] dark:border-[#345E67] shadow-[inset_0_-1px_0_rgba(255,255,255,0.86),0_2px_6px_rgba(20,30,38,0.045),0_12px_28px_-12px_rgba(20,30,38,0.14)] dark:shadow-[inset_0_-1px_0_rgba(244,188,120,0.14),0_12px_32px_-10px_rgba(0,0,0,0.72)] transition-[background-color,border-color,box-shadow] [contain:layout_style]">
      <div
        aria-hidden="true"
        className="atelier-top-ribbon h-[2.5px] w-full bg-gradient-to-l from-[#141E26] via-[#F4BC78] to-[#141E26]"
      />
      <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8">
        <div className="ghorzah-mobile-navbar-row flex items-center justify-between h-14 sm:h-16 gap-1.5 sm:gap-4 min-w-0">
          {/* 1. اليمين (RTL Start): زر القائمة الجانبية + هوية المشغل */}
          <div className="flex items-center gap-1.5 sm:gap-3 flex-1 min-w-0 overflow-hidden">
            <button
              type="button"
              id="btn-sidebar-menu-trigger"
              onClick={() => {
                setShowUserMenu(false);
                setIsSidebarOpen(true);
              }}
              aria-expanded={isSidebarOpen}
              aria-controls="ghorzah-sidebar-drawer"
              aria-label="فتح القائمة الجانبية"
              title="فتح القائمة الجانبية"
              className="group/menu atelier-btn-parchment min-w-[44px] min-h-[44px] sm:w-auto sm:px-3.5 rounded-xl border border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C]/80 dark:hover:border-[#F0A85E]/65 bg-gradient-to-b from-[#FFFCF5] to-[#F0E2C6] hover:from-[#FFFFFF] hover:to-[#F5E9D0] dark:from-[#264B53] dark:to-[#244951] dark:hover:from-[#264B53] dark:hover:to-[#264B53] flex items-center justify-center gap-2 text-[#1E2B33] dark:text-[#F2F4F5] transition-[background-color,border-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer shrink-0 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C]"
            >
              <Menu className="w-[18px] h-[18px] stroke-[2] text-[#1E2B33] dark:text-[#F0A85E] shrink-0 transition-transform duration-200 group-hover/menu:scale-105" />
              <span className="hidden sm:inline text-xs font-bold whitespace-nowrap">القائمة</span>
              {!isSuspended && (
                <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-[#6F6046] dark:text-[#A9B7C0] border-r border-[#D1BC8E] dark:border-[#345E67] pr-2 whitespace-nowrap transition-colors duration-200 ease-out motion-reduce:transition-none">
                  {currentTabLabel}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenShopProfile}
              title={`إدارة بيانات المشغل: ${shopDisplayName}`}
              className="flex items-center gap-2 sm:gap-2.5 min-h-[44px] py-1 px-0.5 sm:px-1.5 rounded-xl hover:bg-[#F0E2C6]/65 dark:hover:bg-[#264B53] transition-colors motion-reduce:transition-none text-right group cursor-pointer select-none min-w-0 max-w-full overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C]"
            >
              <GhorzahEmblem
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl shrink-0 group-hover:scale-[1.03] group-hover:ring-2 group-hover:ring-[#E08A3C]/45 transition-[transform,box-shadow] duration-150"
                isDark={isDarkMode}
              />
              <div className="flex flex-col sm:flex-row sm:items-center sm:gap-2 min-w-0">
                <span
                  id="brand-ghorzah-title"
                  className="text-[15px] sm:text-lg font-black text-[#1E2B33] dark:text-[#F2F4F5] tracking-tight leading-none whitespace-nowrap shrink-0"
                >
                  غُـرزة
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 shrink-0" aria-hidden="true">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E08A3C] dark:bg-[#F0A85E]" />
                </span>
                <span className="hidden sm:inline text-xs font-semibold text-[#6F6046] dark:text-[#A9B7C0] leading-tight truncate max-w-[140px] md:max-w-[180px] lg:max-w-[240px]">
                  {shopDisplayName}
                </span>
                <span className="sm:hidden text-xs font-semibold text-[#6F6046] dark:text-[#A9B7C0] leading-tight mt-0.5 truncate max-w-[130px] transition-colors duration-200 ease-out motion-reduce:transition-none">
                  {isSuspended ? shopDisplayName : currentTabLabel}
                </span>
              </div>
            </button>
          </div>

          {/* 2. اليسار (RTL End): البحث + طلب جديد + المساعد الذكي + الأدوات + الحساب */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {onOpenCommandPalette && !isSuspended && (
              <button
                type="button"
                id="btn-quick-search-trigger"
                onClick={onOpenCommandPalette}
                className="group/search hidden md:flex atelier-btn-parchment min-h-[44px] px-3 rounded-xl bg-gradient-to-b from-[#FFFCF5] to-[#F0E2C6] hover:from-[#FFFFFF] hover:to-[#F5E9D0] dark:from-[#264B53] dark:to-[#244951] dark:hover:from-[#264B53] dark:hover:to-[#264B53] items-center gap-2 text-[#1E2B33] dark:text-[#F2F4F5] border border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C]/80 dark:hover:border-[#F0A85E]/65 transition-[background-color,border-color,box-shadow] duration-200 cursor-pointer whitespace-nowrap shrink-0"
                title="البحث السريع والأوامر في النظام (⌘K أو /)"
                aria-label="البحث السريع"
              >
                <Search className="w-4 h-4 stroke-[1.9] text-[#1E2B33] dark:text-[#F0A85E] shrink-0 transition-transform duration-200 group-hover/search:scale-105" />
                <span className="hidden lg:inline text-xs font-bold">بحث سريع</span>
                <kbd dir="ltr" className="hidden xl:inline-flex items-center px-1.5 py-0.5 rounded bg-[#FFFCF5] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs font-mono font-bold text-[#6F6046] dark:text-[#A9B7C0]">
                  ⌘K
                </kbd>
              </button>
            )}

            {onOpenNewOrder && !isSuspended && hasStaffPermission(currentUser, 'orders.create') && (
              <button
                type="button"
                id="btn-navbar-quick-new-order"
                onMouseEnter={() => {
                  preloadModal('thobe');
                  preloadModal('orderDetail');
                }}
                onPointerDown={() => {
                  preloadModal('thobe');
                  preloadModal('orderDetail');
                }}
                onFocus={() => preloadModal('thobe')}
                onClick={() => {
                  playAtelierSound('snip');
                  onOpenNewOrder();
                }}
                className="group/btn relative overflow-hidden hidden lg:flex min-h-[44px] px-3.5 btn-new-order items-center gap-1.5 text-xs cursor-pointer whitespace-nowrap shrink-0"
                title="تسجيل طلب تفصيل جديد بسرعة"
              >
                <Plus className="relative z-[2] w-4 h-4 stroke-[2] text-[#FFFFFF] shrink-0" />
                <span className="relative z-[2]">طلب جديد</span>
              </button>
            )}

            {onOpenSmartAssistant && !isSuspended && (
              <button
                type="button"
                id="btn-smart-assistant"
                onMouseEnter={() => preloadModal('smartAssistant')}
                onPointerDown={() => preloadModal('smartAssistant')}
                onFocus={() => preloadModal('smartAssistant')}
                onClick={() => onOpenSmartAssistant()}
                className="group sm:ghorzah-ai-nav-btn relative flex min-w-[44px] min-h-[44px] sm:w-auto sm:pr-2 sm:pl-3.5 rounded-xl bg-gradient-to-b from-[#FFFCF5] to-[#F0E2C6] dark:from-[#264B53] dark:to-[#244951] border border-[#DECDA6] dark:border-[#345E67] text-[#1E2B33] dark:text-[#F0A85E] sm:border-transparent sm:text-[#FFFBF4] items-center justify-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap shrink-0 overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C]"
                title="مساعد غُرزة الذكي"
                aria-label="مساعد غُرزة الذكي"
              >
                <span
                  aria-hidden="true"
                  className="sm:ghorzah-ai-nav-emblem relative z-10 w-6 h-6 rounded-[8px] flex items-center justify-center shrink-0"
                >
                  <GhorzahAiMark className="ghorzah-ai-nav-star w-[15px] h-[15px] text-[#1E2B33] dark:text-[#F0A85E] sm:text-[#F0A85E] shrink-0" />
                </span>
                <span className="relative z-10 hidden sm:inline text-xs font-bold tracking-normal text-[#FFFBF4] group-hover:text-[#F0A85E] transition-colors">
                  المساعد
                </span>
              </button>
            )}

            <div className="flex items-center gap-1 sm:gap-2">
              {!isSuspended && whatsappEnabled && (
                <button
                  type="button"
                  id="btn-whatsapp-outbox"
                  onClick={() => setShowPendingWhatsApp(true)}
                  className="group/wa atelier-btn-parchment hidden sm:flex min-w-[44px] min-h-[44px] rounded-xl border border-[#DECDA6] dark:border-[#345E67] bg-gradient-to-b from-[#FFFCF5] to-[#F0E2C6] hover:from-[#FFFFFF] hover:to-[#F5E9D0] dark:from-[#264B53] dark:to-[#244951] dark:hover:from-[#264B53] dark:hover:to-[#264B53] hover:border-[#264B53]/65 dark:hover:border-[#A9B7C0]/55 items-center justify-center text-[#1E2B33] dark:text-[#F2F4F5] hover:text-[#1E2B33] dark:hover:text-[#A9B7C0] transition-[background-color,border-color,color,transform,box-shadow] duration-200 relative active:scale-95 cursor-pointer"
                  title={
                    pendingWhatsAppCount > 0
                      ? `خيارات الواتس: ${pendingWhatsAppCount} رسائل معلقة للإرسال`
                      : 'خيارات الواتس وقوالب المراسلة'
                  }
                  aria-label="خيارات الواتس"
                >
                  <MessageCircle className="w-[18px] h-[18px] stroke-[1.9] transition-transform duration-200 group-hover/wa:scale-105" />
                  {pendingWhatsAppCount > 0 && (
                    <GhurzahAlertBadge
                      count={pendingWhatsAppCount}
                      tone="emerald"
                      size="sm"
                      borderClassName="border-2 border-[#FFFCF5] dark:border-[#1E2B33]"
                      className="absolute -top-0.5 -right-0.5"
                    />
                  )}
                </button>
              )}

              {onOpenDeliveryAlerts && !isSuspended && (
                <button
                  type="button"
                  id="btn-delivery-alerts"
                  onClick={onOpenDeliveryAlerts}
                  className={`group/bell atelier-btn-parchment min-w-[44px] min-h-[44px] rounded-xl border border-[#DECDA6] dark:border-[#345E67] bg-gradient-to-b from-[#FFFCF5] to-[#F0E2C6] hover:from-[#FFFFFF] hover:to-[#F5E9D0] dark:from-[#264B53] dark:to-[#244951] dark:hover:from-[#264B53] dark:hover:to-[#264B53] hover:border-[#E08A3C]/75 dark:hover:border-[#F0A85E]/55 flex items-center justify-center transition-[background-color,border-color,color,transform,box-shadow] duration-200 motion-reduce:transition-none relative active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C] ${
                    deliveryAlertCount > 0
                      ? 'text-[#1E2B33] dark:text-[#F0A85E] sm:text-[#8E4F37] sm:dark:text-[#E09F84]'
                      : 'text-[#1E2B33] dark:text-[#F2F4F5]'
                  }`}
                  title={
                    deliveryAlertCount > 0
                      ? `تنبيهات التسليم والبروفات (${deliveryAlertCount})`
                      : 'تنبيهات مواعيد التسليم والبروفات'
                  }
                  aria-label="تنبيهات التسليم"
                >
                  <Bell className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px] stroke-[1.9] transition-transform duration-200 group-hover/bell:rotate-[-10deg] group-hover/bell:scale-105" />
                  {deliveryAlertCount > 0 && (
                    <GhurzahAlertBadge
                      count={deliveryAlertCount}
                      tone="rose"
                      size="sm"
                      borderClassName="border-2 border-[#FFFCF5] dark:border-[#1E2B33]"
                      className="absolute -top-0.5 -right-0.5"
                    />
                  )}
                </button>
              )}

              <button
                type="button"
                id="btn-theme-toggle"
                onClick={(e) => handleToggleTheme(e)}
                className="group/theme atelier-btn-parchment hidden sm:flex min-w-[44px] min-h-[44px] rounded-xl border border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C]/80 dark:hover:border-[#F0A85E]/60 bg-gradient-to-b from-[#FFFCF5] to-[#F0E2C6] hover:from-[#FFFFFF] hover:to-[#F5E9D0] dark:from-[#264B53] dark:to-[#244951] dark:hover:from-[#264B53] dark:hover:to-[#264B53] items-center justify-center text-[#1E2B33] dark:text-[#F0A85E] transition-[background-color,border-color,color,transform,box-shadow] duration-200 active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C]"
                title={isDarkMode ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
                aria-label={isDarkMode ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
              >
                {isDarkMode ? (
                  <Sun className="w-[18px] h-[18px] text-[#F0A85E] stroke-[1.9] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/theme:rotate-45" />
                ) : (
                  <Moon className="w-[18px] h-[18px] text-[#1E2B33] stroke-[1.9] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/theme:-rotate-12" />
                )}
              </button>
            </div>

            {/* زر الحساب والمستخدم */}
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                id="btn-user-menu"
                onClick={() => {
                  if (currentUser) {
                    setShowUserMenu((prev) => !prev);
                  } else {
                    onOpenLogin();
                  }
                }}
                className="atelier-btn-parchment min-h-[44px] min-w-[44px] px-2 sm:px-2.5 rounded-xl border border-[#DECDA6] dark:border-[#345E67] bg-gradient-to-b from-[#FFFCF5] to-[#F0E2C6] hover:from-[#FFFFFF] hover:to-[#F5E9D0] dark:from-[#264B53] dark:to-[#244951] dark:hover:from-[#264B53] dark:hover:to-[#264B53] flex items-center justify-center gap-1.5 transition-colors motion-reduce:transition-none active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C]"
                title={currentUser ? `الحساب: ${currentUser.name}` : 'تسجيل الدخول'}
                aria-expanded={showUserMenu}
              >
                <span className="w-6 h-6 rounded-lg bg-gradient-to-b from-[#264B53] to-[#1E2B33] text-[#FFFCF5] dark:text-[#F0A85E] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] flex items-center justify-center shrink-0">
                  <UserIcon className="w-3.5 h-3.5 stroke-[1.9]" />
                </span>
                {userFirstName && (
                  <span className="hidden lg:inline text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5] max-w-[96px] truncate">
                    {userFirstName}
                  </span>
                )}
                <ChevronDown
                  className={`w-3.5 h-3.5 stroke-[1.9] text-[#6F6046] dark:text-[#A9B7C0] hidden sm:block transition-transform duration-150 ${
                    showUserMenu ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showUserMenu && currentUser && (
                <div className="absolute left-0 top-full mt-2 w-64 max-w-[calc(100vw-1.5rem)] max-h-[min(80dvh,calc(100dvh-5rem))] overflow-y-auto overflow-x-hidden bg-[#FFFCF5]/[0.99] dark:bg-[#244951]/[0.99] md:bg-[#FFFCF5]/98 md:dark:bg-[#244951]/98 md:backdrop-blur-md rounded-2xl atelier-modal-elevation atelier-copper-edge-highlight border border-[#DECDA6] dark:border-[#345E67] p-2.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150 space-y-2 overscroll-contain">
                  <div className="p-2.5 bg-[#FBF3E2] dark:bg-[#141E26] rounded-xl border border-[#DECDA6] dark:border-[#345E67] flex items-center gap-2.5">
                    <div className="atelier-medallion w-9 h-9 rounded-xl bg-gradient-to-b from-[#264B53] to-[#1E2B33] text-[#F0A85E] flex items-center justify-center font-bold text-sm shrink-0 border border-[#E08A3C]/45">
                      <UserIcon className="w-4 h-4 text-[#F0A85E]" />
                    </div>
                    <div className="overflow-hidden min-w-0 flex-1">
                      <div className="text-xs font-black text-[#1E2B33] dark:text-[#F2F4F5] leading-snug line-clamp-2 break-words">
                        {currentUser.name}
                      </div>
                      <div
                        className="text-xs text-[#A65C1B] dark:text-[#F0A85E] font-bold leading-snug truncate"
                        title={`${currentUser.jobTitle || getRoleShortArabicLabel(currentUser.role)} · ${shopDisplayName}`}
                      >
                        {currentUser.jobTitle || getRoleShortArabicLabel(currentUser.role)} · {shopDisplayName}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    {onOpenStaffSwitch && !isSuspended && (
                      <button
                        type="button"
                        id="btn-navbar-switch-staff"
                        onMouseEnter={() => preloadModal('staffPinSwitch')}
                        onPointerDown={() => preloadModal('staffPinSwitch')}
                        onFocus={() => preloadModal('staffPinSwitch')}
                        onClick={() => {
                          setShowUserMenu(false);
                          onOpenStaffSwitch();
                        }}
                        className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 text-xs text-[#FFFCF5] bg-gradient-to-l from-[#264B53] to-[#1E2B33] hover:from-[#2C5861] hover:to-[#243740] border border-[#E08A3C]/45 rounded-xl text-right font-bold transition-colors cursor-pointer"
                      >
                        <KeyRound className="w-4 h-4 text-[#F0A85E] shrink-0" />
                        <span>تبديل الموظف (رمز PIN)</span>
                      </button>
                    )}

                    {currentUser.role === 'owner' && onOpenStaffManagement && !isSuspended && (
                      <button
                        type="button"
                        id="btn-navbar-staff-management"
                        onMouseEnter={() => preloadModal('staffManagement')}
                        onPointerDown={() => preloadModal('staffManagement')}
                        onFocus={() => preloadModal('staffManagement')}
                        onClick={() => {
                          setShowUserMenu(false);
                          onOpenStaffManagement();
                        }}
                        className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 text-xs text-[#1E2B33] dark:text-[#A9B7C0] hover:bg-[#F5E9D0] dark:hover:bg-[#264B53] hover:text-[#1E2B33] dark:hover:text-[#F2F4F5] rounded-xl text-right font-bold transition-colors cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4 text-[#264B53] dark:text-[#F0A85E] shrink-0" />
                        <span>الموظفون والصلاحيات</span>
                      </button>
                    )}

                    {hasStaffPermission(currentUser, 'settings.view') && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserMenu(false);
                          onOpenShopProfile();
                        }}
                        className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 text-xs text-[#1E2B33] dark:text-[#A9B7C0] hover:bg-[#F5E9D0] dark:hover:bg-[#264B53] hover:text-[#1E2B33] dark:hover:text-[#F2F4F5] rounded-xl text-right font-bold transition-colors cursor-pointer"
                      >
                        <Building2 className="w-4 h-4 text-[#A65C1B] dark:text-[#F0A85E]" />
                        <span>بيانات المشغل والشعار</span>
                      </button>
                    )}

                    {!isSuspended && canUserAccessTab(currentUser, 'settings') && (
                      <button
                        type="button"
                        onMouseEnter={() => preloadTabChunk('settings')}
                        onPointerDown={() => preloadTabChunk('settings')}
                        onFocus={() => preloadTabChunk('settings')}
                        onClick={() => {
                          setShowUserMenu(false);
                          setActiveTab('settings');
                        }}
                        className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 text-xs text-[#1E2B33] dark:text-[#A9B7C0] hover:bg-[#F5E9D0] dark:hover:bg-[#264B53] hover:text-[#1E2B33] dark:hover:text-[#F2F4F5] rounded-xl text-right font-bold transition-colors cursor-pointer"
                      >
                        <Settings className="w-4 h-4 text-[#1E2B33] dark:text-[#F0A85E]" />
                        <span>إعدادات النظام والمشغل</span>
                      </button>
                    )}

                    {onOpenWelcome && !isSuspended && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserMenu(false);
                          onOpenWelcome();
                        }}
                        className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 text-xs text-[#1E2B33] dark:text-[#A9B7C0] hover:bg-[#F5E9D0] dark:hover:bg-[#264B53] hover:text-[#1E2B33] dark:hover:text-[#F2F4F5] rounded-xl text-right font-bold transition-colors cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4 text-[#8E4F37] dark:text-[#F0A85E]" />
                        <span>دليل الاستخدام والترحيب</span>
                      </button>
                    )}

                    {onOpenCommandPalette && !isSuspended && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserMenu(false);
                          onOpenCommandPalette();
                        }}
                        className="sm:hidden w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2.5 text-xs text-[#1E2B33] dark:text-[#A9B7C0] hover:bg-[#F5E9D0] dark:hover:bg-[#264B53] rounded-xl text-right font-bold transition-colors cursor-pointer"
                      >
                        <Search className="w-4 h-4 text-[#A65C1B] dark:text-[#F0A85E]" />
                        <span>بحث سريع في النظام</span>
                      </button>
                    )}

                    {!isSuspended && whatsappEnabled && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserMenu(false);
                          setShowPendingWhatsApp(true);
                        }}
                        className="sm:hidden w-full min-h-[44px] flex items-center justify-between gap-2.5 px-3 py-2.5 text-xs text-[#1E2B33] dark:text-[#A9B7C0] hover:bg-[#F5E9D0] dark:hover:bg-[#264B53] rounded-xl text-right font-bold transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <MessageCircle className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0]" />
                          <span>خيارات الواتس والرسائل</span>
                        </span>
                        {pendingWhatsAppCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#264B53] text-white text-xs font-black tabular-nums">
                            {pendingWhatsAppCount}
                          </span>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={(e) => handleToggleTheme(e)}
                      className="sm:hidden w-full min-h-[44px] flex items-center justify-between gap-2.5 px-3 py-2.5 text-xs text-[#1E2B33] dark:text-[#A9B7C0] hover:bg-[#F5E9D0] dark:hover:bg-[#264B53] rounded-xl text-right font-bold transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        {isDarkMode ? (
                          <Sun className="w-4 h-4 text-[#F0A85E]" />
                        ) : (
                          <Moon className="w-4 h-4 text-[#1E2B33]" />
                        )}
                        <span>{isDarkMode ? 'الوضع النهاري' : 'الوضع الليلي'}</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => handleToggleSound(e)}
                      className="w-full min-h-[44px] flex items-center justify-between gap-2.5 px-3 py-2.5 sm:py-2 text-xs text-[#1E2B33] dark:text-[#A9B7C0] hover:bg-[#F5E9D0] dark:hover:bg-[#264B53] hover:text-[#1E2B33] dark:hover:text-[#F2F4F5] rounded-xl text-right font-bold transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        {soundEnabled ? (
                          <Volume2 className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0]" />
                        ) : (
                          <VolumeX className="w-4 h-4 text-[#6F6046] dark:text-[#A9B7C0]" />
                        )}
                        <span>المؤثرات الصوتية</span>
                      </span>
                      <span className="text-xs font-semibold text-[#6F6046] dark:text-[#A9B7C0]">
                        {soundEnabled ? 'مفعّلة' : 'صامت'}
                      </span>
                    </button>
                  </div>

                  <div className="pt-2 border-t border-[#DECDA6] dark:border-[#345E67]">
                    <button
                      type="button"
                      id="btn-logout"
                      onClick={() => {
                        setShowUserMenu(false);
                        onLogout();
                      }}
                      className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 text-xs text-[#B94A58] dark:text-[#E87E8B] bg-[#F7E7E1] dark:bg-[#B94A58]/18 hover:bg-[#F3D2CA] dark:hover:bg-[#B94A58]/28 border border-[#B94A58]/35 rounded-xl font-bold transition-colors cursor-pointer active:scale-[0.98]"
                    >
                      <LogOut className="w-4 h-4 text-[#B94A58] dark:text-[#E87E8B]" />
                      <span>تسجيل الخروج</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* تنبيه حالة التوقف عند تعليق الحساب */}
      {isSuspended && (
        <div className="w-full bg-[#F7E7E1] dark:bg-[#B94A58]/20 border-t border-[#B94A58]/35 px-4 py-1.5 flex items-center justify-center gap-2 text-[#B94A58] dark:text-[#E87E8B] text-xs font-bold">
          <span>حساب المشغل متوقف - الوصول مقيد لجميع أقسام النظام</span>
        </div>
      )}

      {/* القائمة الجانبية الموحدة للجوال والكمبيوتر */}
      <SidebarDrawer
        isOpen={isSidebarOpen}
        onClose={handleCloseSidebar}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        shop={shop}
        currentUser={currentUser}
        isSuspended={isSuspended}
        urgentOrdersCount={urgentOrdersCount}
        lowStockCount={lowStockCount}
        deliveryAlertCount={deliveryAlertCount}
        pendingWhatsAppCount={pendingWhatsAppCount}
        isDarkMode={isDarkMode}
        onToggleTheme={handleToggleTheme}
        onOpenShopProfile={onOpenShopProfile}
        onOpenNewOrder={onOpenNewOrder}
        onOpenQuickPos={onOpenQuickPos}
        onOpenCommandPalette={onOpenCommandPalette}
        onOpenDeliveryAlerts={onOpenDeliveryAlerts}
        onOpenPendingWhatsApp={handleOpenPendingWhatsApp}
        onOpenSmartAssistant={onOpenSmartAssistant}
        onOpenWelcome={onOpenWelcome}
        onOpenLogin={onOpenLogin}
        onLogout={onLogout}
        trashCount={trashCount}
        onOpenTrashBin={onOpenTrashBin}
        onOpenCustomerDisplay={onOpenCustomerDisplay}
        familyGroupsCount={familyGroupsCount}
        onOpenFamilyGroups={onOpenFamilyGroups}
        branchesCount={branchesCount}
        activeBranchName={activeBranchName}
        onOpenBranchManager={onOpenBranchManager}
        onOpenStaffSwitch={onOpenStaffSwitch}
        onOpenStaffManagement={onOpenStaffManagement}
      />

      {/* Pending WhatsApp Outbox Modal */}
      {whatsappEnabled && showPendingWhatsApp && (
        <PendingWhatsAppModal
          isOpen={showPendingWhatsApp}
          onClose={() => setShowPendingWhatsApp(false)}
          workshopId={shop?.id}
        />
      )}
    </header>
  );
};

export const Navbar = React.memo(NavbarComponent);
