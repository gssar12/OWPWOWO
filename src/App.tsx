import React, { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useTransition } from 'react';
import { lazyWithRetry, LazyChunkErrorBoundary } from './utils/lazyWithRetry';
import { 
  ShieldCheck, 
  Eye,
  ShieldAlert,
  LogOut,
  Megaphone,
  X,
  Gauge,
  Plus,
  RotateCcw,
  Trash2,
  Sparkles,
  Building2,
} from 'lucide-react';
import { 
  User, 
  TailorShop, 
  Order, 
  OrderPaymentRecord,
  Client, 
  InventoryFabric, 
  OrderStatus, 
  ThobeDesignOptions,
  YalakDesignDetails,
  ShirtDesignDetails,
  PantsDesignDetails,
  SuitOrderDetails,
  GarmentCategory,
  OrderProductType,
  SimulationSession,
  WorkshopType,
  AppTab,
  PlatformAnnouncement
} from './types';
import { 
  getClients, 
  saveClients, 
  getOrders, 
  saveOrders, 
  getInventoryFabrics, 
  saveInventoryFabrics,
  deductFabricStock,
  restoreFabricStock,
  getStoredFabrics
} from './utils/storage';
import { 
  getCurrentUser, 
  setCurrentUser, 
  getShopProfile, 
  saveShopProfile,
  DEFAULT_USER, 
  DEFAULT_SHOP,
  getSimulationSession,
  setSimulationSession,
  clearSimulationSession,
  logoutAdminOnServer,
  logoutWorkshopOnServer,
  endWorkshopSimulationOnServer,
  syncWorkshopProfileDisplayToServer
} from './utils/authStorage';
import {
  isAdminAuthenticated,
  setAdminAuthenticated,
  getAdminShops,
  fetchWorkshopConfigFromServer,
  getPlatformAnnouncement,
  fetchPlatformAnnouncementFromServer
} from './utils/adminStorage';
import { lockPortalGate, isPortalGateUnlocked } from './utils/cryptoSecurity';
import { clearAdminSession, isOfflineAdminSessionActive } from './utils/rbacSecurity';
import { hasAnyOfflineAdminConfigured } from './utils/offlineAuth';
import { clearAllSessionTokens, getWorkshopBearerToken, getAdminBearerToken, getPreferredAuthHeader } from './utils/sessionTokens';
import { initTheme, getWorkshopPreferences } from './utils/themeStorage';
import { addOrderPayment } from './utils/orderFinancials';
import { formatCount } from './utils/currency';
import {
  addWorkshopExpense,
  type ExpenseCategory,
  type ExpensePaymentMethod,
} from './utils/workshopExpensesStorage';
import type { AssistantExecutableAction } from './utils/assistantStorage';
import { 
  resolveWorkshopType, 
  isTabAllowedForWorkshop, 
  getTabDisplayLabel 
} from './utils/workshopRouting';
import { ORDER_STATUS_CONFIG } from './data/mockData';
import { ToastContainer, toast } from './components/ui/ToastNotification';
import { PageTransition, AtelierTabSkeleton } from './components/ui/PageTransition';
import { GhurzahStitchSpinner } from './components/ui/GhurzahAestheticArt';
import { AtelierTransitionStage } from './components/ui/AtelierTransitions';
import { dispatchAiPortalEvent, dispatchAtelierCelebration } from './utils/transitionLogic';
import { playAtelierSound } from './utils/atelierAudio';
import { preloadEnabledOrderModals, scheduleIdleOrderModalPreload } from './utils/modalPreloader';
import {
  attachStorageErrorListener,
  installPhase1InspectionHandle,
  runSafePhase1Migration,
} from './utils/unifiedStorageAdapter';
import { clearWorkshopTabMemory, getSavedTabScrollPosition, saveTabScrollPosition } from './utils/tabViewStateStore';
import { Button, StatusBadge } from './components/ui/DesignSystem';
import { 
  assertWorkshopAccess,
  validateWorkshopAccess,
  assertOrderAccess, 
  assertClientAccess, 
  assertFabricAccess,
  filterTenantOrders, 
  filterTenantClients,
  recordAccessViolation,
  isWorkshopSuspended
} from './utils/workshopAccessLayer';
import { useCloudSync } from './hooks/useCloudSync';
import { scrapOrderInventoryFabric, unscrapOrderInventoryFabric } from './utils/fabricScrapService';
import { recordCloudDeletion, runWithoutCloudMutationEvent, LocalMutationEntity } from './utils/syncEvents';
import { isShopFeatureEnabled, checkMonthlyOrderQuota } from './utils/featureFlags';
import {
  isProductTypeEnabled,
  getEnabledProductTypes,
  resolveOrderProductType,
  hasCombinableProductTypes,
  assertProductTypeEnabledForNewOrder,
  getProductTypeLabel
} from './utils/productTypes';
import {
  syncSingleOrderTrackingToServer,
  syncWorkshopTrackingsToServer,
  deleteOrderTrackingOnServer
} from './utils/trackingSyncClient';
import {
  ensureOrderTrackingToken,
  buildInitialStatusHistory,
  appendStatusHistory,
  isValidTrackingToken
} from './utils/trackingUtils';
const STRESS_WORKSHOP_ID = 'shop-stress-test';
import {
  validateBatchFabricAndColorStock,
  findFabricColorMatch,
  getFabricColorAllocationSummary,
  normalizeColorNameKey,
  resolveFabricColorTrackingMode,
  roundQty
} from './utils/fabricColors';
import { addDaysToIsoDate, validateOrderDates } from './components/ui/OrderDatesFieldGroup';
import {
  canUserAccessTab,
  getDefaultTabForUser,
  hasStaffPermission,
  filterOrdersForStaffUser,
} from './utils/staffPermissions';

// Components
import { Navbar } from './components/Navbar';
import { ScrollProgressBar, BackToTopButton } from './components/ScrollEnhancements';
const LazyDashboard = lazyWithRetry(() =>
  import('./components/Dashboard').then(m => ({ default: m.Dashboard }))
);
const LazyOrdersList = lazyWithRetry(() =>
  import('./components/OrdersList').then(m => ({ default: m.OrdersList }))
);
const LazyClientsList = lazyWithRetry(() =>
  import('./components/ClientsList').then(m => ({ default: m.ClientsList }))
);
const LazyInventoryList = lazyWithRetry(() =>
  import('./components/InventoryList').then(m => ({ default: m.InventoryList }))
);
const LazyCustomizerWorkspaceTab = lazyWithRetry(() =>
  import('./components/CustomizerWorkspaceTab').then(m => ({ default: m.CustomizerWorkspaceTab }))
);
const LazyAdminDashboard = lazyWithRetry(() => 
  import('./components/AdminDashboard').then(m => ({ default: m.AdminDashboard }))
);
import { AppLogo } from './components/AppLogo';
import { OfflineStatusBanner, PWAUpdateBanner } from './components/PWAInstallControl';
import { syncAppBadge, useScreenWakeLock } from './utils/systemCapabilities';

// Unified Thobe-Style Workshop Components (Lazy-loaded on demand)
import type { ThobeAssistantPrefill } from './components/ThobeOrderWizardModal';
const LazyThobeOrderWizardModal = lazyWithRetry(() =>
  import('./components/ThobeOrderWizardModal').then(m => ({ default: m.ThobeOrderWizardModal }))
);
const LazyThobeOrderDetailModal = lazyWithRetry(() =>
  import('./components/ThobeOrderDetailModal').then(m => ({ default: m.ThobeOrderDetailModal }))
);
const LazyThobeAccountsSection = lazyWithRetry(() =>
  import('./components/ThobeSections').then(m => ({ default: m.ThobeAccountsSection }))
);
const LazyThobeReportsSection = lazyWithRetry(() =>
  import('./components/ThobeSections').then(m => ({ default: m.ThobeReportsSection }))
);
const LazyThobeSettingsSection = lazyWithRetry(() =>
  import('./components/ThobeSections').then(m => ({ default: m.ThobeSettingsSection }))
);
const LazySuppliersPurchasesSection = lazyWithRetry(() =>
  import('./components/WorkshopOperationsSections').then(m => ({ default: m.SuppliersPurchasesSection }))
);
const LazyReturnsSection = lazyWithRetry(() =>
  import('./components/WorkshopOperationsSections').then(m => ({ default: m.ReturnsSection }))
);
const LazyActivityLogSection = lazyWithRetry(() =>
  import('./components/WorkshopOperationsSections').then(m => ({ default: m.ActivityLogSection }))
);
const LazySalesInvoicesSection = lazyWithRetry(() =>
  import('./components/WorkshopOperationsSections').then(m => ({ default: m.SalesInvoicesSection }))
);
const LazyTailorDeliveriesSection = lazyWithRetry(() =>
  import('./components/WorkshopOperationsSections').then(m => ({ default: m.TailorDeliveriesSection }))
);
import { getNextThobeStatus, recordThobeFabricMovement } from './utils/thobeInventoryStorage';
import {
  findMatchingClient,
  isYalakOrder,
  isShirtOrder,
  isPantsOrder,
  isSuitOrder,
  isNecktieFabric,
} from './utils/orderPredicates';
import { isNecktieOrder } from './utils/necktieHelpers';

import { NewOrderTypeModal } from './components/NewOrderTypeModal';
const LazyYalakSection = lazyWithRetry(() =>
  import('./components/YalakSection').then(m => ({ default: m.YalakSection }))
);
const LazyGraduationOrdersSection = lazyWithRetry(() =>
  import('./components/GraduationOrdersSection').then(m => ({ default: m.GraduationOrdersSection }))
);
const LazyGraduationOrderModal = lazyWithRetry(() =>
  import('./components/GraduationOrderModal').then(m => ({ default: m.GraduationOrderModal }))
);
const LazyGraduationOrderDetailModal = lazyWithRetry(() =>
  import('./components/GraduationOrderDetailModal').then(m => ({ default: m.GraduationOrderDetailModal }))
);
const LazyYalakOrderModal = lazyWithRetry(() =>
  import('./components/YalakOrderModal').then(m => ({ default: m.YalakOrderModal }))
);
const LazyShirtOrderModal = lazyWithRetry(() =>
  import('./components/ShirtOrderModal').then(m => ({ default: m.ShirtOrderModal }))
);
const LazyPantsOrderModal = lazyWithRetry(() =>
  import('./components/PantsOrderModal').then(m => ({ default: m.PantsOrderModal }))
);
const LazySuitOrderModal = lazyWithRetry(() =>
  import('./components/SuitOrderModal').then(m => ({ default: m.SuitOrderModal }))
);
const LazyCombinedThobeYalakModal = lazyWithRetry(() =>
  import('./components/CombinedThobeYalakModal').then(m => ({ default: m.CombinedThobeYalakModal }))
);

// Everyday lightweight modals statically imported for 0ms instant open (zero Suspense wait!)
import { LoginModal } from './components/LoginModal';
import { ClientModal } from './components/ClientModal';
import { ClientDetailModal } from './components/ClientDetailModal';
import { ShopProfileModal } from './components/ShopProfileModal';
const LazyStaffPinSwitchModal = lazyWithRetry(() =>
  import('./components/StaffPinSwitchModal').then(m => ({ default: m.StaffPinSwitchModal }))
);
const LazyStaffManagementModal = lazyWithRetry(() =>
  import('./components/StaffManagementModal').then(m => ({ default: m.StaffManagementModal }))
);
import { QuickPosModal } from './components/QuickPosModal';
import { DeliveryAlertsDrawer } from './components/DeliveryAlertsDrawer';
import { WhatsAppTemplateModal } from './components/WhatsAppTemplateModal';
import { WorkshopWelcomeModal } from './components/WorkshopWelcomeModal';
import { PaymentVoucherModal } from './components/PaymentVoucherModal';
import { AtelierCommandPalette } from './components/AtelierCommandPalette';
import { BackupRestoreModal } from './components/BackupRestoreModal';
import { TrashBinModal } from './components/TrashBinModal';
import { CustomerDisplayControlModal } from './components/CustomerDisplayControlModal';
import { FamilyGroupsModal } from './components/FamilyGroupsModal';
import { BranchManagementModal } from './components/BranchManagementModal';

const LazyOrderReceiptModal = lazyWithRetry(() =>
  import('./components/OrderReceiptModal').then(m => ({ default: m.OrderReceiptModal }))
);
const LazyKhayatSmartAssistantModal = lazyWithRetry(() =>
  import('./components/KhayatSmartAssistantModal').then(m => ({ default: m.KhayatSmartAssistantModal }))
);
const LazyPublicOrderTrackingView = lazyWithRetry(() =>
  import('./components/PublicOrderTrackingView').then(m => ({ default: m.PublicOrderTrackingView }))
);
const LazyCustomerFacingDisplayView = lazyWithRetry(() =>
  import('./components/CustomerFacingDisplayView').then(m => ({ default: m.CustomerFacingDisplayView }))
);
import {
  TRASH_CHANGE_EVENT,
  TrashBinEntry,
  getTrashCount,
  moveClientToTrash,
  moveOrderToTrash,
  removeTrashEntry,
} from './utils/trashStorage';
import {
  parseCustomerDisplayRouteFromLocation,
} from './utils/customerDisplaySync';
import {
  FAMILY_GROUPS_CHANGE_EVENT,
  getFamilyGroups,
  linkOrdersToFamilyGroup,
} from './utils/familyGroupStorage';
import {
  BRANCHES_CHANGE_EVENT,
  WorkshopBranch,
  getActiveBranchId,
  getWorkshopBranches,
  matchesBranchScope,
  setActiveBranchId,
} from './utils/branchStorage';
const LazySmartGuideOverlay = lazyWithRetry(() =>
  import('./components/SmartGuideOverlay').then(m => ({ default: m.SmartGuideOverlay }))
);
import {
  setSmartUiActiveTab,
  reportSmartUiScreen,
} from './utils/smartUiContext';
import {
  GUIDE_WORKFLOWS,
  GuideWorkflowId,
  GuideStepDefinition,
  PersistedGuideSession,
  checkGuidePermission,
  loadPersistedGuideSession,
  savePersistedGuideSession,
} from './utils/smartGuideRegistry';

const WORKSPACE_TAB_ORDER: readonly AppTab[] = [
  'dashboard',
  'orders',
  'graduation',
  'clients',
  'inventory',
  'suppliers',
  'tailorDeliveries',
  'customizer',
  'invoices',
  'returns',
  'accounts',
  'reports',
  'activity',
  'settings',
];

const TabSuspenseFallback: React.FC = () => <AtelierTabSkeleton />;

// Zero-flash delayed fallback: renders nothing for the first 240ms so cached/preloaded modals
// open seamlessly with zero jarring loading box; only on slow cold loads shows a delicate top silk shimmer.
const ModalSuspenseFallback: React.FC = () => {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 240);
    return () => window.clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return (
    <div
      aria-hidden="true"
      className="fixed top-0 inset-x-0 z-[70] h-[2.5px] pointer-events-none overflow-hidden"
    >
      <div className="h-full w-full atelier-skeleton" />
    </div>
  );
};

// Freezes React reconciliation for hidden keep-alive tabs so updates on the active tab
// never waste main-thread frames re-diffing or recalculating memos for background tabs.
const KeepAliveTabPanel = React.memo<{
  isActive: boolean;
  direction: 'forward' | 'backward' | 'none';
  children: React.ReactNode;
}>(
  ({ isActive, direction, children }) => (
    <div
      className={isActive ? 'tab-panel-active page-transition-enter' : 'hidden'}
      data-direction={direction}
      role="tabpanel"
      aria-hidden={!isActive}
    >
      {children}
    </div>
  ),
  (prevProps, nextProps) => !prevProps.isActive && !nextProps.isActive
);


function useStableCallback<T extends (...args: any[]) => any>(fn: T): T {
  const ref = useRef(fn);
  ref.current = fn;
  return useCallback(((...args: any[]) => ref.current(...args)) as T, []);
}

function resolveInitialShop(): TailorShop {
  const sim = getSimulationSession();
  if (sim && sim.isSimulating && sim.shopId) {
    const simulatedShop = getAdminShops().find(s => s.id === sim.shopId);
    if (simulatedShop) return simulatedShop;
  }
  const localProfile = getShopProfile() || DEFAULT_SHOP;
  const adminShop = getAdminShops().find(s => s.id === localProfile.id);
  if (adminShop) {
    return {
      ...localProfile,
      featuresEnabled: adminShop.featuresEnabled ?? localProfile.featuresEnabled,
      availableProductTypes: adminShop.availableProductTypes ?? localProfile.availableProductTypes,
      isActive: adminShop.isActive !== false,
      status: adminShop.status ?? localProfile.status,
      suspensionReason: adminShop.suspensionReason ?? localProfile.suspensionReason,
      planId: adminShop.planId ?? localProfile.planId,
      planName: adminShop.planName ?? localProfile.planName,
      planDurationDays: adminShop.planDurationDays ?? localProfile.planDurationDays,
      subscriptionPeriod: adminShop.subscriptionPeriod ?? localProfile.subscriptionPeriod,
      subscriptionStartDate: adminShop.subscriptionStartDate ?? localProfile.subscriptionStartDate,
      subscriptionEndDate: adminShop.subscriptionEndDate ?? localProfile.subscriptionEndDate,
      isTrial: adminShop.isTrial ?? localProfile.isTrial,
      maxStaffAllowed: adminShop.maxStaffAllowed ?? localProfile.maxStaffAllowed,
      maxOrdersMonthly: adminShop.maxOrdersMonthly ?? localProfile.maxOrdersMonthly,
    };
  }
  return localProfile;
}


