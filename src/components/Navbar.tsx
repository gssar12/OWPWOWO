import React, { useState, useEffect, useRef } from 'react';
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
import { preloadModal } from '../utils/modalPreloader';
import { GhurzahAlertBadge } from './ui/DesignSystem';
import { AtelierButtonOrnaments } from './ui/AtelierCraftVectors';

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

  const handleToggleTheme = (evt?: React.MouseEvent<HTMLButtonElement>) => {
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
  };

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
    <header className="sticky top-0 z-30 w-full max-w-full bg-[#F3EBD9]/98 dark:bg-[#0C161D]/98 border-b border-[#C9B99B] dark:border-[#304750] shadow-[0_2px_14px_-4px_rgba(34,28,18,0.11)] dark:shadow-[0_4px_20px_-4px_rgba(4,10,14,0.55)] transition-[background-color,border-color,box-shadow]">
      <div
        aria-hidden="true"
        className="atelier-top-ribbon h-[2px] w-full bg-gradient-to-l from-[#154A52] via-[#E5944D] to-[#154A52]"
      />
      <div className="w-full max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8">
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
              className="group/menu atelier-luxe-frame w-10 h-10 sm:w-auto sm:h-10 sm:px-3.5 rounded-xl border border-[#C9B99B] dark:border-[#304750] hover:border-[#CC7233]/65 dark:hover:border-[#E5944D]/65 bg-[#F9F3E6] dark:bg-[#1B2B34] hover:bg-[#DDD0B8] dark:hover:bg-[#233742] flex items-center justify-center gap-2 text-[#171C20] dark:text-white transition-[background-color,border-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer shrink-0 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CC7233]"
            >
              <Menu className="w-5 h-5 text-[#154A52] dark:text-[#E5944D] shrink-0 transition-transform duration-200 group-hover/menu:scale-110" />
              <span className="hidden sm:inline text-xs font-black whitespace-nowrap">القائمة</span>
              {!isSuspended && (
                <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-bold text-[#4F565B] dark:text-[#D0DBE2] border-r border-[#C9B99B] dark:border-[#304750] pr-2 whitespace-nowrap transition-colors duration-200 ease-out motion-reduce:transition-none">
                  {currentTabLabel}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenShopProfile}
              title={`إدارة بيانات المشغل: ${shopDisplayName}`}
              className="flex items-center gap-2 sm:gap-2.5 py-1 px-1 sm:px-1.5 rounded-xl hover:bg-[#DDD0B8] dark:hover:bg-[#1B2B34] transition-colors motion-reduce:transition-none text-right group cursor-pointer select-none min-w-0 max-w-full overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CC7233]"
            >
              <GhorzahEmblem
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl shrink-0 group-hover:scale-[1.03] group-hover:ring-2 group-hover:ring-[#E5944D]/35 transition-all"
                isDark={isDarkMode}
              />
              <div className="flex flex-col sm:flex-row sm:items-center sm:gap-2 min-w-0">
                <span
                  id="brand-ghorzah-title"
                  className="text-sm sm:text-lg font-black text-[#171C20] dark:text-white tracking-tight leading-none whitespace-nowrap shrink-0"
                >
                  غُـرزة
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 shrink-0" aria-hidden="true">
                  <span className="w-1.5 h-1.5 rotate-45 bg-[#CC7233]/75 dark:bg-[#E5944D]/80" />
                </span>
                <span className="hidden sm:inline text-xs font-semibold text-[#4F565B] dark:text-[#D0DBE2] truncate sm:max-w-[220px] leading-tight">
                  {shopDisplayName}
                </span>
                <span className="sm:hidden text-[10.5px] font-bold text-[#4F565B] dark:text-[#D0DBE2] truncate max-w-[100px] leading-tight mt-0.5 transition-colors duration-200 ease-out motion-reduce:transition-none">
                  {isSuspended ? shopDisplayName : currentTabLabel}
                </span>
              </div>
            </button>
          </div>

          {/* 2. اليسار (RTL End): البحث + طلب جديد + المساعد الذكي + الأدوات + الحساب */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {onOpenCommandPalette && !isSuspended && (
              <button
                type="button"
                id="btn-quick-search-trigger"
                onClick={onOpenCommandPalette}
                className="group/search hidden md:flex atelier-luxe-frame h-9 px-2.5 lg:px-3 rounded-xl bg-[#F9F3E6] hover:bg-[#DDD0B8] dark:bg-[#1B2B34] dark:hover:bg-[#233742] items-center gap-2 text-[#4F565B] dark:text-[#D0DBE2] border border-[#C9B99B] dark:border-[#304750] hover:border-[#CC7233]/65 dark:hover:border-[#E5944D]/65 transition-[background-color,border-color,box-shadow] duration-200 cursor-pointer whitespace-nowrap shrink-0"
                title="البحث السريع والأوامر في النظام (⌘K أو /)"
                aria-label="البحث السريع"
              >
                <Search className="w-3.5 h-3.5 text-[#C86F32] dark:text-[#E5944D] shrink-0 transition-transform duration-200 group-hover/search:scale-110" />
                <span className="hidden lg:inline text-xs font-bold">بحث سريع</span>
                <kbd className="hidden xl:inline-flex items-center px-1.5 py-0.5 rounded bg-[#DDD0B8] dark:bg-[#0C161D] border border-[#C9B99B] dark:border-[#304750] text-[10px] font-mono font-bold text-[#666B6E] dark:text-[#A6B6C0]">
                  ⌘K
                </kbd>
              </button>
            )}

            {onOpenNewOrder && !isSuspended && (
              <button
                type="button"
                id="btn-navbar-quick-new-order"
                onMouseEnter={() => preloadModal('thobe')}
                onPointerDown={() => preloadModal('thobe')}
                onFocus={() => preloadModal('thobe')}
                onClick={() => {
                  playAtelierSound('snip');
                  onOpenNewOrder();
                }}
                className="group/btn relative overflow-hidden hidden lg:flex h-9 px-3.5 rounded-xl bg-gradient-to-b from-[#1D626C] to-[#144952] hover:from-[#23717C] hover:to-[#18555F] text-white border border-[#ECC882]/68 atelier-btn-highlight items-center gap-1.5 text-xs font-black transition-[background-color,box-shadow,transform] motion-reduce:transition-none active:scale-95 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ECC882]"
                title="تسجيل طلب تفصيل جديد بسرعة"
              >
                <AtelierButtonOrnaments variant="primary" size="sm" />
                <Plus className="relative z-[1] w-3.5 h-3.5 text-[#F6D692] shrink-0" />
                <span className="relative z-[1]">طلب جديد</span>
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
                className="group ghorzah-ai-nav-btn relative w-10 h-10 sm:w-auto sm:h-9 sm:pr-1.5 sm:pl-3.5 rounded-xl text-[#FFFBF4] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F0B173]"
                title="مساعد غُرزة الذكي"
                aria-label="مساعد غُرزة الذكي"
              >
                <span
                  aria-hidden="true"
                  className="ghorzah-ai-nav-emblem relative z-10 w-6 h-6 rounded-[8px] flex items-center justify-center shrink-0"
                >
                  <GhorzahAiMark className="ghorzah-ai-nav-star w-[15px] h-[15px] text-[#FCE0B6] shrink-0" />
                </span>
                <span className="relative z-10 hidden sm:inline text-xs font-black tracking-normal text-[#FFFBF4] group-hover:text-[#FFF2DD] transition-colors">
                  المساعد
                </span>
              </button>
            )}

            <div className="flex items-center gap-1">
              {!isSuspended && whatsappEnabled && (
                <button
                  type="button"
                  id="btn-whatsapp-outbox"
                  onClick={() => setShowPendingWhatsApp(true)}
                  className="group/wa hidden sm:flex atelier-medallion w-9 h-9 rounded-xl border border-[#C9B99B] dark:border-[#304750] bg-[#F9F3E6] dark:bg-[#1B2B34] hover:bg-[#DDD0B8] dark:hover:bg-[#233742] hover:border-[#1F8F5A]/55 dark:hover:border-[#4CD493]/55 items-center justify-center text-[#171C20] dark:text-[#D0DBE2] hover:text-[#177247] dark:hover:text-[#4CD493] transition-[background-color,border-color,color,transform] duration-200 relative active:scale-95 cursor-pointer"
                  title={
                    pendingWhatsAppCount > 0
                      ? `خيارات الواتس: ${pendingWhatsAppCount} رسائل معلقة للإرسال`
                      : 'خيارات الواتس وقوالب المراسلة'
                  }
                  aria-label="خيارات الواتس"
                >
                  <MessageCircle className="w-4.5 h-4.5 stroke-[1.9] transition-transform duration-200 group-hover/wa:scale-110" />
                  {pendingWhatsAppCount > 0 && (
                    <GhurzahAlertBadge
                      count={pendingWhatsAppCount}
                      tone="emerald"
                      className="absolute -top-1 -right-1"
                    />
                  )}
                </button>
              )}

              {onOpenDeliveryAlerts && !isSuspended && (
                <button
                  type="button"
                  id="btn-delivery-alerts"
                  onClick={onOpenDeliveryAlerts}
                  className={`group/bell atelier-medallion w-10 h-10 sm:w-9 sm:h-9 rounded-xl border flex items-center justify-center transition-[background-color,border-color,color,transform] duration-200 motion-reduce:transition-none relative active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CC7233] ${
                    deliveryAlertCount > 0
                      ? 'border-[#C42D42]/55 bg-[#C42D42]/12 dark:bg-[#D83E53]/22 text-[#B32337] dark:text-[#FF8596] hover:bg-[#C42D42]/20'
                      : 'border-[#C9B99B] dark:border-[#304750] bg-[#F9F3E6] dark:bg-[#1B2B34] hover:bg-[#DDD0B8] dark:hover:bg-[#233742] hover:border-[#CC7233]/55 dark:hover:border-[#E5944D]/55 text-[#4F565B] dark:text-[#D0DBE2]'
                  }`}
                  title={
                    deliveryAlertCount > 0
                      ? `تنبيهات التسليم والبروفات (${deliveryAlertCount})`
                      : 'تنبيهات مواعيد التسليم والبروفات'
                  }
                  aria-label="تنبيهات التسليم"
                >
                  <Bell className="w-4.5 h-4.5 stroke-[1.9] transition-transform duration-200 group-hover/bell:rotate-[-12deg] group-hover/bell:scale-105" />
                  {deliveryAlertCount > 0 && (
                    <GhurzahAlertBadge
                      count={deliveryAlertCount}
                      tone="rose"
                      className="absolute -top-1 -right-1"
                    />
                  )}
                </button>
              )}

              <button
                type="button"
                id="btn-theme-toggle"
                onClick={(e) => handleToggleTheme(e)}
                className="group/theme hidden sm:flex atelier-medallion w-9 h-9 rounded-xl border border-[#C9B99B] dark:border-[#304750] hover:border-[#CC7233]/60 dark:hover:border-[#F0B173]/60 bg-[#F9F3E6] dark:bg-[#1B2B34] hover:bg-[#DDD0B8] dark:hover:bg-[#233742] items-center justify-center text-[#171C20] dark:text-[#E5944D] transition-[background-color,border-color,color,transform] duration-200 active:scale-95 cursor-pointer"
                title={isDarkMode ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
                aria-label={isDarkMode ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
              >
                {isDarkMode ? (
                  <Sun className="w-4.5 h-4.5 text-[#E5944D] stroke-[1.9] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/theme:rotate-45 group-hover/theme:scale-110" />
                ) : (
                  <Moon className="w-4.5 h-4.5 text-[#154A52] stroke-[1.9] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/theme:-rotate-12 group-hover/theme:scale-110" />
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
                className="h-10 min-w-[40px] px-2 sm:h-9 sm:px-2 rounded-xl border border-[#C9B99B] dark:border-[#364F59] bg-[#DDD0B8] dark:bg-[#1B2B34] hover:bg-[#D5C6AA] dark:hover:bg-[#233742] flex items-center justify-center gap-1.5 transition-colors motion-reduce:transition-none active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CC7233]"
                title={currentUser ? `الحساب: ${currentUser.name}` : 'تسجيل الدخول'}
                aria-expanded={showUserMenu}
              >
                <span className="atelier-medallion w-6 h-6 rounded-lg bg-[#154A52] text-white dark:text-[#F0B173] flex items-center justify-center shrink-0">
                  <UserIcon className="w-3.5 h-3.5 stroke-[2.2]" />
                </span>
                {userFirstName && (
                  <span className="hidden lg:inline text-xs font-bold text-[#171C20] dark:text-white max-w-[96px] truncate">
                    {userFirstName}
                  </span>
                )}
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#4F565B] dark:text-[#D0DBE2] hidden sm:block transition-transform duration-150 ${
                    showUserMenu ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showUserMenu && currentUser && (
                <div className="absolute left-0 top-full mt-2 w-64 max-w-[calc(100vw-1.5rem)] max-h-[min(80dvh,calc(100dvh-5rem))] overflow-y-auto bg-[#F3EBD9]/[0.99] dark:bg-[#1B2B34]/[0.99] md:bg-[#F3EBD9]/97 md:dark:bg-[#1B2B34]/97 md:backdrop-blur-md rounded-2xl atelier-modal-elevation atelier-copper-edge-highlight border border-[#C9B99B] dark:border-[#364F59] p-2.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150 space-y-2 overscroll-contain">
                  <div className="p-2.5 bg-[#DDD0B8] dark:bg-[#0C161D] rounded-xl border border-[#C9B99B] dark:border-[#364F59] flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#154A52] text-[#F0B173] flex items-center justify-center font-bold text-sm shrink-0 border border-[#E5944D]/45">
                      <UserIcon className="w-4 h-4 text-[#F0B173]" />
                    </div>
                    <div className="overflow-hidden min-w-0">
                      <div className="text-xs font-black text-[#171C20] dark:text-white truncate">
                        {currentUser.name}
                      </div>
                      <div
                        className="text-[11px] text-[#9E4F1B] dark:text-[#F0B173] font-bold truncate"
                        title={shopDisplayName}
                      >
                        {shopDisplayName}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserMenu(false);
                        onOpenShopProfile();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#171C20] dark:text-[#D0DBE2] hover:bg-[#DDD0B8] dark:hover:bg-[#233742] hover:text-[#171C20] dark:hover:text-white rounded-xl text-right font-bold transition-colors cursor-pointer"
                    >
                      <Building2 className="w-4 h-4 text-[#C86F32] dark:text-[#E5944D]" />
                      <span>بيانات المشغل والشعار</span>
                    </button>

                    {!isSuspended && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserMenu(false);
                          setActiveTab('settings');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#171C20] dark:text-[#D0DBE2] hover:bg-[#DDD0B8] dark:hover:bg-[#233742] hover:text-[#171C20] dark:hover:text-white rounded-xl text-right font-bold transition-colors cursor-pointer"
                      >
                        <Settings className="w-4 h-4 text-[#154A52] dark:text-[#F0B173]" />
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
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#171C20] dark:text-[#D0DBE2] hover:bg-[#DDD0B8] dark:hover:bg-[#233742] hover:text-[#171C20] dark:hover:text-white rounded-xl text-right font-bold transition-colors cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4 text-[#C86F32] dark:text-[#E5944D]" />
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
                        className="sm:hidden w-full flex items-center gap-2.5 px-3 py-2.5 text-xs text-[#171C20] dark:text-[#D0DBE2] hover:bg-[#DDD0B8] dark:hover:bg-[#233742] rounded-xl text-right font-bold transition-colors cursor-pointer"
                      >
                        <Search className="w-4 h-4 text-[#C86F32] dark:text-[#E5944D]" />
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
                        className="sm:hidden w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-xs text-[#171C20] dark:text-[#D0DBE2] hover:bg-[#DDD0B8] dark:hover:bg-[#233742] rounded-xl text-right font-bold transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <MessageCircle className="w-4 h-4 text-[#1F8F5A] dark:text-[#4CD493]" />
                          <span>خيارات الواتس والرسائل</span>
                        </span>
                        {pendingWhatsAppCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#1F8F5A] text-white text-[10px] font-black tabular-nums">
                            {pendingWhatsAppCount}
                          </span>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={(e) => handleToggleTheme(e)}
                      className="sm:hidden w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-xs text-[#171C20] dark:text-[#D0DBE2] hover:bg-[#DDD0B8] dark:hover:bg-[#233742] rounded-xl text-right font-bold transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        {isDarkMode ? (
                          <Sun className="w-4 h-4 text-[#E5944D]" />
                        ) : (
                          <Moon className="w-4 h-4 text-[#154A52]" />
                        )}
                        <span>{isDarkMode ? 'الوضع النهاري' : 'الوضع الليلي'}</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => handleToggleSound(e)}
                      className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 sm:py-2 text-xs text-[#171C20] dark:text-[#D0DBE2] hover:bg-[#DDD0B8] dark:hover:bg-[#233742] hover:text-[#171C20] dark:hover:text-white rounded-xl text-right font-bold transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        {soundEnabled ? (
                          <Volume2 className="w-4 h-4 text-[#1F8F5A] dark:text-[#4CD493]" />
                        ) : (
                          <VolumeX className="w-4 h-4 text-[#8D9EA9]" />
                        )}
                        <span>المؤثرات الصوتية</span>
                      </span>
                      <span className="text-[11px] font-semibold text-[#666B6E] dark:text-[#A6B6C0]">
                        {soundEnabled ? 'مفعّلة' : 'صامت'}
                      </span>
                    </button>
                  </div>

                  <div className="pt-2 border-t border-[#C9B99B] dark:border-[#364F59]">
                    <button
                      type="button"
                      id="btn-logout"
                      onClick={() => {
                        setShowUserMenu(false);
                        onLogout();
                      }}
                      className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs text-[#BD2B3F] dark:text-[#EE687B] bg-[#D83E53]/10 dark:bg-[#D83E53]/18 hover:bg-[#D83E53]/18 border border-[#D83E53]/35 rounded-xl font-bold transition-colors cursor-pointer active:scale-[0.98]"
                    >
                      <LogOut className="w-4 h-4 text-[#D83E53] dark:text-[#EE687B]" />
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
        <div className="w-full bg-[#D83E53]/12 dark:bg-[#D83E53]/20 border-t border-[#D83E53]/35 px-4 py-1.5 flex items-center justify-center gap-2 text-[#BD2B3F] dark:text-[#EE687B] text-xs font-bold">
          <span>حساب المشغل متوقف - الوصول مقيد لجميع أقسام النظام</span>
        </div>
      )}

      {/* القائمة الجانبية الموحدة للجوال والكمبيوتر */}
      <SidebarDrawer
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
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
        onOpenPendingWhatsApp={() => setShowPendingWhatsApp(true)}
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
      />

      {/* Pending WhatsApp Outbox Modal */}
      {whatsappEnabled && (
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