export default function App() {
  const [currentUser, setUserState] = useState<User | null>(() => getCurrentUser());
  const [simulationSession, setSimulationSessionState] = useState<SimulationSession | null>(() => getSimulationSession());
  const [shop, setShop] = useState<TailorShop>(resolveInitialShop);
  const [orders, setOrders] = useState<Order[]>(() => getOrders());
  const [clients, setClients] = useState<Client[]>(() => getClients());
  const [fabrics, setFabrics] = useState<InventoryFabric[]>(() => getInventoryFabrics());

  const readTrackingTokenFromUrl = useCallback((): string | null => {
    if (typeof window === 'undefined') return null;
    try {
      const searchToken = new URLSearchParams(window.location.search).get('track')?.trim();
      if (searchToken && isValidTrackingToken(searchToken)) {
        return searchToken;
      }
      const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
      if (rawHash.startsWith('track/')) {
        const hashToken = rawHash.slice('track/'.length).split(/[?&#/]/)[0]?.trim();
        if (hashToken && isValidTrackingToken(hashToken)) {
          return hashToken;
        }
      }
    } catch {
      // safe fallback
    }
    return null;
  }, []);

  const [publicTrackingToken, setPublicTrackingToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const searchToken = new URLSearchParams(window.location.search).get('track')?.trim();
      if (searchToken && isValidTrackingToken(searchToken)) return searchToken;
      const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
      if (rawHash.startsWith('track/')) {
        const hashToken = rawHash.slice('track/'.length).split(/[?&#/]/)[0]?.trim();
        if (hashToken && isValidTrackingToken(hashToken)) return hashToken;
      }
    } catch {
      // safe fallback
    }
    return null;
  });

  const [customerDisplayRoute, setCustomerDisplayRoute] = useState<{
    active: boolean;
    shopId?: string;
  }>(() => parseCustomerDisplayRouteFromLocation());
  const [isInlineCustomerDisplayOpen, setIsInlineCustomerDisplayOpen] = useState(false);
  const [isCustomerDisplayControlOpen, setIsCustomerDisplayControlOpen] = useState(false);
  const [isTrashBinOpen, setIsTrashBinOpen] = useState(false);
  const [isFamilyGroupsOpen, setIsFamilyGroupsOpen] = useState(false);
  const [isBranchManagerOpen, setIsBranchManagerOpen] = useState(false);

  useEffect(() => {
    const syncFromUrl = () => {
      setPublicTrackingToken(readTrackingTokenFromUrl());
      setCustomerDisplayRoute(parseCustomerDisplayRouteFromLocation());
    };
    window.addEventListener('popstate', syncFromUrl);
    window.addEventListener('hashchange', syncFromUrl);
    return () => {
      window.removeEventListener('popstate', syncFromUrl);
      window.removeEventListener('hashchange', syncFromUrl);
    };
  }, [readTrackingTokenFromUrl]);

  const handlePreviewCustomerView = useCallback((token: string) => {
    const clean = String(token || '').trim();
    if (!isValidTrackingToken(clean)) return;
    if (typeof window !== 'undefined') {
      const nextParams = new URLSearchParams(window.location.search);
      nextParams.set('track', clean);
      window.history.pushState(null, '', `${window.location.pathname}?${nextParams.toString()}`);
    }
    setPublicTrackingToken(clean);
  }, []);

  const handleExitTracking = useCallback(() => {
    if (typeof window !== 'undefined') {
      const nextParams = new URLSearchParams(window.location.search);
      nextParams.delete('track');
      const nextQuery = nextParams.toString() ? `?${nextParams.toString()}` : '';
      const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
      const nextHash = rawHash.startsWith('track/') ? '' : window.location.hash;
      window.history.replaceState(null, '', `${window.location.pathname}${nextQuery}${nextHash}`);
    }
    setPublicTrackingToken(null);
  }, []);

  const activeWorkshopType: WorkshopType = resolveWorkshopType(shop, simulationSession);
  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.replace(/^#/, '').trim();
      const currentShop = getShopProfile() || DEFAULT_SHOP;
      const currentSim = getSimulationSession();
      const resolvedType = resolveWorkshopType(currentShop, currentSim);
      if (hash === 'neckties') {
        return 'orders';
      }
      const featureOk =
        hash !== 'customizer' || isShopFeatureEnabled(currentShop, 'thobeCustomizer');
      if (hash && featureOk && isTabAllowedForWorkshop(hash, resolvedType)) {
        return hash as AppTab;
      }
    }
    return 'dashboard';
  });

  const [, startTransition] = useTransition();
  const [navDirection, setNavDirection] = useState<'forward' | 'backward' | 'none'>('none');
  const [ordersViewMode, setOrdersViewMode] = useState<'cards' | 'table'>('cards');
  const [visitedHotTabs, setVisitedHotTabs] = useState<{
    dashboard: boolean;
    orders: boolean;
    clients: boolean;
    inventory: boolean;
  }>(() => ({
    dashboard: activeTab === 'dashboard',
    orders: activeTab === 'orders',
    clients: activeTab === 'clients',
    inventory: activeTab === 'inventory',
  }));

  useEffect(() => {
    if (
      activeTab === 'dashboard' ||
      activeTab === 'orders' ||
      activeTab === 'clients' ||
      activeTab === 'inventory'
    ) {
      setVisitedHotTabs((prev) => (prev[activeTab] ? prev : { ...prev, [activeTab]: true }));
    }
  }, [activeTab]);

  const prevHotTabScopeRef = useRef(`${shop.id}:${currentUser?.id || ''}`);
  useEffect(() => {
    const nextScope = `${shop.id}:${currentUser?.id || ''}`;
    if (prevHotTabScopeRef.current !== nextScope) {
      prevHotTabScopeRef.current = nextScope;
      setVisitedHotTabs({
        dashboard: activeTab === 'dashboard',
        orders: activeTab === 'orders',
        clients: activeTab === 'clients',
        inventory: activeTab === 'inventory',
      });
    }
  }, [shop.id, currentUser?.id, activeTab]);

  const [routeGuardNotice, setRouteGuardNotice] = useState<{
    isVisible: boolean;
    attemptedTab: string;
    message: string;
  } | null>(null);

  const [isMobileDockVisible, setIsMobileDockVisible] = useState(() => {
    if (typeof window === 'undefined') return true;
    try {
      return localStorage.getItem('ghorzah_hide_bottom_dock') !== 'true';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    const handleDockVisibility = (e: any) => {
      setIsMobileDockVisible(e.detail?.visible ?? true);
    };
    window.addEventListener('mobileDockVisibilityChange', handleDockVisibility);
    return () => window.removeEventListener('mobileDockVisibilityChange', handleDockVisibility);
  }, []);


  // Thobe & Shared Modals state
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [clientToEdit, setClientToEdit] = useState<Client | null>(null);

  const [isClientDetailOpen, setIsClientDetailOpen] = useState(false);
  const [selectedClientForDetail, setSelectedClientForDetail] = useState<Client | null>(null);

  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [orderToEdit, setOrderToEdit] = useState<Order | null>(null);

  // Thobe-exclusive Modern Modals state (Stage 3 High-Parity Architecture)
  const [isThobeOrderWizardOpen, setIsThobeOrderWizardOpen] = useState(false);
  const [orderToEditForThobe, setOrderToEditForThobe] = useState<Order | null>(null);
  const [templateOrderForThobe, setTemplateOrderForThobe] = useState<Order | null>(null);
  const [preselectedClientForThobeOrder, setPreselectedClientForThobeOrder] = useState<Client | null>(null);
  const [thobeInitialDesign, setThobeInitialDesign] = useState<Partial<ThobeDesignOptions> | null>(null);
  const [thobeAssistantPrefill, setThobeAssistantPrefill] = useState<ThobeAssistantPrefill | null>(null);
  const [isThobeOrderDetailOpen, setIsThobeOrderDetailOpen] = useState(false);
  const [selectedThobeOrderForDetail, setSelectedThobeOrderForDetail] = useState<Order | null>(null);

  // Independent Graduation Wear Orders section & modals state
  const [isGraduationOrderModalOpen, setIsGraduationOrderModalOpen] = useState(false);
  const [graduationOrderToEdit, setGraduationOrderToEdit] = useState<Order | null>(null);
  const [graduationPreselectedClient, setGraduationPreselectedClient] = useState<Client | null>(null);
  const [isGraduationDetailOpen, setIsGraduationDetailOpen] = useState(false);
  const [selectedGraduationOrderForDetail, setSelectedGraduationOrderForDetail] = useState<Order | null>(null);

  // Yalak & Combined Order Modals state
  const [isNewOrderTypeModalOpen, setIsNewOrderTypeModalOpen] = useState(false);
  const [newOrderPreselectedClient, setNewOrderPreselectedClient] = useState<Client | null>(null);
  const [isYalakOrderModalOpen, setIsYalakOrderModalOpen] = useState(false);
  const [yalakOrderToEdit, setYalakOrderToEdit] = useState<Order | null>(null);
  const [yalakRepeatOrder, setYalakRepeatOrder] = useState<Order | null>(null);
  const [yalakPreselectedClient, setYalakPreselectedClient] = useState<Client | null>(null);
  const [yalakInitialDesign, setYalakInitialDesign] = useState<Partial<YalakDesignDetails> | null>(null);
  const [isCombinedOrderModalOpen, setIsCombinedOrderModalOpen] = useState(false);
  const [combinedPreselectedClient, setCombinedPreselectedClient] = useState<Client | null>(null);
  const [isShirtOrderModalOpen, setIsShirtOrderModalOpen] = useState(false);
  const [shirtOrderToEdit, setShirtOrderToEdit] = useState<Order | null>(null);
  const [shirtRepeatOrder, setShirtRepeatOrder] = useState<Order | null>(null);
  const [shirtPreselectedClient, setShirtPreselectedClient] = useState<Client | null>(null);
  const [shirtInitialDesign, setShirtInitialDesign] = useState<Partial<ShirtDesignDetails> | null>(null);
  const [isPantsOrderModalOpen, setIsPantsOrderModalOpen] = useState(false);
  const [pantsOrderToEdit, setPantsOrderToEdit] = useState<Order | null>(null);
  const [pantsRepeatOrder, setPantsRepeatOrder] = useState<Order | null>(null);
  const [pantsPreselectedClient, setPantsPreselectedClient] = useState<Client | null>(null);
  const [pantsInitialDesign, setPantsInitialDesign] = useState<Partial<PantsDesignDetails> | null>(null);
  const [isSuitOrderModalOpen, setIsSuitOrderModalOpen] = useState(false);
  const [suitOrderToEdit, setSuitOrderToEdit] = useState<Order | null>(null);
  const [suitRepeatOrder, setSuitRepeatOrder] = useState<Order | null>(null);
  const [suitPreselectedClient, setSuitPreselectedClient] = useState<Client | null>(null);
  const [suitInitialDesign, setSuitInitialDesign] = useState<Partial<SuitOrderDetails> | null>(null);

  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [receiptClient, setReceiptClient] = useState<Client | null>(null);

  // Quick POS & Delivery Alerts States
  const [isQuickPosOpen, setIsQuickPosOpen] = useState(false);
  const [quickPosOrder, setQuickPosOrder] = useState<Order | null>(null);
  const [isDeliveryAlertsOpen, setIsDeliveryAlertsOpen] = useState(false);
  const [hasOpenedDeliveryAlerts, setHasOpenedDeliveryAlerts] = useState(false);
  const [whatsAppModalOrder, setWhatsAppModalOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (isDeliveryAlertsOpen) setHasOpenedDeliveryAlerts(true);
  }, [isDeliveryAlertsOpen]);

  const [isShopProfileOpen, setIsShopProfileOpen] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isPaymentVoucherOpen, setIsPaymentVoucherOpen] = useState(false);
  const [voucherOrder, setVoucherOrder] = useState<Order | null>(null);
  const [voucherPaymentRecord, setVoucherPaymentRecord] = useState<OrderPaymentRecord | null>(null);
  const [voucherAmountOverride, setVoucherAmountOverride] = useState<number | undefined>(undefined);

  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [loginInitialTab, setLoginInitialTab] = useState<'credentials' | 'admin'>('credentials');
  const [isStaffPinSwitchOpen, setIsStaffPinSwitchOpen] = useState(false);
  const [isStaffManagementOpen, setIsStaffManagementOpen] = useState(false);

  // Welcome modal when user enters the workshop (opened manually on demand)
  const [isWelcomeModalOpen, setIsWelcomeModalOpen] = useState<boolean>(false);

  const refreshShopSnapshot = useCallback(() => {
    const sim = getSimulationSession();
    if (sim && sim.isSimulating && sim.shopId) {
      const simulatedShop = getAdminShops().find(s => s.id === sim.shopId);
      if (simulatedShop) {
        setShop(simulatedShop);
        return;
      }
    }
    const localProfile = getShopProfile() || DEFAULT_SHOP;
    const adminShop = getAdminShops().find(s => s.id === localProfile.id);
    if (adminShop) {
      setShop({
        ...localProfile,
        featuresEnabled: adminShop.featuresEnabled ?? localProfile.featuresEnabled,
        availableProductTypes: adminShop.availableProductTypes ?? localProfile.availableProductTypes,
        isActive: adminShop.isActive !== false,
        status: adminShop.status ?? localProfile.status,
        suspensionReason: adminShop.suspensionReason ?? localProfile.suspensionReason,
        planId: adminShop.planId ?? localProfile.planId,
        planName: adminShop.planName ?? localProfile.planName,
        planDurationDays: adminShop.planDurationDays ?? localProfile.planDurationDays,
        subscriptionPeriod: adminShop.subscriptionPeriod ?? localProfile.subscriptionPeriod,
        subscriptionStartDate: adminShop.subscriptionStartDate ?? localProfile.subscriptionStartDate,
        subscriptionEndDate: adminShop.subscriptionEndDate ?? localProfile.subscriptionEndDate,
        isTrial: adminShop.isTrial ?? localProfile.isTrial,
        maxStaffAllowed: adminShop.maxStaffAllowed ?? localProfile.maxStaffAllowed,
        maxOrdersMonthly: adminShop.maxOrdersMonthly ?? localProfile.maxOrdersMonthly,
      });
      return;
    }
    setShop(localProfile);
  }, []);

  // Refresh data from local storage (respecting active simulation session & authoritative admin shop fields)
  const refreshAllData = useCallback(() => {
    setOrders(getOrders());
    setClients(getClients());
    setFabrics(getInventoryFabrics());
    refreshShopSnapshot();
  }, [refreshShopSnapshot]);

  const isCurrentShopSuspended = useMemo(() => {
    return isWorkshopSuspended(shop.id) || shop.isActive === false || (shop as any).status === 'suspended';
  }, [shop]);

  // Silent automatic background cloud sync (Zero UI clutter, zero root re-renders)
  useCloudSync(shop?.id, { trackStatus: false });

  // Status Synchronization: Immediately catches admin suspension / re-activation & selective cloud deltas
  useEffect(() => {
    const handleFullSync = () => {
      refreshAllData();
      setUserState(getCurrentUser());
      setSimulationSessionState(getSimulationSession());
    };
    const handleInventoryOnlySync = () => {
      setFabrics(getInventoryFabrics());
    };
    const handleCloudSyncUpdated = (event: Event) => {
      const entities = (event as CustomEvent<{ entities?: LocalMutationEntity[] }>)?.detail?.entities;
      if (!Array.isArray(entities) || entities.length === 0) {
        handleFullSync();
        return;
      }
      if (entities.includes('orders')) setOrders(getOrders());
      if (entities.includes('clients')) setClients(getClients());
      if (entities.includes('fabrics')) setFabrics(getInventoryFabrics());
      if (entities.includes('shop') || entities.includes('settings')) {
        refreshShopSnapshot();
        setUserState(getCurrentUser());
        setSimulationSessionState(getSimulationSession());
      }
    };
    window.addEventListener('workshopStatusChanged', handleFullSync);
    window.addEventListener('storage', handleFullSync);
    window.addEventListener('inventoryUpdated', handleInventoryOnlySync);
    window.addEventListener('cloudSyncUpdated', handleCloudSyncUpdated);
    return () => {
      window.removeEventListener('workshopStatusChanged', handleFullSync);
      window.removeEventListener('storage', handleFullSync);
      window.removeEventListener('inventoryUpdated', handleInventoryOnlySync);
      window.removeEventListener('cloudSyncUpdated', handleCloudSyncUpdated);
    };
  }, [refreshAllData, refreshShopSnapshot]);

  // Load stressWorkshopSeed strictly when entering shop-stress-test (adminStorage already includes STRESS_TEST_SHOP metadata).
  useEffect(() => {
    if (shop?.id !== STRESS_WORKSHOP_ID) return;
    let cancelled = false;
    void import('./utils/stressWorkshopSeed').then((mod) => {
      if (cancelled) return;
      mod.ensureStressShopInLocalRegistry();
      mod.ensureStressWorkshopSeededOnce();
    });
    return () => {
      cancelled = true;
    };
  }, [shop?.id]);

  // Heavy modals & tabs are warmed right after enabledProductTypes is resolved below.

  // Live Server Workshop Config Hydration: pulls authoritative featuresEnabled, plan & suspension state
  useEffect(() => {
    const targetShopId = simulationSession?.isSimulating && simulationSession?.shopId
      ? simulationSession.shopId
      : shop?.id;
    if (!targetShopId || !getPreferredAuthHeader()) return;

    let cancelled = false;
    let lastSyncedAt = 0;
    let inFlightSync: Promise<void> | null = null;
    const FOCUS_COOLDOWN_MS = 180_000;

    const syncRemoteConfig = async (force = false) => {
      if (!getPreferredAuthHeader()) return;
      const now = Date.now();
      if (!force && now - lastSyncedAt < FOCUS_COOLDOWN_MS) return;
      if (inFlightSync) return inFlightSync;

      inFlightSync = (async () => {
        try {
          const [remoteConfig, serverAnnouncement] = await Promise.all([
            fetchWorkshopConfigFromServer(targetShopId),
            fetchPlatformAnnouncementFromServer()
          ]);
          if (cancelled) return;
          lastSyncedAt = Date.now();
          setPlatformAnnouncement(serverAnnouncement);
          if (!remoteConfig) return;

          setShop(prev => {
            if (!prev || prev.id !== targetShopId) return prev;
            const merged: TailorShop = {
              ...prev,
              featuresEnabled: remoteConfig.featuresEnabled ?? prev.featuresEnabled,
              availableProductTypes: remoteConfig.availableProductTypes ?? prev.availableProductTypes,
              isActive: remoteConfig.isActive !== undefined ? remoteConfig.isActive : prev.isActive,
              status: remoteConfig.status ?? prev.status,
              suspensionReason: remoteConfig.suspensionReason !== undefined ? remoteConfig.suspensionReason : prev.suspensionReason,
              planId: remoteConfig.planId ?? prev.planId,
              planName: remoteConfig.planName ?? prev.planName,
              planDurationDays: remoteConfig.planDurationDays ?? prev.planDurationDays,
              subscriptionPeriod: remoteConfig.subscriptionPeriod ?? prev.subscriptionPeriod,
              subscriptionStartDate: remoteConfig.subscriptionStartDate ?? prev.subscriptionStartDate,
              subscriptionEndDate: remoteConfig.subscriptionEndDate ?? prev.subscriptionEndDate,
              isTrial: remoteConfig.isTrial ?? prev.isTrial,
              maxStaffAllowed: remoteConfig.maxStaffAllowed ?? prev.maxStaffAllowed,
              maxOrdersMonthly: remoteConfig.maxOrdersMonthly ?? prev.maxOrdersMonthly,
              name: prev.name || remoteConfig.name || DEFAULT_SHOP.name,
              city: prev.city || remoteConfig.city || '',
              phone: prev.phone || remoteConfig.phone || '',
              tagline: prev.tagline || remoteConfig.tagline || '',
            };
            if (!simulationSession?.isSimulating) {
              runWithoutCloudMutationEvent(() => saveShopProfile(merged));
            }
            return merged;
          });
        } finally {
          inFlightSync = null;
        }
      })();

      return inFlightSync;
    };

    void syncRemoteConfig(true);
    const handleFocusRevalidate = () => { void syncRemoteConfig(false); };
    const handleImmediateRevalidate = () => { void syncRemoteConfig(true); };
    const handleCloudConfigRevalidate = (event: Event) => {
      const entities = (event as CustomEvent<{ entities?: LocalMutationEntity[] }>)?.detail?.entities;
      if (!Array.isArray(entities) || entities.length === 0 || entities.includes('shop') || entities.includes('settings')) {
        void syncRemoteConfig(true);
      }
    };
    window.addEventListener('focus', handleFocusRevalidate);
    window.addEventListener('workshopStatusChanged', handleImmediateRevalidate);
    window.addEventListener('cloudSyncUpdated', handleCloudConfigRevalidate);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', handleFocusRevalidate);
      window.removeEventListener('workshopStatusChanged', handleImmediateRevalidate);
      window.removeEventListener('cloudSyncUpdated', handleCloudConfigRevalidate);
    };
  }, [shop?.id, currentUser?.id, simulationSession?.isSimulating, simulationSession?.shopId]);

  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isSmartAssistantOpen, setIsSmartAssistantOpen] = useState(false);
  const [smartAssistantPrompt, setSmartAssistantPrompt] = useState<string | undefined>(undefined);
  const [activeGuideSession, setActiveGuideSession] = useState<PersistedGuideSession | null>(() =>
    loadPersistedGuideSession(resolveInitialShop()?.id)
  );
  const [platformAnnouncement, setPlatformAnnouncement] = useState<PlatformAnnouncement | null>(() => getPlatformAnnouncement());
  const [dismissedAnnouncementId, setDismissedAnnouncementId] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem('ghorzah_dismissed_announcement_id');
    } catch {
      return null;
    }
  });

  useEffect(() => {
    setActiveGuideSession(loadPersistedGuideSession(shop?.id));
  }, [shop?.id]);

  useEffect(() => {
    savePersistedGuideSession(shop?.id, activeGuideSession);
  }, [shop?.id, activeGuideSession]);

  useEffect(() => {
    setSmartUiActiveTab(activeTab);
  }, [activeTab]);

  useEffect(() => {
    if (isThobeOrderWizardOpen) return;
    if (isNewOrderTypeModalOpen) reportSmartUiScreen('new_order_type_modal');
    else if (isClientModalOpen) reportSmartUiScreen('client_modal');
    else if (isQuickPosOpen) reportSmartUiScreen('quick_pos_modal');
    else if (isThobeOrderDetailOpen) reportSmartUiScreen('order_detail_modal');
    else if (isShopProfileOpen) reportSmartUiScreen('shop_profile_modal');
    else if (isDeliveryAlertsOpen) reportSmartUiScreen('delivery_alerts_drawer');
    else reportSmartUiScreen(activeTab);
  }, [
    activeTab,
    isThobeOrderWizardOpen,
    isNewOrderTypeModalOpen,
    isClientModalOpen,
    isQuickPosOpen,
    isThobeOrderDetailOpen,
    isShopProfileOpen,
    isDeliveryAlertsOpen,
  ]);

  const activeGuideWorkflow = useMemo(
    () => (activeGuideSession ? GUIDE_WORKFLOWS[activeGuideSession.workflowId] || null : null),
    [activeGuideSession]
  );

  const handleOpenSmartAssistant = useCallback((prompt?: unknown) => {
    if (!isShopFeatureEnabled(shop, 'tailorGuide')) {
      toast.error('ميزة دليل الخياط والمساعد الذكي غير مفعّلة في باقة المشغل الحالية');
      setIsSmartAssistantOpen(false);
      return;
    }
    const validPrompt = typeof prompt === 'string' && prompt.trim() ? prompt.trim() : undefined;
    dispatchAiPortalEvent();
    setSmartAssistantPrompt(validPrompt);
    setIsSmartAssistantOpen(true);
  }, [shop]);
  const stableOpenSmartAssistant = useStableCallback(handleOpenSmartAssistant);

  // Global Keyboard Shortcuts: ⌘K / Ctrl+K opens Command Palette, '/' focuses active page search or opens Palette
  useEffect(() => {
    const handleGlobalCommandPaletteKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
        return;
      }

      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const activeEl = document.activeElement as HTMLElement | null;
        const tag = activeEl?.tagName?.toLowerCase();
        if (
          tag === 'input' ||
          tag === 'textarea' ||
          tag === 'select' ||
          activeEl?.isContentEditable
        ) {
          return;
        }
        const searchInputs = Array.from(
          document.querySelectorAll<HTMLInputElement>('input[data-atelier-search="true"]')
        );
        const visibleInput = searchInputs.find((el) => el.offsetParent !== null);
        e.preventDefault();
        if (visibleInput) {
          visibleInput.focus();
          visibleInput.select();
        } else {
          setIsCommandPaletteOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleGlobalCommandPaletteKey);
    return () => window.removeEventListener('keydown', handleGlobalCommandPaletteKey);
  }, []);

  // Restore saved scroll position synchronously before paint when switching tabs
  useLayoutEffect(() => {
    if (typeof window === 'undefined' || activeTab === 'admin') return;
    const savedY = getSavedTabScrollPosition(activeTab, shop?.id);
    if (Math.abs(window.scrollY - savedY) > 2) {
      window.scrollTo({ top: savedY, behavior: 'instant' as ScrollBehavior });
    }
    if (savedY <= 0) return;
    let cancelled = false;
    const rafId = window.requestAnimationFrame(() => {
      if (!cancelled && Math.abs(window.scrollY - savedY) > 2) {
        window.scrollTo({ top: savedY, behavior: 'instant' as ScrollBehavior });
      }
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [activeTab, shop?.id]);

  const enabledProductTypes = useMemo(() => getEnabledProductTypes(shop), [shop]);

  // Silently warm up heavy modals and route tabs right after first paint so every button opens instantaneously.
  useEffect(() => {
    if (!currentUser || isCurrentShopSuspended) return;
    return scheduleIdleOrderModalPreload(enabledProductTypes);
  }, [currentUser, isCurrentShopSuspended, enabledProductTypes]);

  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  const isTabAllowedWithFeatures = useCallback(
    (tab: string, targetShop: TailorShop, wType: WorkshopType): boolean => {
      if (!isTabAllowedForWorkshop(tab, wType)) return false;
      if (tab === 'customizer' && !isShopFeatureEnabled(targetShop, 'thobeCustomizer')) return false;
      if (currentUser && !canUserAccessTab(currentUser, tab)) return false;
      return true;
    },
    [currentUser]
  );

  const defaultAllowedTab = useMemo(
    () => getDefaultTabForUser(currentUser, shop, activeWorkshopType),
    [currentUser, shop, activeWorkshopType]
  );

  const resolveTabDirection = useCallback((fromTab: AppTab, toTab: AppTab): 'forward' | 'backward' | 'none' => {
    if (fromTab === toTab) return 'none';
    const fromIdx = WORKSPACE_TAB_ORDER.indexOf(fromTab);
    const toIdx = WORKSPACE_TAB_ORDER.indexOf(toTab);
    if (fromIdx === -1 || toIdx === -1) return 'forward';
    return toIdx > fromIdx ? 'forward' : 'backward';
  }, []);

  // Safe navigation handler that strictly enforces WorkshopType tab permissions, feature flags & Shop Suspension
  const handleNavigateTab = useCallback((requestedTab: AppTab, options?: { immediate?: boolean }) => {
    const targetTab: AppTab =
      requestedTab === 'yalak' || requestedTab === 'neckties' ? 'orders' : requestedTab;
    if (targetTab === 'admin') {
      return;
    }

    if (isCurrentShopSuspended) {
      setRouteGuardNotice({
        isVisible: true,
        attemptedTab: targetTab,
        message: 'حظر أمني: حساب المشغل متوقف حالياً. يرجى التواصل مع الإدارة لمزيد من المعلومات.'
      });
      return;
    }

    if (!isTabAllowedWithFeatures(targetTab, shop, activeWorkshopType)) {
      const label = getTabDisplayLabel(targetTab, activeWorkshopType);
      const isDisabledByFlag =
        targetTab === 'customizer' && !isShopFeatureEnabled(shop, 'thobeCustomizer');
      const isBlockedByStaffPerm = currentUser && !canUserAccessTab(currentUser, targetTab);
      const fallbackTab = getDefaultTabForUser(currentUser, shop, activeWorkshopType);
      setRouteGuardNotice({
        isVisible: true,
        attemptedTab: targetTab,
        message: isBlockedByStaffPerm
          ? `تنبيه الصلاحيات: قسم "${label}" غير مدرج ضمن صلاحيات حسابك الحالي.`
          : isDisabledByFlag
            ? `تنبيه الصلاحيات: قسم "${label}" غير مفعّل في إعدادات المشغل الحالية.`
            : `تنبيه: قسم "${label}" (${targetTab}) غير متاح لنوع المشغل الحالي.`
      });
      setNavDirection(resolveTabDirection(activeTabRef.current, fallbackTab));
      setActiveTab(fallbackTab);
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', `#${fallbackTab}`);
      }
      return;
    }

    const currentActive = activeTabRef.current;
    if (typeof window !== 'undefined' && targetTab !== currentActive) {
      saveTabScrollPosition(currentActive, window.scrollY, shop?.id);
    }
    setNavDirection(resolveTabDirection(currentActive, targetTab));

    setRouteGuardNotice(null);
    if (options?.immediate) {
      setActiveTab(targetTab);
    } else {
      startTransition(() => {
        setActiveTab(targetTab);
      });
    }
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `#${targetTab}`);
    }
  }, [activeWorkshopType, currentUser, isCurrentShopSuspended, isTabAllowedWithFeatures, resolveTabDirection, shop]);

  // Quick Workspace Shortcuts: Alt+1..8 switches between sections directly
  useEffect(() => {
    const handleAltTabShortcut = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (!currentUser || activeTabRef.current === 'admin' || publicTrackingToken) return;
      const activeEl = document.activeElement as HTMLElement | null;
      const tag = activeEl?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        activeEl?.isContentEditable
      ) {
        return;
      }
      const codeDigit = e.code?.match(/^Digit([1-8])$/)?.[1];
      const keyDigit = /^[1-8]$/.test(e.key) ? e.key : undefined;
      const digit = codeDigit || keyDigit;
      if (!digit) return;
      const targetTab = WORKSPACE_TAB_ORDER[Number(digit) - 1];
      if (targetTab) {
        e.preventDefault();
        handleNavigateTab(targetTab);
      }
    };
    window.addEventListener('keydown', handleAltTabShortcut);
    return () => window.removeEventListener('keydown', handleAltTabShortcut);
  }, [currentUser, publicTrackingToken, handleNavigateTab]);

  // URL Hash synchronization & Route Guard for manual URL manipulation
  useEffect(() => {
    const handleHashSync = () => {
      const rawHash = typeof window !== 'undefined' ? window.location.hash.replace(/^#/, '').trim() : '';
      if (!rawHash || rawHash === 'admin' || rawHash.startsWith('customer-display')) return;
      const normalizedHash = rawHash === 'yalak' ? 'orders' : rawHash;
      if (isCurrentShopSuspended) {
        if (typeof window !== 'undefined') {
          window.location.hash = '';
        }
        setRouteGuardNotice({
          isVisible: true,
          attemptedTab: rawHash,
          message: 'حظر أمني: حساب المشغل متوقف حالياً ولا يمكن الوصول للأقسام الداخلية.'
        });
        return;
      }
      if (isTabAllowedWithFeatures(normalizedHash, shop, activeWorkshopType)) {
        const nextTab = normalizedHash as AppTab;
        if (rawHash === 'yalak' && typeof window !== 'undefined') {
          window.history.replaceState(null, '', '#orders');
        }
        const currentActive = activeTabRef.current;
        if (typeof window !== 'undefined' && nextTab !== currentActive) {
          saveTabScrollPosition(currentActive, window.scrollY, shop?.id);
        }
        setNavDirection(resolveTabDirection(currentActive, nextTab));
        startTransition(() => {
          setActiveTab(nextTab);
        });
        setRouteGuardNotice(null);
      } else {
        // Direct URL / hash tampering intercepted by Route Guard
        const label = getTabDisplayLabel(rawHash as AppTab, activeWorkshopType);
        const fallbackTab = getDefaultTabForUser(currentUser, shop, activeWorkshopType);
        setRouteGuardNotice({
          isVisible: true,
          attemptedTab: rawHash,
          message: `تنبيه وصول: قسم "${label}" غير متاح أو غير مصرح به لحسابك الحالي.`
        });
        if (typeof window !== 'undefined') {
          window.location.hash = fallbackTab;
        }
        setNavDirection(resolveTabDirection(activeTabRef.current, fallbackTab));
        startTransition(() => {
          setActiveTab(fallbackTab);
        });
      }
    };

    window.addEventListener('hashchange', handleHashSync);
    return () => window.removeEventListener('hashchange', handleHashSync);
  }, [activeWorkshopType, currentUser, isCurrentShopSuspended, isTabAllowedWithFeatures, resolveTabDirection, shop]);

  // Auto-correct activeTab & open feature modals if workshopType, staff permissions, or feature flags change dynamically
  useEffect(() => {
    if (activeTab !== 'admin' && !isTabAllowedWithFeatures(activeTab, shop, activeWorkshopType)) {
      const label = getTabDisplayLabel(activeTab, activeWorkshopType);
      const fallbackTab = getDefaultTabForUser(currentUser, shop, activeWorkshopType);
      if (fallbackTab !== activeTab) {
        setActiveTab(fallbackTab);
        if (typeof window !== 'undefined') {
          window.history.replaceState(null, '', `#${fallbackTab}`);
        }
      }
      setRouteGuardNotice({
        isVisible: true,
        attemptedTab: activeTab,
        message: currentUser && !canUserAccessTab(currentUser, activeTab)
          ? `تم توجيهك تلقائياً وفق صلاحيات حسابك (${currentUser.name}).`
          : `تم تحديث صلاحيات الباقة: قسم "${label}" غير مفعّل لمشغلك الحالي.`
      });
    }
    if (isSmartAssistantOpen && !isShopFeatureEnabled(shop, 'tailorGuide')) {
      setIsSmartAssistantOpen(false);
    }
  }, [activeWorkshopType, activeTab, currentUser, isTabAllowedWithFeatures, shop, isSmartAssistantOpen]);

  // Offline-First Phase 1: safe non-destructive migration to ghorzah_local_db_v1
  // and graceful listener for browser storage quota/error events (zero UI redesign).
  useEffect(() => {
    installPhase1InspectionHandle();
    const detachStorageError = attachStorageErrorListener(({ isQuotaExceeded, message }) => {
      toast.error(
        isQuotaExceeded ? 'امتلاء مساحة التخزين المحلي' : 'تنبيه حفظ البيانات محلياً',
        message
      );
    });

    const idleWin = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let cancelled = false;
    const startMigration = () => {
      if (cancelled) return;
      void runSafePhase1Migration();
    };

    let idleId: number | null = null;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    if (typeof idleWin.requestIdleCallback === 'function') {
      idleId = idleWin.requestIdleCallback(startMigration, { timeout: 2500 });
    } else {
      timeoutId = setTimeout(startMigration, 800);
    }

    return () => {
      cancelled = true;
      detachStorageError();
      if (idleId !== null && typeof idleWin.cancelIdleCallback === 'function') {
        idleWin.cancelIdleCallback(idleId);
      }
      if (timeoutId !== null) clearTimeout(timeoutId);
    };
  }, []);

  // URL Param & Route Isolation Guard: Prevents unauthorized direct workshop switching via query/hash
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const targetWId = urlParams.get('workshopId') || urlParams.get('shopId');
      if (targetWId && targetWId !== shop.id) {
        const access = validateWorkshopAccess(targetWId);
        if (!access.authorized) {
          recordAccessViolation(targetWId, `محاولة غير مصرح بها لتبديل المشغل عبر معلمات الرابط URL: ${targetWId}`);
          setRouteGuardNotice({
            isVisible: true,
            attemptedTab: 'url_access_violation',
            message: `حظر أمني: غير مصرح لك بالوصول المباشر لسجلات المشغل (${targetWId}). تم تثبيت الجلسة على مشغلك المعتمد.`
          });
          const cleanSearch = new URLSearchParams(window.location.search);
          cleanSearch.delete('workshopId');
          cleanSearch.delete('shopId');
          const cleanQuery = cleanSearch.toString() ? `?${cleanSearch.toString()}` : '';
          window.history.replaceState(null, '', `${window.location.pathname}${cleanQuery}${window.location.hash}`);
        }
      }
    } catch {
      // Safe fallback
    }
  }, [shop.id]);

  // Multi-Branch state (#81) & Family Groups count (#33)
  const [workshopBranches, setWorkshopBranches] = useState<WorkshopBranch[]>(() =>
    getWorkshopBranches(shop)
  );
  const [activeBranchId, setActiveBranchIdState] = useState<string>(() =>
    getActiveBranchId(shop.id)
  );
  const [familyGroupsCount, setFamilyGroupsCount] = useState<number>(
    () => getFamilyGroups(shop.id).length
  );

  useEffect(() => {
    const syncBranches = () => {
      const list = getWorkshopBranches(shop);
      setWorkshopBranches(list);
      const savedActive = getActiveBranchId(shop.id);
      if (savedActive !== 'all' && !list.some((b) => b.id === savedActive)) {
        setActiveBranchId(shop.id, 'all');
        setActiveBranchIdState('all');
      } else {
        setActiveBranchIdState(savedActive);
      }
    };
    syncBranches();
    window.addEventListener(BRANCHES_CHANGE_EVENT, syncBranches);
    return () => window.removeEventListener(BRANCHES_CHANGE_EVENT, syncBranches);
  }, [shop]);

  useEffect(() => {
    const syncGroups = () => setFamilyGroupsCount(getFamilyGroups(shop.id).length);
    syncGroups();
    window.addEventListener(FAMILY_GROUPS_CHANGE_EVENT, syncGroups);
    return () => window.removeEventListener(FAMILY_GROUPS_CHANGE_EVENT, syncGroups);
  }, [shop.id]);

  const activeBranchObj = useMemo(
    () => workshopBranches.find((b) => b.id === activeBranchId) || null,
    [workshopBranches, activeBranchId]
  );

  const handleSelectBranch = useCallback(
    (branchId: string) => {
      setActiveBranchId(shop.id, branchId);
      setActiveBranchIdState(branchId);
    },
    [shop.id]
  );

  // Save changes to orders (auto-stamps newly created orders with active branch when scoped)
  const handleUpdateOrders = (newOrders: Order[]) => {
    let stampedOrders = newOrders;
    if (activeBranchId !== 'all' && activeBranchObj) {
      const prevIds = new Set(orders.map((o) => o.id));
      stampedOrders = newOrders.map((o) =>
        !prevIds.has(o.id) && !o.branchId
          ? { ...o, branchId: activeBranchObj.id, branchName: activeBranchObj.name }
          : o
      );
    }
    setOrders(stampedOrders);
    saveOrders(stampedOrders);
  };

  // Save changes to clients (auto-stamps newly created clients with active branch when scoped)
  const handleUpdateClients = (newClients: Client[]) => {
    let stampedClients = newClients;
    if (activeBranchId !== 'all' && activeBranchObj) {
      const prevIds = new Set(clients.map((c) => c.id));
      stampedClients = newClients.map((c) =>
        !prevIds.has(c.id) && !c.branchId
          ? { ...c, branchId: activeBranchObj.id }
          : c
      );
    }
    setClients(stampedClients);
    saveClients(stampedClients);
  };

  // Save changes to fabrics
  const handleUpdateFabrics = (newFabrics: InventoryFabric[]) => {
    setFabrics(newFabrics);
    saveInventoryFabrics(newFabrics);
  };

  // Full workshop records across all branches (used for owner branch comparison)
  const allWorkshopThobeOrders = useMemo(() => {
    return filterTenantOrders(orders, shop);
  }, [orders, shop]);

  const allWorkshopThobeClients = useMemo(() => {
    return filterTenantClients(clients, allWorkshopThobeOrders, shop);
  }, [clients, allWorkshopThobeOrders, shop]);

  // Branch-scoped active records (returns all branches when activeBranchId === 'all')
  const workshopThobeOrders = useMemo(() => {
    if (activeBranchId === 'all') return allWorkshopThobeOrders;
    return allWorkshopThobeOrders.filter((o) => matchesBranchScope(o, activeBranchId));
  }, [allWorkshopThobeOrders, activeBranchId]);

  const workshopThobeClients = useMemo(() => {
    if (activeBranchId === 'all') return allWorkshopThobeClients;
    return allWorkshopThobeClients.filter((c) => matchesBranchScope(c, activeBranchId));
  }, [allWorkshopThobeClients, activeBranchId]);

  const workshopThobeFabrics = useMemo(() => {
    return fabrics.filter(f => f.workshopId === shop.id && !isNecktieFabric(f));
  }, [fabrics, shop.id]);

  const resolvedModalFabrics = useMemo(() => {
    return fabrics.filter(f => f.workshopId === shop.id && !isNecktieFabric(f));
  }, [shop.id, fabrics]);

  const activeWorkshopOrders = workshopThobeOrders;
  const scopedWorkshopOrders = useMemo(
    () => filterOrdersForStaffUser(activeWorkshopOrders, currentUser, shop.id),
    [activeWorkshopOrders, currentUser, shop.id]
  );
  const activeWorkshopClients = workshopThobeClients;

  const handleBatchUpdateOrderStatus = useCallback(
    (orderIds: string[], status: OrderStatus) => {
      if (!orderIds || orderIds.length === 0) return;
      const idSet = new Set(orderIds);
      const now = new Date().toISOString();
      const updated = orders.map((o) => {
        if (!idSet.has(o.id) || o.status === status || o.status === 'cancelled') return o;
        return {
          ...o,
          status,
          updatedAt: now,
          statusHistory: [
            ...(o.statusHistory || []),
            {
              id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              status,
              timestamp: now,
              changedBy: currentUser?.name || shop.ownerName || 'إدارة المشغل',
              notes: 'تحديث جماعي ضمن مجموعة العائلة',
            },
          ],
        };
      });
      handleUpdateOrders(updated);
    },
    [orders, currentUser?.name, shop.ownerName]
  );

  // Thobe-specific action handlers (High-Parity Architecture)
  const activeSelectedThobeOrder = useMemo(() => {
    if (!selectedThobeOrderForDetail) return null;
    return orders.find(o => o.id === selectedThobeOrderForDetail.id) || selectedThobeOrderForDetail;
  }, [orders, selectedThobeOrderForDetail]);

  const ensureCanCreateNewOrder = useCallback((countToAdd = 1): boolean => {
    const quota = checkMonthlyOrderQuota(orders, shop, countToAdd);
    if (!quota.allowed) {
      toast.error('تم بلوغ الحد الشهري للطلبات', `${quota.message} يرجى التواصل مع إدارة المنصة لتعديل الباقة.`);
      return false;
    }
    return true;
  }, [orders, shop]);

  const ensureProductTypeEnabledForCreate = useCallback((productType: OrderProductType): boolean => {
    if (!isProductTypeEnabled(shop, productType)) {
      toast.error(
        'نوع التفصيل غير مفعّل',
        `نوع "${getProductTypeLabel(productType)}" غير متاح ضمن أنواع التفصيل المفعّلة لهذا المشغل. يمكن لإدارة المنصة فقط تعديل الأنواع المتاحة.`
      );
      return false;
    }
    return true;
  }, [shop]);

  const handleOpenNewThobeOrder = (client?: Client) => {
    if (!ensureProductTypeEnabledForCreate('thobe')) return;
    if (!ensureCanCreateNewOrder(1)) return;
    setOrderToEditForThobe(null);
    setTemplateOrderForThobe(null);
    setThobeInitialDesign(null);
    setThobeAssistantPrefill(null);
    setPreselectedClientForThobeOrder(client || null);
    setIsThobeOrderWizardOpen(true);
  };

  const handleOpenThobeOrderWithStudioDesign = (design: ThobeDesignOptions) => {
    if (!ensureProductTypeEnabledForCreate('thobe')) return;
    if (!ensureCanCreateNewOrder(1)) return;
    setOrderToEditForThobe(null);
    setTemplateOrderForThobe(null);
    setPreselectedClientForThobeOrder(null);
    setThobeAssistantPrefill(null);
    setThobeInitialDesign(design);
    setIsThobeOrderWizardOpen(true);
  };

  const handleEditThobeOrder = (order: Order) => {
    try {
      assertOrderAccess(order, shop, 'تعديل طلب الثوب');
      setTemplateOrderForThobe(null);
      setThobeInitialDesign(null);
      setThobeAssistantPrefill(null);
      setOrderToEditForThobe(order);
      setPreselectedClientForThobeOrder(null);
      setIsThobeOrderWizardOpen(true);
    } catch (err: any) {
      setRouteGuardNotice({
        isVisible: true,
        attemptedTab: 'orders',
        message: err?.message || 'غير مصرح بالوصول لهذا الطلب'
      });
    }
  };

  const handleOpenNewYalakOrder = (client?: Client) => {
    if (!ensureProductTypeEnabledForCreate('yalak')) return;
    if (!ensureCanCreateNewOrder(1)) return;
    setYalakOrderToEdit(null);
    setYalakRepeatOrder(null);
    setYalakInitialDesign(null);
    setYalakPreselectedClient(client || null);
    setIsYalakOrderModalOpen(true);
  };

  const handleOpenYalakOrderWithStudioDesign = (design: YalakDesignDetails) => {
    if (!ensureProductTypeEnabledForCreate('yalak')) return;
    if (!ensureCanCreateNewOrder(1)) return;
    setYalakOrderToEdit(null);
    setYalakRepeatOrder(null);
    setYalakPreselectedClient(null);
    setYalakInitialDesign(design);
    setIsYalakOrderModalOpen(true);
  };

  const handleOpenNewShirtOrder = (client?: Client) => {
    if (!ensureProductTypeEnabledForCreate('shirt')) return;
    if (!ensureCanCreateNewOrder(1)) return;
    setShirtOrderToEdit(null);
    setShirtRepeatOrder(null);
    setShirtInitialDesign(null);
    setShirtPreselectedClient(client || null);
    setIsShirtOrderModalOpen(true);
  };

  const handleOpenShirtOrderWithStudioDesign = (design: ShirtDesignDetails) => {
    if (!ensureProductTypeEnabledForCreate('shirt')) return;
    if (!ensureCanCreateNewOrder(1)) return;
    setShirtOrderToEdit(null);
    setShirtRepeatOrder(null);
    setShirtPreselectedClient(null);
    setShirtInitialDesign(design);
    setIsShirtOrderModalOpen(true);
  };

  const handleOpenNewPantsOrder = (client?: Client) => {
    if (!ensureProductTypeEnabledForCreate('pants')) return;
    if (!ensureCanCreateNewOrder(1)) return;
    setPantsOrderToEdit(null);
    setPantsRepeatOrder(null);
    setPantsInitialDesign(null);
    setPantsPreselectedClient(client || null);
    setIsPantsOrderModalOpen(true);
  };

  const handleOpenPantsOrderWithStudioDesign = (design: PantsDesignDetails) => {
    if (!ensureProductTypeEnabledForCreate('pants')) return;
    if (!ensureCanCreateNewOrder(1)) return;
    setPantsOrderToEdit(null);
    setPantsRepeatOrder(null);
    setPantsPreselectedClient(null);
    setPantsInitialDesign(design);
    setIsPantsOrderModalOpen(true);
  };

  const handleOpenNewSuitOrder = (client?: Client) => {
    if (!ensureProductTypeEnabledForCreate('suit')) return;
    if (!ensureCanCreateNewOrder(1)) return;
    setSuitOrderToEdit(null);
    setSuitRepeatOrder(null);
    setSuitInitialDesign(null);
    setSuitPreselectedClient(client || null);
    setIsSuitOrderModalOpen(true);
  };

  const handleOpenSuitOrderWithStudioDesign = (design: SuitOrderDetails) => {
    if (!ensureProductTypeEnabledForCreate('suit')) return;
    if (!ensureCanCreateNewOrder(1)) return;
    setSuitOrderToEdit(null);
    setSuitRepeatOrder(null);
    setSuitPreselectedClient(null);
    setSuitInitialDesign(design);
    setIsSuitOrderModalOpen(true);
  };

  const handleOpenNewGraduationOrder = (client?: Client) => {
    if (!ensureCanCreateNewOrder(1)) return;
    setGraduationOrderToEdit(null);
    setGraduationPreselectedClient(client || null);
    setIsGraduationOrderModalOpen(true);
  };

  const handleOpenCombinedOrder = (client?: Client) => {
    if (!hasCombinableProductTypes(shop)) {
      toast.error(
        'الطلب المشترك غير متاح',
        'يتطلب الطلب المشترك تفعيل نوعين على الأقل من القطع (الثوب، اليلق، القميص، البنطال) في إعدادات المشغل.'
      );
      return;
    }
    if (!ensureCanCreateNewOrder(2)) return;
    setCombinedPreselectedClient(client || null);
    setIsCombinedOrderModalOpen(true);
  };

  const handleRepeatThobeOrder = (order: Order) => {
    try {
      assertOrderAccess(order, shop, 'إعادة تفصيل الطلب');
      if (isNecktieOrder(order)) {
        toast.info(
          'طلب كرفتة قديم',
          'تم دمج خيار الكرفتة والإكسسوارات داخل طلب البدلة وطلب التفصيل العام (المزيد: إضافة كرفتة / إكسسوار).'
        );
        return;
      }
      const productType = resolveOrderProductType(order);
      if (!isProductTypeEnabled(shop, productType)) {
        toast.error(
          'نوع التفصيل غير مفعّل',
          `لا يمكن إعادة تفصيل طلب جديد من نوع "${getProductTypeLabel(productType)}" لأنه غير مفعّل حالياً لهذا المشغل، مع بقاء الطلب القديم متاحاً للعرض والفوترة.`
        );
        return;
      }
      if (!ensureCanCreateNewOrder(1)) return;
      if (isYalakOrder(order)) {
        setYalakOrderToEdit(null);
        setYalakPreselectedClient(null);
        setYalakInitialDesign(null);
        setYalakRepeatOrder(order);
        setIsYalakOrderModalOpen(true);
        return;
      }
      if (isShirtOrder(order)) {
        setShirtOrderToEdit(null);
        setShirtPreselectedClient(null);
        setShirtInitialDesign(null);
        setShirtRepeatOrder(order);
        setIsShirtOrderModalOpen(true);
        return;
      }
      if (isPantsOrder(order)) {
        setPantsOrderToEdit(null);
        setPantsPreselectedClient(null);
        setPantsInitialDesign(null);
        setPantsRepeatOrder(order);
        setIsPantsOrderModalOpen(true);
        return;
      }
      if (isSuitOrder(order)) {
        setSuitOrderToEdit(null);
        setSuitPreselectedClient(null);
        setSuitInitialDesign(null);
        setSuitRepeatOrder(order);
        setIsSuitOrderModalOpen(true);
        return;
      }
      setOrderToEditForThobe(null);
      setPreselectedClientForThobeOrder(null);
      setThobeInitialDesign(null);
      setTemplateOrderForThobe(order);
      setIsThobeOrderWizardOpen(true);
    } catch (err: any) {
      setRouteGuardNotice({
        isVisible: true,
        attemptedTab: 'orders',
        message: err?.message || 'غير مصرح بالوصول لهذا الطلب'
      });
    }
  };

  const handleViewThobeOrderDetail = (order: Order) => {
    try {
      assertOrderAccess(order, shop, 'عرض تفاصيل الطلب');
      if (order.orderCategory === 'graduation' || Boolean(order.graduationDetails)) {
        setSelectedGraduationOrderForDetail(order);
        setIsGraduationDetailOpen(true);
        return;
      }
      setSelectedThobeOrderForDetail(order);
      setIsThobeOrderDetailOpen(true);
    } catch (err: any) {
      setRouteGuardNotice({
        isVisible: true,
        attemptedTab: 'orders',
        message: err?.message || 'غير مصرح بالوصول لهذا الطلب'
      });
    }
  };

  const handleViewLinkedOrderById = (linkedId: string) => {
    const linked = orders.find(o => o.id === linkedId);
    if (linked) {
      handleViewThobeOrderDetail(linked);
    } else {
      toast.info('الطلب المرتبط غير موجود في السجل الحالي');
    }
  };

  const handleAdvanceThobeOrderStatus = (orderId: string) => {
    const current = orders.find(o => o.id === orderId);
    if (!current) return;
    const next = getNextThobeStatus(current.status);
    if (next) {
      handleUpdateOrderStatus(orderId, next);
    }
  };

  const recentOrderSaveRef = useRef<{ fingerprint: string; ts: number } | null>(null);

  const handleSaveThobeOrder = async (orderData: Partial<Order>) => {
    const liveOrders = getOrders();
    const ordersSource = liveOrders.length > 0 || orders.length === 0 ? liveOrders : orders;
    const existingOrder = orderData.id ? ordersSource.find(o => o.id === orderData.id) : null;
    const isExisting = Boolean(existingOrder);

    const todayIso = new Date().toISOString().slice(0, 10);
    const orderDate = orderData.receivedDate || existingOrder?.receivedDate || todayIso;
    const resolvedDeliveryDate =
      orderData.deliveryDate || existingOrder?.deliveryDate || addDaysToIsoDate(orderDate, 7);
    const dateValidation = validateOrderDates(
      orderDate,
      resolvedDeliveryDate,
      orderData.fittingDate || existingOrder?.fittingDate
    );
    if (!dateValidation.valid) {
      toast.error('خطأ في تواريخ الطلب', dateValidation.error || 'تاريخ التسليم لا يمكن أن يسبق تاريخ الاستلام');
      return;
    }

    if (!isExisting) {
      const fp = [
        'thobe',
        orderData.clientId || orderData.customerId || '',
        (orderData.clientPhone || '').trim(),
        (orderData.clientName || '').trim(),
        Number(orderData.totalPrice) || 0,
        orderData.inventoryFabricId || '',
        Number(orderData.inventoryUsedQuantity ?? orderData.fabricMeters ?? 0),
        resolvedDeliveryDate,
      ].join('|');
      const now = Date.now();
      if (
        !orderData.id &&
        recentOrderSaveRef.current &&
        recentOrderSaveRef.current.fingerprint === fp &&
        now - recentOrderSaveRef.current.ts < 2000
      ) {
        return;
      }
      recentOrderSaveRef.current = { fingerprint: fp, ts: now };

      try {
        assertProductTypeEnabledForNewOrder(shop, 'thobe', null);
      } catch (err: any) {
        toast.error('غير مسموح بإنشاء الطلب', err?.message || 'نوع الثوب غير مفعّل لهذا المشغل');
        return;
      }
      if (!ensureCanCreateNewOrder(1)) {
        return;
      }
    }

    const nextStatus = (orderData.status as OrderStatus) || existingOrder?.status || 'received';
    if (
      nextStatus !== 'cancelled' &&
      !existingOrder?.isFabricScrapped &&
      orderData.fabricSource === 'inventory' &&
      orderData.inventoryFabricId
    ) {
      const stockValidation = validateBatchFabricAndColorStock(
        [
          {
            id: existingOrder?.id || orderData.id,
            orderNumber: orderData.orderNumber || existingOrder?.orderNumber,
            status: nextStatus,
            fabricSource: orderData.fabricSource,
            inventoryFabricId: orderData.inventoryFabricId,
            inventoryFabricColorId: orderData.inventoryFabricColorId,
            inventoryFabricColorName: orderData.inventoryFabricColorName,
            fabricColor: orderData.fabricColor,
            inventoryUsedQuantity: orderData.inventoryUsedQuantity,
            fabricMeters: orderData.fabricMeters,
            fallbackMeters: 3.5,
          },
        ],
        ordersSource,
        getStoredFabrics(shop.id)
      );
      if (!stockValidation.valid) {
        toast.error(
          stockValidation.errorTitle || 'رصيد القماش غير كافٍ',
          stockValidation.errorMessage || 'تعذر التحقق من رصيد القماش واللون المحدد.'
        );
        return;
      }
    }

    const cleanTotal = Math.max(0, parseFloat((Number(orderData.totalPrice) || 0).toFixed(2)));
    const cleanDeposit = Math.min(cleanTotal, Math.max(0, parseFloat((Number(orderData.deposit) || 0).toFixed(2))));

    const requestedCustomerId = orderData.customerId || orderData.clientId;
    const clientName = orderData.clientName || 'عميل جديد';
    const clientPhone = orderData.clientPhone || '';

    // Reuse existing client matched by ID or normalized phone to prevent duplicate clients
    const existingClient = findMatchingClient(clients, shop.id, requestedCustomerId, clientPhone);
    const customerId = existingClient?.id || requestedCustomerId || `cli-${Date.now()}`;
    if (!existingClient) {
      const newClientObj: Client = {
        id: customerId,
        workshopId: shop.id,
        workshopType: 'thobe',
        name: clientName,
        phone: clientPhone,
        category: 'thobe',
        city: shop.city || '',
        notes: orderData.notes || '',
        measurements: orderData.measurements || {
          unit: 'cm',
          category: 'thobe'
        },
        createdAt: todayIso
      };
      handleUpdateClients([newClientObj, ...clients]);
    } else if (orderData.measurements) {
      const updatedClient: Client = {
        ...existingClient,
        measurements: orderData.measurements
      };
      handleUpdateClients(clients.map(c => c.id === existingClient.id ? updatedClient : c));
    }

    const targetOrderId = orderData.id || `ord-th-${Date.now()}`;
    const initialPaymentMethod = orderData.paymentMethod || existingOrder?.paymentMethod || 'cash';

    // Manage inventory fabric deduction & stock movement log without duplicate deductions
    const wasActiveDeducted = Boolean(
      existingOrder &&
      existingOrder.status !== 'cancelled' &&
      !existingOrder.isFabricScrapped &&
      existingOrder.fabricSource === 'inventory' &&
      existingOrder.inventoryFabricId &&
      existingOrder.inventoryDeducted !== false
    );
    const willBeActiveDeducted = Boolean(
      nextStatus !== 'cancelled' &&
      !existingOrder?.isFabricScrapped &&
      orderData.fabricSource === 'inventory' &&
      orderData.inventoryFabricId
    );
    const requestedQty = roundQty(
      Number(orderData.inventoryUsedQuantity ?? orderData.fabricMeters ?? 3.5)
    );
    const newColorId = orderData.inventoryFabricColorId;
    const newColorName = orderData.inventoryFabricColorName || orderData.fabricColor;

    if (!wasActiveDeducted && willBeActiveDeducted && orderData.inventoryFabricId) {
      const mvRes = recordThobeFabricMovement({
        workshopId: shop.id,
        fabricId: orderData.inventoryFabricId,
        colorId: newColorId,
        colorName: newColorName,
        type: 'order_consumption',
        quantity: requestedQty,
        reason: isExisting
          ? `خصم قماش للطلب ${existingOrder?.orderNumber || targetOrderId}`
          : `تفصيل طلب جديد رقم ${orderData.orderNumber || targetOrderId}`,
        performedBy: currentUser?.name || shop.ownerName || 'معلم التفصيل',
        orderId: targetOrderId,
        orderNumber: orderData.orderNumber || existingOrder?.orderNumber || targetOrderId
      });
      if (!mvRes.success) {
        toast.error('تعذر خصم القماش من المخزون', mvRes.error || 'الرصيد غير كافٍ');
        return;
      }
      setFabrics(getStoredFabrics());
    } else if (wasActiveDeducted && !willBeActiveDeducted && existingOrder?.inventoryFabricId) {
      const oldQty = roundQty(
        Number(existingOrder.inventoryUsedQuantity ?? existingOrder.fabricMeters ?? 0)
      );
      if (oldQty > 0) {
        recordThobeFabricMovement({
          workshopId: shop.id,
          fabricId: existingOrder.inventoryFabricId,
          colorId: existingOrder.inventoryFabricColorId,
          colorName: existingOrder.inventoryFabricColorName || existingOrder.fabricColor,
          type: 'return',
          quantity: oldQty,
          reason:
            nextStatus === 'cancelled'
              ? `استرجاع قماش لإلغاء الطلب ${existingOrder.orderNumber || targetOrderId}`
              : `استرجاع قماش لتغيير المصدر إلى قماش العميل في الطلب ${existingOrder.orderNumber || targetOrderId}`,
          performedBy: currentUser?.name || shop.ownerName || 'معلم التفصيل',
          orderId: targetOrderId,
          orderNumber: existingOrder.orderNumber || targetOrderId
        });
        setFabrics(getStoredFabrics());
      }
    } else if (wasActiveDeducted && willBeActiveDeducted && existingOrder?.inventoryFabricId && orderData.inventoryFabricId) {
      const oldFabId = existingOrder.inventoryFabricId;
      const oldQty = roundQty(
        Number(existingOrder.inventoryUsedQuantity ?? existingOrder.fabricMeters ?? 0)
      );
      const oldColorId = existingOrder.inventoryFabricColorId;
      const oldColorName = existingOrder.inventoryFabricColorName || existingOrder.fabricColor;

      if (oldFabId !== orderData.inventoryFabricId) {
        const mvNew = recordThobeFabricMovement({
          workshopId: shop.id,
          fabricId: orderData.inventoryFabricId,
          colorId: newColorId,
          colorName: newColorName,
          type: 'order_consumption',
          quantity: requestedQty,
          reason: `خصم قماش بديل للطلب ${existingOrder.orderNumber || targetOrderId}`,
          performedBy: currentUser?.name || shop.ownerName || 'معلم التفصيل',
          orderId: targetOrderId,
          orderNumber: existingOrder.orderNumber || targetOrderId
        });
        if (!mvNew.success) {
          toast.error('تعذر خصم القماش البديل', mvNew.error || 'الرصيد غير كافٍ');
          return;
        }
        if (oldQty > 0) {
          recordThobeFabricMovement({
            workshopId: shop.id,
            fabricId: oldFabId,
            colorId: oldColorId,
            colorName: oldColorName,
            type: 'return',
            quantity: oldQty,
            reason: `استرجاع قماش لتغيير الصنف في الطلب ${existingOrder.orderNumber || targetOrderId}`,
            performedBy: currentUser?.name || shop.ownerName || 'معلم التفصيل',
            orderId: targetOrderId,
            orderNumber: existingOrder.orderNumber || targetOrderId
          });
        }
        setFabrics(getStoredFabrics());
      } else {
        const targetFab = getStoredFabrics(shop.id).find((f) => f.id === oldFabId);
        const isPerColorFab = targetFab && resolveFabricColorTrackingMode(targetFab) === 'per_color';
        const oldMatchedColor = targetFab ? findFabricColorMatch(targetFab, oldColorId, oldColorName) : undefined;
        const newMatchedColor = targetFab ? findFabricColorMatch(targetFab, newColorId, newColorName) : undefined;
        const colorChanged = Boolean(
          isPerColorFab &&
            ((oldMatchedColor?.id || newMatchedColor?.id)
              ? oldMatchedColor?.id !== newMatchedColor?.id
              : normalizeColorNameKey(oldColorName) !== normalizeColorNameKey(newColorName))
        );

        if (colorChanged) {
          const mvNewColor = recordThobeFabricMovement({
            workshopId: shop.id,
            fabricId: orderData.inventoryFabricId,
            colorId: newColorId,
            colorName: newColorName,
            type: 'order_consumption',
            quantity: requestedQty,
            reason: `خصم اللون الجديد للطلب ${existingOrder.orderNumber || targetOrderId}`,
            performedBy: currentUser?.name || shop.ownerName || 'معلم التفصيل',
            orderId: targetOrderId,
            orderNumber: existingOrder.orderNumber || targetOrderId
          });
          if (!mvNewColor.success) {
            toast.error('تعذر خصم رصيد اللون الجديد', mvNewColor.error || 'الرصيد غير كافٍ');
            return;
          }
          if (oldQty > 0) {
            recordThobeFabricMovement({
              workshopId: shop.id,
              fabricId: oldFabId,
              colorId: oldColorId,
              colorName: oldColorName,
              type: 'return',
              quantity: oldQty,
              reason: `استرجاع لون قماش عند تعديل اللون في الطلب ${existingOrder.orderNumber || targetOrderId}`,
              performedBy: currentUser?.name || shop.ownerName || 'معلم التفصيل',
              orderId: targetOrderId,
              orderNumber: existingOrder.orderNumber || targetOrderId
            });
          }
          setFabrics(getStoredFabrics());
        } else {
          const delta = requestedQty - oldQty;
          if (delta > 0.0001) {
            const mvDelta = recordThobeFabricMovement({
              workshopId: shop.id,
              fabricId: oldFabId,
              colorId: newColorId ?? oldColorId,
              colorName: newColorName || oldColorName,
              type: 'order_consumption',
              quantity: roundQty(delta),
              reason: `زيادة استهلاك قماش للطلب ${existingOrder.orderNumber || targetOrderId}`,
              performedBy: currentUser?.name || shop.ownerName || 'معلم التفصيل',
              orderId: targetOrderId,
              orderNumber: existingOrder.orderNumber || targetOrderId
            });
            if (!mvDelta.success) {
              toast.error('تعذر خصم الزيادة من المخزون', mvDelta.error || 'الرصيد غير كافٍ');
              return;
            }
            setFabrics(getStoredFabrics());
          } else if (delta < -0.0001) {
            recordThobeFabricMovement({
              workshopId: shop.id,
              fabricId: oldFabId,
              colorId: oldColorId ?? newColorId,
              colorName: oldColorName || newColorName,
              type: 'return',
              quantity: roundQty(Math.abs(delta)),
              reason: `استرجاع فائض قماش من الطلب ${existingOrder.orderNumber || targetOrderId}`,
              performedBy: currentUser?.name || shop.ownerName || 'معلم التفصيل',
              orderId: targetOrderId,
              orderNumber: existingOrder.orderNumber || targetOrderId
            });
            setFabrics(getStoredFabrics());
          }
        }
      }
    }

    // Payments normalization
    let mappedPayments: OrderPaymentRecord[] = [];
    if (Array.isArray(orderData.payments) && orderData.payments.length > 0) {
      mappedPayments = orderData.payments.map((p, idx) => ({
        ...p,
        id: p.id || `pay-${targetOrderId}-${idx}`,
        orderId: targetOrderId,
        amount: Math.max(0, parseFloat((Number(p.amount) || 0).toFixed(2))),
        date: p.date || orderDate,
        paymentMethod: p.paymentMethod || initialPaymentMethod,
        recordedBy: p.recordedBy || currentUser?.name || shop.ownerName || 'محاسب المشغل',
        createdAt: p.createdAt || `${orderDate} 10:00`
      }));
    } else if (cleanDeposit > 0) {
      mappedPayments = [{
        id: `pay-init-${targetOrderId}`,
        orderId: targetOrderId,
        amount: cleanDeposit,
        date: orderDate,
        paymentMethod: initialPaymentMethod,
        recordedBy: currentUser?.name || shop.ownerName || 'محاسب المشغل',
        note: 'العربون الافتتاحي عند تسجيل الطلب',
        createdAt: `${orderDate} 10:00`
      }];
    }

    const totalPaid = parseFloat(mappedPayments.reduce((s, p) => s + p.amount, 0).toFixed(2));
    const cleanRemaining = Math.max(0, parseFloat((cleanTotal - totalPaid).toFixed(2)));

    const trackingToken = ensureOrderTrackingToken(existingOrder || orderData);
    const statusHistory = existingOrder
      ? existingOrder.status !== nextStatus
        ? appendStatusHistory(existingOrder.statusHistory, nextStatus)
        : existingOrder.statusHistory && existingOrder.statusHistory.length > 0
          ? existingOrder.statusHistory
          : buildInitialStatusHistory({ id: targetOrderId, status: nextStatus, receivedDate: existingOrder.receivedDate || orderDate })
      : buildInitialStatusHistory({ id: targetOrderId, status: nextStatus, receivedDate: orderDate });

    const finalOrder: Order = {
      ...(existingOrder || {}),
      id: targetOrderId,
      orderNumber:
        orderData.orderNumber ||
        existingOrder?.orderNumber ||
        `TH-${1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000)}`,
      trackingToken,
      statusHistory,
      workshopId: shop.id,
      workshopType: 'thobe',
      customerId: customerId,
      clientId: customerId,
      clientName: clientName,
      clientPhone: clientPhone,
      garmentType: orderData.garmentType || existingOrder?.garmentType || 'thobe',
      category: 'thobe',
      thobeModel: orderData.thobeModel || existingOrder?.thobeModel || 'saudi_classic',
      thobeModelName: orderData.thobeModelName || existingOrder?.thobeModelName || 'ثوب رجالي',
      fabricSource: orderData.fabricSource || existingOrder?.fabricSource || 'client_provided',
      fabricDetails: orderData.fabricDetails || existingOrder?.fabricDetails || 'قماش زبدة فاخر',
      fabricType: orderData.fabricType || existingOrder?.fabricType,
      fabricColor: orderData.fabricColor || existingOrder?.fabricColor,
      fabricMeters: orderData.fabricMeters ?? existingOrder?.fabricMeters ?? 3.5,
      inventoryFabricId:
        orderData.fabricSource === 'inventory'
          ? orderData.inventoryFabricId ?? existingOrder?.inventoryFabricId
          : undefined,
      inventoryFabricName:
        orderData.fabricSource === 'inventory'
          ? orderData.inventoryFabricName ?? existingOrder?.inventoryFabricName
          : undefined,
      inventoryFabricColorId:
        orderData.fabricSource === 'inventory'
          ? orderData.inventoryFabricId &&
            existingOrder?.inventoryFabricId &&
            orderData.inventoryFabricId !== existingOrder.inventoryFabricId
            ? orderData.inventoryFabricColorId
            : orderData.inventoryFabricColorId ?? existingOrder?.inventoryFabricColorId
          : undefined,
      inventoryFabricColorName:
        orderData.fabricSource === 'inventory'
          ? orderData.inventoryFabricId &&
            existingOrder?.inventoryFabricId &&
            orderData.inventoryFabricId !== existingOrder.inventoryFabricId
            ? orderData.inventoryFabricColorName
            : orderData.inventoryFabricColorName ?? existingOrder?.inventoryFabricColorName
          : undefined,
      inventoryFabricColorHex:
        orderData.fabricSource === 'inventory'
          ? orderData.inventoryFabricId &&
            existingOrder?.inventoryFabricId &&
            orderData.inventoryFabricId !== existingOrder.inventoryFabricId
            ? orderData.inventoryFabricColorHex
            : orderData.inventoryFabricColorHex ?? existingOrder?.inventoryFabricColorHex
          : undefined,
      inventoryUsedQuantity:
        orderData.fabricSource === 'inventory'
          ? requestedQty
          : undefined,
      inventoryDeducted: existingOrder?.isFabricScrapped
        ? existingOrder.inventoryDeducted
        : willBeActiveDeducted,
      status: nextStatus,
      isUrgent: orderData.isUrgent !== undefined ? orderData.isUrgent : (existingOrder?.isUrgent || false),
      receivedDate: orderDate,
      fittingDate: orderData.fittingDate || existingOrder?.fittingDate,
      deliveryDate: resolvedDeliveryDate,
      totalPrice: cleanTotal,
      deposit: totalPaid,
      remainingPrice: cleanRemaining,
      paymentMethod: initialPaymentMethod,
      payments: mappedPayments,
      notes: orderData.notes !== undefined ? orderData.notes : (existingOrder?.notes || ''),
      measurements: orderData.measurements || existingOrder?.measurements,
      thobeDesign: (await import('./utils/thobeGeometry')).normalizeThobeDesign(
        orderData.thobeDesign || existingOrder?.thobeDesign,
        orderData.garmentType || existingOrder?.garmentType,
        (orderData.measurements || existingOrder?.measurements) as any
      ),
      createdAt: existingOrder?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const updatedOrdersList = isExisting
      ? ordersSource.map(o => o.id === targetOrderId ? finalOrder : o)
      : [finalOrder, ...ordersSource];

    handleUpdateOrders(updatedOrdersList);
    void syncSingleOrderTrackingToServer(finalOrder, shop);

    if (selectedThobeOrderForDetail?.id === targetOrderId) {
      setSelectedThobeOrderForDetail(finalOrder);
    }

    toast.success(
      isExisting ? 'تم حفظ تعديل طلب الثوب بنجاح' : 'تم تسجيل طلب الثوب الجديد بنجاح',
      `رقم الطلب: #${finalOrder.orderNumber} - ${finalOrder.clientName}`
    );

    setOrderToEditForThobe(null);
    setTemplateOrderForThobe(null);
    setThobeInitialDesign(null);
    setThobeAssistantPrefill(null);
    setIsThobeOrderWizardOpen(false);
  };

  const handleSaveOrderBatch = async (
    orderBatch: Partial<Order>[],
    clientHint?: { existingClientId?: string; name: string; phone: string },
    options?: { printAfterSave?: boolean }
  ) => {
    if (!orderBatch || orderBatch.length === 0) return;
    const liveOrders = getOrders();
    const ordersSource = liveOrders.length > 0 || orders.length === 0 ? liveOrders : orders;
    const todayIso = new Date().toISOString().slice(0, 10);

    // Date validation across every piece in the batch before touching clients/stock
    for (const item of orderBatch) {
      const ex = item.id ? ordersSource.find((o) => o.id === item.id) : undefined;
      const rec = item.receivedDate || ex?.receivedDate || todayIso;
      const del = item.deliveryDate || ex?.deliveryDate || addDaysToIsoDate(rec, 7);
      const dCheck = validateOrderDates(rec, del, item.fittingDate || ex?.fittingDate);
      if (!dCheck.valid) {
        toast.error('خطأ في تواريخ الطلب', dCheck.error || 'تاريخ التسليم لا يمكن أن يسبق تاريخ الاستلام');
        return;
      }
    }

    const newOrdersInBatch = orderBatch.filter((o) => !o.id || !ordersSource.some((ex) => ex.id === o.id)).length;
    if (newOrdersInBatch > 0) {
      const firstNew = orderBatch[0];
      const fp = [
        'batch',
        orderBatch.length,
        clientHint?.existingClientId || firstNew.clientId || '',
        (clientHint?.phone || firstNew.clientPhone || '').trim(),
        (clientHint?.name || firstNew.clientName || '').trim(),
        orderBatch.map((o) => `${Number(o.totalPrice) || 0}:${o.inventoryFabricId || ''}:${Number(o.inventoryUsedQuantity ?? o.fabricMeters ?? 0)}:${o.deliveryDate || ''}`).join(','),
      ].join('|');
      const now = Date.now();
      const hasMissingIds = orderBatch.some((o) => !o.id);
      if (
        hasMissingIds &&
        recentOrderSaveRef.current &&
        recentOrderSaveRef.current.fingerprint === fp &&
        now - recentOrderSaveRef.current.ts < 2000
      ) {
        return;
      }
      recentOrderSaveRef.current = { fingerprint: fp, ts: now };

      if (!ensureCanCreateNewOrder(newOrdersInBatch)) {
        return;
      }
    }
    try {
      orderBatch.forEach((orderData) => {
        const isExistingItem = Boolean(orderData.id && ordersSource.some((ex) => ex.id === orderData.id));
        if (!isExistingItem) {
          assertProductTypeEnabledForNewOrder(shop, resolveOrderProductType(orderData), null);
        }
      });
    } catch (err: any) {
      toast.error('غير مسموح بإنشاء الطلب', err?.message || 'أحد أنواع التفصيل في الطلب غير مفعّل لهذا المشغل');
      return;
    }

    // Pre-flight atomic inventory & per-color stock check across entire batch before touching client/orders/stock
    const batchCheckItems = orderBatch.map((item) => {
      const yFlag = isYalakOrder(item);
      const shFlag = !yFlag && isShirtOrder(item);
      const suFlag = !yFlag && !shFlag && isSuitOrder(item);
      const pnFlag = !yFlag && !shFlag && !suFlag && isPantsOrder(item);
      const fbMeters = suFlag
        ? item.suitDetails?.hasVest
          ? 4.1
          : 3.35
        : yFlag
        ? 1.5
        : shFlag
        ? 1.75
        : pnFlag
        ? 1.45
        : 3.5;
      const ex = item.id ? ordersSource.find((o) => o.id === item.id) : undefined;
      return {
        id: item.id,
        orderNumber: item.orderNumber || ex?.orderNumber,
        status: (item.status as OrderStatus) || ex?.status || 'received',
        fabricSource: ex?.isFabricScrapped ? undefined : (item.fabricSource || ex?.fabricSource),
        inventoryFabricId: item.inventoryFabricId,
        inventoryFabricColorId: item.inventoryFabricColorId,
        inventoryFabricColorName: item.inventoryFabricColorName,
        fabricColor: item.fabricColor,
        inventoryUsedQuantity: item.inventoryUsedQuantity,
        fabricMeters: item.fabricMeters,
        fallbackMeters: fbMeters,
      };
    });
    const currentWorkshopFabrics = getStoredFabrics(shop.id);
    const batchStockValidation = validateBatchFabricAndColorStock(
      batchCheckItems,
      ordersSource,
      currentWorkshopFabrics
    );
    if (!batchStockValidation.valid) {
      toast.error(
        batchStockValidation.errorTitle || 'رصيد القماش غير كافٍ للدفعة',
        batchStockValidation.errorMessage || 'يرجى مراجعة كميات الأقمشة والألوان المحددة.'
      );
      return;
    }

    const first = orderBatch[0];
    const resolvedName = (clientHint?.name || first.clientName || 'عميل جديد').trim();
    const resolvedPhone = (clientHint?.phone || first.clientPhone || '').trim();

    // 1. Resolve or create ONE client without duplication, preserving independent garment measurements
    const existingClient = findMatchingClient(
      clients,
      shop.id,
      clientHint?.existingClientId || first.clientId || first.customerId,
      resolvedPhone
    );
    const resolvedClientId = existingClient?.id || clientHint?.existingClientId || `cli-${Date.now()}`;

    const thobeMeasFromBatch = orderBatch.find((o) => !isYalakOrder(o) && !isShirtOrder(o) && !isPantsOrder(o) && !isSuitOrder(o) && o.measurements)?.measurements;
    const yalakMeasFromBatch = orderBatch.find((o) => isYalakOrder(o) && o.yalakMeasurements)?.yalakMeasurements;
    const shirtMeasFromBatch = orderBatch.find((o) => isShirtOrder(o) && o.shirtMeasurements)?.shirtMeasurements;
    const suitOrderFromBatch = orderBatch.find((o) => isSuitOrder(o) && o.suitDetails);
    const suitJacketMeasFromBatch = suitOrderFromBatch?.suitDetails?.jacket?.measurements;
    const suitVestMeasFromBatch = suitOrderFromBatch?.suitDetails?.hasVest
      ? suitOrderFromBatch.suitDetails.vest?.measurements
      : undefined;
    const pantsMeasFromBatch =
      orderBatch.find((o) => isPantsOrder(o) && o.pantsMeasurements)?.pantsMeasurements ||
      suitOrderFromBatch?.suitDetails?.pants?.measurements;

    let resolvedClientObj: Client;
    if (!existingClient) {
      const onlyYalak = orderBatch.every((o) => isYalakOrder(o));
      const onlyShirt = orderBatch.every((o) => isShirtOrder(o));
      const onlyPants = orderBatch.every((o) => isPantsOrder(o));
      const onlySuit = orderBatch.every((o) => isSuitOrder(o));
      const newClientCategory: GarmentCategory = onlySuit
        ? 'suit'
        : onlyYalak
        ? 'yalak'
        : onlyShirt
        ? 'shirt'
        : onlyPants
        ? 'pants'
        : 'thobe';
      const newClientObj: Client = {
        id: resolvedClientId,
        workshopId: shop.id,
        workshopType: 'thobe',
        name: resolvedName,
        phone: resolvedPhone,
        category: newClientCategory,
        city: shop.city || '',
        notes: first.notes || '',
        measurements: thobeMeasFromBatch || {
          unit:
            suitJacketMeasFromBatch?.unit ||
            yalakMeasFromBatch?.unit ||
            shirtMeasFromBatch?.unit ||
            pantsMeasFromBatch?.unit ||
            'cm',
          category: newClientCategory,
        },
        ...(yalakMeasFromBatch ? { yalakMeasurements: yalakMeasFromBatch } : {}),
        ...(shirtMeasFromBatch ? { shirtMeasurements: shirtMeasFromBatch } : {}),
        ...(pantsMeasFromBatch ? { pantsMeasurements: pantsMeasFromBatch } : {}),
        ...(suitJacketMeasFromBatch ? { suitJacketMeasurements: suitJacketMeasFromBatch } : {}),
        ...(suitVestMeasFromBatch ? { suitVestMeasurements: suitVestMeasFromBatch } : {}),
        createdAt: new Date().toISOString().slice(0, 10),
      };
      resolvedClientObj = newClientObj;
      handleUpdateClients([newClientObj, ...clients]);
    } else {
      const updatedClient: Client = {
        ...existingClient,
        name: resolvedName || existingClient.name,
        phone: resolvedPhone || existingClient.phone,
        measurements: thobeMeasFromBatch || existingClient.measurements,
        yalakMeasurements: yalakMeasFromBatch || existingClient.yalakMeasurements,
        shirtMeasurements: shirtMeasFromBatch || existingClient.shirtMeasurements,
        pantsMeasurements: pantsMeasFromBatch || existingClient.pantsMeasurements,
        suitJacketMeasurements: suitJacketMeasFromBatch || existingClient.suitJacketMeasurements,
        suitVestMeasurements: suitVestMeasFromBatch || existingClient.suitVestMeasurements,
        updatedAt: new Date().toISOString(),
      };
      resolvedClientObj = updatedClient;
      handleUpdateClients(clients.map((c) => (c.id === existingClient.id ? updatedClient : c)));
    }

    // 2. Process all orders in the batch atomically
    let workingOrders = [...ordersSource];
    const savedOrders: Order[] = [];
    let hasEditedAny = false;
    let didInventoryMove = false;

    // Load only the garment normalizers actually needed for this batch
    const needsYalakNorm = orderBatch.some((o) => isYalakOrder(o));
    const needsShirtNorm = orderBatch.some((o) => !isYalakOrder(o) && isShirtOrder(o));
    const needsSuitNorm = orderBatch.some((o) => !isYalakOrder(o) && !isShirtOrder(o) && isSuitOrder(o));
    const needsPantsNorm = orderBatch.some(
      (o) => !isYalakOrder(o) && !isShirtOrder(o) && !isSuitOrder(o) && isPantsOrder(o)
    );
    const needsThobeNorm = orderBatch.some(
      (o) => !isYalakOrder(o) && !isShirtOrder(o) && !isSuitOrder(o) && !isPantsOrder(o)
    );
    const [
      thobeGeomMod,
      yalakGeomMod,
      shirtOptMod,
      pantsOptMod,
      suitOptMod,
    ] = await Promise.all([
      needsThobeNorm ? import('./utils/thobeGeometry') : Promise.resolve(null),
      needsYalakNorm ? import('./utils/yalakGeometry') : Promise.resolve(null),
      needsShirtNorm ? import('./data/shirtOptions') : Promise.resolve(null),
      needsPantsNorm ? import('./data/pantsOptions') : Promise.resolve(null),
      needsSuitNorm ? import('./data/suitOptions') : Promise.resolve(null),
    ]);

    orderBatch.forEach((orderData, batchIndex) => {
      const yalakFlag = isYalakOrder(orderData);
      const shirtFlag = !yalakFlag && isShirtOrder(orderData);
      const suitFlag = !yalakFlag && !shirtFlag && isSuitOrder(orderData);
      const pantsFlag = !yalakFlag && !shirtFlag && !suitFlag && isPantsOrder(orderData);
      const cleanTotal = Math.max(0, parseFloat((Number(orderData.totalPrice) || 0).toFixed(2)));
      const cleanDeposit = Math.min(cleanTotal, Math.max(0, parseFloat((Number(orderData.deposit) || 0).toFixed(2))));

      const existingOrder = orderData.id ? workingOrders.find((o) => o.id === orderData.id) : null;
      const isExisting = Boolean(existingOrder);
      if (isExisting) hasEditedAny = true;

      const targetOrderId =
        orderData.id || `ord-${suitFlag ? 'su' : yalakFlag ? 'ylk' : shirtFlag ? 'sh' : pantsFlag ? 'pn' : 'th'}-${Date.now()}-${batchIndex}`;
      const orderDate =
        orderData.receivedDate || existingOrder?.receivedDate || todayIso;
      const resolvedDeliveryDate =
        orderData.deliveryDate || existingOrder?.deliveryDate || addDaysToIsoDate(orderDate, 7);
      const initialPaymentMethod =
        orderData.paymentMethod || existingOrder?.paymentMethod || 'cash';
      const fallbackMeters = suitFlag
        ? orderData.suitDetails?.hasVest
          ? 4.1
          : 3.35
        : yalakFlag
        ? 1.5
        : shirtFlag
        ? 1.75
        : pantsFlag
        ? 1.45
        : 3.5;

      const nextBatchStatus = (orderData.status as OrderStatus) || existingOrder?.status || 'received';
      const wasActiveDeducted = Boolean(
        existingOrder &&
        existingOrder.status !== 'cancelled' &&
        !existingOrder.isFabricScrapped &&
        existingOrder.fabricSource === 'inventory' &&
        existingOrder.inventoryFabricId &&
        existingOrder.inventoryDeducted !== false
      );
      const willBeActiveDeducted = Boolean(
        nextBatchStatus !== 'cancelled' &&
        !existingOrder?.isFabricScrapped &&
        orderData.fabricSource === 'inventory' &&
        orderData.inventoryFabricId
      );
      const requestedQty = roundQty(
        Number(orderData.inventoryUsedQuantity ?? orderData.fabricMeters ?? fallbackMeters)
      );
      const newColorId = orderData.inventoryFabricColorId;
      const newColorName = orderData.inventoryFabricColorName || orderData.fabricColor;

      // Inventory stock movement guarded against duplicate deductions
      if (!wasActiveDeducted && willBeActiveDeducted && orderData.inventoryFabricId) {
        const mvCons = recordThobeFabricMovement({
          workshopId: shop.id,
          fabricId: orderData.inventoryFabricId,
          colorId: newColorId,
          colorName: newColorName,
          type: 'order_consumption',
          quantity: requestedQty,
          reason: isExisting
            ? `خصم قماش للطلب ${existingOrder?.orderNumber || targetOrderId}`
            : `تفصيل ${suitFlag ? 'بدلة' : yalakFlag ? 'يلق' : shirtFlag ? 'قميص' : pantsFlag ? 'بنطال' : 'ثوب'} رقم ${orderData.orderNumber || targetOrderId}`,
          performedBy: currentUser?.name || shop.ownerName || 'معلم التفصيل',
          orderId: targetOrderId,
          orderNumber: orderData.orderNumber || existingOrder?.orderNumber || targetOrderId,
        });
        if (mvCons.success) {
          didInventoryMove = true;
        } else {
          toast.error('تعذر خصم القماش من المخزون', mvCons.error || 'الرصيد غير كافٍ');
        }
      } else if (wasActiveDeducted && !willBeActiveDeducted && existingOrder?.inventoryFabricId) {
        const oldQty = roundQty(
          Number(existingOrder.inventoryUsedQuantity ?? existingOrder.fabricMeters ?? 0)
        );
        if (oldQty > 0) {
          recordThobeFabricMovement({
            workshopId: shop.id,
            fabricId: existingOrder.inventoryFabricId,
            colorId: existingOrder.inventoryFabricColorId,
            colorName: existingOrder.inventoryFabricColorName || existingOrder.fabricColor,
            type: 'return',
            quantity: oldQty,
            reason:
              nextBatchStatus === 'cancelled'
                ? `استرجاع قماش لإلغاء الطلب ${existingOrder.orderNumber || targetOrderId}`
                : `استرجاع قماش لتغيير المصدر إلى قماش العميل في الطلب ${existingOrder.orderNumber || targetOrderId}`,
            performedBy: currentUser?.name || shop.ownerName || 'معلم التفصيل',
            orderId: targetOrderId,
            orderNumber: existingOrder.orderNumber || targetOrderId,
          });
          didInventoryMove = true;
        }
      } else if (wasActiveDeducted && willBeActiveDeducted && existingOrder?.inventoryFabricId && orderData.inventoryFabricId) {
        const oldFabId = existingOrder.inventoryFabricId;
        const oldQty = roundQty(
          Number(existingOrder.inventoryUsedQuantity ?? existingOrder.fabricMeters ?? 0)
        );
        const oldColorId = existingOrder.inventoryFabricColorId;
        const oldColorName = existingOrder.inventoryFabricColorName || existingOrder.fabricColor;

        if (oldFabId !== orderData.inventoryFabricId) {
          const mvNew = recordThobeFabricMovement({
            workshopId: shop.id,
            fabricId: orderData.inventoryFabricId,
            colorId: newColorId,
            colorName: newColorName,
            type: 'order_consumption',
            quantity: requestedQty,
            reason: `خصم قماش بديل للطلب ${existingOrder.orderNumber || targetOrderId}`,
            performedBy: currentUser?.name || shop.ownerName || 'معلم التفصيل',
            orderId: targetOrderId,
            orderNumber: existingOrder.orderNumber || targetOrderId,
          });
          if (mvNew.success) {
            didInventoryMove = true;
            if (oldQty > 0) {
              recordThobeFabricMovement({
                workshopId: shop.id,
                fabricId: oldFabId,
                colorId: oldColorId,
                colorName: oldColorName,
                type: 'return',
                quantity: oldQty,
                reason: `استرجاع قماش لتغيير الصنف في الطلب ${existingOrder.orderNumber || targetOrderId}`,
                performedBy: currentUser?.name || shop.ownerName || 'معلم التفصيل',
                orderId: targetOrderId,
                orderNumber: existingOrder.orderNumber || targetOrderId,
              });
            }
          } else {
            toast.error('تعذر خصم القماش البديل', mvNew.error || 'الرصيد غير كافٍ');
          }
        } else {
          const targetFab = getStoredFabrics(shop.id).find((f) => f.id === oldFabId);
          const isPerColorFab = targetFab && resolveFabricColorTrackingMode(targetFab) === 'per_color';
          const oldMatchedColor = targetFab ? findFabricColorMatch(targetFab, oldColorId, oldColorName) : undefined;
          const newMatchedColor = targetFab ? findFabricColorMatch(targetFab, newColorId, newColorName) : undefined;
          const colorChanged = Boolean(
            isPerColorFab &&
              ((oldMatchedColor?.id || newMatchedColor?.id)
                ? oldMatchedColor?.id !== newMatchedColor?.id
                : normalizeColorNameKey(oldColorName) !== normalizeColorNameKey(newColorName))
          );

          if (colorChanged) {
            const mvNewColor = recordThobeFabricMovement({
              workshopId: shop.id,
              fabricId: orderData.inventoryFabricId,
              colorId: newColorId,
              colorName: newColorName,
              type: 'order_consumption',
              quantity: requestedQty,
              reason: `خصم اللون الجديد للطلب ${existingOrder.orderNumber || targetOrderId}`,
              performedBy: currentUser?.name || shop.ownerName || 'معلم التفصيل',
              orderId: targetOrderId,
              orderNumber: existingOrder.orderNumber || targetOrderId,
            });
            if (mvNewColor.success) {
              didInventoryMove = true;
              if (oldQty > 0) {
                recordThobeFabricMovement({
                  workshopId: shop.id,
                  fabricId: oldFabId,
                  colorId: oldColorId,
                  colorName: oldColorName,
                  type: 'return',
                  quantity: oldQty,
                  reason: `استرجاع لون قماش عند تعديل اللون في الطلب ${existingOrder.orderNumber || targetOrderId}`,
                  performedBy: currentUser?.name || shop.ownerName || 'معلم التفصيل',
                  orderId: targetOrderId,
                  orderNumber: existingOrder.orderNumber || targetOrderId,
                });
              }
            } else {
              toast.error('تعذر خصم رصيد اللون الجديد', mvNewColor.error || 'الرصيد غير كافٍ');
            }
          } else {
            const delta = requestedQty - oldQty;
            if (delta > 0.0001) {
              recordThobeFabricMovement({
                workshopId: shop.id,
                fabricId: oldFabId,
                colorId: newColorId ?? oldColorId,
                colorName: newColorName || oldColorName,
                type: 'order_consumption',
                quantity: roundQty(delta),
                reason: `زيادة استهلاك قماش للطلب ${existingOrder.orderNumber || targetOrderId}`,
                performedBy: currentUser?.name || shop.ownerName || 'معلم التفصيل',
                orderId: targetOrderId,
                orderNumber: existingOrder.orderNumber || targetOrderId,
              });
              didInventoryMove = true;
            } else if (delta < -0.0001) {
              recordThobeFabricMovement({
                workshopId: shop.id,
                fabricId: oldFabId,
                colorId: oldColorId ?? newColorId,
                colorName: oldColorName || newColorName,
                type: 'return',
                quantity: roundQty(Math.abs(delta)),
                reason: `استرجاع فائض قماش من الطلب ${existingOrder.orderNumber || targetOrderId}`,
                performedBy: currentUser?.name || shop.ownerName || 'معلم التفصيل',
                orderId: targetOrderId,
                orderNumber: existingOrder.orderNumber || targetOrderId,
              });
              didInventoryMove = true;
            }
          }
        }
      }

      // Payments normalization
      let mappedPayments: OrderPaymentRecord[] = [];
      if (Array.isArray(orderData.payments) && orderData.payments.length > 0) {
        mappedPayments = orderData.payments.map((p, idx) => ({
          ...p,
          id: p.id || `pay-${targetOrderId}-${idx}`,
          orderId: targetOrderId,
          amount: Math.max(0, parseFloat((Number(p.amount) || 0).toFixed(2))),
          date: p.date || orderDate,
          paymentMethod: p.paymentMethod || initialPaymentMethod,
          recordedBy: p.recordedBy || currentUser?.name || shop.ownerName || 'محاسب المشغل',
          createdAt: p.createdAt || `${orderDate} 10:00`,
        }));
      } else if (cleanDeposit > 0) {
        mappedPayments = [
          {
            id: `pay-init-${targetOrderId}`,
            orderId: targetOrderId,
            amount: cleanDeposit,
            date: orderDate,
            paymentMethod: initialPaymentMethod,
            recordedBy: currentUser?.name || shop.ownerName || 'محاسب المشغل',
            note: suitFlag
              ? 'عربون تفصيل بدلة رجالية'
              : yalakFlag
              ? 'عربون تفصيل يلق (سديري)'
              : shirtFlag
                ? 'عربون تفصيل قميص رجالي'
                : pantsFlag
                  ? 'عربون تفصيل بنطال رجالي'
                  : 'العربون الافتتاحي عند تسجيل الطلب',
            isInitialDeposit: true,
            createdAt: `${orderDate} 10:00`,
          },
        ];
      }

      const totalPaid = parseFloat(mappedPayments.reduce((s, p) => s + p.amount, 0).toFixed(2));
      const cleanRemaining = Math.max(0, parseFloat((cleanTotal - totalPaid).toFixed(2)));
      const batchTrackingToken = ensureOrderTrackingToken(existingOrder || orderData);
      const batchStatusHistory = existingOrder
        ? existingOrder.status !== nextBatchStatus
          ? appendStatusHistory(existingOrder.statusHistory, nextBatchStatus)
          : existingOrder.statusHistory && existingOrder.statusHistory.length > 0
            ? existingOrder.statusHistory
            : buildInitialStatusHistory({ id: targetOrderId, status: nextBatchStatus, receivedDate: existingOrder.receivedDate || orderDate })
        : buildInitialStatusHistory({ id: targetOrderId, status: nextBatchStatus, receivedDate: orderDate });

      const isGradFlag =
        orderData.orderCategory === 'graduation' ||
        Boolean(orderData.graduationDetails) ||
        existingOrder?.orderCategory === 'graduation' ||
        Boolean(existingOrder?.graduationDetails);
      const resolvedProductType = suitFlag ? 'suit' : yalakFlag ? 'yalak' : shirtFlag ? 'shirt' : pantsFlag ? 'pants' : 'thobe';
      const finalOrder: Order = {
        ...(existingOrder || {}),
        id: targetOrderId,
        orderNumber:
          orderData.orderNumber ||
          existingOrder?.orderNumber ||
          `${isGradFlag ? 'GRD' : suitFlag ? 'SU' : yalakFlag ? 'YLK' : shirtFlag ? 'SH' : pantsFlag ? 'PN' : 'TH'}-${1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000)}`,
        trackingToken: batchTrackingToken,
        statusHistory: batchStatusHistory,
        workshopId: shop.id,
        workshopType: 'thobe',
        customerId: resolvedClientId,
        clientId: resolvedClientId,
        clientName: resolvedName,
        clientPhone: resolvedPhone,
        type: resolvedProductType,
        category: resolvedProductType,
        garmentType:
          orderData.garmentType ||
          existingOrder?.garmentType ||
          (suitFlag
            ? orderData.suitDetails?.hasVest
              ? 'بدلة رجالية (3 قطع: جاكيت + بنطال + صديري)'
              : 'بدلة رجالية (قطعتين: جاكيت + بنطال)'
            : yalakFlag
            ? `يلق (${orderData.yalakDetails?.modelName || 'سديري'})`
            : shirtFlag
              ? `قميص رجالي (${orderData.shirtDetails?.collarName || 'تفصيل مخصص'})`
              : pantsFlag
                ? `بنطال رجالي (${orderData.pantsDetails?.cutName || 'تفصيل مخصص'})`
                : 'thobe'),
        thobeModel: suitFlag || yalakFlag || shirtFlag || pantsFlag
          ? undefined
          : orderData.thobeModel || existingOrder?.thobeModel || 'saudi_classic',
        thobeModelName: suitFlag || yalakFlag || shirtFlag || pantsFlag
          ? undefined
          : orderData.thobeModelName || existingOrder?.thobeModelName || 'ثوب رجالي',
        fabricSource: orderData.fabricSource || existingOrder?.fabricSource || 'client_provided',
        fabricDetails: orderData.fabricDetails || existingOrder?.fabricDetails || 'قماش من العميل',
        fabricType: orderData.fabricType || existingOrder?.fabricType,
        fabricColor: orderData.fabricColor || existingOrder?.fabricColor,
        fabricLocation: orderData.fabricLocation ?? existingOrder?.fabricLocation,
        fabricMeters: orderData.fabricMeters ?? existingOrder?.fabricMeters ?? fallbackMeters,
        inventoryFabricId:
          orderData.fabricSource === 'inventory'
            ? orderData.inventoryFabricId ?? existingOrder?.inventoryFabricId
            : undefined,
        inventoryFabricName:
          orderData.fabricSource === 'inventory'
            ? orderData.inventoryFabricName ?? existingOrder?.inventoryFabricName
            : undefined,
        inventoryFabricColorId:
          orderData.fabricSource === 'inventory'
            ? orderData.inventoryFabricId &&
              existingOrder?.inventoryFabricId &&
              orderData.inventoryFabricId !== existingOrder.inventoryFabricId
              ? orderData.inventoryFabricColorId
              : orderData.inventoryFabricColorId ?? existingOrder?.inventoryFabricColorId
            : undefined,
        inventoryFabricColorName:
          orderData.fabricSource === 'inventory'
            ? orderData.inventoryFabricId &&
              existingOrder?.inventoryFabricId &&
              orderData.inventoryFabricId !== existingOrder.inventoryFabricId
              ? orderData.inventoryFabricColorName
              : orderData.inventoryFabricColorName ?? existingOrder?.inventoryFabricColorName
            : undefined,
        inventoryFabricColorHex:
          orderData.fabricSource === 'inventory'
            ? orderData.inventoryFabricId &&
              existingOrder?.inventoryFabricId &&
              orderData.inventoryFabricId !== existingOrder.inventoryFabricId
              ? orderData.inventoryFabricColorHex
              : orderData.inventoryFabricColorHex ?? existingOrder?.inventoryFabricColorHex
            : undefined,
        inventoryUsedQuantity:
          orderData.fabricSource === 'inventory'
            ? requestedQty
            : undefined,
        inventoryDeducted: existingOrder?.isFabricScrapped
          ? existingOrder.inventoryDeducted
          : willBeActiveDeducted,
        status: nextBatchStatus,
        isUrgent: orderData.isUrgent !== undefined ? orderData.isUrgent : existingOrder?.isUrgent || false,
        receivedDate: orderDate,
        fittingDate: orderData.fittingDate || existingOrder?.fittingDate,
        deliveryDate: resolvedDeliveryDate,
        totalPrice: cleanTotal,
        deposit: totalPaid,
        paidAmount: totalPaid,
        remainingPrice: cleanRemaining,
        paymentMethod: initialPaymentMethod,
        payments: mappedPayments,
        notes: orderData.notes !== undefined ? orderData.notes : existingOrder?.notes || '',
        ...(isGradFlag
          ? {
              orderCategory: 'graduation' as const,
              graduationDetails: orderData.graduationDetails ?? existingOrder?.graduationDetails,
            }
          : orderData.orderCategory === 'regular'
            ? { orderCategory: 'regular' as const, graduationDetails: undefined }
            : {}),
        measurements: suitFlag || yalakFlag || shirtFlag || pantsFlag ? undefined : orderData.measurements || existingOrder?.measurements,
        thobeDesign: suitFlag || yalakFlag || shirtFlag || pantsFlag
          ? undefined
          : thobeGeomMod!.normalizeThobeDesign(
              orderData.thobeDesign || existingOrder?.thobeDesign,
              orderData.garmentType || existingOrder?.garmentType,
              (orderData.measurements || existingOrder?.measurements) as any
            ),
        yalakDetails: yalakFlag
          ? yalakGeomMod!.normalizeYalakDesign(orderData.yalakDetails || existingOrder?.yalakDetails)
          : undefined,
        yalakMeasurements: yalakFlag
          ? orderData.yalakMeasurements || existingOrder?.yalakMeasurements
          : undefined,
        shirtDetails: shirtFlag
          ? shirtOptMod!.normalizeShirtDesign(orderData.shirtDetails || existingOrder?.shirtDetails)
          : undefined,
        shirtMeasurements: shirtFlag
          ? orderData.shirtMeasurements || existingOrder?.shirtMeasurements
          : undefined,
        pantsDetails: pantsFlag
          ? pantsOptMod!.normalizePantsDesign(orderData.pantsDetails || existingOrder?.pantsDetails)
          : undefined,
        pantsMeasurements: pantsFlag
          ? orderData.pantsMeasurements || existingOrder?.pantsMeasurements
          : undefined,
        suitDetails: suitFlag
          ? suitOptMod!.normalizeSuitOrderDetails(orderData.suitDetails || existingOrder?.suitDetails, nextBatchStatus)
          : undefined,
        combinedGroupId: orderData.combinedGroupId ?? existingOrder?.combinedGroupId,
        familyGroupId:
          orderData.familyGroupId !== undefined
            ? orderData.familyGroupId || undefined
            : existingOrder?.familyGroupId,
        familyGroupName:
          orderData.familyGroupId !== undefined
            ? orderData.familyGroupName || undefined
            : existingOrder?.familyGroupName,
        linkedOrderId: orderData.linkedOrderId ?? existingOrder?.linkedOrderId,
        linkedOrderNumber: orderData.linkedOrderNumber ?? existingOrder?.linkedOrderNumber,
        createdAt: existingOrder?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      if (isExisting) {
        workingOrders = workingOrders.map((o) => (o.id === targetOrderId ? finalOrder : o));
      } else {
        workingOrders = [finalOrder, ...workingOrders];
      }
      savedOrders.push(finalOrder);
    });

    handleUpdateOrders(workingOrders);
    // Sync Family Group membership when order was linked or unlinked in wizard (#2)
    const explicitFamilyGroupEntry = orderBatch.find((o) => o.familyGroupId !== undefined);
    if (explicitFamilyGroupEntry && savedOrders.length > 0) {
      linkOrdersToFamilyGroup(
        shop.id,
        explicitFamilyGroupEntry.familyGroupId || null,
        savedOrders.map((o) => o.id)
      );
    }
    savedOrders.forEach((savedOrder) => {
      void syncSingleOrderTrackingToServer(savedOrder, shop);
    });
    if (didInventoryMove) {
      setFabrics(getStoredFabrics());
    }

    if (selectedThobeOrderForDetail) {
      const refreshedDetail = savedOrders.find((o) => o.id === selectedThobeOrderForDetail.id);
      if (refreshedDetail) setSelectedThobeOrderForDetail(refreshedDetail);
    }

    if (savedOrders.length > 0 && !hasEditedAny) {
      playAtelierSound('goldCelebrate');
      dispatchAtelierCelebration({
        label: savedOrders.length > 1 ? 'تم اعتماد الطلب المشترك بنجاح' : 'تم تسجيل الطلب بنجاح',
        tone: 'gold',
      });
    }

    if (savedOrders.length > 1) {
      const allThobes = savedOrders.every((o) => resolveOrderProductType(o) === 'thobe');
      if (allThobes) {
        toast.success(
          `تم تسجيل ${savedOrders.length} أثواب بنجاح`,
          `${savedOrders.map((o) => `#${o.orderNumber}`).join(' · ')} — ${resolvedName}`
        );
      } else {
        const getPieceShortName = (o: Order) =>
          isYalakOrder(o) ? 'اليلق' : isShirtOrder(o) ? 'القميص' : isPantsOrder(o) ? 'البنطال' : 'الثوب';
        const pairLabel = savedOrders
          .map((o) => (isYalakOrder(o) ? 'يلق' : isShirtOrder(o) ? 'قميص' : isPantsOrder(o) ? 'بنطال' : 'ثوب'))
          .join(' + ');
        toast.success(
          `تم تسجيل الطلب المشترك (${pairLabel}) بنجاح`,
          `${savedOrders.map((o) => `${getPieceShortName(o)} #${o.orderNumber}`).join(' + ')} — ${resolvedName}`
        );
      }
    } else if (savedOrders[0]) {
      const single = savedOrders[0];
      const singleLabel = isSuitOrder(single) ? 'البدلة' : isShirtOrder(single) ? 'القميص' : isPantsOrder(single) ? 'البنطال' : isYalakOrder(single) ? 'اليلق' : 'الثوب';
      toast.success(
        hasEditedAny ? `تم حفظ تعديل طلب ${singleLabel} بنجاح` : `تم تسجيل طلب ${singleLabel} بنجاح`,
        `رقم الطلب: #${single.orderNumber} - ${single.clientName}`
      );
    }

    setOrderToEditForThobe(null);
    setTemplateOrderForThobe(null);
    setThobeInitialDesign(null);
    setThobeAssistantPrefill(null);
    setPreselectedClientForThobeOrder(null);
    setIsThobeOrderWizardOpen(false);
    setYalakOrderToEdit(null);
    setYalakRepeatOrder(null);
    setYalakPreselectedClient(null);
    setYalakInitialDesign(null);
    setIsYalakOrderModalOpen(false);
    setShirtOrderToEdit(null);
    setShirtRepeatOrder(null);
    setShirtPreselectedClient(null);
    setShirtInitialDesign(null);
    setIsShirtOrderModalOpen(false);
    setPantsOrderToEdit(null);
    setPantsRepeatOrder(null);
    setPantsPreselectedClient(null);
    setPantsInitialDesign(null);
    setIsPantsOrderModalOpen(false);
    setSuitOrderToEdit(null);
    setSuitRepeatOrder(null);
    setSuitPreselectedClient(null);
    setSuitInitialDesign(null);
    setIsSuitOrderModalOpen(false);
    setCombinedPreselectedClient(null);
    setIsCombinedOrderModalOpen(false);

    if (options?.printAfterSave && savedOrders[0]) {
      setReceiptOrder(savedOrders[0]);
      setReceiptClient(resolvedClientObj);
      setIsReceiptOpen(true);
    }
  };

  // Order modals are preloaded on user intent inside handleOpenNewOrder rather than eagerly on login.

  // Order modal handlers
  const handleOpenNewOrder = (client?: Client) => {
    if (!hasStaffPermission(currentUser, 'orders.create')) {
      toast.error('صلاحية غير متاحة', 'حسابك الحالي لا يملك صلاحية تسجيل طلبات جديدة.');
      return;
    }
    if (enabledProductTypes.length === 0) {
      toast.error('لا توجد أنواع تفصيل مفعّلة لهذا المشغل');
      return;
    }
    if (!ensureCanCreateNewOrder(1)) return;
    preloadEnabledOrderModals(enabledProductTypes);
    setNewOrderPreselectedClient(client || null);
    setIsNewOrderTypeModalOpen(true);
  };

  const handleEditOrder = (order: Order) => {
    try {
      assertOrderAccess(order, shop, 'تعديل الطلب');
      if (order.orderCategory === 'graduation' || Boolean(order.graduationDetails)) {
        setGraduationOrderToEdit(order);
        setIsGraduationOrderModalOpen(true);
        return;
      }
      if (isNecktieOrder(order)) {
        toast.info(
          'طلب كرفتة قديم',
          'يمكنك عرض الطلب أو تعديل دفعاته أو طباعة فاتورته من صفحة التفاصيل داخل قسم الطلبات.'
        );
        return;
      }
      if (isYalakOrder(order)) {
        setYalakRepeatOrder(null);
        setYalakPreselectedClient(null);
        setYalakInitialDesign(null);
        setYalakOrderToEdit(order);
        setIsYalakOrderModalOpen(true);
        return;
      }
      if (isShirtOrder(order)) {
        setShirtRepeatOrder(null);
        setShirtPreselectedClient(null);
        setShirtInitialDesign(null);
        setShirtOrderToEdit(order);
        setIsShirtOrderModalOpen(true);
        return;
      }
      if (isPantsOrder(order)) {
        setPantsRepeatOrder(null);
        setPantsPreselectedClient(null);
        setPantsInitialDesign(null);
        setPantsOrderToEdit(order);
        setIsPantsOrderModalOpen(true);
        return;
      }
      if (isSuitOrder(order)) {
        setSuitRepeatOrder(null);
        setSuitPreselectedClient(null);
        setSuitInitialDesign(null);
        setSuitOrderToEdit(order);
        setIsSuitOrderModalOpen(true);
        return;
      }
      handleEditThobeOrder(order);
    } catch (err: any) {
      setRouteGuardNotice({
        isVisible: true,
        attemptedTab: 'orders',
        message: err?.message || 'غير مصرح بالوصول لهذا الطلب'
      });
    }
  };

  const handleDeleteOrder = (orderId: string) => {
    const target = orders.find(o => o.id === orderId);
    if (target) {
      try {
        assertOrderAccess(target, shop, 'حذف الطلب');
      } catch (err: any) {
        setRouteGuardNotice({
          isVisible: true,
          attemptedTab: 'orders',
          message: err?.message || 'غير مصرح بحذف هذا الطلب'
        });
        return;
      }
    }
    if (!hasStaffPermission(currentUser, 'orders.delete')) {
      setRouteGuardNotice({
        isVisible: true,
        attemptedTab: 'orders',
        message: 'محجوب أمنياً: حسابك الحالي لا يملك صلاحية حذف الطلبات.'
      });
      return;
    }

    if (target && target.status !== 'cancelled' && !target.isFabricScrapped && target.inventoryDeducted !== false) {
      if (target.fabricSource === 'inventory' && target.inventoryFabricId && target.inventoryUsedQuantity) {
        restoreFabricStock(target.inventoryFabricId, target.inventoryUsedQuantity, shop.id, {
          colorId: target.inventoryFabricColorId,
          colorName: target.inventoryFabricColorName || target.fabricColor,
        });
        setFabrics(getStoredFabrics());
      }
    }

    let trashEntry: TrashBinEntry | null = null;
    if (target) {
      trashEntry = moveOrderToTrash(
        target,
        shop.id,
        currentUser?.name || shop.ownerName || 'مدير المشغل'
      );
    }

    const updated = orders.filter(o => o.id !== orderId);
    handleUpdateOrders(updated);
    recordCloudDeletion(shop.id, 'orders', orderId);
    if (target?.trackingToken) {
      void deleteOrderTrackingOnServer(shop.id, target.trackingToken);
    }
    if (trashEntry) {
      const entryToRestore = trashEntry;
      toast.undo(
        'تم نقل الطلب إلى سلة المحذوفات',
        'يمكنك التراجع فوراً أو استعادته خلال 30 يوماً',
        () => handleRestoreFromTrashRef.current(entryToRestore)
      );
    } else {
      toast.success('تم نقل الطلب إلى سلة المحذوفات', 'يمكنك استعادته خلال 30 يوماً من سلة المحذوفات');
    }
  };

  const handleUpdateOrderStatus = (orderId: string, status: OrderStatus) => {
    const orderToUpdate = orders.find(o => o.id === orderId);
    if (!orderToUpdate) return;
    assertOrderAccess(orderToUpdate, shop, 'تحديث مرحلة الطلب');

    const oldStatus = orderToUpdate.status;
    let nextInventoryDeducted = orderToUpdate.inventoryDeducted;

    if (status === 'cancelled' && oldStatus !== 'cancelled') {
      if (
        !orderToUpdate.isFabricScrapped &&
        orderToUpdate.inventoryDeducted !== false &&
        orderToUpdate.fabricSource === 'inventory' &&
        orderToUpdate.inventoryFabricId &&
        orderToUpdate.inventoryUsedQuantity
      ) {
        restoreFabricStock(orderToUpdate.inventoryFabricId, Number(orderToUpdate.inventoryUsedQuantity), shop.id, {
          colorId: orderToUpdate.inventoryFabricColorId,
          colorName: orderToUpdate.inventoryFabricColorName || orderToUpdate.fabricColor,
        });
        nextInventoryDeducted = false;
        setFabrics(getStoredFabrics());
      } else if (orderToUpdate.fabricSource !== 'inventory') {
        nextInventoryDeducted = false;
      }
    } else if (oldStatus === 'cancelled' && status !== 'cancelled') {
      if (
        !orderToUpdate.isFabricScrapped &&
        orderToUpdate.inventoryDeducted !== true &&
        orderToUpdate.fabricSource === 'inventory' &&
        orderToUpdate.inventoryFabricId &&
        orderToUpdate.inventoryUsedQuantity
      ) {
        const reactivateCheck = validateBatchFabricAndColorStock(
          [
            {
              ...orderToUpdate,
              status,
            },
          ],
          orders,
          getStoredFabrics(shop.id)
        );
        if (!reactivateCheck.valid) {
          toast.error(
            reactivateCheck.errorTitle || 'تعذر إعادة تفعيل الطلب',
            reactivateCheck.errorMessage || 'رصيد القماش أو اللون غير كافٍ لإعادة تفعيل الطلب.'
          );
          return;
        }
        const deductRes = deductFabricStock(
          orderToUpdate.inventoryFabricId,
          Number(orderToUpdate.inventoryUsedQuantity),
          shop.id,
          {
            colorId: orderToUpdate.inventoryFabricColorId,
            colorName: orderToUpdate.inventoryFabricColorName || orderToUpdate.fabricColor,
          }
        );
        if (!deductRes.success) {
          toast.error('تعذر إعادة تفعيل الطلب', deductRes.error || 'رصيد القماش أو اللون المحدد غير كافٍ.');
          return;
        }
        nextInventoryDeducted = true;
        setFabrics(getStoredFabrics());
      }
    }

    const trackingToken = ensureOrderTrackingToken(orderToUpdate);
    const statusHistory =
      oldStatus !== status
        ? appendStatusHistory(orderToUpdate.statusHistory, status)
        : orderToUpdate.statusHistory && orderToUpdate.statusHistory.length > 0
          ? orderToUpdate.statusHistory
          : buildInitialStatusHistory({ id: orderToUpdate.id, status, receivedDate: orderToUpdate.receivedDate });

    const updatedOrder: Order = {
      ...orderToUpdate,
      status,
      inventoryDeducted: nextInventoryDeducted,
      trackingToken,
      statusHistory,
      updatedAt: new Date().toISOString()
    };

    const updated = orders.map(o => o.id === orderId ? updatedOrder : o);
    handleUpdateOrders(updated);
    void syncSingleOrderTrackingToServer(updatedOrder, shop);
    if (oldStatus !== status) {
      if (status === 'ready' || status === 'delivered') {
        playAtelierSound('goldCelebrate');
        dispatchAtelierCelebration({
          label: status === 'ready' ? 'الطلب جاهز للاستلام' : 'تم تسليم الطلب بنجاح',
          tone: 'emerald',
        });
      } else {
        playAtelierSound('threadSnap');
      }
    }
    const statusLabel = ORDER_STATUS_CONFIG[status]?.label || status;
    toast.info('تم تحديث حالة الطلب بنجاح', `أصبح الطلب الآن في مرحلة: ${statusLabel}`);
  };

  const handleScrapOrderFabric = (orderId: string, reason: string) => {
    const target = orders.find(o => o.id === orderId);
    if (!target) return;
    assertOrderAccess(target, shop, 'إتلاف مخزون القماش');

    const result = scrapOrderInventoryFabric(
      target,
      shop.id,
      currentUser?.name || shop.ownerName || 'الخياط المسؤول',
      reason
    );

    if (result.success) {
      const updated = orders.map(o => o.id === orderId ? result.updatedOrder : o);
      handleUpdateOrders(updated);
      setFabrics(getStoredFabrics());
      if (selectedThobeOrderForDetail && selectedThobeOrderForDetail.id === orderId) {
        setSelectedThobeOrderForDetail(result.updatedOrder);
      }
      toast.success('تم إتلاف المخزون بنجاح', result.message);
    } else {
      toast.error('تعذر إتلاف المخزون', result.message);
    }
  };

  const handleUnscrapOrderFabric = (orderId: string) => {
    const target = orders.find(o => o.id === orderId);
    if (!target) return;
    assertOrderAccess(target, shop, 'التراجع عن إتلاف مخزون القماش');

    const result = unscrapOrderInventoryFabric(
      target,
      shop.id,
      currentUser?.name || shop.ownerName || 'الخياط المسؤول'
    );

    if (result.success) {
      const updated = orders.map(o => o.id === orderId ? result.updatedOrder : o);
      handleUpdateOrders(updated);
      setFabrics(getStoredFabrics());
      if (selectedThobeOrderForDetail && selectedThobeOrderForDetail.id === orderId) {
        setSelectedThobeOrderForDetail(result.updatedOrder);
      }
      toast.success('تم التراجع عن إتلاف المخزون', result.message);
    } else {
      toast.error('تعذر التراجع', result.message);
    }
  };

  const handleAdvanceOrderStatus = (orderId: string) => {
    const statusCycle: OrderStatus[] = ['received', 'cutting', 'sewing', 'fitting', 'ready', 'delivered'];
    const current = orders.find(o => o.id === orderId);
    if (!current) return;
    assertOrderAccess(current, shop, 'تقديم مرحلة الطلب');
    const currentIndex = statusCycle.indexOf(current.status);
    if (currentIndex >= 0 && currentIndex < statusCycle.length - 1) {
      handleUpdateOrderStatus(orderId, statusCycle[currentIndex + 1]);
    }
  };

  const handlePrintReceipt = (order: Order) => {
    assertOrderAccess(order, shop, 'طباعة السند');
    const client = clients.find(c => c.id === order.clientId) || null;
    setReceiptOrder(order);
    setReceiptClient(client);
    setIsReceiptOpen(true);
  };

  // Client modal handlers
  const handleOpenNewClient = () => {
    if (!hasStaffPermission(currentUser, 'clients.manage')) {
      toast.error('صلاحية غير متاحة', 'حسابك الحالي لا يملك صلاحية إضافة عملاء جدد.');
      return;
    }
    setClientToEdit(null);
    setIsClientModalOpen(true);
  };

  const handleEditClient = (client: Client) => {
    if (!hasStaffPermission(currentUser, 'clients.manage')) {
      toast.error('صلاحية غير متاحة', 'حسابك الحالي لا يملك صلاحية تعديل بيانات العملاء.');
      return;
    }
    try {
      assertClientAccess(client, shop, 'تعديل العميل');
      setClientToEdit(client);
      setIsClientModalOpen(true);
    } catch (err: any) {
      setRouteGuardNotice({
        isVisible: true,
        attemptedTab: 'clients',
        message: err?.message || 'غير مصرح بتعديل هذا العميل'
      });
    }
  };

  const handleSaveClient = (clientData: Partial<Client>) => {
    if (clientToEdit) {
      assertClientAccess(clientToEdit, shop, 'تحديث بيانات العميل');
      const updated = clients.map(c => c.id === clientToEdit.id ? { ...c, ...clientData, updatedAt: new Date().toISOString() } as Client : c);
      handleUpdateClients(updated);

      // Keep orders referencing this customer in sync with updated client name/phone
      const trimmedName = clientData.name?.trim();
      const trimmedPhone = clientData.phone?.trim();
      if ((trimmedName && trimmedName !== clientToEdit.name) || (trimmedPhone && trimmedPhone !== clientToEdit.phone)) {
        const syncedOrders = orders.map(o => {
          if (o.clientId === clientToEdit.id || o.customerId === clientToEdit.id) {
            return {
              ...o,
              clientName: trimmedName || o.clientName,
              clientPhone: trimmedPhone !== undefined ? trimmedPhone : o.clientPhone,
              updatedAt: new Date().toISOString()
            };
          }
          return o;
        });
        handleUpdateOrders(syncedOrders);
      }
      toast.success('تم تحديث بيانات العميل بنجاح');
    } else {
      const cat = clientData.category || 'thobe';
      const unitVal = clientData.measurements?.unit || 'inch';
      const newClient: Client = {
        id: `cli-${Date.now()}`,
        workshopId: shop.id,
        workshopType: activeWorkshopType,
        name: clientData.name || 'عميل جديد',
        phone: clientData.phone || '',
        category: cat,
        measurements: clientData.measurements ? {
          ...clientData.measurements,
          unit: unitVal,
          category: cat,
        } : {
          unit: unitVal,
          category: cat
        },
        notes: clientData.notes || '',
        address: clientData.address || '',
        city: clientData.city || '',
        ...(clientData.parentClientId ? { parentClientId: clientData.parentClientId } : {}),
        ...(clientData.parentClientName ? { parentClientName: clientData.parentClientName } : {}),
        ...(clientData.parentRelation ? { parentRelation: clientData.parentRelation } : {}),
        ...(clientData.yalakMeasurements ? { yalakMeasurements: clientData.yalakMeasurements } : {}),
        ...(clientData.shirtMeasurements ? { shirtMeasurements: clientData.shirtMeasurements } : {}),
        ...(clientData.pantsMeasurements ? { pantsMeasurements: clientData.pantsMeasurements } : {}),
        createdAt: new Date().toISOString()
      };
      handleUpdateClients([newClient, ...clients]);
      toast.success('تمت إضافة العميل الجديد بنجاح', newClient.name);
    }
    setIsClientModalOpen(false);
  };

  const handleDeleteClient = (clientId: string) => {
    const target = clients.find(c => c.id === clientId);
    if (target) {
      try {
        assertClientAccess(target, shop, 'حذف العميل');
      } catch (err: any) {
        setRouteGuardNotice({
          isVisible: true,
          attemptedTab: 'clients',
          message: err?.message || 'غير مصرح بحذف هذا العميل'
        });
        return;
      }
    }
    if (currentUser?.role && currentUser.role !== 'owner') {
      setRouteGuardNotice({
        isVisible: true,
        attemptedTab: 'clients',
        message: 'محجوب أمنياً: صلاحية حذف سجلات العملاء مخصصة لصاحب المشغل فقط.'
      });
      return;
    }
    let trashEntry: TrashBinEntry | null = null;
    if (target) {
      trashEntry = moveClientToTrash(
        target,
        shop.id,
        currentUser?.name || shop.ownerName || 'مدير المشغل'
      );
    }
    const updated = clients.filter(c => c.id !== clientId);
    handleUpdateClients(updated);
    recordCloudDeletion(shop.id, 'clients', clientId);
    if (trashEntry) {
      const entryToRestore = trashEntry;
      toast.undo(
        'تم نقل ملف العميل إلى سلة المحذوفات',
        'يمكنك التراجع فوراً أو استعادته خلال 30 يوماً',
        () => handleRestoreFromTrashRef.current(entryToRestore)
      );
    } else {
      toast.success('تم نقل ملف العميل إلى سلة المحذوفات', 'يمكنك استعادته خلال 30 يوماً من سلة المحذوفات');
    }
  };

  const handleRestoreFromTrash = useCallback((entry: TrashBinEntry) => {
    if (entry.itemType === 'order') {
      const restoredOrder = entry.data as Order;
      const alreadyExists = orders.some(o => o.id === restoredOrder.id);
      if (!alreadyExists) {
        const safeRestored: Order = {
          ...restoredOrder,
          // Keep inventory accounting safe because fabric stock was returned on delete
          inventoryDeducted: false,
          updatedAt: new Date().toISOString(),
        };
        handleUpdateOrders([safeRestored, ...orders]);
        void syncSingleOrderTrackingToServer(safeRestored, shop);
      }
      removeTrashEntry(shop.id, entry.id);
      toast.success('تمت استعادة الطلب بنجاح', entry.title);
      return;
    }

    const restoredClient = entry.data as Client;
    const clientExists = clients.some(c => c.id === restoredClient.id);
    if (!clientExists) {
      handleUpdateClients([{ ...restoredClient, updatedAt: new Date().toISOString() }, ...clients]);
    }
    removeTrashEntry(shop.id, entry.id);
    toast.success('تمت استعادة ملف العميل بنجاح', entry.title);
  }, [orders, clients, shop, handleUpdateOrders, handleUpdateClients]);

  const handleRestoreFromTrashRef = React.useRef(handleRestoreFromTrash);
  handleRestoreFromTrashRef.current = handleRestoreFromTrash;

  const handleTransferOrderBranch = useCallback(
    (orderId: string, targetBranchId: string) => {
      if (currentUser?.role && currentUser.role !== 'owner') {
        toast.warning('صلاحية نقل الطلب بين الفروع مخصصة لصاحب المشغل فقط');
        return;
      }
      const targetBranch = workshopBranches.find((b) => b.id === targetBranchId);
      if (!targetBranch) return;
      const now = new Date().toISOString();
      const updated = orders.map((o) =>
        o.id === orderId
          ? { ...o, branchId: targetBranch.id, branchName: targetBranch.name, updatedAt: now }
          : o
      );
      handleUpdateOrders(updated);
      setSelectedThobeOrderForDetail((prev) =>
        prev && prev.id === orderId
          ? { ...prev, branchId: targetBranch.id, branchName: targetBranch.name, updatedAt: now }
          : prev
      );
      toast.success('تم نقل الطلب بين الفروع', `أصبح الطلب تابعاً لفرع «${targetBranch.name}»`);
    },
    [currentUser?.role, workshopBranches, orders, handleUpdateOrders]
  );

  const handleTransferClientBranch = useCallback(
    (clientId: string, targetBranchId: string) => {
      if (currentUser?.role && currentUser.role !== 'owner') {
        toast.warning('صلاحية نقل ملف العميل بين الفروع مخصصة لصاحب المشغل فقط');
        return;
      }
      const targetBranch = workshopBranches.find((b) => b.id === targetBranchId);
      if (!targetBranch) return;
      const now = new Date().toISOString();
      const updated = clients.map((c) =>
        c.id === clientId ? { ...c, branchId: targetBranch.id, updatedAt: now } : c
      );
      handleUpdateClients(updated);
      setSelectedClientForDetail((prev) =>
        prev && prev.id === clientId ? { ...prev, branchId: targetBranch.id, updatedAt: now } : prev
      );
      toast.success('تم نقل ملف العميل بين الفروع', `أصبح العميل تابعاً لفرع «${targetBranch.name}»`);
    },
    [currentUser?.role, workshopBranches, clients, handleUpdateClients]
  );

  const handleViewClientMeasurements = (client: Client) => {
    try {
      assertClientAccess(client, shop, 'عرض مقاسات العميل');
      setSelectedClientForDetail(client);
      setIsClientDetailOpen(true);
    } catch (err: any) {
      setRouteGuardNotice({
        isVisible: true,
        attemptedTab: 'clients',
        message: err?.message || 'غير مصرح بالوصول لمقاسات هذا العميل'
      });
    }
  };

  // Inventory handlers
  const handleAddFabric = (fabricData: Omit<InventoryFabric, 'id' | 'createdAt' | 'updatedAt'>): InventoryFabric => {
    assertWorkshopAccess(shop.id, 'إضافة قماش للمخزون');
    const newFab: InventoryFabric = {
      ...fabricData,
      workshopId: shop.id, // Strictly bind to active workshop
      id: `fab-${Date.now()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    handleUpdateFabrics([newFab, ...fabrics]);
    if (!isNecktieFabric(newFab)) {
      toast.success('تمت إضافة القماش للمخزون بنجاح', newFab.name);
    }
    return newFab;
  };

  const handleUpdateFabric = (id: string, updates: Partial<InventoryFabric>) => {
    const target = fabrics.find(f => f.id === id);
    if (!target) return;
    try {
      assertFabricAccess(target, shop, 'تعديل صنف القماش');
    } catch (err: any) {
      setRouteGuardNotice({
        isVisible: true,
        attemptedTab: 'inventory',
        message: err?.message || 'غير مصرح بتعديل هذا القماش'
      });
      return;
    }
    const updated = fabrics.map(f => f.id === id ? { 
      ...f, 
      ...updates, 
      workshopId: target.workshopId, // Lock against tampering
      updatedAt: new Date().toISOString() 
    } : f);
    handleUpdateFabrics(updated);
    if (!isNecktieFabric(target)) {
      toast.info('تم تحديث بيانات القماش');
    }
  };

  const handleDeleteFabric = (id: string) => {
    const target = fabrics.find(f => f.id === id);
    if (!target) return;
    try {
      assertFabricAccess(target, shop, 'حذف صنف القماش');
    } catch (err: any) {
      setRouteGuardNotice({
        isVisible: true,
        attemptedTab: 'inventory',
        message: err?.message || 'غير مصرح بحذف هذا القماش'
      });
      return;
    }
    if (currentUser?.role && currentUser.role !== 'owner') {
      setRouteGuardNotice({
        isVisible: true,
        attemptedTab: 'inventory',
        message: 'محجوب أمنياً: صلاحية حذف الأقمشة مخصصة لصاحب المشغل فقط.'
      });
      return;
    }
    const updated = fabrics.filter(f => f.id !== id);
    handleUpdateFabrics(updated);
    recordCloudDeletion(shop.id, 'fabrics', id);
    if (!isNecktieFabric(target)) {
      toast.success('تم حذف القماش من المخزون');
    }
  };

  const handleManualInventory = (id: string, count: number, notes?: string) => {
    const target = fabrics.find(f => f.id === id);
    if (!target) return;
    try {
      assertFabricAccess(target, shop, 'جرد القماش');
    } catch (err: any) {
      setRouteGuardNotice({
        isVisible: true,
        attemptedTab: 'inventory',
        message: err?.message || 'غير مصرح بجرد هذا القماش'
      });
      return;
    }
    const nextSummary = getFabricColorAllocationSummary({ ...target, quantity: count });
    if (nextSummary.mode === 'per_color' && !nextSummary.isValid) {
      toast.error(
        'الكمية أقل من مجموع الألوان',
        nextSummary.error ||
          `لا يمكن أن يكون الإجمالي (${count}) أقل من مجموع كميات الألوان الموزعة (${nextSummary.allocatedSum}).`
      );
      return;
    }
    const updated = fabrics.map(f => f.id === id ? {
      ...f,
      quantity: count,
      notes: notes !== undefined ? notes : f.notes,
      lastInventoryDate: new Date().toISOString().slice(0, 10),
      updatedAt: new Date().toISOString()
    } : f);
    handleUpdateFabrics(updated);
    toast.success('تم حفظ الجرد اليدوي بنجاح');
  };

  const handleAssistantExecuteAction = useCallback(
    async (action: AssistantExecutableAction): Promise<{ success: boolean; message: string }> => {
      const role = currentUser?.role || 'owner';
      const canViewFinancials = role === 'owner' || role === 'receptionist';
      const isOwner = role === 'owner';
      const payload = action.payload || {};

      try {
        assertWorkshopAccess(shop.id, action.title || 'تنفيذ إجراء المساعد الذكي');

        if (action.type === 'UPDATE_ORDER_STATUS') {
          const orderNum = String(payload.orderNumber || '').trim();
          const newStatus = String(payload.newStatus || '').trim() as OrderStatus;
          const validStatuses: OrderStatus[] = ['received', 'cutting', 'sewing', 'fitting', 'ready', 'delivered'];
          if (!validStatuses.includes(newStatus)) {
            return { success: false, message: 'المرحلة المطلوبة غير صالحة.' };
          }
          if (role === 'tailor' && newStatus === 'delivered') {
            return { success: false, message: 'محجوب أمنياً: تسليم الطلب النهائي متاح للاستقبال أو المالك فقط.' };
          }
          const target = activeWorkshopOrders.find((o) => String(o.orderNumber) === orderNum);
          if (!target) {
            return { success: false, message: `لم يتم العثور على الطلب رقم #${orderNum}.` };
          }
          handleUpdateOrderStatus(target.id, newStatus);
          const statusLabel = ORDER_STATUS_CONFIG[newStatus]?.label || newStatus;
          return { success: true, message: `تم تحديث الطلب #${orderNum} إلى «${statusLabel}» بنجاح.` };
        }

        if (action.type === 'TOGGLE_ORDER_URGENT') {
          const orderNum = String(payload.orderNumber || '').trim();
          const target = activeWorkshopOrders.find((o) => String(o.orderNumber) === orderNum);
          if (!target) {
            return { success: false, message: `لم يتم العثور على الطلب رقم #${orderNum}.` };
          }
          assertOrderAccess(target, shop, 'تعديل أولوية الطلب');
          const nextUrgent = typeof payload.isUrgent === 'boolean' ? payload.isUrgent : !target.isUrgent;
          const updatedOrder: Order = {
            ...target,
            isUrgent: nextUrgent,
            updatedAt: new Date().toISOString(),
          };
          handleUpdateOrders(orders.map((o) => (o.id === target.id ? updatedOrder : o)));
          void syncSingleOrderTrackingToServer(updatedOrder, shop);
          toast.success(nextUrgent ? `تم تمييز الطلب #${orderNum} كمستعجل` : `تم إلغاء الاستعجال عن #${orderNum}`);
          return {
            success: true,
            message: nextUrgent ? `تم تفعيل الاستعجال للطلب #${orderNum}.` : `تم إلغاء الاستعجال عن الطلب #${orderNum}.`,
          };
        }

        if (action.type === 'UPDATE_ORDER_NOTES') {
          const orderNum = String(payload.orderNumber || '').trim();
          const noteText = String(payload.notes || '').trim().slice(0, 240);
          const target = activeWorkshopOrders.find((o) => String(o.orderNumber) === orderNum);
          if (!target || !noteText) {
            return { success: false, message: 'تعذر العثور على الطلب أو نص الملاحظة فارغ.' };
          }
          assertOrderAccess(target, shop, 'تحديث ملاحظات الطلب');
          const mergedNotes = target.notes?.trim()
            ? `${target.notes.trim()}\n• ${noteText}`
            : noteText;
          const updatedOrder: Order = {
            ...target,
            notes: mergedNotes,
            updatedAt: new Date().toISOString(),
          };
          handleUpdateOrders(orders.map((o) => (o.id === target.id ? updatedOrder : o)));
          toast.success(`تمت إضافة الملاحظة للطلب #${orderNum}`);
          return { success: true, message: `تم حفظ الملاحظة على الطلب #${orderNum}.` };
        }

        if (action.type === 'RECORD_ORDER_PAYMENT') {
          if (!canViewFinancials) {
            return { success: false, message: 'محجوب أمنياً: تسجيل الدفعات متاح للمالك أو الاستقبال فقط.' };
          }
          const orderNum = String(payload.orderNumber || '').trim();
          const amount = Number(payload.paymentAmount || 0);
          const paymentMethod = String(payload.paymentMethod || 'cash');
          const target = activeWorkshopOrders.find((o) => String(o.orderNumber) === orderNum);
          if (!target) {
            return { success: false, message: `لم يتم العثور على الطلب رقم #${orderNum}.` };
          }
          assertOrderAccess(target, shop, 'تسجيل دفعة مالية');
          const result = addOrderPayment({
            workshopId: shop.id,
            order: target,
            amount,
            paymentMethod,
            recordedBy: currentUser?.name || shop.ownerName || 'المساعد الذكي',
            note: String(payload.notes || 'دفعة مسجلة عبر المساعد الذكي'),
          });
          if (!result.success) {
            toast.error('تعذر تسجيل الدفعة', result.message);
            return { success: false, message: result.message };
          }
          handleUpdateOrders(orders.map((o) => (o.id === target.id ? result.updatedOrder : o)));
          void syncSingleOrderTrackingToServer(result.updatedOrder, shop);
          toast.success(`تم تحصيل ${amount} للطلب #${orderNum}`, result.message);
          return { success: true, message: result.message };
        }

        if (action.type === 'ADJUST_FABRIC_STOCK') {
          const fabId = String(payload.fabricId || '').trim();
          const fabName = String(payload.fabricName || '').trim();
          const newQuantity = Math.max(0, Number(payload.newQuantity ?? 0));
          const targetFab = workshopThobeFabrics.find(
            (f) => f.id === fabId || (fabName && f.name.trim() === fabName)
          );
          if (!targetFab) {
            return { success: false, message: 'لم يتم العثور على صنف القماش المحدد في المستودع.' };
          }
          handleUpdateFabric(targetFab.id, { quantity: newQuantity });
          return {
            success: true,
            message: `تم تحديث رصيد «${targetFab.name}» إلى ${newQuantity}.`,
          };
        }

        if (action.type === 'ADD_WORKSHOP_EXPENSE') {
          if (!isOwner) {
            return { success: false, message: 'محجوب أمنياً: تسجيل المصروفات مخصص لصاحب المشغل فقط.' };
          }
          const title = String(payload.expenseTitle || '').trim();
          const amount = Number(payload.expenseAmount || 0);
          const category = (String(payload.expenseCategory || 'other').trim() || 'other') as ExpenseCategory;
          const paymentMethod = (String(payload.paymentMethod || 'cash').trim() || 'cash') as ExpensePaymentMethod;
          if (!title || !Number.isFinite(amount) || amount <= 0) {
            return { success: false, message: 'بيانات المصروف غير مكتملة.' };
          }
          addWorkshopExpense(shop.id, {
            title,
            category,
            amount,
            date: new Date().toISOString().slice(0, 10),
            paymentMethod,
            recordedBy: currentUser?.name || shop.ownerName || 'مالك المشغل',
            note: payload.notes ? String(payload.notes) : 'مسجل عبر المساعد الذكي',
          });
          toast.success(`تم تسجيل مصروف: ${title}`, `${amount}`);
          return { success: true, message: `تم قيد المصروف «${title}» بمبلغ ${amount} في سجل المصروفات.` };
        }

        if (action.type === 'CREATE_CLIENT') {
          if (!canViewFinancials) {
            return { success: false, message: 'محجوب أمنياً: إضافة عميل جديد متاحة للمالك أو الاستقبال فقط.' };
          }
          const clientName = String(payload.clientName || '').trim();
          const clientPhone = String(payload.clientPhone || '').trim();
          const clientCity = String(payload.clientCity || '').trim();
          if (!clientName || !clientPhone) {
            return { success: false, message: 'يجب توفر اسم العميل ورقم الجوال.' };
          }
          const unitVal = getWorkshopPreferences().measurementUnit === 'inch' ? 'inch' : 'cm';
          const newClient: Client = {
            id: `cli-${Date.now()}`,
            workshopId: shop.id,
            workshopType: activeWorkshopType,
            name: clientName,
            phone: clientPhone,
            category: 'thobe',
            measurements: {
              unit: unitVal,
              category: 'thobe',
            },
            notes: payload.notes ? String(payload.notes) : '',
            city: clientCity,
            createdAt: new Date().toISOString(),
          };
          handleUpdateClients([newClient, ...clients]);
          toast.success('تمت إضافة العميل الجديد بنجاح', newClient.name);
          return { success: true, message: `تم إنشاء ملف العميل «${newClient.name}» بنجاح.` };
        }

        if (action.type === 'PREPARE_ORDER_DRAFT') {
          if (!canViewFinancials) {
            return { success: false, message: 'محجوب أمنياً: تجهيز مسودات الطلبات متاح للمالك أو الاستقبال فقط.' };
          }
          if (!ensureProductTypeEnabledForCreate('thobe') || !ensureCanCreateNewOrder(1)) {
            return { success: false, message: 'تعذر فتح مسودة الثوب بسبب إعدادات الباقة أو الحد الشهري.' };
          }
          const rawName = payload.clientName ? String(payload.clientName).trim() : undefined;
          const rawPhone = payload.clientPhone ? String(payload.clientPhone).trim() : undefined;
          const matchedClient =
            rawPhone || rawName
              ? workshopThobeClients.find((c) => {
                  const pMatch = rawPhone && (c.phone || '').includes(rawPhone.replace(/\D/g, ''));
                  const nMatch = rawName && c.name.trim().includes(rawName);
                  return Boolean(pMatch || nMatch);
                })
              : undefined;

          const prefillDraft: ThobeAssistantPrefill = {
            clientId: matchedClient?.id,
            clientName: matchedClient?.name || rawName,
            clientPhone: matchedClient?.phone || rawPhone,
            fabricId: payload.fabricId ? String(payload.fabricId) : undefined,
            fabricName: payload.fabricName ? String(payload.fabricName) : undefined,
            thobeColorName: payload.thobeColorName ? String(payload.thobeColorName) : undefined,
            fabricMeters: typeof payload.fabricMeters === 'number' ? payload.fabricMeters : undefined,
            price: typeof payload.price === 'number' ? payload.price : undefined,
            deposit: typeof payload.deposit === 'number' ? payload.deposit : undefined,
            deliveryDate: payload.deliveryDate ? String(payload.deliveryDate) : undefined,
            isUrgent: typeof payload.isUrgent === 'boolean' ? payload.isUrgent : undefined,
            notes: payload.notes ? String(payload.notes) : undefined,
          };

          setIsNewOrderTypeModalOpen(false);
          setOrderToEditForThobe(null);
          setTemplateOrderForThobe(null);
          setThobeInitialDesign(null);
          setPreselectedClientForThobeOrder(matchedClient || null);
          setThobeAssistantPrefill(prefillDraft);
          setIsThobeOrderWizardOpen(true);
          setIsSmartAssistantOpen(false);

          return {
            success: true,
            message: 'تم فتح مسودة طلب الثوب بالبيانات المقترحة للمراجعة والحفظ اليدوي.',
          };
        }

        return { success: false, message: 'نوع الإجراء غير معروف.' };
      } catch (err: any) {
        const msg = err?.message || 'تعذر تنفيذ الإجراء المطلوب.';
        toast.error('تعذر التنفيذ', msg);
        return { success: false, message: msg };
      }
    },
    [
      currentUser,
      shop,
      activeWorkshopOrders,
      orders,
      workshopThobeFabrics,
      workshopThobeClients,
      clients,
      activeWorkshopType,
      ensureProductTypeEnabledForCreate,
      ensureCanCreateNewOrder,
      handleUpdateOrderStatus,
      handleUpdateOrders,
      handleUpdateFabric,
      handleUpdateClients,
    ]
  );

  const handleStartInteractiveGuide = useCallback(
    (workflowId: GuideWorkflowId) => {
      if (!currentUser) return;
      if (isCurrentShopSuspended) {
        toast.warning('المشغل متوقف', 'لا يمكن تشغيل الإرشاد التفاعلي أثناء توقف الحساب.');
        return;
      }
      if (!isShopFeatureEnabled(shop, 'tailorGuide')) {
        toast.warning('ميزة غير مفعّلة', 'ميزة الإرشاد التفاعلي غير مفعّلة في باقة مشغلك الحالية.');
        return;
      }
      const perm = checkGuidePermission(workflowId, currentUser.role, shop);
      if (!perm.allowed) {
        toast.warning('غير مصرح بهذه الجولة', perm.reason || 'ليست لديك صلاحية الوصول لهذه الخطوات.');
        return;
      }
      const workflow = GUIDE_WORKFLOWS[workflowId];
      if (!workflow) return;

      setIsSmartAssistantOpen(false);
      setIsCommandPaletteOpen(false);

      if (workflow.entryTab && activeTabRef.current !== workflow.entryTab) {
        handleNavigateTab(workflow.entryTab, { immediate: true });
      }

      let initialStep = 0;
      if (workflowId === 'create_thobe_order') {
        if (isThobeOrderWizardOpen) {
          initialStep = 2;
        } else if (isNewOrderTypeModalOpen) {
          initialStep = 1;
        }
      }

      setActiveGuideSession({
        workflowId,
        stepIndex: initialStep,
        isPaused: false,
        updatedAt: Date.now(),
      });
    },
    [
      currentUser,
      isCurrentShopSuspended,
      shop,
      handleNavigateTab,
      isThobeOrderWizardOpen,
      isNewOrderTypeModalOpen,
    ]
  );

  const handleAttemptOpenMissingTarget = useCallback(
    (step: GuideStepDefinition) => {
      if (step.id === 'choose_thobe_type') {
        handleOpenNewOrder();
        return;
      }
      if (
        step.id === 'choose_entry_mode' ||
        step.id === 'fill_client_info' ||
        step.id === 'choose_fabric_and_price' ||
        step.id === 'enter_measurements' ||
        step.id === 'set_deposit_and_save'
      ) {
        handleOpenNewThobeOrder();
        return;
      }
      if (step.targetSelectors.some((s) => s.includes('guide-secondary-garments-grid'))) {
        handleOpenNewOrder();
        return;
      }
      if (step.targetSelectors.some((s) => s.includes('pos-'))) {
        setQuickPosOrder(null);
        setIsQuickPosOpen(true);
        return;
      }
      if (step.targetSelectors.some((s) => s.includes('guide-client-'))) {
        handleOpenNewClient();
        return;
      }
      if (step.requiredTab) {
        handleNavigateTab(step.requiredTab, { immediate: true });
      }
    },
    [
      handleNavigateTab,
      handleOpenNewOrder,
      handleOpenNewThobeOrder,
      handleOpenNewClient,
    ]
  );

  // Auth handlers
  const handleLoginSuccess = (user: User) => {
    setCurrentUser(user);
    setUserState(user);
    setIsLoginModalOpen(false);
    initTheme();

    let resolvedShop = shop;
    // Sync shop if the user belongs to a known shop
    try {
      const allShops = getAdminShops();
      const matchedShop = allShops.find(s => s.id === user.shopId);
      if (matchedShop) {
        saveShopProfile(matchedShop);
        setShop(matchedShop);
        resolvedShop = matchedShop;
      } else {
        const storedProfile = getShopProfile();
        if (storedProfile && user.shopId && storedProfile.id === user.shopId) {
          setShop(storedProfile);
          resolvedShop = storedProfile;
        } else if (user.shopId || user.shopName) {
          const updatedShop = {
            ...shop,
            ...(user.shopId ? { id: user.shopId } : {}),
            ...(user.shopName ? { name: user.shopName } : {})
          };
          saveShopProfile(updatedShop);
          setShop(updatedShop);
          resolvedShop = updatedShop;
        }
      }
    } catch {
      // safe fallback
    }

    if (!canUserAccessTab(user, activeTabRef.current)) {
      const targetTab = getDefaultTabForUser(user, resolvedShop, activeWorkshopType);
      setActiveTab(targetTab);
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', `#${targetTab}`);
      }
    }
    setRouteGuardNotice(null);
  };

  const handleStaffSwitched = (nextUser: User) => {
    setCurrentUser(nextUser);
    setUserState(nextUser);
    setIsStaffPinSwitchOpen(false);
    setRouteGuardNotice(null);
    if (!canUserAccessTab(nextUser, activeTabRef.current)) {
      const targetTab = getDefaultTabForUser(nextUser, shop, activeWorkshopType);
      setActiveTab(targetTab);
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', `#${targetTab}`);
      }
    }
  };

  // Simulation Mode Handlers (Audited Super Admin Impersonation)
  const handleStartSimulation = (
    shopToSimulate: TailorShop,
    meta?: {
      reason?: string;
      mode?: 'readonly' | 'authorized_support';
      impersonatorName?: string;
      impersonatorRole?: SimulationSession['impersonatorRole'];
    }
  ) => {
    const simObj: SimulationSession = {
      isSimulating: true,
      shopId: shopToSimulate.id,
      shopName: shopToSimulate.name,
      ownerName: shopToSimulate.ownerName,
      shopCity: shopToSimulate.city,
      shopPhone: shopToSimulate.phone,
      businessType: shopToSimulate.businessType,
      workshopType: 'thobe',
      planName: shopToSimulate.planName,
      startedAt: new Date().toISOString(),
      reason: meta?.reason,
      mode: meta?.mode || 'readonly',
      impersonatorName: meta?.impersonatorName,
      impersonatorRole: meta?.impersonatorRole
    };
    setSimulationSession(simObj);
    setSimulationSessionState(simObj);

    const mockSimUser: User = {
      id: `sim-${shopToSimulate.id}`,
      name: shopToSimulate.ownerName || 'مدير المشغل (محاكاة)',
      email: `${shopToSimulate.phone || 'shop'}@tailor.sa`,
      role: 'owner',
      phone: shopToSimulate.phone,
      avatar: '',
      shopId: shopToSimulate.id,
      shopName: shopToSimulate.name,
      isSimulation: true
    };
    setUserState(mockSimUser);
    setShop(shopToSimulate);
    setActiveTab('dashboard');
  };

  const handleExitSimulation = () => {
    if (simulationSession?.isSimulating) {
      void endWorkshopSimulationOnServer({
        shopId: simulationSession.shopId,
        shopName: simulationSession.shopName
      });
    }
    clearSimulationSession();
    setSimulationSessionState(null);
    const profile = getShopProfile();
    setShop(profile);
    setUserState(getCurrentUser());
    setActiveTab('admin');
  };

  const handleLogout = () => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('dark');
    }
    void logoutAdminOnServer();
    void logoutWorkshopOnServer();
    clearAllSessionTokens();
    import('./lib/firebase')
      .then((m) => m.signOutFirebase())
      .catch(() => {});
    setCurrentUser(null);
    setUserState(null);
    clearWorkshopTabMemory();
    clearSimulationSession();
    setSimulationSessionState(null);
    setAdminAuthenticated(false);
    lockPortalGate();
    setIsLoginModalOpen(true);
    setIsClientModalOpen(false);
    setIsOrderModalOpen(false);
    setIsNewOrderTypeModalOpen(false);
    setIsYalakOrderModalOpen(false);
    setIsShirtOrderModalOpen(false);
    setIsPantsOrderModalOpen(false);
    setIsSuitOrderModalOpen(false);
    setIsCombinedOrderModalOpen(false);
    setIsShopProfileOpen(false);
    setIsReceiptOpen(false);
    setIsClientDetailOpen(false);
    setActiveTab('dashboard');
  };

  const handleOpenAdmin = (preserveAuth: boolean = false) => {
    if (!getAdminBearerToken() && isOfflineAdminSessionActive() && !hasAnyOfflineAdminConfigured()) {
      clearAdminSession();
      setAdminAuthenticated(false);
    }
    // If already verified or preserveAuth is requested, enter admin dashboard directly
    if (preserveAuth || (isAdminAuthenticated() && isPortalGateUnlocked())) {
      setIsLoginModalOpen(false);
      setActiveTab('admin');
      return;
    }
    // Otherwise open the unified reference LoginModal on the Admin tab
    setLoginInitialTab('admin');
    setIsLoginModalOpen(true);
  };

  // Counts (Strictly isolated by active workshop)
  const urgentOrdersCount = useMemo(() => {
    return activeWorkshopOrders.filter(o => o.isUrgent && o.status !== 'delivered').length;
  }, [activeWorkshopOrders]);

  const thobeLowStockCount = useMemo(() => {
    return workshopThobeFabrics.filter(f => f.quantity <= f.minAlertThreshold).length;
  }, [workshopThobeFabrics]);

  const lowStockCount = thobeLowStockCount;

  // Critical Deliveries & Upcoming Fittings Count (Overdue, Due Today/Tomorrow, Urgent)
  const criticalDeliveriesCount = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const d = new Date();
    d.setDate(d.getDate() + 1);
    const tomorrowStr = d.toISOString().slice(0, 10);

    return activeWorkshopOrders.filter(o => {
      if (o.status === 'delivered' || o.status === 'cancelled') return false;
      const del = o.deliveryDate?.slice(0, 10);
      const fit = o.fittingDate?.slice(0, 10);
      return (del && del <= tomorrowStr) || (fit && fit <= tomorrowStr) || o.isUrgent;
    }).length;
  }, [activeWorkshopOrders]);

  // #2 App Badge API: sync urgent & due-soon deliveries count to installed PWA icon
  useEffect(() => {
    const badgeCount = currentUser ? Math.max(urgentOrdersCount, criticalDeliveriesCount) : 0;
    syncAppBadge(badgeCount);
    return () => syncAppBadge(0);
  }, [currentUser, urgentOrdersCount, criticalDeliveriesCount]);

  // #5 Screen Wake Lock API: keep screen awake while taking measurements or designing orders
  const shouldKeepScreenAwake =
    activeTab === 'customizer' ||
    isThobeOrderWizardOpen ||
    isYalakOrderModalOpen ||
    isShirtOrderModalOpen ||
    isPantsOrderModalOpen ||
    isSuitOrderModalOpen ||
    isClientModalOpen;
  useScreenWakeLock(shouldKeepScreenAwake);

  // Handlers for Quick POS and Delivery Alerts
  const handleOpenQuickPos = (order?: Order | null) => {
    if (!hasStaffPermission(currentUser, 'finance.payments')) {
      toast.error('صلاحية غير متاحة', 'حسابك الحالي لا يملك صلاحية تسجيل المدفوعات والقبض السريع.');
      return;
    }
    setQuickPosOrder(order || null);
    setIsQuickPosOpen(true);
  };

  const handleOpenDeliveryAlerts = () => {
    setIsDeliveryAlertsOpen(true);
  };

  // Stable callback references for memoized tabs & Navbar to prevent unnecessary re-renders
  const stableOpenNewOrder = useStableCallback(() => handleOpenNewOrder());
  const stableCreateOrderForClient = useStableCallback((client: Client) => handleOpenNewOrder(client));
  const stableOpenNewClient = useStableCallback(handleOpenNewClient);
  const stableEditClient = useStableCallback(handleEditClient);
  const stableDeleteClient = useStableCallback(handleDeleteClient);
  const stableViewClientMeasurements = useStableCallback(handleViewClientMeasurements);
  const stableViewThobeOrderDetail = useStableCallback(handleViewThobeOrderDetail);
  const stableEditOrder = useStableCallback(handleEditOrder);
  const stableRepeatOrder = useStableCallback(handleRepeatThobeOrder);
  const stableDeleteOrder = useStableCallback(handleDeleteOrder);
  const stablePrintReceipt = useStableCallback(handlePrintReceipt);
  const stableOpenPaymentVoucher = useStableCallback((order: Order, paymentRecord?: OrderPaymentRecord | null) => {
    setVoucherOrder(order);
    setVoucherPaymentRecord(paymentRecord || null);
    setVoucherAmountOverride(undefined);
    setIsPaymentVoucherOpen(true);
  });
  const stableUpdateOrderStatus = useStableCallback(handleUpdateOrderStatus);
  const stableScrapOrderFabric = useStableCallback(handleScrapOrderFabric);
  const stableUnscrapOrderFabric = useStableCallback(handleUnscrapOrderFabric);
  const stableAdvanceStatus = useStableCallback((orderId: string) => {
    handleAdvanceThobeOrderStatus(orderId);
  });
  const stableNavigateTab = useStableCallback((tab: AppTab) => handleNavigateTab(tab));
  const stableOpenProductionBoard = useStableCallback(() => {
    setOrdersViewMode('cards');
    try {
      localStorage.setItem('khayt_orders_view_mode', 'cards');
    } catch {
      // ignore
    }
    handleNavigateTab('orders');
  });
  const stableOpenNewYalakOrder = useStableCallback(() => handleOpenNewYalakOrder());
  const stableOpenCombinedOrder = useStableCallback(() => handleOpenCombinedOrder());
  const stableViewLinkedOrderById = useStableCallback(handleViewLinkedOrderById);
  const stableOpenThobeOrderWithStudioDesign = useStableCallback(handleOpenThobeOrderWithStudioDesign);
  const stableOpenYalakOrderWithStudioDesign = useStableCallback(handleOpenYalakOrderWithStudioDesign);
  const stableOpenShirtOrderWithStudioDesign = useStableCallback(handleOpenShirtOrderWithStudioDesign);
  const stableOpenPantsOrderWithStudioDesign = useStableCallback(handleOpenPantsOrderWithStudioDesign);
  const stableOpenSuitOrderWithStudioDesign = useStableCallback(handleOpenSuitOrderWithStudioDesign);
  const stableOpenInventory = useStableCallback(() => handleNavigateTab('inventory'));
  const stableOpenDeliveryAlerts = useStableCallback(handleOpenDeliveryAlerts);
  const stableOpenQuickPosNull = useStableCallback(() => handleOpenQuickPos(null));
  const stableOpenQuickPosOrder = useStableCallback((order?: Order | null) => handleOpenQuickPos(order ?? null));
  const stableAddFabric = useStableCallback(handleAddFabric);
  const stableUpdateFabric = useStableCallback(handleUpdateFabric);
  const stableDeleteFabric = useStableCallback(handleDeleteFabric);
  const stableManualInventory = useStableCallback(handleManualInventory);
  const stableOpenShopProfile = useStableCallback(() => {
    if (!hasStaffPermission(currentUser, 'settings.view')) {
      toast.error('صلاحية غير متاحة', 'تعديل ملف المشغل مخصص لمن يملك صلاحية الإعدادات.');
      return;
    }
    if (!isCurrentShopSuspended) setIsShopProfileOpen(true);
  });
  const stableOpenStaffSwitch = useStableCallback(() => {
    if (!isCurrentShopSuspended) setIsStaffPinSwitchOpen(true);
  });
  const stableOpenStaffManagement = useStableCallback(() => {
    if (!hasStaffPermission(currentUser, 'staff.manage')) {
      toast.error('صلاحية غير متاحة', 'إدارة الموظفين والصلاحيات مخصصة لصاحب المشغل فقط.');
      return;
    }
    if (!isCurrentShopSuspended) setIsStaffManagementOpen(true);
  });
  const stableOpenLogin = useStableCallback(() => {
    setLoginInitialTab('credentials');
    setIsLoginModalOpen(true);
  });
  const stableLogout = useStableCallback(handleLogout);
  const stableOpenWelcome = useStableCallback(() => setIsWelcomeModalOpen(true));
  const stableCloseWelcome = useStableCallback(() => setIsWelcomeModalOpen(false));
  const stableOpenCommandPalette = useStableCallback(() => {
    if (!isCurrentShopSuspended) setIsCommandPaletteOpen(true);
  });
  const stableCloseCommandPalette = useStableCallback(() => setIsCommandPaletteOpen(false));
  const stableCloseSmartAssistant = useStableCallback(() => {
    setIsSmartAssistantOpen(false);
    setSmartAssistantPrompt(undefined);
  });
  const stableOpenTrashBin = useStableCallback(() => setIsTrashBinOpen(true));
  const stableOpenCustomerDisplay = useStableCallback(() => setIsCustomerDisplayControlOpen(true));
  const stableOpenFamilyGroups = useStableCallback(() => setIsFamilyGroupsOpen(true));
  const stableOpenBranchManager = useStableCallback(() => setIsBranchManagerOpen(true));
  const stableOpenBackup = useStableCallback(() => setIsBackupModalOpen(true));
  const findOrderByNumberNormalized = useCallback(
    (orderNumber?: string): Order | null => {
      if (!orderNumber) return null;
      const target = orderNumber.replace(/^#/, '').trim().toLowerCase();
      if (!target) return null;
      return (
        activeWorkshopOrders.find((o) => o.orderNumber.replace(/^#/, '').trim().toLowerCase() === target) ||
        activeWorkshopOrders.find((o) => o.orderNumber.replace(/^#/, '').trim().toLowerCase().includes(target)) ||
        null
      );
    },
    [activeWorkshopOrders]
  );
  const stableAssistantOpenOrderByNumber = useStableCallback((orderNumber: string) => {
    const matched = findOrderByNumberNormalized(orderNumber);
    if (matched) {
      handleViewThobeOrderDetail(matched);
    } else {
      handleNavigateTab('orders');
    }
  });
  const stableAssistantOpenQuickPosByNumber = useStableCallback((orderNumber?: string) => {
    const matched = findOrderByNumberNormalized(orderNumber);
    handleOpenQuickPos(matched);
  });
  const stableAssistantOpenWhatsApp = useStableCallback((orderNumber?: string) => {
    const matched =
      findOrderByNumberNormalized(orderNumber) ||
      activeWorkshopOrders.find((o) => o.status === 'ready') ||
      activeWorkshopOrders[0] ||
      null;
    if (matched) {
      setWhatsAppModalOrder(matched);
    } else {
      handleNavigateTab('orders');
    }
  });
  const stableAssistantOpenProductionBoard = useStableCallback(() => {
    setOrdersViewMode('cards');
    handleNavigateTab('orders');
  });
  const stablePreviewCustomerView = useStableCallback((token: string) => handlePreviewCustomerView(token));

  const latestTrackingShopRef = useRef(shop);
  latestTrackingShopRef.current = shop;
  const syncedTrackingShopRef = useRef<string>('');
  const syncedTrackingMapRef = useRef<Map<string, string>>(new Map());
  const syncedTrackingOrderSigRef = useRef<WeakMap<Order, string>>(new WeakMap());
  useEffect(() => {
    const activeShop = latestTrackingShopRef.current;
    if (!currentUser || !activeShop?.id || isCurrentShopSuspended || !getPreferredAuthHeader()) return;
    if (activeShop.id === STRESS_WORKSHOP_ID) return;
    if (activeWorkshopOrders.length === 0) return;

    if (syncedTrackingShopRef.current !== activeShop.id) {
      syncedTrackingShopRef.current = activeShop.id;
      syncedTrackingMapRef.current.clear();
    }

    const prevMap = syncedTrackingMapRef.current;
    const objSigCache = syncedTrackingOrderSigRef.current;
    const isInitialBatch = prevMap.size === 0;
    const changedOrders: Order[] = [];

    for (const o of activeWorkshopOrders) {
      if (o.id.startsWith('stress-ord-')) continue;
      let orderSig = objSigCache.get(o);
      if (orderSig === undefined) {
        orderSig = `${o.status}:${o.updatedAt || ''}:${o.trackingToken || ''}`;
        objSigCache.set(o, orderSig);
      }
      if (prevMap.get(o.id) !== orderSig) {
        changedOrders.push(o);
      }
    }

    if (changedOrders.length === 0) return;

    const timer = window.setTimeout(() => {
      const targetShop = latestTrackingShopRef.current;
      if (!targetShop?.id) return;
      for (const o of changedOrders) {
        const sig = objSigCache.get(o) ?? `${o.status}:${o.updatedAt || ''}:${o.trackingToken || ''}`;
        prevMap.set(o.id, sig);
      }
      if (!isInitialBatch && changedOrders.length === 1) {
        void syncSingleOrderTrackingToServer(changedOrders[0], targetShop);
      } else {
        void syncWorkshopTrackingsToServer(changedOrders.slice(0, 60), targetShop);
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [currentUser, shop?.id, isCurrentShopSuspended, activeWorkshopOrders]);

  const shopLiveStats = useMemo(() => ({
    totalOrdersCount: activeWorkshopOrders.length,
    urgentOrdersCount,
    lowStockCount,
    criticalDeliveriesCount,
    clientsCount: activeWorkshopClients.length,
  }), [activeWorkshopOrders.length, urgentOrdersCount, lowStockCount, criticalDeliveriesCount, activeWorkshopClients.length]);

  const [trashCount, setTrashCount] = useState<number>(() => getTrashCount(shop?.id || ''));

  useEffect(() => {
    const syncTrash = () => setTrashCount(getTrashCount(shop?.id || ''));
    syncTrash();
    window.addEventListener(TRASH_CHANGE_EVENT, syncTrash);
    return () => window.removeEventListener(TRASH_CHANGE_EVENT, syncTrash);
  }, [shop?.id]);

  // Customer Facing Display (#17): standalone URL route (#customer-display) or fullscreen preview
  if (customerDisplayRoute.active || isInlineCustomerDisplayOpen) {
    return (
      <React.Suspense
        fallback={
          <div className="min-h-screen bg-[#141E26] flex flex-col items-center justify-center p-6 text-center font-sans text-[#FFFCF5]" dir="rtl">
            <GhurzahStitchSpinner size="lg" className="mb-3" />
            <p className="text-xs font-bold text-[#DFD4BA]">جاري تجهيز شاشة العميل المباشرة...</p>
          </div>
        }
      >
        <LazyCustomerFacingDisplayView
          shopId={customerDisplayRoute.shopId || shop?.id}
          fallbackShop={shop}
          onExit={
            isInlineCustomerDisplayOpen
              ? () => setIsInlineCustomerDisplayOpen(false)
              : currentUser
              ? () => {
                  if (typeof window !== 'undefined') {
                    window.history.replaceState(null, '', `${window.location.pathname}#dashboard`);
                  }
                  setCustomerDisplayRoute({ active: false });
                }
              : undefined
          }
        />
      </React.Suspense>
    );
  }

  // Public Customer Order Tracking Page (scanned via QR barcode — requires zero login and exposes zero PII)
  if (publicTrackingToken && isValidTrackingToken(publicTrackingToken)) {
    return (
      <React.Suspense
        fallback={
          <div className="min-h-screen bg-[#FBF3E2] dark:bg-[#141E26] flex flex-col items-center justify-center p-6 text-center font-sans" dir="rtl">
            <GhurzahStitchSpinner size="lg" className="mb-3" />
            <p className="text-xs font-bold text-[#7A6B50] dark:text-[#A9B7C0]">جاري تحميل حالة الطلب وتفاصيل التصميم...</p>
          </div>
        }
      >
        <LazyPublicOrderTrackingView
          trackingToken={publicTrackingToken}
          onExitTracking={handleExitTracking}
        />
      </React.Suspense>
    );
  }

  // Admin Portal Gate & Role-Based Dashboard
  if (activeTab === 'admin') {
    return (
      <React.Suspense fallback={
        <div className="min-h-screen bg-[#141E26] flex flex-col items-center justify-center p-6 text-[#F5ECD7] text-center font-sans" dir="rtl">
          <div className="w-14 h-14 rounded-2xl bg-[#244951] border border-[#F0A85E]/55 flex items-center justify-center mb-4">
            <ShieldCheck className="w-7 h-7 text-[#F0A85E]" />
          </div>
          <GhurzahStitchSpinner size="sm" className="mb-2.5" />
          <h2 className="text-lg font-black text-[#F5ECD7] mb-1">جاري فتح بوابة الإدارة العليا...</h2>
          <p className="text-xs text-[#CFC5AE]">التحقق من التشفير وتجهيز لوحة التحكم المركزية للمنصة</p>
        </div>
      }>
        <LazyAdminDashboard 
          onBackToApp={() => setActiveTab('dashboard')} 
          onLoginAsUser={(user) => {
            handleLoginSuccess(user);
            setActiveTab('dashboard');
          }}
          onStartSimulation={handleStartSimulation}
        />
      </React.Suspense>
    );
  }

  // REQUIREMENT 1: If user is not logged in on this device, lock and show clean login view directly
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#141E26] flex flex-col font-sans">
        <LoginModal
          isOpen={true}
          isForcedLock={true}
          onClose={() => {}}
          onLoginSuccess={handleLoginSuccess}
          onOpenAdmin={() => {
            handleOpenAdmin(true);
          }}
          currentUser={null}
          initialTab={loginInitialTab}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FBF3E2] dark:bg-[#141E26] flex flex-col font-sans selection:bg-[#E08A3C] selection:text-[#1E2B33] w-full max-w-full overflow-x-hidden">
      <ScrollProgressBar />
      <BackToTopButton />
      {/* Audited Simulation / Support Impersonation Status Banner */}
      {simulationSession?.isSimulating && (
        <div className="sticky top-0 z-50 bg-[#1E2B33] text-[#F5ECD7] border-b border-[#F0A85E]/60 shadow-md px-3 py-2 sm:px-6">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <Eye className="w-4 h-4 text-[#F0A85E] shrink-0" />
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-[#F5ECD7]">
                  وضع الدخول الإداري لمشغل: <strong className="text-[#F0A85E] font-black">{simulationSession.shopName}</strong>
                </span>
                <StatusBadge
                  tone={simulationSession.mode === 'authorized_support' ? 'amber' : 'sky'}
                  size="xs"
                >
                  {simulationSession.mode === 'authorized_support' ? 'دعم فني مفوّض' : 'معاينة قراءة فقط'}
                </StatusBadge>
                {simulationSession.reason && (
                  <span className="hidden md:inline text-[#DFD5BE] text-[11px] truncate max-w-xs">
                    · السبب: {simulationSession.reason}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="luxury"
                size="sm"
                onClick={handleExitSimulation}
                leftIcon={<ShieldCheck className="w-3.5 h-3.5" />}
              >
                إنهاء الجلسة والعودة للإدارة
              </Button>
            </div>
          </div>
        </div>
      )}


      {/* Top Navigation */}
      <Navbar 
        activeTab={activeTab}
        setActiveTab={stableNavigateTab}
        urgentOrdersCount={urgentOrdersCount}
        lowStockCount={lowStockCount}
        criticalDeliveriesCount={criticalDeliveriesCount}
        onRefreshData={refreshAllData}
        currentUser={currentUser}
        shop={shop}
        workshopType={activeWorkshopType}
        isSuspended={isCurrentShopSuspended}
        onOpenLogin={stableOpenLogin}
        onOpenShopProfile={stableOpenShopProfile}
        onLogout={stableLogout}
        onOpenDeliveryAlerts={stableOpenDeliveryAlerts}
        onOpenQuickPos={stableOpenQuickPosNull}
        onOpenWelcome={stableOpenWelcome}
        onOpenCommandPalette={stableOpenCommandPalette}
        onOpenSmartAssistant={isShopFeatureEnabled(shop, 'tailorGuide') ? stableOpenSmartAssistant : undefined}
        onOpenNewOrder={stableOpenNewOrder}
        trashCount={trashCount}
        onOpenTrashBin={stableOpenTrashBin}
        onOpenCustomerDisplay={stableOpenCustomerDisplay}
        familyGroupsCount={familyGroupsCount}
        onOpenFamilyGroups={stableOpenFamilyGroups}
        branchesCount={workshopBranches.length}
        activeBranchName={activeBranchObj?.name}
        onOpenBranchManager={stableOpenBranchManager}
        onOpenStaffSwitch={stableOpenStaffSwitch}
        onOpenStaffManagement={stableOpenStaffManagement}
      />

      {/* Multi-Branch Active Scope Strip (#81 — only shown when shop has >1 branch or active branch filter) */}
      {!isCurrentShopSuspended && (workshopBranches.length > 1 || activeBranchId !== 'all') && (
        <div className="w-full bg-[#FBF3E2]/95 dark:bg-[#141E26]/95 border-b border-[#DECDA6] dark:border-[#345E67] px-3 sm:px-6 lg:px-8 py-1.5">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-3.5 h-3.5 text-[#A65C1B] dark:text-[#F0A85E] shrink-0" />
              <span className="font-bold text-[#7A6B50] dark:text-[#A9B7C0]">نطاق الفرع:</span>
              <span className="font-black text-[#1E2B33] dark:text-[#F2F4F5] truncate">
                {activeBranchObj ? `${activeBranchObj.name} (${activeBranchObj.code})` : 'جميع الفروع (عرض موحّد)'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {activeBranchId !== 'all' && (
                <button
                  type="button"
                  onClick={() => handleSelectBranch('all')}
                  className="px-2.5 py-1 rounded-lg bg-[#FFFCF5] dark:bg-[#244951] border border-[#DECDA6] dark:border-[#345E67] text-[11px] font-bold text-[#1E2B33] dark:text-[#DFD5BE] hover:border-[#E08A3C] cursor-pointer"
                >
                  عرض جميع الفروع
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsBranchManagerOpen(true)}
                className="px-2.5 py-1 rounded-lg bg-[#1E2B33] hover:bg-[#264B53] text-[#F5ECD7] text-[11px] font-black cursor-pointer"
              >
                تبديل / مقارنة الفروع
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cinematic Atelier Transitions Stage (Section Silk Sweep, Studio Spotlight & Theme Eclipse) */}
      <AtelierTransitionStage
        activeTab={activeTab}
        navDirection={navDirection}
        workshopType={activeWorkshopType}
      />

      {/* Route Guard Security / Restriction Alert */}
      {routeGuardNotice?.isVisible && (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4">
          <div className="p-3.5 bg-[#F5DCBB]/35 dark:bg-[#F0A85E]/15 border border-[#E08A3C]/45 rounded-2xl flex flex-wrap items-center justify-between gap-2.5 text-xs text-[#A65C1B] dark:text-[#F0A85E] shadow-2xs animate-in fade-in duration-150">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <ShieldAlert className="w-4 h-4 text-[#8E4F37] dark:text-[#F0A85E] shrink-0" />
              <span className="font-bold break-words">{routeGuardNotice.message}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRouteGuardNotice(null)}
            >
              إغلاق
            </Button>
          </div>
        </div>
      )}

      {/* Platform Broadcast Announcement Banner */}
      {platformAnnouncement?.isActive && !isCurrentShopSuspended && dismissedAnnouncementId !== `${platformAnnouncement.id}:${platformAnnouncement.createdAt}` && (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4">
          <div
            className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-2xs animate-in fade-in duration-150 ${
              platformAnnouncement.type === 'warning'
                ? 'bg-[#F5DCBB]/35 border-[#E08A3C]/45 text-[#A65C1B] dark:text-[#F0A85E]'
                : platformAnnouncement.type === 'success'
                  ? 'bg-[#E6ECEF]/40 border-[#264B53]/35 text-[#1E2B33] dark:text-[#A9B7C0]'
                  : 'bg-[#264B53]/10 dark:bg-[#244951] border-[#264B53]/30 dark:border-[#345E67]/35 text-[#1E2B33] dark:text-[#F2F4F5]'
            }`}
          >
            <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
              <div
                className={`p-2 rounded-xl border shrink-0 ${
                  platformAnnouncement.type === 'warning'
                    ? 'bg-[#F5DCBB]/45 border-[#E08A3C]/40 text-[#A65C1B] dark:text-[#F0A85E]'
                    : platformAnnouncement.type === 'success'
                      ? 'bg-[#E6ECEF]/50 border-[#264B53]/30 text-[#264B53] dark:text-[#A9B7C0]'
                      : 'bg-[#264B53]/15 dark:bg-[#141E26] border-[#264B53]/25 dark:border-[#345E67] text-[#264B53] dark:text-[#A9B7C0]'
                }`}
              >
                <Megaphone className="w-4 h-4" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="font-black text-xs sm:text-sm truncate">
                  {platformAnnouncement.title}
                </div>
                <p className="text-xs font-medium opacity-90 break-words leading-relaxed">
                  {platformAnnouncement.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const key = `${platformAnnouncement.id}:${platformAnnouncement.createdAt}`;
                setDismissedAnnouncementId(key);
                try {
                  sessionStorage.setItem('ghorzah_dismissed_announcement_id', key);
                } catch {}
              }}
              className="self-end sm:self-center inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-current/25 hover:bg-black/5 dark:hover:bg-white/10 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0"
              title="إخفاء الإعلان"
            >
              <X className="w-3.5 h-3.5" />
              <span>إخفاء</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 pb-8">
        {/* Suspended Workshop Screen: Strictly blocks Dashboard, Orders, Clients, Inventory, Accounts, Settings, and all shop data */}
        {isCurrentShopSuspended ? (
          <div className="min-h-[55vh] flex items-center justify-center py-6 px-4">
            <div className="max-w-md w-full bg-[#FFFCF5] dark:bg-[#244951] rounded-3xl border border-[#DECDA6] dark:border-[#345E67] shadow-xl p-8 sm:p-10 text-center space-y-6 animate-in fade-in duration-200">
              <div className="w-20 h-20 mx-auto rounded-3xl bg-[#F7E7E1] dark:bg-[#B94A58]/20 border border-[#DFB1A6] dark:border-[#B94A58]/40 text-[#B94A58] dark:text-[#E87E8B] flex items-center justify-center font-bold shadow-xs">
                <ShieldAlert className="w-10 h-10" />
              </div>
              
              <div className="space-y-2">
                <StatusBadge tone="rose" size="sm">حالة الحساب: متوقف</StatusBadge>
                <h2 className="text-2xl sm:text-3xl font-black text-[#1E2B33] dark:text-[#F2F4F5] tracking-tight">
                  حسابك متوقف
                </h2>
                <p className="text-sm font-semibold text-[#7A6B50] dark:text-[#DFD5BE] leading-relaxed pt-1">
                  يرجى التواصل مع الإدارة لمزيد من المعلومات.
                </p>
              </div>

              <div className="bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] rounded-2xl p-4 text-xs text-right space-y-2.5 text-[#1E2B33] dark:text-[#DFD5BE]">
                <div className="flex items-center justify-between">
                  <span className="text-[#7A6B50] dark:text-[#A9B7C0]">اسم المشغل:</span>
                  <span className="font-bold text-[#1E2B33] dark:text-[#F2F4F5]">{shop.name}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#7A6B50] dark:text-[#A9B7C0]">معرف المشغل:</span>
                  <span className="font-mono text-[#7A6B50] dark:text-[#DFD5BE]">{shop.id}</span>
                </div>
                {shop.suspensionReason && (
                  <div className="pt-2 border-t border-[#DECDA6] dark:border-[#345E67] text-[#7A6B50] dark:text-[#DFD5BE]">
                    <span className="text-[#7A6B50] dark:text-[#A9B7C0] block mb-1 font-bold">ملاحظة الإدارة:</span>
                    <p className="bg-[#FFFCF5] dark:bg-[#244951] p-2.5 rounded-xl border border-[#DECDA6] dark:border-[#345E67] text-[#1E2B33] dark:text-[#F2F4F5] font-medium leading-relaxed">
                      {shop.suspensionReason}
                    </p>
                  </div>
                )}
              </div>

              <div className="pt-2">
                <Button
                  variant="primary"
                  size="md"
                  fullWidth
                  onClick={handleLogout}
                  leftIcon={<LogOut className="w-4 h-4" />}
                >
                  تسجيل الخروج والتبديل
                </Button>
              </div>
            </div>
          </div>
        ) : !isTabAllowedWithFeatures(activeTab, shop, activeWorkshopType) ? (
          <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-3xl border border-[#DECDA6] dark:border-[#345E67] p-8 sm:p-12 text-center shadow-xs max-w-lg mx-auto my-8">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F7E7E1] dark:bg-[#B94A58]/20 text-[#B94A58] dark:text-[#E87E8B] flex items-center justify-center mb-4 border border-[#DFB1A6] dark:border-[#B94A58]/40 shadow-2xs">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-black text-[#1E2B33] dark:text-[#F2F4F5]">هذا القسم غير متاح لمشغلك الحالي</h3>
            <p className="text-xs text-[#7A6B50] dark:text-[#DFD5BE] mt-2 leading-relaxed">
              المسار المطلوب غير مصرح لنظام <strong className="font-bold text-[#1E2B33] dark:text-[#F2F4F5]">مشاغل الأثواب</strong>. تم تفعيل جدار حماية المسارات لمنع الوصول المباشر غير المصرح.
            </p>
            <div className="mt-6 flex justify-center">
              <Button
                variant="primary"
                size="md"
                onClick={() => handleNavigateTab(defaultAllowedTab)}
              >
                الانتقال إلى القسم المتاح
              </Button>
            </div>
          </div>
        ) : (
          <>
            {shop.id === STRESS_WORKSHOP_ID && (
              <div className="mb-4 p-3 sm:px-4 rounded-2xl border border-amber-500/35 bg-amber-50/90 dark:bg-[#192832] flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 shrink-0">
                    <Gauge className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 text-xs">
                    <div className="font-black text-[#1E2B33] dark:text-white flex items-center gap-2 flex-wrap">
                      <span>بيئة اختبار الضغط العالي</span>
                      <span className="font-bold tabular-nums text-amber-800 dark:text-amber-300">
                        {formatCount(activeWorkshopOrders.length)} طلب · {formatCount(activeWorkshopClients.length)} عميل · {formatCount(workshopThobeFabrics.length)} قماش
                      </span>
                    </div>
                    <p className="text-[11px] text-[#7A6B50] dark:text-[#A6B6C0] truncate">
                      ضخ طلبات عشوائية إضافية فورية لاختبار سرعة البحث والتقارير والتصفح
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={async () => {
                      const { injectStressLoadToWorkshop } = await import('./utils/stressWorkshopSeed');
                      const res = injectStressLoadToWorkshop(STRESS_WORKSHOP_ID, 100);
                      refreshAllData();
                      toast.success('تم ضخ حمل إضافي', `+${formatCount(res.addedOrders)} طلب عشوائي (الإجمالي: ${formatCount(res.totalWorkshopOrders)})`);
                    }}
                    leftIcon={<Plus className="w-3.5 h-3.5" />}
                    className="whitespace-nowrap"
                  >
                    +100 طلب عشوائي
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={async () => {
                      const { injectStressLoadToWorkshop } = await import('./utils/stressWorkshopSeed');
                      const res = injectStressLoadToWorkshop(STRESS_WORKSHOP_ID, 500);
                      refreshAllData();
                      toast.success('تم ضخ حمل مكثف', `+${formatCount(res.addedOrders)} طلب عشوائي (الإجمالي: ${formatCount(res.totalWorkshopOrders)})`);
                    }}
                    leftIcon={<Plus className="w-3.5 h-3.5" />}
                    className="whitespace-nowrap"
                  >
                    +500 طلب عشوائي
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      const { clearWorkshopStressData, injectStressLoadToWorkshop } = await import('./utils/stressWorkshopSeed');
                      clearWorkshopStressData(STRESS_WORKSHOP_ID);
                      const res = injectStressLoadToWorkshop(STRESS_WORKSHOP_ID, 350);
                      refreshAllData();
                      toast.success('تمت إعادة التعبئة', `تم توليد ${res.addedOrders} طلب عشوائي جديد`);
                    }}
                    leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                    className="whitespace-nowrap"
                  >
                    إعادة تعبئة (350)
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      const { clearWorkshopStressData } = await import('./utils/stressWorkshopSeed');
                      clearWorkshopStressData(STRESS_WORKSHOP_ID);
                      refreshAllData();
                      toast.info('تم تصفير طلبات الاختبار', 'يمكنك إعادة التعبئة أو الضخ في أي وقت');
                    }}
                    leftIcon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                    className="whitespace-nowrap"
                  >
                    تصفير
                  </Button>
                </div>
              </div>
            )}
            <PageTransition activeKey={activeTab} direction={navDirection} keepAlive>
              {(visitedHotTabs.dashboard || activeTab === 'dashboard') && (
                <KeepAliveTabPanel
                  isActive={activeTab === 'dashboard'}
                  direction={navDirection}
                >
                  <React.Suspense fallback={<TabSuspenseFallback />}>
                    <LazyDashboard
                      orders={scopedWorkshopOrders}
                      clients={activeWorkshopClients}
                      fabrics={workshopThobeFabrics}
                      onOpenNewOrder={stableOpenNewOrder}
                      onOpenNewClient={stableOpenNewClient}
                      onSelectOrder={stableViewThobeOrderDetail}
                      onSelectClient={stableViewClientMeasurements}
                      onAdvanceStatus={stableAdvanceStatus}
                      onNavigateTab={stableNavigateTab}
                      onOpenInventory={stableOpenInventory}
                      onOpenDeliveryAlerts={stableOpenDeliveryAlerts}
                      onOpenQuickPos={stableOpenQuickPosOrder}
                      onOpenCommandPalette={stableOpenCommandPalette}
                      onOpenProductionBoard={stableOpenProductionBoard}
                      shop={shop}
                      workshopType={activeWorkshopType}
                    />
                  </React.Suspense>
                </KeepAliveTabPanel>
              )}

              {(visitedHotTabs.orders || activeTab === 'orders') && (
                <KeepAliveTabPanel
                  isActive={activeTab === 'orders'}
                  direction={navDirection}
                >
                  <React.Suspense fallback={<TabSuspenseFallback />}>
                    <LazyOrdersList
                      orders={scopedWorkshopOrders}
                      shop={shop}
                      currentUser={currentUser}
                      workshopType={activeWorkshopType}
                      initialViewMode={ordersViewMode}
                      onViewModeChange={setOrdersViewMode}
                      onOpenNewOrder={stableOpenNewOrder}
                      onViewOrder={stableViewThobeOrderDetail}
                      onEditOrder={stableEditOrder}
                      onRepeatOrder={stableRepeatOrder}
                      onDeleteOrder={stableDeleteOrder}
                      onPrintOrderReceipt={stablePrintReceipt}
                      onUpdateOrderStatus={stableUpdateOrderStatus}
                      onOpenQuickPos={stableOpenQuickPosOrder}
                      onScrapFabric={stableScrapOrderFabric}
                      onUnscrapFabric={stableUnscrapOrderFabric}
                      onPreviewCustomerView={stablePreviewCustomerView}
                    />
                  </React.Suspense>
                </KeepAliveTabPanel>
              )}

              {activeTab === 'yalak' && (
                <div className="tab-panel-active page-transition-enter" data-direction={navDirection} role="tabpanel">
                  <React.Suspense fallback={<TabSuspenseFallback />}>
                    <LazyYalakSection
                      orders={activeWorkshopOrders}
                      workshopId={shop.id}
                      shop={shop}
                      currentUser={currentUser}
                      onOpenNewYalakOrder={stableOpenNewYalakOrder}
                      onOpenCombinedOrder={stableOpenCombinedOrder}
                      onViewOrder={stableViewThobeOrderDetail}
                      onEditOrder={stableEditOrder}
                      onDeleteOrder={stableDeleteOrder}
                      onPrintOrderReceipt={stablePrintReceipt}
                      onUpdateOrderStatus={stableUpdateOrderStatus}
                      onOpenQuickPos={stableOpenQuickPosOrder}
                      onViewLinkedOrder={stableViewLinkedOrderById}
                      onPreviewCustomerView={stablePreviewCustomerView}
                    />
                  </React.Suspense>
                </div>
              )}

              {activeTab === 'graduation' && (
                <div className="tab-panel-active page-transition-enter" data-direction={navDirection} role="tabpanel">
                  <React.Suspense fallback={<TabSuspenseFallback />}>
                    <LazyGraduationOrdersSection
                      orders={scopedWorkshopOrders}
                      shop={shop}
                      currentUser={currentUser}
                      onOpenNewGraduationOrder={() => {
                        handleOpenNewGraduationOrder();
                      }}
                      onViewOrder={(order) => {
                        setSelectedGraduationOrderForDetail(order);
                        setIsGraduationDetailOpen(true);
                      }}
                      onEditOrder={(order) => {
                        setGraduationOrderToEdit(order);
                        setIsGraduationOrderModalOpen(true);
                      }}
                      onDeleteOrder={stableDeleteOrder}
                      onUpdateOrderStatus={stableUpdateOrderStatus}
                      onOpenQuickPos={stableOpenQuickPosOrder}
                      onPrintOrderReceipt={stablePrintReceipt}
                    />
                  </React.Suspense>
                </div>
              )}

              {(visitedHotTabs.clients || activeTab === 'clients') && (
                <KeepAliveTabPanel
                  isActive={activeTab === 'clients'}
                  direction={navDirection}
                >
                  <React.Suspense fallback={<TabSuspenseFallback />}>
                    <LazyClientsList
                      clients={activeWorkshopClients}
                      orders={activeWorkshopOrders}
                      shop={shop}
                      currentUser={currentUser}
                      workshopType={activeWorkshopType}
                      onOpenNewClient={stableOpenNewClient}
                      onEditClient={stableEditClient}
                      onDeleteClient={stableDeleteClient}
                      onCreateOrderForClient={stableCreateOrderForClient}
                      onViewMeasurements={stableViewClientMeasurements}
                      onRepeatOrder={stableRepeatOrder}
                      onViewOrder={stableViewThobeOrderDetail}
                      onOpenQuickPos={stableOpenQuickPosOrder}
                    />
                  </React.Suspense>
                </KeepAliveTabPanel>
              )}

              {(visitedHotTabs.inventory || activeTab === 'inventory') && (
                <KeepAliveTabPanel
                  isActive={activeTab === 'inventory'}
                  direction={navDirection}
                >
                  <React.Suspense fallback={<TabSuspenseFallback />}>
                    <LazyInventoryList
                      fabrics={workshopThobeFabrics}
                      orders={activeWorkshopOrders}
                      shop={shop}
                      workshopId={shop.id}
                      workshopType={activeWorkshopType}
                      currentUser={currentUser}
                      onAddFabric={stableAddFabric}
                      onUpdateFabric={stableUpdateFabric}
                      onDeleteFabric={stableDeleteFabric}
                      onManualInventory={stableManualInventory}
                      onRefreshData={refreshAllData}
                      onNavigateTab={stableNavigateTab}
                    />
                  </React.Suspense>
                </KeepAliveTabPanel>
              )}

              {activeTab === 'suppliers' && (
                <div className="tab-panel-active page-transition-enter" data-direction={navDirection} role="tabpanel">
                  <React.Suspense fallback={<TabSuspenseFallback />}>
                    <LazySuppliersPurchasesSection
                      workshopId={shop.id}
                      fabrics={workshopThobeFabrics}
                      shop={shop}
                    />
                  </React.Suspense>
                </div>
              )}

              {activeTab === 'returns' && (
                <div className="tab-panel-active page-transition-enter" data-direction={navDirection} role="tabpanel">
                  <React.Suspense fallback={<TabSuspenseFallback />}>
                    <LazyReturnsSection
                      workshopId={shop.id}
                      orders={activeWorkshopOrders}
                      fabrics={workshopThobeFabrics}
                      onViewOrder={stableViewThobeOrderDetail}
                    />
                  </React.Suspense>
                </div>
              )}

              {activeTab === 'tailorDeliveries' && (
                <div className="tab-panel-active page-transition-enter" data-direction={navDirection} role="tabpanel">
                  <React.Suspense fallback={<TabSuspenseFallback />}>
                    <LazyTailorDeliveriesSection
                      workshopId={shop.id}
                      orders={scopedWorkshopOrders}
                      currentUser={currentUser}
                      onViewOrder={stableViewThobeOrderDetail}
                      onUpdateOrderStatus={stableUpdateOrderStatus}
                    />
                  </React.Suspense>
                </div>
              )}

              {activeTab === 'invoices' && (
                <div className="tab-panel-active page-transition-enter" data-direction={navDirection} role="tabpanel">
                  <React.Suspense fallback={<TabSuspenseFallback />}>
                    <LazySalesInvoicesSection
                      orders={activeWorkshopOrders}
                      onViewOrder={stableViewThobeOrderDetail}
                      onPrintOrderReceipt={stablePrintReceipt}
                      onOpenPaymentVoucher={stableOpenPaymentVoucher}
                    />
                  </React.Suspense>
                </div>
              )}

              {activeTab === 'activity' && (
                <div className="tab-panel-active page-transition-enter" data-direction={navDirection} role="tabpanel">
                  <React.Suspense fallback={<TabSuspenseFallback />}>
                    <LazyActivityLogSection
                      workshopId={shop.id}
                      orders={activeWorkshopOrders}
                      clients={activeWorkshopClients}
                    />
                  </React.Suspense>
                </div>
              )}

              {activeTab === 'customizer' && (
                <div className="tab-panel-active page-transition-enter" data-direction={navDirection} role="tabpanel">
                  <React.Suspense fallback={<TabSuspenseFallback />}>
                    <LazyCustomizerWorkspaceTab
                      shop={shop}
                      workshopType={activeWorkshopType}
                      onCreateThobeOrder={stableOpenThobeOrderWithStudioDesign}
                      onCreateYalakOrder={stableOpenYalakOrderWithStudioDesign}
                      onCreateShirtOrder={stableOpenShirtOrderWithStudioDesign}
                      onCreatePantsOrder={stableOpenPantsOrderWithStudioDesign}
                      onCreateSuitOrder={stableOpenSuitOrderWithStudioDesign}
                      onOpenCustomerDisplay={stableOpenCustomerDisplay}
                      inventoryFabrics={workshopThobeFabrics}
                    />
                  </React.Suspense>
                </div>
              )}

              {activeTab === 'accounts' && (
                <div className="tab-panel-active page-transition-enter" data-direction={navDirection} role="tabpanel">
                  <React.Suspense fallback={<TabSuspenseFallback />}>
                    <LazyThobeAccountsSection
                      orders={activeWorkshopOrders}
                      workshopType={activeWorkshopType}
                      shop={shop}
                      currentUser={currentUser}
                      onOpenOrder={stableViewThobeOrderDetail}
                      onOpenPaymentVoucher={stableOpenPaymentVoucher}
                    />
                  </React.Suspense>
                </div>
              )}

              {activeTab === 'reports' && (
                <div className="tab-panel-active page-transition-enter" data-direction={navDirection} role="tabpanel">
                  <React.Suspense fallback={<TabSuspenseFallback />}>
                    <LazyThobeReportsSection
                      orders={activeWorkshopOrders}
                      fabrics={workshopThobeFabrics}
                      clients={activeWorkshopClients}
                      shop={shop}
                      workshopType={activeWorkshopType}
                      currentUser={currentUser}
                      onOpenOrder={stableViewThobeOrderDetail}
                      onOpenClient={stableViewClientMeasurements}
                      onOpenPaymentVoucher={stableOpenPaymentVoucher}
                      onNavigateTab={stableNavigateTab as any}
                    />
                  </React.Suspense>
                </div>
              )}

              {activeTab === 'settings' && (
                <div className="tab-panel-active page-transition-enter" data-direction={navDirection} role="tabpanel">
                  <React.Suspense fallback={<TabSuspenseFallback />}>
                    <LazyThobeSettingsSection
                      shop={shop}
                      workshopType={activeWorkshopType}
                      currentUser={currentUser}
                      onOpenShopProfile={stableOpenShopProfile}
                      onOpenBackup={stableOpenBackup}
                      onOpenStaffSwitch={stableOpenStaffSwitch}
                      onOwnerUpdated={(updatedOwner) => {
                        setCurrentUser(updatedOwner);
                        setUserState(updatedOwner);
                      }}
                    />
                  </React.Suspense>
                </div>
              )}
            </PageTransition>
          </>
        )}
      </main>

      {/* Footer: cleanly positioned in normal document flow */}
      <footer className="relative overflow-hidden mt-auto border-t border-[#DECDA6] dark:border-[#345E67] bg-[#FBF3E2]/95 dark:bg-[#141E26] py-5 text-center text-xs text-[#7A6B50] dark:text-[#A9B7C0]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-l from-transparent via-[#E08A3C]/60 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 atelier-twill-weave opacity-35 dark:opacity-20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-0 h-1.5 atelier-ruler-ticks opacity-40"
        />
        <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 min-w-0 max-w-full">
            <AppLogo size="sm" showSubtitle={false} />
            <span className="font-bold text-[#1E2B33] dark:text-[#F2F4F5] break-words max-w-full">{shop.name}</span>
            <span className="text-[#7A6B50] dark:text-[#A9B7C0]">· منصة إدارة المشاغل السحابية</span>
          </div>
          <div className="flex items-center gap-3 text-[#7A6B50] dark:text-[#A9B7C0] text-xs shrink-0">
            <span>جميع الحقوق محفوظة © {new Date().getFullYear()}</span>
          </div>
        </div>
      </footer>

      {/* Conditional Modals: Only rendered & loaded when opened, preventing unnecessary JS parse & re-renders */}
      <LazyChunkErrorBoundary
        asModalOverlay
        fallbackTitle="تعذر تحميل نافذة الطلب أو المعاينة مؤقتاً"
        resetKey={`${isThobeOrderWizardOpen}-${isYalakOrderModalOpen}-${isShirtOrderModalOpen}-${isPantsOrderModalOpen}-${isSuitOrderModalOpen}-${isThobeOrderDetailOpen}-${isClientModalOpen}-${isClientDetailOpen}-${isReceiptOpen}-${isQuickPosOpen}-${isSmartAssistantOpen}`}
      >
        <React.Suspense fallback={<ModalSuspenseFallback />}>
        {isClientModalOpen && (
          <ClientModal 
            isOpen={isClientModalOpen}
            onClose={() => { setIsClientModalOpen(false); setClientToEdit(null); }}
            onSave={handleSaveClient}
            clientToEdit={clientToEdit}
            initialCategory={enabledProductTypes[0] || 'thobe'}
            shop={shop}
            allClients={activeWorkshopClients}
          />
        )}

        {/* Unified Client Detail Modal */}
        {!isCurrentShopSuspended && isClientDetailOpen && (
          <ClientDetailModal 
            isOpen={isClientDetailOpen}
            onClose={() => { setIsClientDetailOpen(false); setSelectedClientForDetail(null); }}
            client={selectedClientForDetail}
            orders={activeWorkshopOrders}
            allClients={activeWorkshopClients}
            branches={workshopBranches}
            onTransferBranch={handleTransferClientBranch}
            onSelectClient={(nextClient) => setSelectedClientForDetail(nextClient)}
            workshopType={activeWorkshopType}
            shop={shop}
            onEdit={(client) => {
              setIsClientDetailOpen(false);
              handleEditClient(client);
            }}
            onCreateOrder={(client) => {
              setIsClientDetailOpen(false);
              handleOpenNewOrder(client);
            }}
            onViewOrder={(order) => {
              setIsClientDetailOpen(false);
              handleViewThobeOrderDetail(order);
            }}
            onRepeatOrder={(order) => {
              setIsClientDetailOpen(false);
              handleRepeatThobeOrder(order);
            }}
          />
        )}

        {/* Thobe Order Wizard Modal */}
        {!isCurrentShopSuspended && isThobeOrderWizardOpen && (
          <LazyThobeOrderWizardModal 
            key={
              orderToEditForThobe
                ? `edit-${orderToEditForThobe.id}`
                : templateOrderForThobe
                  ? `repeat-${templateOrderForThobe.id}`
                  : thobeInitialDesign
                    ? 'new-from-studio'
                    : 'new-order'
            }
            isOpen={isThobeOrderWizardOpen}
            onClose={() => { 
              setIsThobeOrderWizardOpen(false); 
              setOrderToEditForThobe(null);
              setTemplateOrderForThobe(null);
              setThobeInitialDesign(null);
              setThobeAssistantPrefill(null);
              setPreselectedClientForThobeOrder(null); 
            }}
            onSaveOrder={handleSaveThobeOrder}
            onSaveOrderBatch={handleSaveOrderBatch}
            clients={workshopThobeClients}
            orders={activeWorkshopOrders}
            orderToEdit={orderToEditForThobe}
            templateOrder={templateOrderForThobe}
            preselectedClient={preselectedClientForThobeOrder}
            initialDesign={thobeInitialDesign}
            assistantPrefill={thobeAssistantPrefill}
            shop={shop}
            fabrics={workshopThobeFabrics}
          />
        )}

        {/* New Order Type Selector Modal */}
        {!isCurrentShopSuspended && isNewOrderTypeModalOpen && (
          <NewOrderTypeModal
            isOpen={isNewOrderTypeModalOpen}
            onClose={() => {
              setIsNewOrderTypeModalOpen(false);
              setNewOrderPreselectedClient(null);
            }}
            shop={shop}
            preselectedClient={newOrderPreselectedClient}
            onChooseThobe={(client) => handleOpenNewThobeOrder(client)}
            onChooseYalak={(client) => handleOpenNewYalakOrder(client)}
            onChooseShirt={(client) => handleOpenNewShirtOrder(client)}
            onChoosePants={(client) => handleOpenNewPantsOrder(client)}
            onChooseSuit={(client) => handleOpenNewSuitOrder(client)}
            onChooseGraduation={(client) => handleOpenNewGraduationOrder(client)}
            onChooseCombined={(client) => handleOpenCombinedOrder(client)}
          />
        )}

        {/* Independent Yalak (Sudairi) Order Modal */}
        {!isCurrentShopSuspended && isYalakOrderModalOpen && (
          <LazyYalakOrderModal
            key={
              yalakOrderToEdit
                ? `yalak-edit-${yalakOrderToEdit.id}`
                : yalakRepeatOrder
                  ? `yalak-repeat-${yalakRepeatOrder.id}`
                  : yalakInitialDesign
                    ? 'yalak-from-studio'
                    : 'yalak-new'
            }
            isOpen={isYalakOrderModalOpen}
            onClose={() => {
              setIsYalakOrderModalOpen(false);
              setYalakOrderToEdit(null);
              setYalakRepeatOrder(null);
              setYalakPreselectedClient(null);
              setYalakInitialDesign(null);
            }}
            onSaveOrder={(orderPayload, clientHint) => handleSaveOrderBatch([orderPayload], clientHint)}
            existingClients={workshopThobeClients}
            inventoryFabrics={workshopThobeFabrics}
            workshopId={shop.id}
            editingOrder={yalakOrderToEdit}
            repeatOrder={yalakRepeatOrder}
            preselectedClient={yalakPreselectedClient}
            initialDesign={yalakInitialDesign}
            currentUser={currentUser}
          />
        )}

        {/* Independent Graduation Wear Order Modal */}
        {!isCurrentShopSuspended && isGraduationOrderModalOpen && (
          <LazyGraduationOrderModal
            key={graduationOrderToEdit ? `grad-edit-${graduationOrderToEdit.id}` : 'grad-new'}
            isOpen={isGraduationOrderModalOpen}
            onClose={() => {
              setIsGraduationOrderModalOpen(false);
              setGraduationOrderToEdit(null);
              setGraduationPreselectedClient(null);
            }}
            shop={shop}
            existingClients={workshopThobeClients}
            inventoryFabrics={workshopThobeFabrics}
            editingOrder={graduationOrderToEdit}
            preselectedClient={graduationPreselectedClient}
            onSaveOrder={(orderPayload, clientHint) =>
              handleSaveOrderBatch([orderPayload], clientHint)
            }
          />
        )}

        {/* Independent Graduation Wear Order Detail Modal */}
        {!isCurrentShopSuspended && isGraduationDetailOpen && selectedGraduationOrderForDetail && (
          <LazyGraduationOrderDetailModal
            isOpen={isGraduationDetailOpen}
            onClose={() => {
              setIsGraduationDetailOpen(false);
              setSelectedGraduationOrderForDetail(null);
            }}
            order={
              activeWorkshopOrders.find((o) => o.id === selectedGraduationOrderForDetail.id) ||
              selectedGraduationOrderForDetail
            }
            shop={shop}
            currentUser={currentUser}
            onEditOrder={(order) => {
              setGraduationOrderToEdit(order);
              setIsGraduationOrderModalOpen(true);
            }}
            onUpdateStatus={stableUpdateOrderStatus}
            onOpenQuickPos={stableOpenQuickPosOrder}
            onPrintReceipt={stablePrintReceipt}
            onDeleteOrder={stableDeleteOrder}
          />
        )}

        {/* Independent Men's Shirt Order Modal */}
        {!isCurrentShopSuspended && isShirtOrderModalOpen && (
          <LazyShirtOrderModal
            key={
              shirtOrderToEdit
                ? `shirt-edit-${shirtOrderToEdit.id}`
                : shirtRepeatOrder
                  ? `shirt-repeat-${shirtRepeatOrder.id}`
                  : shirtInitialDesign
                    ? 'shirt-from-studio'
                    : 'shirt-new'
            }
            isOpen={isShirtOrderModalOpen}
            onClose={() => {
              setIsShirtOrderModalOpen(false);
              setShirtOrderToEdit(null);
              setShirtRepeatOrder(null);
              setShirtPreselectedClient(null);
              setShirtInitialDesign(null);
            }}
            onSaveOrder={(orderPayload, clientHint) => handleSaveOrderBatch([orderPayload], clientHint)}
            existingClients={workshopThobeClients}
            inventoryFabrics={workshopThobeFabrics}
            workshopId={shop.id}
            editingOrder={shirtOrderToEdit}
            repeatOrder={shirtRepeatOrder}
            preselectedClient={shirtPreselectedClient}
            initialDesign={shirtInitialDesign}
            currentUser={currentUser}
          />
        )}

        {/* Independent Men's Pants Order Modal */}
        {!isCurrentShopSuspended && isPantsOrderModalOpen && (
          <LazyPantsOrderModal
            key={
              pantsOrderToEdit
                ? `pants-edit-${pantsOrderToEdit.id}`
                : pantsRepeatOrder
                  ? `pants-repeat-${pantsRepeatOrder.id}`
                  : pantsInitialDesign
                    ? 'pants-from-studio'
                    : 'pants-new'
            }
            isOpen={isPantsOrderModalOpen}
            onClose={() => {
              setIsPantsOrderModalOpen(false);
              setPantsOrderToEdit(null);
              setPantsRepeatOrder(null);
              setPantsPreselectedClient(null);
              setPantsInitialDesign(null);
            }}
            onSaveOrder={(orderPayload, clientHint) => handleSaveOrderBatch([orderPayload], clientHint)}
            existingClients={workshopThobeClients}
            inventoryFabrics={workshopThobeFabrics}
            workshopId={shop.id}
            orders={activeWorkshopOrders}
            editingOrder={pantsOrderToEdit}
            repeatOrder={pantsRepeatOrder}
            preselectedClient={pantsPreselectedClient}
            initialDesign={pantsInitialDesign}
            currentUser={currentUser}
          />
        )}

        {/* Composite Men's Suit Order Modal */}
        {!isCurrentShopSuspended && isSuitOrderModalOpen && (
          <LazySuitOrderModal
            key={
              suitOrderToEdit
                ? `suit-edit-${suitOrderToEdit.id}`
                : suitRepeatOrder
                  ? `suit-repeat-${suitRepeatOrder.id}`
                  : suitInitialDesign
                    ? 'suit-from-studio'
                    : 'suit-new'
            }
            isOpen={isSuitOrderModalOpen}
            onClose={() => {
              setIsSuitOrderModalOpen(false);
              setSuitOrderToEdit(null);
              setSuitRepeatOrder(null);
              setSuitPreselectedClient(null);
              setSuitInitialDesign(null);
            }}
            onSaveOrder={(orderPayload, clientHint) => handleSaveOrderBatch([orderPayload], clientHint)}
            existingClients={workshopThobeClients}
            inventoryFabrics={workshopThobeFabrics}
            workshopId={shop.id}
            editingOrder={suitOrderToEdit}
            repeatOrder={suitRepeatOrder}
            preselectedClient={suitPreselectedClient}
            initialDesign={suitInitialDesign}
            currentUser={currentUser}
          />
        )}

        {/* Combined Thobe + Yalak Order Modal */}
        {!isCurrentShopSuspended && isCombinedOrderModalOpen && (
          <LazyCombinedThobeYalakModal
            key={combinedPreselectedClient ? `combined-${combinedPreselectedClient.id}` : 'combined-new'}
            isOpen={isCombinedOrderModalOpen}
            onClose={() => {
              setIsCombinedOrderModalOpen(false);
              setCombinedPreselectedClient(null);
            }}
            onSaveCombinedOrders={(ordersBatch, clientHint) => handleSaveOrderBatch(ordersBatch, clientHint)}
            existingClients={workshopThobeClients}
            inventoryFabrics={workshopThobeFabrics}
            shop={shop}
            preselectedClient={combinedPreselectedClient}
            currentUser={currentUser}
          />
        )}

        {/* Unified Order Detail Modal */}
        {!isCurrentShopSuspended && isThobeOrderDetailOpen && activeSelectedThobeOrder && (
          <LazyThobeOrderDetailModal 
            isOpen={isThobeOrderDetailOpen}
            onClose={() => { setIsThobeOrderDetailOpen(false); setSelectedThobeOrderForDetail(null); }}
            order={activeSelectedThobeOrder}
            client={clients.find(c => c.id === (activeSelectedThobeOrder.customerId || activeSelectedThobeOrder.clientId))}
            clientOrders={activeWorkshopOrders}
            shop={shop}
            currentUser={currentUser}
            onOrderUpdated={(updated) => {
              const normalizedUpdated: Order = {
                ...updated,
                trackingToken: ensureOrderTrackingToken(updated),
              };
              const updatedList = orders.map(o => o.id === normalizedUpdated.id ? normalizedUpdated : o);
              handleUpdateOrders(updatedList);
              setSelectedThobeOrderForDetail(normalizedUpdated);
              void syncSingleOrderTrackingToServer(normalizedUpdated, shop);
            }}
            onAdvanceStatus={(orderId) => {
              handleAdvanceThobeOrderStatus(orderId);
            }}
            onUpdateStatus={(orderId, st) => {
              handleUpdateOrderStatus(orderId, st);
            }}
            onPrintReceipt={handlePrintReceipt}
            onEditOrder={(order) => {
              setIsThobeOrderDetailOpen(false);
              handleEditOrder(order);
            }}
            onRepeatOrder={(order) => {
              setIsThobeOrderDetailOpen(false);
              handleRepeatThobeOrder(order);
            }}
            onScrapFabric={handleScrapOrderFabric}
            onUnscrapFabric={handleUnscrapOrderFabric}
            linkedOrder={
              activeSelectedThobeOrder.linkedOrderId
                ? orders.find(o => o.id === activeSelectedThobeOrder.linkedOrderId) || null
                : null
            }
            onSelectOrder={handleViewThobeOrderDetail}
            onPreviewCustomerView={stablePreviewCustomerView}
            branches={workshopBranches}
            onTransferBranch={handleTransferOrderBranch}
          />
        )}

        {!isCurrentShopSuspended && isReceiptOpen && (
          <React.Suspense fallback={<ModalSuspenseFallback />}>
            <LazyOrderReceiptModal 
              isOpen={isReceiptOpen}
              onClose={() => { setIsReceiptOpen(false); setReceiptOrder(null); setReceiptClient(null); }}
              order={receiptOrder}
              client={receiptClient}
              shop={shop}
              linkedOrder={
                receiptOrder?.linkedOrderId
                  ? orders.find(o => o.id === receiptOrder.linkedOrderId) || null
                  : null
              }
              onOpenPaymentVoucher={(ord, rec) => {
                setIsReceiptOpen(false);
                setReceiptOrder(null);
                setReceiptClient(null);
                stableOpenPaymentVoucher(ord, rec);
              }}
            />
          </React.Suspense>
        )}

        {!isCurrentShopSuspended && isShopProfileOpen && (
          <ShopProfileModal 
            isOpen={isShopProfileOpen}
            onClose={() => setIsShopProfileOpen(false)}
            shop={shop}
            onShopUpdated={(updated) => {
              setShop(prev => ({
                ...updated,
                availableProductTypes: prev.availableProductTypes
              }));
              void syncWorkshopProfileDisplayToServer(updated);
            }}
            onOpenBackup={stableOpenBackup}
          />
        )}

        {!isCurrentShopSuspended && isBackupModalOpen && (
          <BackupRestoreModal
            isOpen={isBackupModalOpen}
            onClose={() => setIsBackupModalOpen(false)}
            shop={shop}
            ordersCount={activeWorkshopOrders.length}
            clientsCount={activeWorkshopClients.length}
            fabricsCount={workshopThobeFabrics.length}
            onDataRestored={() => {
              refreshAllData();
              toast.success('تمت استعادة البيانات وتحديث النظام بنجاح');
            }}
          />
        )}

        {!isCurrentShopSuspended && isPaymentVoucherOpen && voucherOrder && (
          <PaymentVoucherModal 
            isOpen={isPaymentVoucherOpen}
            onClose={() => {
              setIsPaymentVoucherOpen(false);
              setVoucherOrder(null);
              setVoucherPaymentRecord(null);
              setVoucherAmountOverride(undefined);
            }}
            order={voucherOrder}
            paymentRecord={voucherPaymentRecord}
            amountOverride={voucherAmountOverride}
            shop={shop}
          />
        )}

        {/* Quick POS & Cashier Receipt Modal */}
        {!isCurrentShopSuspended && isQuickPosOpen && (
          <QuickPosModal
            isOpen={isQuickPosOpen}
            onClose={() => { setIsQuickPosOpen(false); setQuickPosOrder(null); }}
            orders={activeWorkshopOrders}
            onUpdateOrders={(updated) => handleUpdateOrders(updated)}
            initialOrder={quickPosOrder}
            shop={shop}
          />
        )}

        {/* Real-time Delivery Alerts & Deadlines Drawer */}
        {!isCurrentShopSuspended && (isDeliveryAlertsOpen || hasOpenedDeliveryAlerts) && (
          <DeliveryAlertsDrawer
            isOpen={isDeliveryAlertsOpen}
            onClose={() => setIsDeliveryAlertsOpen(false)}
            orders={activeWorkshopOrders}
            onOpenOrderDetail={(order) => handleViewThobeOrderDetail(order)}
            onOpenWhatsApp={(order) => setWhatsAppModalOrder(order)}
            onOpenQuickPos={(order) => handleOpenQuickPos(order)}
            shop={shop}
          />
        )}

        {/* WhatsApp Modal Triggered from Alerts */}
        {!isCurrentShopSuspended && whatsAppModalOrder && (
          <WhatsAppTemplateModal
            isOpen={Boolean(whatsAppModalOrder)}
            onClose={() => setWhatsAppModalOrder(null)}
            order={whatsAppModalOrder}
            client={clients.find(c => c.id === whatsAppModalOrder.clientId) || null}
            shop={shop}
          />
        )}

        {/* Workshop Luxury Welcome & User Guide Modal */}
        {!isCurrentShopSuspended && isWelcomeModalOpen && (
          <WorkshopWelcomeModal 
            isOpen={isWelcomeModalOpen}
            onClose={stableCloseWelcome}
            currentUser={currentUser}
            shop={shop}
            workshopType={activeWorkshopType}
            orders={activeWorkshopOrders}
            fabrics={workshopThobeFabrics}
            onOpenNewOrder={stableOpenNewOrder}
            onOpenNewClient={stableOpenNewClient}
            onNavigateTab={stableNavigateTab}
          />
        )}

        {/* Atelier Global Command Palette (⌘K / Ctrl+K) */}
        {!isCurrentShopSuspended && currentUser && isCommandPaletteOpen && (
          <AtelierCommandPalette
            isOpen={isCommandPaletteOpen}
            onClose={stableCloseCommandPalette}
            orders={activeWorkshopOrders}
            clients={activeWorkshopClients}
            fabrics={workshopThobeFabrics}
            shop={shop}
            onSelectOrder={stableViewThobeOrderDetail}
            onSelectClient={stableViewClientMeasurements}
            onOpenNewOrder={stableOpenNewOrder}
            onOpenNewClient={stableOpenNewClient}
            onOpenQuickPos={stableOpenQuickPosNull}
            onNavigateTab={stableNavigateTab}
            onOpenDeliveryAlerts={stableOpenDeliveryAlerts}
            onOpenShopProfile={stableOpenShopProfile}
            onOpenSmartAssistant={isShopFeatureEnabled(shop, 'tailorGuide') ? stableOpenSmartAssistant : undefined}
            workshopType={activeWorkshopType}
          />
        )}

        {/* Khayat Smart Assistant (مساعد خياط الذكي) */}
        {!isCurrentShopSuspended && isSmartAssistantOpen && isShopFeatureEnabled(shop, 'tailorGuide') && (
          <LazyKhayatSmartAssistantModal
            isOpen={isSmartAssistantOpen}
            onClose={stableCloseSmartAssistant}
            workshopType={activeWorkshopType}
            shop={shop}
            currentUser={currentUser || DEFAULT_USER}
            orders={activeWorkshopOrders}
            clients={activeWorkshopClients}
            fabrics={workshopThobeFabrics}
            activeTab={activeTab}
            onNavigateTab={stableNavigateTab}
            onOpenNewOrder={stableOpenNewOrder}
            onOpenNewClient={stableOpenNewClient}
            onOpenDeliveryAlerts={stableOpenDeliveryAlerts}
            onOpenWhatsAppModal={stableAssistantOpenWhatsApp}
            onOpenOrderByNumber={stableAssistantOpenOrderByNumber}
            onOpenQuickPosByNumber={stableAssistantOpenQuickPosByNumber}
            onOpenProductionBoard={stableAssistantOpenProductionBoard}
            onOpenShopProfile={stableOpenShopProfile}
            onRequestReauth={stableOpenLogin}
            onStartInteractiveGuide={handleStartInteractiveGuide}
            activeGuideTitle={
              activeGuideSession && !activeGuideSession.isPaused
                ? activeGuideWorkflow?.title || null
                : null
            }
            pausedGuideTitle={
              activeGuideSession?.isPaused ? activeGuideWorkflow?.title || null : null
            }
            onResumePausedGuide={() =>
              setActiveGuideSession((prev) =>
                prev ? { ...prev, isPaused: false, updatedAt: Date.now() } : prev
              )
            }
            onExecuteAssistantAction={handleAssistantExecuteAction}
            initialPrompt={smartAssistantPrompt}
            shopLiveStats={shopLiveStats}
          />
        )}
        </React.Suspense>
      </LazyChunkErrorBoundary>

      {/* Interactive Step-by-Step Spotlight Guide Overlay */}
      {!isCurrentShopSuspended && currentUser && activeGuideWorkflow && activeGuideSession && (
        <React.Suspense fallback={null}>
          <LazySmartGuideOverlay
            workflow={activeGuideWorkflow}
            stepIndex={activeGuideSession.stepIndex}
            isPaused={activeGuideSession.isPaused}
            activeTab={activeTab}
            onNavigateTab={handleNavigateTab}
            onStepChange={(nextIdx) =>
              setActiveGuideSession((prev) =>
                prev ? { ...prev, stepIndex: nextIdx, updatedAt: Date.now() } : prev
              )
            }
            onPause={() => {
              setActiveGuideSession((prev) =>
                prev ? { ...prev, isPaused: true, updatedAt: Date.now() } : prev
              );
              toast.info('تم إيقاف الجولة مؤقتاً', 'يمكنك استكمالها في أي وقت من زر المساعد.');
            }}
            onClose={() => setActiveGuideSession(null)}
            onComplete={() => {
              const title = activeGuideWorkflow.title;
              setActiveGuideSession(null);
              toast.success('أتممت الإرشاد التفاعلي بنجاح!', title);
            }}
            onAttemptOpenMissingTarget={handleAttemptOpenMissingTarget}
          />
        </React.Suspense>
      )}

      {isLoginModalOpen && (
        <LoginModal
          isOpen={isLoginModalOpen}
          onClose={() => setIsLoginModalOpen(false)}
          onLoginSuccess={handleLoginSuccess}
          onOpenAdmin={() => {
            setIsLoginModalOpen(false);
            handleOpenAdmin(true);
          }}
          currentUser={currentUser}
          initialTab={loginInitialTab}
        />
      )}

      {isStaffPinSwitchOpen && currentUser && (
        <React.Suspense fallback={null}>
          <LazyStaffPinSwitchModal
            isOpen={isStaffPinSwitchOpen}
            onClose={() => setIsStaffPinSwitchOpen(false)}
            shop={shop}
            currentUser={currentUser}
            onSwitchedUser={handleStaffSwitched}
            onOpenStaffManagement={
              hasStaffPermission(currentUser, 'staff.manage')
                ? () => {
                    setIsStaffPinSwitchOpen(false);
                    setIsStaffManagementOpen(true);
                  }
                : undefined
            }
          />
        </React.Suspense>
      )}

      {isStaffManagementOpen && currentUser && (
        <React.Suspense fallback={null}>
          <LazyStaffManagementModal
            isOpen={isStaffManagementOpen}
            onClose={() => setIsStaffManagementOpen(false)}
            shop={shop}
            currentUser={currentUser}
            onOpenPinSwitch={() => {
              setIsStaffManagementOpen(false);
              setIsStaffPinSwitchOpen(true);
            }}
            onOwnerUpdated={(updatedOwner) => {
              setCurrentUser(updatedOwner);
              setUserState(updatedOwner);
            }}
          />
        </React.Suspense>
      )}

      {isTrashBinOpen && (
        <TrashBinModal
          isOpen={isTrashBinOpen}
          onClose={() => setIsTrashBinOpen(false)}
          workshopId={shop.id}
          onRestoreEntry={handleRestoreFromTrash}
        />
      )}

      {isCustomerDisplayControlOpen && (
        <CustomerDisplayControlModal
          isOpen={isCustomerDisplayControlOpen}
          onClose={() => setIsCustomerDisplayControlOpen(false)}
          shop={shop}
          orders={activeWorkshopOrders}
          onOpenInlineFullscreen={() => setIsInlineCustomerDisplayOpen(true)}
        />
      )}

      {isFamilyGroupsOpen && (
        <FamilyGroupsModal
          isOpen={isFamilyGroupsOpen}
          onClose={() => setIsFamilyGroupsOpen(false)}
          shop={shop}
          activeBranchId={activeBranchId}
          orders={activeWorkshopOrders}
          onViewOrder={stableViewThobeOrderDetail}
          onBatchUpdateOrderStatus={handleBatchUpdateOrderStatus}
        />
      )}

      {isBranchManagerOpen && (
        <BranchManagementModal
          isOpen={isBranchManagerOpen}
          onClose={() => setIsBranchManagerOpen(false)}
          shop={shop}
          activeBranchId={activeBranchId}
          onSelectBranch={handleSelectBranch}
          allWorkshopOrders={allWorkshopThobeOrders}
          allWorkshopClients={allWorkshopThobeClients}
          canManageBranches={!currentUser || currentUser.role === 'owner'}
        />
      )}

      {/* Offline Connectivity & Local Cache Status Indicator */}
      <OfflineStatusBanner />

      {/* Seamless PWA Update Notification Banner (#9) */}
      <PWAUpdateBanner />

      {/* Global Toast Notifications (Subtle & Non-Intrusive Feedback) */}
      <ToastContainer />
    </div>
  );
}
